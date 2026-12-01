import { identityProvider, type MockSimulation } from "@/identity/provider";
import { withEvent } from "@/research/events";
import { buildScenario } from "@/research/scenarios";
import { newCaseReference, newId, newInvitationToken, newRequestId } from "@/services/ids";
import { addDays, computeProgress, findCaseByReference, findDuplicateEmailInCase, POST_OFFICE_WINDOW_DAYS, statusForRoute } from "./logic";
import { getActiveCase, getState, setState } from "./store";
import type {
  AssentIdentityCase,
  CheckRequired,
  EventType,
  JourneyMode,
  Participant,
  PropertyAddress,
  PrototypeState,
  Role,
  VerificationRoute,
  VerificationStatus,
} from "./types";

const now = () => new Date().toISOString();

function touchCase(cases: AssentIdentityCase[], participants: Participant[], caseId: string, t = now()): AssentIdentityCase[] {
  const progress = computeProgress(participants.filter((p) => p.caseId === caseId));
  const status = progress.allRequestedComplete ? ("checks_complete" as const) : ("open" as const);
  return cases.map((c) => (c.id === caseId ? { ...c, updatedAt: t, status } : c));
}

export function track(
  type: EventType,
  participantId: string | null = null,
  metadata: Record<string, string | number | boolean | null> = {},
  caseId?: string | null,
) {
  setState((s) => withEvent(s, type, participantId, metadata, caseId));
}

export function setFlash(message: string | null) {
  setState((s) => ({ ...s, flash: message }));
}

export function setActiveCase(caseId: string | null) {
  setState((s) => ({ ...s, activeCaseId: caseId }));
}

export function createCase(input: {
  address: PropertyAddress;
  titleNumber: string;
  deceasedOwnerName: string;
  role: Role;
  externalReference?: string;
}) {
  setState((s) => {
    const active = getActiveCase(s);
    const existing = active && active.createdBy === "citizen" ? active : null;
    const ext = input.externalReference?.trim() || null;
    const reference = ext ?? (existing && existing.referenceType === "prototype_reference" ? existing.reference : newCaseReference());
    const t = now();
    const c: AssentIdentityCase = {
      id: existing?.id ?? newId(),
      reference,
      externalReference: ext,
      referenceType: ext ? "application_reference" : "prototype_reference",
      initiationRoute: "citizen_full",
      createdBy: "citizen",
      propertyAddress: input.address,
      titleNumber: input.titleNumber,
      deceasedOwnerName: input.deceasedOwnerName,
      coordinatorRole: input.role,
      coordinatorParticipantId: existing?.coordinatorParticipantId ?? null,
      createdAt: existing?.createdAt ?? t,
      updatedAt: t,
      status: existing?.status ?? "open",
    };
    const cases = existing ? s.cases.map((x) => (x.id === c.id ? c : x)) : [...s.cases, c];
    const base: PrototypeState = {
      ...s,
      cases,
      activeCaseId: c.id,
      scenarioId: s.scenarioId === "blank" ? "new" : s.scenarioId,
    };
    return withEvent(base, "transaction_details_submitted", null, { coordinatorRole: input.role, referenceType: c.referenceType }, c.id);
  });
}

export function createOperationalCase(input: {
  reference: string;
  address: PropertyAddress;
  titleNumber: string;
  deceasedOwnerName: string;
}): { caseId: string; existed: boolean } {
  const existing = findCaseByReference(getState().cases, input.reference);
  if (existing) {
    setState((s) => withEvent(s, "case_opened_by_reference", null, { reference: existing.reference }, existing.id));
    return { caseId: existing.id, existed: true };
  }
  const id = newId();
  const ref = input.reference.trim();
  setState((s) => {
    const t = now();
    const c: AssentIdentityCase = {
      id,
      reference: ref,
      externalReference: ref,
      referenceType: "application_reference",
      initiationRoute: "operational_full",
      createdBy: "operational",
      propertyAddress: input.address,
      titleNumber: input.titleNumber,
      deceasedOwnerName: input.deceasedOwnerName,
      coordinatorRole: null,
      coordinatorParticipantId: null,
      createdAt: t,
      updatedAt: t,
      status: "open",
    };
    const next: PrototypeState = {
      ...s,
      cases: [...s.cases, c],
      scenarioId: s.scenarioId === "blank" ? "new" : s.scenarioId,
    };
    return withEvent(next, "operational_case_created", null, { reference: ref }, id);
  });
  return { caseId: id, existed: false };
}

export type QuickRequestResult =
  | { status: "duplicate"; caseId: string; participantId: string; reference: string }
  | { status: "created"; caseId: string; participantId: string; requestId: string; token: string; reference: string };

export function sendQuickIdentityRequest(input: { reference: string; email: string }): QuickRequestResult {
  const ref = input.reference.trim();
  const email = input.email.trim();
  const current = getState();
  const existingCase = findCaseByReference(current.cases, ref);
  if (existingCase) {
    const dup = findDuplicateEmailInCase(current.participants, existingCase.id, email);
    if (dup) return { status: "duplicate", caseId: existingCase.id, participantId: dup.id, reference: existingCase.reference };
  }

  const caseId = existingCase?.id ?? newId();
  const displayRef = existingCase?.reference ?? ref;
  const participantId = newId();
  const requestId = newRequestId();
  const token = newInvitationToken();

  setState((s) => {
    const t = now();
    const cases = existingCase
      ? s.cases
      : [
          ...s.cases,
          {
            id: caseId,
            reference: ref,
            externalReference: ref,
            referenceType: "application_reference" as const,
            initiationRoute: "operational_quick" as const,
            createdBy: "operational" as const,
            propertyAddress: null,
            titleNumber: "",
            deceasedOwnerName: "",
            coordinatorRole: null,
            coordinatorParticipantId: null,
            createdAt: t,
            updatedAt: t,
            status: "open" as const,
          },
        ];
    const p: Participant = {
      id: participantId,
      requestId,
      caseId,
      initiatedVia: "quick",
      firstName: "",
      lastName: "",
      email,
      roles: [],
      isCoordinator: false,
      identityCheckRequired: "yes",
      verificationRoute: "one_login",
      verificationStatus: "invitation_sent",
      verificationOutcome: "none",
      verifiedAt: null,
      inPersonDeadline: null,
      evidenceDocumentType: null,
      assuranceOutcome: "not_assessed",
      additionalChecksRequired: false,
      createdAt: t,
      updatedAt: t,
    };
    const participants = [...s.participants, p];
    const invitations = [
      ...s.invitations,
      { id: newId(), caseId, participantId, token, status: "sent" as const, selfService: false, sentAt: t, openedAt: null, completedAt: null },
    ];
    let next: PrototypeState = {
      ...s,
      cases: touchCase(cases, participants, caseId, t),
      participants,
      invitations,
      scenarioId: s.scenarioId === "blank" ? "new" : s.scenarioId,
    };
    next = withEvent(next, "quick_request_created", participantId, { reference: displayRef, requestId }, caseId);
    next = withEvent(next, "invitation_sent", participantId, { initiatedVia: "quick" }, caseId);
    return next;
  });

  return { status: "created", caseId, participantId, requestId, token, reference: displayRef };
}

export interface PersonInput {
  firstName: string;
  lastName: string;
  email: string;
  roles: Role[];
  isCoordinator: boolean;
  identityCheckRequired: CheckRequired;
  verificationRoute: VerificationRoute;
}

export function addParticipant(input: PersonInput, caseId?: string): string {
  const id = newId();
  setState((s) => {
    const targetId = caseId ?? s.activeCaseId;
    const targetCase = targetId ? s.cases.find((c) => c.id === targetId) : undefined;
    if (!targetCase) return s;
    const t = now();
    const p: Participant = {
      id,
      requestId: newRequestId(),
      caseId: targetCase.id,
      initiatedVia: "full",
      ...input,
      email: input.email.trim(),
      verificationStatus: statusForRoute(input.verificationRoute, "not_started"),
      verificationOutcome: "none",
      verifiedAt: null,
      inPersonDeadline: null,
      evidenceDocumentType: null,
      assuranceOutcome: "not_assessed",
      additionalChecksRequired: false,
      createdAt: t,
      updatedAt: t,
    };
    let participants = [...s.participants, p];
    if (input.isCoordinator) participants = participants.map((x) => (x.caseId === targetCase.id && x.id !== id ? { ...x, isCoordinator: false } : x));
    let cases = touchCase(s.cases, participants, targetCase.id, t);
    if (input.isCoordinator) cases = cases.map((c) => (c.id === targetCase.id ? { ...c, coordinatorParticipantId: id } : c));
    let next: PrototypeState = {
      ...s,
      cases,
      participants,
    };
    next = withEvent(next, "person_added", id, { roles: input.roles.join("|"), isCoordinator: input.isCoordinator, checkRequired: input.identityCheckRequired }, targetCase.id);
    next = withEvent(next, "verification_route_chosen", id, { verificationRoute: input.verificationRoute }, targetCase.id);
    return next;
  });
  return id;
}

/** Returns true when an existing completed check was reset because identity details changed. */
export function updateParticipant(id: string, input: PersonInput): boolean {
  let reset = false;
  setState((s) => {
    const prev = s.participants.find((p) => p.id === id);
    const targetCase = prev ? s.cases.find((c) => c.id === prev.caseId) : undefined;
    if (!prev || !targetCase) return s;
    const t = now();
    const identityChanged =
      prev.firstName.trim().toLowerCase() !== input.firstName.trim().toLowerCase() ||
      prev.lastName.trim().toLowerCase() !== input.lastName.trim().toLowerCase() ||
      prev.email.trim().toLowerCase() !== input.email.trim().toLowerCase();
    const hadResult = prev.verificationStatus === "verified" || prev.verificationOutcome !== "none";
    reset = identityChanged && hadResult;
    let updated: Participant = { ...prev, ...input, email: input.email.trim(), updatedAt: t };
    let invitations = s.invitations;
    if (reset || (identityChanged && prev.verificationStatus === "invitation_sent")) {
      // Never reassign a completed check to a different person.
      updated = {
        ...updated,
        verificationStatus: "not_started",
        verificationOutcome: "none",
        verifiedAt: null,
        inPersonDeadline: null,
        evidenceDocumentType: null,
        assuranceOutcome: "not_assessed",
        additionalChecksRequired: false,
      };
      invitations = s.invitations.map((i) => (i.participantId === id && i.status !== "completed" ? { ...i, status: "cancelled" } : i));
    }
    updated.verificationStatus = statusForRoute(updated.verificationRoute, updated.verificationStatus);
    let participants = s.participants.map((p) => (p.id === id ? updated : p));
    if (input.isCoordinator) participants = participants.map((x) => (x.caseId === targetCase.id && x.id !== id ? { ...x, isCoordinator: false } : x));
    const wasCoordinator = targetCase.coordinatorParticipantId === id;
    const nextCoordId = input.isCoordinator ? id : wasCoordinator ? null : targetCase.coordinatorParticipantId;
    const cases = touchCase(s.cases, participants, targetCase.id, t).map((c) =>
      c.id === targetCase.id ? { ...c, coordinatorParticipantId: nextCoordId } : c,
    );
    let next: PrototypeState = {
      ...s,
      cases,
      participants,
      invitations,
    };
    next = withEvent(next, "person_edited", id, { identityDetailsChanged: identityChanged, checkReset: reset }, targetCase.id);
    if (prev.verificationRoute !== input.verificationRoute) {
      next = withEvent(next, "verification_route_chosen", id, { verificationRoute: input.verificationRoute }, targetCase.id);
      if (input.verificationRoute === "existing") next = withEvent(next, "alternative_route_selected", id, { from: "coordinator" }, targetCase.id);
    }
    return next;
  });
  return reset;
}

export function removeParticipant(id: string) {
  setState((s) => {
    const prev = s.participants.find((p) => p.id === id);
    if (!prev) return s;
    const participants = s.participants.filter((p) => p.id !== id);
    const cases = touchCase(s.cases, participants, prev.caseId).map((c) =>
      c.id === prev.caseId && c.coordinatorParticipantId === id ? { ...c, coordinatorParticipantId: null } : c,
    );
    const next: PrototypeState = {
      ...s,
      cases,
      participants,
      invitations: s.invitations.filter((i) => i.participantId !== id),
    };
    return withEvent(next, "person_removed", id, {}, prev.caseId);
  });
}

export function sendInvitation(participantId: string): string {
  const token = newInvitationToken();
  setState((s) => {
    const person = s.participants.find((p) => p.id === participantId);
    if (!person) return s;
    const t = now();
    const resend = s.invitations.some((i) => i.participantId === participantId && !i.selfService && i.status !== "cancelled");
    const invitations = s.invitations.map((i) =>
      i.participantId === participantId && i.status !== "completed" ? { ...i, status: "cancelled" as const } : i,
    );
    invitations.push({ id: newId(), caseId: person.caseId, participantId, token, status: "sent", selfService: false, sentAt: t, openedAt: null, completedAt: null });
    const participants = s.participants.map((p) =>
      p.id === participantId && (p.verificationStatus === "not_started" || p.verificationStatus === "request_created" || p.verificationStatus === "invitation_sent")
        ? { ...p, verificationStatus: "invitation_sent" as VerificationStatus, updatedAt: t }
        : p,
    );
    const cases = touchCase(s.cases, participants, person.caseId, t);
    return withEvent({ ...s, cases, invitations, participants }, resend ? "invitation_resent" : "invitation_sent", participantId, {}, person.caseId);
  });
  return token;
}

/** Coordinator proving their own identity: creates a self-service link, no email. */
export function startSelfCheck(participantId: string): string {
  const existing = getState().invitations.find((i) => i.participantId === participantId && i.selfService && i.status !== "cancelled" && i.status !== "completed");
  if (existing) return existing.token;
  const token = newInvitationToken();
  setState((s) => {
    const person = s.participants.find((p) => p.id === participantId);
    if (!person) return s;
    const t = now();
    return {
      ...s,
      invitations: [...s.invitations, { id: newId(), caseId: person.caseId, participantId, token, status: "opened", selfService: true, sentAt: t, openedAt: t, completedAt: null }],
    };
  });
  return token;
}

export function markInvitationOpened(token: string) {
  setState((s) => {
    const inv = s.invitations.find((i) => i.token === token);
    if (!inv || inv.openedAt) return s;
    const t = now();
    const next = {
      ...s,
      cases: touchCase(s.cases, s.participants, inv.caseId, t),
      invitations: s.invitations.map((i) => (i.token === token ? { ...i, status: "opened" as const, openedAt: t } : i)),
    };
    return withEvent(next, "invitation_opened", inv.participantId, { selfService: inv.selfService }, inv.caseId);
  });
}

export function markVerificationStarted(token: string) {
  setState((s) => {
    const inv = s.invitations.find((i) => i.token === token);
    if (!inv) return s;
    const existing = s.participants.find((p) => p.id === inv.participantId);
    if (
      !existing ||
      existing.verificationStatus === "in_progress" ||
      existing.verificationStatus === "in_person_pending" ||
      existing.verificationStatus === "verified"
    )
      return s;
    const t = now();
    const participants = s.participants.map((p) =>
      p.id === inv.participantId && p.verificationStatus !== "verified"
        ? { ...p, verificationStatus: "in_progress" as VerificationStatus, verificationRoute: "one_login" as VerificationRoute, updatedAt: t }
        : p,
    );
    const cases = touchCase(s.cases, participants, inv.caseId, t);
    return withEvent({ ...s, cases, participants }, "identity_verification_started", inv.participantId, {}, inv.caseId);
  });
}

export async function completeMockVerification(
  token: string,
  sim: MockSimulation & { returnedFirstName?: string; returnedLastName?: string },
) {
  const s0 = getState();
  const inv = s0.invitations.find((i) => i.token === token);
  if (!inv) return;
  const currentPerson = s0.participants.find((x) => x.id === inv.participantId);
  const reqFirst = sim.returnedFirstName?.trim() || currentPerson?.firstName || "";
  const reqLast = sim.returnedLastName?.trim() || currentPerson?.lastName || "";
  const result = await identityProvider.verify(
    {
      participantId: inv.participantId,
      requestedConfidenceLevel: "P2",
      firstName: reqFirst,
      lastName: reqLast,
      email: sim.signedInEmail?.trim() || currentPerson?.email || "",
    },
    sim,
  );
  setState((s) => {
    const t = now();
    const statusMap: Record<typeof result.outcome, VerificationStatus> = {
      verified: "verified",
      post_office_selected: "in_person_pending",
      incomplete: "in_progress",
      unsuccessful: "unable_to_verify",
      declined: "needs_attention",
      additional_verification_needed: "needs_attention",
      none: "not_started",
    };
    const participants = s.participants.map((p) => {
      if (p.id !== inv.participantId) return p;
      const ok = result.identityVerified;
      const postOffice = result.outcome === "post_office_selected";
      const firstName = !p.firstName && ok && sim.returnedFirstName?.trim() ? sim.returnedFirstName.trim() : p.firstName;
      const lastName = !p.lastName && ok && sim.returnedLastName?.trim() ? sim.returnedLastName.trim() : p.lastName;
      return {
        ...p,
        firstName,
        lastName,
        verificationRoute: "one_login" as VerificationRoute,
        verificationStatus: statusMap[result.outcome],
        verificationOutcome: result.outcome,
        verifiedAt: ok ? t : null,
        inPersonDeadline: postOffice ? addDays(t, POST_OFFICE_WINDOW_DAYS) : null,
        evidenceDocumentType: ok ? (result.evidenceCategory ?? "not_provided") : null,
        assuranceOutcome: ok ? (result.requiresManualReview ? "further_assurance_needed" : "meets_prototype_threshold") : result.requiresManualReview ? "further_assurance_needed" : "not_assessed",
        additionalChecksRequired: result.requiresManualReview,
        updatedAt: t,
      } as Participant;
    });
    const invitations = s.invitations.map((i) => (i.token === token && result.identityVerified ? { ...i, status: "completed" as const, completedAt: t } : i));
    const identityChecks = [
      ...s.identityChecks,
      {
        id: newId(),
        participantId: inv.participantId,
        provider: identityProvider.name,
        providerSubjectReference: result.providerSubjectReference,
        requestedConfidenceLevel: "P2",
        returnedConfidenceLevel: result.returnedConfidenceLevel,
        outcome: result.outcome,
        checkedAt: t,
        evidenceCategory: result.evidenceCategory,
        requiresManualReview: result.requiresManualReview,
        verifiableCredential: result.verifiableCredential,
        returnCodes: result.returnCodes,
        signedInEmail: sim.signedInEmail?.trim() || currentPerson?.email || null,
        provingMethod: result.provingMethod,
        sessionClearedAt: result.sessionClearedAt,
      },
    ];
    const cases = touchCase(s.cases, participants, inv.caseId, t);
    const minutes = Math.round((Date.now() - new Date(inv.sentAt).getTime()) / 60000);
    const eventType = result.identityVerified
      ? "identity_verification_completed"
      : result.outcome === "post_office_selected"
        ? "post_office_verification_selected"
        : "identity_verification_failed";
    return withEvent(
      { ...s, cases, participants, invitations, identityChecks },
      eventType,
      inv.participantId,
      { mockOutcome: sim.outcome, minutesSinceInvitation: minutes, verificationRoute: "one_login", selfService: inv.selfService },
      inv.caseId,
    );
  });
}

export function chooseAlternativeRoute(participantId: string, from: "participant" | "coordinator" | "operational") {
  setState((s) => {
    const target = s.participants.find((p) => p.id === participantId);
    if (!target) return s;
    const t = now();
    const participants = s.participants.map((p) =>
      p.id === participantId && p.verificationStatus !== "verified"
        ? { ...p, verificationRoute: "existing" as VerificationRoute, verificationStatus: "another_route" as VerificationStatus, inPersonDeadline: null, updatedAt: t }
        : p,
    );
    const cases = touchCase(s.cases, participants, target.caseId, t);
    return withEvent({ ...s, cases, participants }, "alternative_route_selected", participantId, { from }, target.caseId);
  });
}

export function loadScenario(id: string) {
  setState((s) => withEvent(buildScenario(id, s), "scenario_loaded", null, { scenarioId: id }));
}

export function setJourneyMode(mode: JourneyMode) {
  setState((s) => withEvent({ ...s, journeyMode: mode }, "journey_mode_changed", null, { journeyMode: mode }));
}

export function clearEvents() {
  setState((s) => ({ ...s, events: [] }));
}
