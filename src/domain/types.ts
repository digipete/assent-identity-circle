// Prototype data model. Transaction, participants, invitations, identity checks
// and activity events are kept separate so a real service could replace storage.

export type Role =
  | "executor"
  | "administrator"
  | "beneficiary"
  | "attorney"
  | "submitter"
  | "other";

export type CheckRequired = "yes" | "no" | "not_sure";

export type VerificationRoute = "one_login" | "existing" | "undecided";

export type VerificationStatus =
  | "not_started"
  | "request_created"
  | "invitation_sent"
  | "in_progress"
  | "in_person_pending"
  | "verified"
  | "needs_attention"
  | "unable_to_verify"
  | "another_route";

export type VerificationOutcome =
  | "none"
  | "verified"
  | "incomplete"
  | "post_office_selected"
  | "unsuccessful"
  | "declined"
  | "additional_verification_needed";

export type DocumentType = "passport" | "driving_licence" | "other" | "not_provided";

export type AssuranceOutcome = "not_assessed" | "meets_prototype_threshold" | "further_assurance_needed";

export type ReferenceType = "application_reference" | "prototype_reference";

export type InitiationRoute = "operational_full" | "citizen_full" | "operational_quick";

export interface PropertyAddress {
  line1: string;
  line2: string;
  town: string;
  postcode: string;
}

export interface AssentIdentityCase {
  id: string;
  reference: string;
  externalReference: string | null;
  referenceType: ReferenceType;
  initiationRoute: InitiationRoute;
  createdBy: "citizen" | "operational";
  propertyAddress: PropertyAddress | null;
  titleNumber: string;
  deceasedOwnerName: string;
  coordinatorRole: Role | null;
  coordinatorParticipantId: string | null;
  createdAt: string;
  updatedAt: string;
  status: "open" | "checks_complete";
}

export interface Participant {
  id: string;
  requestId: string;
  caseId: string;
  initiatedVia: "full" | "quick";
  firstName: string;
  lastName: string;
  email: string;
  roles: Role[];
  isCoordinator: boolean;
  identityCheckRequired: CheckRequired;
  verificationRoute: VerificationRoute;
  verificationStatus: VerificationStatus;
  verificationOutcome: VerificationOutcome;
  verifiedAt: string | null;
  inPersonDeadline: string | null;
  evidenceDocumentType: DocumentType | null;
  assuranceOutcome: AssuranceOutcome;
  additionalChecksRequired: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Invitation {
  id: string;
  caseId: string;
  participantId: string;
  token: string;
  status: "sent" | "opened" | "completed" | "cancelled";
  selfService: boolean;
  sentAt: string;
  openedAt: string | null;
  completedAt: string | null;
}

export interface OneLoginNamePart {
  type: "GivenName" | "FamilyName";
  value: string;
}

export interface OneLoginAddress {
  uprn: number;
  buildingNumber: string;
  streetName: string;
  addressLocality: string;
  postalCode: string;
  addressCountry: string;
  validFrom: string;
}

export interface OneLoginEvidence {
  type: "IdentityCheck";
  strengthScore: number;
  validityScore: number;
  verificationScore: number;
  activityHistoryScore: number;
  checkDetails: Array<{ checkMethod: string; identityCheckPolicy?: string }>;
  ci?: string[];
}

export interface OneLoginVerifiableCredential {
  sub: string;
  vot: "P0" | "P2";
  vtm: string;
  iat: number;
  iss: string;
  vc: {
    type: ["VerifiableCredential", "IdentityCheckCredential"];
    credentialSubject: {
      name: Array<{ nameParts: OneLoginNamePart[] }>;
      birthDate: Array<{ value: string }>;
    };
    evidence: OneLoginEvidence[];
  };
  address: OneLoginAddress[];
}

export interface OneLoginReturnCode {
  code: string;
  description: string;
}

export type OneLoginProvingMethod = "id_check_app" | "post_office";

export interface IdentityCheck {
  id: string;
  participantId: string;
  provider: string;
  providerSubjectReference: string | null;
  requestedConfidenceLevel: string;
  returnedConfidenceLevel: string | null;
  outcome: VerificationOutcome;
  checkedAt: string;
  evidenceCategory: DocumentType | null;
  requiresManualReview: boolean;
  verifiableCredential?: OneLoginVerifiableCredential | null;
  returnCodes?: OneLoginReturnCode[];
  signedInEmail?: string | null;
  provingMethod?: OneLoginProvingMethod | null;
  sessionClearedAt?: string | null;
}

export type EventType =
  | "start_page_viewed"
  | "service_started"
  | "entry_role_selected"
  | "transaction_details_submitted"
  | "operational_case_created"
  | "reference_lookup_searched"
  | "case_opened_by_reference"
  | "quick_request_created"
  | "person_added"
  | "person_edited"
  | "person_removed"
  | "verification_route_chosen"
  | "invitation_sent"
  | "invitation_opened"
  | "invitation_resent"
  | "identity_verification_started"
  | "identity_verification_completed"
  | "identity_verification_failed"
  | "post_office_verification_selected"
  | "alternative_route_selected"
  | "returned_to_coordinator_view"
  | "summary_viewed"
  | "scenario_loaded"
  | "journey_mode_changed";

export interface ActivityEvent {
  id: string;
  caseId: string | null;
  participantId: string | null;
  eventType: EventType;
  timestamp: string;
  metadata: Record<string, string | number | boolean | null | string[]>;
}

export type JourneyMode = "A" | "B";

export interface PrototypeState {
  scenarioId: string;
  journeyMode: JourneyMode;
  cases: AssentIdentityCase[];
  activeCaseId: string | null;
  participants: Participant[];
  invitations: Invitation[];
  identityChecks: IdentityCheck[];
  events: ActivityEvent[];
  flash: string | null;
}
