import type {
  DocumentType,
  IdentityCheck,
  OneLoginAddress,
  OneLoginProvingMethod,
  OneLoginReturnCode,
  OneLoginVerifiableCredential,
  Participant,
  VerificationOutcome,
} from "@/domain/types";

/**
 * Abstraction over an identity provider. One Login authenticates ONE person and
 * returns that person's identity result to the requesting service. A real
 * implementation would replace MockOneLoginProvider without touching the UI.
 */
export interface VerificationRequest {
  participantId: string;
  requestedConfidenceLevel: string;
  firstName?: string;
  lastName?: string;
  email?: string;
}

export interface VerificationResult {
  authenticated: boolean;
  identityVerified: boolean;
  outcome: VerificationOutcome;
  providerSubjectReference: string | null;
  returnedConfidenceLevel: string | null;
  evidenceCategory: DocumentType | null;
  requiresManualReview: boolean;
  verifiableCredential: OneLoginVerifiableCredential | null;
  returnCodes: OneLoginReturnCode[];
  provingMethod: OneLoginProvingMethod | null;
  sessionClearedAt: string | null;
}

export interface IdentityVerificationProvider {
  readonly name: string;
  verify(request: VerificationRequest, simulation: MockSimulation): Promise<VerificationResult>;
}

export type MockScenarioOutcome =
  | "success"
  | "post_office"
  | "incomplete"
  | "unsuccessful"
  | "declined"
  | "additional_needed";

export interface MockSimulation {
  outcome: MockScenarioOutcome;
  documentType: DocumentType;
  flagForAssuranceReview: boolean;
  signedInEmail?: string;
  provingMethod?: OneLoginProvingMethod;
}

const SAMPLE_ADDRESSES: OneLoginAddress[] = [
  { uprn: 100021048291, buildingNumber: "27", streetName: "STATION ROAD", addressLocality: "YORK", postalCode: "YO26 5AA", addressCountry: "GB", validFrom: "2019-04-01" },
  { uprn: 100081349012, buildingNumber: "8", streetName: "CHURCH VIEW", addressLocality: "LEEDS", postalCode: "LS6 3HT", addressCountry: "GB", validFrom: "2017-09-14" },
  { uprn: 100062194503, buildingNumber: "42", streetName: "HIGHFIELD CLOSE", addressLocality: "NORWICH", postalCode: "NR4 7DU", addressCountry: "GB", validFrom: "2021-02-20" },
  { uprn: 100041982615, buildingNumber: "15", streetName: "MEADOW WAY", addressLocality: "BRISTOL", postalCode: "BS8 4ER", addressCountry: "GB", validFrom: "2016-11-08" },
];

const SAMPLE_DOBS = ["1968-05-14", "1974-11-03", "1962-08-29", "1981-02-19", "1959-10-22"];

function stableIndex(seed: string, length: number) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return hash % length;
}

function mockSubject(seed?: string) {
  const suffix = seed
    ? seed.replace(/[^a-zA-Z0-9]/g, "").slice(0, 12).padEnd(12, "0")
    : crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  return `urn:fdc:gov.uk:2022:sim-${suffix}`;
}

export function buildMockVerifiableCredential(input: {
  sub: string;
  firstName: string;
  lastName: string;
  documentType: DocumentType | null;
  checkedAt: string;
  provingMethod: OneLoginProvingMethod | null;
  flagged?: boolean;
}): OneLoginVerifiableCredential {
  const seed = `${input.firstName}${input.lastName}${input.sub}`;
  const given = (input.firstName || "Alex").trim();
  const family = (input.lastName || "Morgan").trim();
  const address = SAMPLE_ADDRESSES[stableIndex(seed, SAMPLE_ADDRESSES.length)]!;
  const dob = SAMPLE_DOBS[stableIndex(seed + "dob", SAMPLE_DOBS.length)]!;
  const isPassport = input.documentType === "passport";
  const isPostOffice = input.provingMethod === "post_office";
  return {
    sub: input.sub,
    vot: "P2",
    vtm: "https://oidc.account.gov.uk/trustmark",
    iat: Math.floor(new Date(input.checkedAt).getTime() / 1000),
    iss: "https://identity.account.gov.uk/",
    vc: {
      type: ["VerifiableCredential", "IdentityCheckCredential"],
      credentialSubject: {
        name: [
          {
            nameParts: [
              { type: "GivenName", value: given },
              { type: "FamilyName", value: family },
            ],
          },
        ],
        birthDate: [{ value: dob }],
      },
      evidence: [
        {
          type: "IdentityCheck",
          strengthScore: isPassport ? 4 : 3,
          validityScore: isPassport ? 3 : 2,
          verificationScore: isPostOffice ? 3 : 2,
          activityHistoryScore: 1,
          checkDetails: [
            {
              checkMethod: isPostOffice ? "pvr" : "vcrypt",
              identityCheckPolicy: "published",
            },
            { checkMethod: "bvr" },
          ],
          ...(input.flagged ? { ci: ["D02"] } : {}),
        },
      ],
    },
    address: [address],
  };
}

export function buildSeededIdentityCheck(p: Participant, id: string): IdentityCheck | null {
  if (p.verificationRoute !== "one_login") return null;
  const checkedAt = p.verifiedAt ?? p.updatedAt;
  const sub = mockSubject(p.id);
  if (p.verificationStatus === "verified") {
    const returnCodes: OneLoginReturnCode[] = p.additionalChecksRequired
      ? [{ code: "T", description: "Additional assurance review indicated by identity check" }]
      : [];
    return {
      id,
      participantId: p.id,
      provider: "GOV.UK One Login (simulated)",
      providerSubjectReference: sub,
      requestedConfidenceLevel: "P2",
      returnedConfidenceLevel: "P2",
      outcome: "verified",
      checkedAt,
      evidenceCategory: p.evidenceDocumentType,
      requiresManualReview: p.additionalChecksRequired,
      verifiableCredential: buildMockVerifiableCredential({
        sub,
        firstName: p.firstName,
        lastName: p.lastName,
        documentType: p.evidenceDocumentType,
        checkedAt,
        provingMethod: "id_check_app",
        flagged: p.additionalChecksRequired,
      }),
      returnCodes,
      signedInEmail: p.email,
      provingMethod: "id_check_app",
      sessionClearedAt: checkedAt,
    };
  }
  if (p.verificationStatus === "in_person_pending") {
    return {
      id,
      participantId: p.id,
      provider: "GOV.UK One Login (simulated)",
      providerSubjectReference: sub,
      requestedConfidenceLevel: "P2",
      returnedConfidenceLevel: null,
      outcome: "post_office_selected",
      checkedAt,
      evidenceCategory: null,
      requiresManualReview: false,
      verifiableCredential: null,
      returnCodes: [],
      signedInEmail: p.email,
      provingMethod: "post_office",
      sessionClearedAt: checkedAt,
    };
  }
  if (p.verificationOutcome === "additional_verification_needed") {
    return {
      id,
      participantId: p.id,
      provider: "GOV.UK One Login (simulated)",
      providerSubjectReference: sub,
      requestedConfidenceLevel: "P2",
      returnedConfidenceLevel: "P0",
      outcome: "additional_verification_needed",
      checkedAt,
      evidenceCategory: null,
      requiresManualReview: true,
      verifiableCredential: null,
      returnCodes: [{ code: "D", description: "Identity could not be verified to P2 – additional checks required" }],
      signedInEmail: p.email,
      provingMethod: null,
      sessionClearedAt: checkedAt,
    };
  }
  if (p.verificationOutcome === "unsuccessful") {
    return {
      id,
      participantId: p.id,
      provider: "GOV.UK One Login (simulated)",
      providerSubjectReference: sub,
      requestedConfidenceLevel: "P2",
      returnedConfidenceLevel: "P0",
      outcome: "unsuccessful",
      checkedAt,
      evidenceCategory: null,
      requiresManualReview: false,
      verifiableCredential: null,
      returnCodes: [{ code: "Z", description: "Identity verification unsuccessful – contra-indicator or check failure" }],
      signedInEmail: p.email,
      provingMethod: null,
      sessionClearedAt: checkedAt,
    };
  }
  if (p.verificationOutcome === "incomplete") {
    return {
      id,
      participantId: p.id,
      provider: "GOV.UK One Login (simulated)",
      providerSubjectReference: sub,
      requestedConfidenceLevel: "P2",
      returnedConfidenceLevel: null,
      outcome: "incomplete",
      checkedAt,
      evidenceCategory: null,
      requiresManualReview: false,
      verifiableCredential: null,
      returnCodes: [],
      signedInEmail: p.email,
      provingMethod: null,
      sessionClearedAt: checkedAt,
    };
  }
  return null;
}

export class MockOneLoginProvider implements IdentityVerificationProvider {
  readonly name = "GOV.UK One Login (simulated)";

  async verify(req: VerificationRequest, sim: MockSimulation): Promise<VerificationResult> {
    const checkedAt = new Date().toISOString();
    switch (sim.outcome) {
      case "success": {
        const sub = mockSubject();
        const provingMethod = sim.provingMethod ?? "id_check_app";
        const evidenceCategory = sim.documentType === "not_provided" ? null : sim.documentType;
        const returnCodes: OneLoginReturnCode[] = sim.flagForAssuranceReview
          ? [{ code: "T", description: "Additional assurance review indicated by identity check" }]
          : [];
        return {
          authenticated: true,
          identityVerified: true,
          outcome: "verified",
          providerSubjectReference: sub,
          returnedConfidenceLevel: "P2",
          evidenceCategory,
          requiresManualReview: sim.flagForAssuranceReview,
          verifiableCredential: buildMockVerifiableCredential({
            sub,
            firstName: req.firstName ?? "",
            lastName: req.lastName ?? "",
            documentType: evidenceCategory,
            checkedAt,
            provingMethod,
            flagged: sim.flagForAssuranceReview,
          }),
          returnCodes,
          provingMethod,
          sessionClearedAt: checkedAt,
        };
      }
      case "post_office":
        // User signed in and was routed to in-person verification at a Post Office (16-day window).
        return {
          authenticated: true,
          identityVerified: false,
          outcome: "post_office_selected",
          providerSubjectReference: mockSubject(),
          returnedConfidenceLevel: null,
          evidenceCategory: null,
          requiresManualReview: false,
          verifiableCredential: null,
          returnCodes: [],
          provingMethod: "post_office",
          sessionClearedAt: checkedAt,
        };
      case "incomplete":
        // Signed in, but the identity part was not finished.
        return {
          authenticated: true,
          identityVerified: false,
          outcome: "incomplete",
          providerSubjectReference: mockSubject(),
          returnedConfidenceLevel: null,
          evidenceCategory: null,
          requiresManualReview: false,
          verifiableCredential: null,
          returnCodes: [],
          provingMethod: null,
          sessionClearedAt: checkedAt,
        };
      case "unsuccessful":
        return {
          authenticated: true,
          identityVerified: false,
          outcome: "unsuccessful",
          providerSubjectReference: mockSubject(),
          returnedConfidenceLevel: "P0",
          evidenceCategory: null,
          requiresManualReview: false,
          verifiableCredential: null,
          returnCodes: [{ code: "Z", description: "Identity verification unsuccessful – contra-indicator or check failure" }],
          provingMethod: null,
          sessionClearedAt: checkedAt,
        };
      case "declined":
        return {
          authenticated: false,
          identityVerified: false,
          outcome: "declined",
          providerSubjectReference: null,
          returnedConfidenceLevel: null,
          evidenceCategory: null,
          requiresManualReview: false,
          verifiableCredential: null,
          returnCodes: [],
          provingMethod: null,
          sessionClearedAt: null,
        };
      case "additional_needed":
        return {
          authenticated: true,
          identityVerified: false,
          outcome: "additional_verification_needed",
          providerSubjectReference: mockSubject(),
          returnedConfidenceLevel: "P0",
          evidenceCategory: null,
          requiresManualReview: true,
          verifiableCredential: null,
          returnCodes: [{ code: "D", description: "Identity could not be verified to P2 – additional checks required" }],
          provingMethod: null,
          sessionClearedAt: checkedAt,
        };
    }
  }
}

export const identityProvider: IdentityVerificationProvider = new MockOneLoginProvider();
