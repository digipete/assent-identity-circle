import type {
  ActivityEvent,
  AssentIdentityCase,
  DocumentType,
  InitiationRoute,
  Participant,
  ReferenceType,
  Role,
  VerificationOutcome,
  VerificationRoute,
  VerificationStatus,
} from "./types";

export const ROLE_LABELS: Record<Role, string> = {
  executor: "Executor",
  administrator: "Administrator",
  beneficiary: "Beneficiary",
  attorney: "Attorney",
  submitter: "Person submitting the application",
  other: "Other",
};

export const ROUTE_LABELS: Record<VerificationRoute, string> = {
  one_login: "GOV.UK One Login",
  existing: "Existing identity verification process",
  undecided: "Not decided yet",
};

export const STATUS_DISPLAY: Record<VerificationStatus, { label: string; tagClass: string }> = {
  not_started: { label: "Not started", tagClass: "govuk-tag--grey" },
  request_created: { label: "Request created", tagClass: "govuk-tag--grey" },
  invitation_sent: { label: "Invitation sent", tagClass: "govuk-tag--blue" },
  in_progress: { label: "In progress", tagClass: "govuk-tag--light-blue" },
  in_person_pending: { label: "Completing in person", tagClass: "govuk-tag--light-blue" },
  verified: { label: "Verified", tagClass: "govuk-tag--green" },
  needs_attention: { label: "Needs attention", tagClass: "govuk-tag--yellow" },
  unable_to_verify: { label: "Unable to verify", tagClass: "govuk-tag--red" },
  another_route: { label: "Using another route", tagClass: "govuk-tag--grey" },
};

export const INITIATION_ROUTE_LABELS: Record<InitiationRoute, string> = {
  operational_full: "Operational full case",
  citizen_full: "Citizen full journey",
  operational_quick: "Quick identity request",
};

export const REFERENCE_TYPE_LABELS: Record<ReferenceType, string> = {
  application_reference: "Application reference",
  prototype_reference: "Provisional prototype reference",
};

export const OUTCOME_LABELS: Record<VerificationOutcome, string> = {
  none: "No result yet",
  verified: "Identity check completed",
  incomplete: "Started but not completed",
  post_office_selected: "Completing identity check at a Post Office",
  unsuccessful: "Identity could not be confirmed",
  declined: "Chose not to continue",
  additional_verification_needed: "More information needed to confirm identity",
};

export const POST_OFFICE_WINDOW_DAYS = 16;

export function addDays(iso: string, days: number) {
  return new Date(new Date(iso).getTime() + days * 86400000).toISOString();
}

export const DOCUMENT_LABELS: Record<DocumentType, string> = {
  passport: "Passport",
  driving_licence: "Driving licence",
  other: "Other supported evidence",
  not_provided: "Not provided",
};

export function fullName(p: Pick<Participant, "firstName" | "lastName">) {
  return `${p.firstName} ${p.lastName}`.trim();
}

export function displayName(p: Pick<Participant, "firstName" | "lastName">) {
  return fullName(p) || "Not yet provided";
}

export function rolesText(roles: Role[]) {
  return roles.map((r) => ROLE_LABELS[r]).join(", ");
}

export function displayRoles(roles: Role[]) {
  return roles.length ? rolesText(roles) : "Not recorded";
}

export function normaliseReference(ref: string) {
  return ref.trim().toUpperCase().replace(/[\s-]+/g, "");
}

export function findCaseByReference(cases: AssentIdentityCase[], input: string): AssentIdentityCase | undefined {
  const target = normaliseReference(input);
  if (!target) return undefined;
  const matches = cases.filter(
    (c) => normaliseReference(c.reference) === target || (c.externalReference ? normaliseReference(c.externalReference) === target : false),
  );
  return matches.find((c) => c.createdBy === "operational") ?? matches[0];
}

export function findDuplicateEmailInCase(participants: Participant[], caseId: string, email: string, excludeId?: string) {
  const target = email.trim().toLowerCase();
  if (!target) return undefined;
  return participants.find((p) => p.caseId === caseId && p.id !== excludeId && p.email.trim().toLowerCase() === target);
}

export function operationalStatusFor(p: Participant): { label: string; tagClass: string } {
  if (!isRequired(p)) return { label: "No check needed", tagClass: "govuk-tag--grey" };
  if (p.verificationStatus === "not_started" || p.verificationStatus === "request_created")
    return { label: "Request created", tagClass: "govuk-tag--grey" };
  if (p.verificationStatus === "needs_attention") return { label: "Additional checks required", tagClass: "govuk-tag--yellow" };
  return STATUS_DISPLAY[p.verificationStatus];
}

/** "Not sure" is treated as requiring a check until HM Land Registry decides otherwise. */
export function isRequired(p: Participant) {
  return p.identityCheckRequired !== "no";
}

export function statusForRoute(route: VerificationRoute, current: VerificationStatus): VerificationStatus {
  if (current === "verified") return current;
  if (route === "existing") return "another_route";
  if (current === "another_route") return "not_started";
  return current;
}

export interface Progress {
  required: number;
  verified: number;
  anotherRoute: number;
  inPersonPending: number;
  outstanding: number;
  allRequestedComplete: boolean;
  furtherAssurance: number;
  requiringFurtherAction: number;
}

export function computeProgress(participants: Participant[]): Progress {
  const req = participants.filter(isRequired);
  const verified = req.filter((p) => p.verificationStatus === "verified").length;
  const anotherRoute = req.filter((p) => p.verificationStatus === "another_route").length;
  const inPersonPending = req.filter((p) => p.verificationStatus === "in_person_pending").length;
  const outstanding = req.length - verified - anotherRoute;
  const requiringFurtherAction = req.filter(
    (p) => p.additionalChecksRequired || p.verificationStatus === "needs_attention" || p.verificationStatus === "unable_to_verify",
  ).length;
  return {
    required: req.length,
    verified,
    anotherRoute,
    inPersonPending,
    outstanding,
    allRequestedComplete: req.length > 0 && outstanding === 0,
    furtherAssurance: req.filter((p) => p.additionalChecksRequired).length,
    requiringFurtherAction,
  };
}

export function progressSentence(p: Progress) {
  if (p.required === 0) return "No one has been marked as needing to prove their identity yet.";
  const noun = p.required === 1 ? "required identity check" : "required identity checks";
  const verb = p.required === 1 ? "is" : "are";
  return `${p.verified} of ${p.required} ${noun} ${verb} complete.`;
}

export function formatDate(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export function formatDateTime(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  return `${formatDate(iso)} at ${d.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" })}`;
}

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function findDuplicate(
  participants: Participant[],
  candidate: { firstName: string; lastName: string; email: string },
  excludeId?: string,
) {
  const name = `${candidate.firstName} ${candidate.lastName}`.trim().toLowerCase();
  const email = candidate.email.trim().toLowerCase();
  return participants.find(
    (p) =>
      p.id !== excludeId &&
      ((email && p.email.toLowerCase() === email) || (name !== "" && fullName(p).toLowerCase() === name)),
  );
}

const EVENT_DESCRIPTIONS: Partial<Record<ActivityEvent["eventType"], string>> = {
  transaction_details_submitted: "Case details saved",
  operational_case_created: "Operational case created",
  quick_request_created: "Quick identity-check request sent",
  person_added: "Person added to case",
  person_edited: "Person details updated",
  person_removed: "Person removed from case",
  verification_route_chosen: "Verification route selected",
  invitation_sent: "Invitation sent",
  invitation_resent: "Invitation resent",
  invitation_opened: "Invitation opened by recipient",
  identity_verification_started: "Identity verification started",
  identity_verification_completed: "Identity verification completed",
  identity_verification_failed: "Identity verification not completed",
  post_office_verification_selected: "Completing identity check in person at a Post Office",
  alternative_route_selected: "Switched to another identity verification route",
};

export function isCaseStatusEvent(e: ActivityEvent) {
  return e.eventType in EVENT_DESCRIPTIONS;
}

export function describeCaseEvent(e: ActivityEvent, participants: Participant[]) {
  const base = EVENT_DESCRIPTIONS[e.eventType] ?? e.eventType.replace(/_/g, " ");
  const p = e.participantId ? participants.find((x) => x.id === e.participantId) : undefined;
  const who = p ? fullName(p) || p.email : "";
  return who ? `${base} (${who})` : base;
}
