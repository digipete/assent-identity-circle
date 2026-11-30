import { useSyncExternalStore } from "react";
import type { AssentIdentityCase, Participant, PrototypeState } from "./types";

const KEY = "hmlr-assent-identity-prototype-v1";

export function emptyState(): PrototypeState {
  return {
    scenarioId: "blank",
    journeyMode: "A",
    cases: [],
    activeCaseId: null,
    participants: [],
    invitations: [],
    identityChecks: [],
    events: [],
    flash: null,
  };
}

const SERVER_SNAPSHOT = emptyState();
let state: PrototypeState | null = null;
const listeners = new Set<() => void>();

/** Migrate any V1 single-case stored state into the V2 multi-case shape. */
function hydrate(raw: unknown): PrototypeState {
  if (!raw || typeof raw !== "object") return emptyState();
  const data = raw as Partial<PrototypeState> & { case?: Partial<AssentIdentityCase> | null };
  const rawCases: Partial<AssentIdentityCase>[] = Array.isArray(data.cases)
    ? data.cases
    : data.case
      ? [data.case]
      : [];
  const cases: AssentIdentityCase[] = rawCases
    .filter((c): c is Partial<AssentIdentityCase> & { id: string; reference: string } => !!c?.id && !!c.reference)
    .map((c) => ({
      id: c.id,
      reference: c.reference,
      externalReference: c.externalReference ?? null,
      referenceType: c.referenceType ?? "prototype_reference",
      initiationRoute: c.initiationRoute ?? "citizen_full",
      createdBy: c.createdBy ?? "citizen",
      propertyAddress: c.propertyAddress ?? null,
      titleNumber: c.titleNumber ?? "",
      deceasedOwnerName: c.deceasedOwnerName ?? "",
      coordinatorRole: c.coordinatorRole ?? null,
      coordinatorParticipantId: c.coordinatorParticipantId ?? null,
      createdAt: c.createdAt ?? new Date().toISOString(),
      updatedAt: c.updatedAt ?? c.createdAt ?? new Date().toISOString(),
      status: c.status ?? "open",
    }));
  const participants: Participant[] = (data.participants ?? []).map((p, idx) => ({
    ...p,
    requestId: p.requestId ?? `REQ-LEG-${String(idx + 1).padStart(4, "0")}`,
    initiatedVia: p.initiatedVia ?? "full",
    inPersonDeadline: p.inPersonDeadline ?? null,
  }));
  const activeCaseId =
    data.activeCaseId && cases.some((c) => c.id === data.activeCaseId)
      ? data.activeCaseId
      : cases.find((c) => c.createdBy === "citizen")?.id ?? cases[0]?.id ?? null;
  return {
    ...emptyState(),
    ...data,
    cases,
    activeCaseId,
    participants,
  };
}

function load(): PrototypeState {
  if (state) return state;
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  try {
    const raw = window.localStorage.getItem(KEY);
    state = raw ? hydrate(JSON.parse(raw)) : emptyState();
  } catch {
    state = emptyState();
  }
  return state;
}

export function getState() {
  return load();
}

export function getActiveCase(s: PrototypeState): AssentIdentityCase | null {
  if (!s.activeCaseId) return null;
  return s.cases.find((c) => c.id === s.activeCaseId) ?? null;
}

export function getCaseById(s: PrototypeState, caseId: string): AssentIdentityCase | null {
  return s.cases.find((c) => c.id === caseId) ?? null;
}

export function getCaseParticipants(s: PrototypeState, caseId: string) {
  return s.participants.filter((p) => p.caseId === caseId);
}

export function getCaseInvitations(s: PrototypeState, caseId: string) {
  return s.invitations.filter((i) => i.caseId === caseId);
}

export function getCaseEvents(s: PrototypeState, caseId: string) {
  return s.events.filter((e) => e.caseId === caseId);
}

export function setState(update: (s: PrototypeState) => PrototypeState) {
  state = update(load());
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable: keep in memory */
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function usePrototype() {
  return useSyncExternalStore(subscribe, load, () => SERVER_SNAPSHOT);
}
