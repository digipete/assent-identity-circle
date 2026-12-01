import { describe, expect, it } from "vitest";
import {
  addDays,
  computeProgress,
  displayName,
  displayRoles,
  findCaseByReference,
  findDuplicate,
  findDuplicateEmailInCase,
  normaliseReference,
  operationalStatusFor,
  POST_OFFICE_WINDOW_DAYS,
  progressSentence,
} from "./logic";
import type { AssentIdentityCase, Participant } from "./types";
import { MockOneLoginProvider } from "@/identity/provider";

const base = (o: Partial<Participant>): Participant => ({
  id: Math.random().toString(), requestId: "REQ-1", caseId: "c", initiatedVia: "full", firstName: "A", lastName: "B", email: "a@example.com", roles: ["executor"],
  isCoordinator: false, identityCheckRequired: "yes", verificationRoute: "one_login", verificationStatus: "not_started",
  verificationOutcome: "none", verifiedAt: null, inPersonDeadline: null, evidenceDocumentType: null, assuranceOutcome: "not_assessed",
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
  it("treats Post Office in-person checks as outstanding and not complete", () => {
    const p = computeProgress([
      base({ verificationStatus: "verified" }),
      base({ verificationStatus: "in_person_pending", verificationOutcome: "post_office_selected" }),
    ]);
    expect(p.verified).toBe(1);
    expect(p.inPersonPending).toBe(1);
    expect(p.outstanding).toBe(1);
    expect(p.allRequestedComplete).toBe(false);
    expect(progressSentence(p)).toBe("1 of 2 required identity checks are complete.");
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
    expect(operationalStatusFor(base({ verificationStatus: "in_person_pending" })).label).toBe("Completing in person");
  });
  it("calculates the 16-day Post Office deadline", () => {
    expect(POST_OFFICE_WINDOW_DAYS).toBe(16);
    expect(addDays("2026-11-01T12:00:00.000Z", POST_OFFICE_WINDOW_DAYS)).toBe("2026-11-17T12:00:00.000Z");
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

describe("MockOneLoginProvider W3C Verifiable Credential & return codes", () => {
  const provider = new MockOneLoginProvider();

  it("returns a P2 W3C Verifiable Credential with empty returnCodes on clean success", async () => {
    const res = await provider.verify(
      { participantId: "p-1", requestedConfidenceLevel: "P2", firstName: "Sarah", lastName: "Thompson" },
      { outcome: "success", documentType: "passport", flagForAssuranceReview: false, provingMethod: "id_check_app" },
    );
    expect(res.identityVerified).toBe(true);
    expect(res.returnedConfidenceLevel).toBe("P2");
    expect(res.returnCodes).toEqual([]);
    expect(res.verifiableCredential?.vot).toBe("P2");
    expect(res.verifiableCredential?.vc.credentialSubject.name[0]?.nameParts).toEqual([
      { type: "GivenName", value: "Sarah" },
      { type: "FamilyName", value: "Thompson" },
    ]);
    expect(res.verifiableCredential?.address[0]?.uprn).toBeGreaterThan(0);
    expect(res.sessionClearedAt).toBeTruthy();
  });

  it("returns P2 with a populated returnCode when flagged for further assurance", async () => {
    const res = await provider.verify(
      { participantId: "p-2", requestedConfidenceLevel: "P2", firstName: "Priya", lastName: "Shah" },
      { outcome: "success", documentType: "other", flagForAssuranceReview: true },
    );
    expect(res.returnedConfidenceLevel).toBe("P2");
    expect(res.requiresManualReview).toBe(true);
    expect(res.returnCodes.length).toBe(1);
    expect(res.returnCodes[0]?.code).toBe("T");
  });

  it("returns P0 (not P1) with returnCode D when additional verification is needed", async () => {
    const res = await provider.verify(
      { participantId: "p-3", requestedConfidenceLevel: "P2", firstName: "Aisha", lastName: "Khan" },
      { outcome: "additional_needed", documentType: "not_provided", flagForAssuranceReview: false },
    );
    expect(res.identityVerified).toBe(false);
    expect(res.returnedConfidenceLevel).toBe("P0");
    expect(res.verifiableCredential).toBeNull();
    expect(res.returnCodes[0]?.code).toBe("D");
  });
});
