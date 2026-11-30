import { describe, expect, it } from "vitest";
import {
  computeProgress,
  displayName,
  displayRoles,
  findCaseByReference,
  findDuplicate,
  findDuplicateEmailInCase,
  normaliseReference,
  operationalStatusFor,
  progressSentence,
} from "./logic";
import type { AssentIdentityCase, Participant } from "./types";

const base = (o: Partial<Participant>): Participant => ({
  id: Math.random().toString(), requestId: "REQ-1", caseId: "c", initiatedVia: "full", firstName: "A", lastName: "B", email: "a@example.com", roles: ["executor"],
  isCoordinator: false, identityCheckRequired: "yes", verificationRoute: "one_login", verificationStatus: "not_started",
  verificationOutcome: "none", verifiedAt: null, evidenceDocumentType: null, assuranceOutcome: "not_assessed",
  additionalChecksRequired: false, createdAt: "", updatedAt: "", ...o,
});

const makeCase = (o: Partial<AssentIdentityCase>): AssentIdentityCase => ({
  id: "case-1", reference: "HMLR-AS1-48219", externalReference: "HMLR-AS1-48219", referenceType: "application_reference",
  initiationRoute: "operational_quick", createdBy: "operational", propertyAddress: null, titleNumber: "",
  deceasedOwnerName: "", coordinatorRole: null, coordinatorParticipantId: null, createdAt: "", updatedAt: "", status: "open",
  ...o,
});

describe("progress", () => {
  it("counts verified out of required, treating 'not sure' as required and 'no' as excluded", () => {
    const p = computeProgress([
      base({ verificationStatus: "verified" }),
      base({ identityCheckRequired: "not_sure" }),
      base({ identityCheckRequired: "no" }),
    ]);
    expect(p.required).toBe(2);
    expect(progressSentence(p)).toBe("1 of 2 required identity checks are complete.");
    expect(p.allRequestedComplete).toBe(false);
  });
  it("all requested complete still reports further assurance separately", () => {
    const p = computeProgress([base({ verificationStatus: "verified" }), base({ verificationStatus: "verified", additionalChecksRequired: true })]);
    expect(p.allRequestedComplete).toBe(true);
    expect(p.furtherAssurance).toBe(1);
  });
  it("needs attention is not complete", () => {
    expect(computeProgress([base({ verificationStatus: "needs_attention" })]).allRequestedComplete).toBe(false);
  });
});

describe("duplicates", () => {
  it("matches same email ignoring case", () => {
    expect(findDuplicate([base({ email: "x@example.com" })], { firstName: "Z", lastName: "Y", email: "X@Example.com" })).toBeTruthy();
  });
  it("detects duplicate email within the same case for quick requests", () => {
    const list = [base({ caseId: "c1", firstName: "", lastName: "", email: "alex@example.com" })];
    expect(findDuplicateEmailInCase(list, "c1", "ALEX@example.com")).toBeTruthy();
    expect(findDuplicateEmailInCase(list, "c2", "alex@example.com")).toBeUndefined();
  });
});

describe("reference lookup and operational presentation", () => {
  it("normalises references ignoring case, spaces and hyphens without altering displayed reference", () => {
    expect(normaliseReference(" hmlr-as1 48219 ")).toBe("HMLRAS148219");
    const c = makeCase({ reference: "HMLR-AS1-48219" });
    expect(findCaseByReference([c], "hmlr as1 48219")?.reference).toBe("HMLR-AS1-48219");
  });
  it("handles missing names and roles on quick requests cleanly", () => {
    expect(displayName(base({ firstName: "", lastName: "" }))).toBe("Not yet provided");
    expect(displayRoles([])).toBe("Not recorded");
  });
  it("maps operational status labels including Request created and Additional checks required", () => {
    expect(operationalStatusFor(base({ verificationStatus: "not_started" })).label).toBe("Request created");
    expect(operationalStatusFor(base({ verificationStatus: "needs_attention" })).label).toBe("Additional checks required");
    expect(operationalStatusFor(base({ verificationStatus: "unable_to_verify" })).label).toBe("Unable to verify");
    expect(operationalStatusFor(base({ verificationStatus: "another_route" })).label).toBe("Using another route");
  });
  it("counts requests requiring further action", () => {
    const p = computeProgress([
      base({ verificationStatus: "verified" }),
      base({ verificationStatus: "verified", additionalChecksRequired: true }),
      base({ verificationStatus: "unable_to_verify" }),
    ]);
    expect(p.requiringFurtherAction).toBe(2);
  });
});
