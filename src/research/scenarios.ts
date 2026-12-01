import type {
  ActivityEvent,
  AssentIdentityCase,
  IdentityCheck,
  Invitation,
  Participant,
  PrototypeState,
} from "@/domain/types";
import { buildSeededIdentityCheck } from "@/identity/provider";
import { newCaseReference, newId, newInvitationToken, newRequestId } from "@/services/ids";

export interface ScenarioDefinition {
  id: string;
  name: string;
  description: string;
}

export const SCENARIOS: ScenarioDefinition[] = [
  { id: "blank", name: "Blank start", description: "No transfer set up. Start from the start page." },
  { id: "A", name: "Scenario A – Single participant", description: "One executor who is also the beneficiary. They have not yet proved their identity – use ‘Prove your identity’ on their page to complete it." },
  { id: "B", name: "Scenario B – Multiple parties", description: "Two executors and one beneficiary. One verified, one invited with no response, one not started." },
  { id: "C", name: "Scenario C – Mixed verification routes", description: "One verified with One Login, one using the existing route, one needing additional checks." },
  { id: "D", name: "Scenario D – Verification difficulty", description: "An invited person started One Login but could not finish. Open their invitation to choose another route." },
  { id: "E", name: "Scenario E – Duplicate roles", description: "One person is both executor and beneficiary and appears once with two roles." },
  { id: "F", name: "Scenario F – Assurance exception", description: "Everyone has verified, but one result needs further assurance before the application can rely on it." },
  { id: "G", name: "Scenario G – Multi-case operational & quick requests", description: "Three cases ready for reference lookup: quick request (HMLR-AS1-48219), operational full case (HMLR-AS1-31904), and a citizen case (ASN-7K4P-2M9Q)." },
  { id: "H", name: "Scenario H – Post Office in-person delay", description: "Two participants verified online and one executor routed to a Post Office with a 16-day window. Test whether the coordinator waits or switches them to form ID1." },
];

const daysAgo = (d: number, h = 0) => new Date(Date.now() - d * 86400000 - h * 3600000).toISOString();
const daysFromNow = (d: number) => new Date(Date.now() + d * 86400000).toISOString();

function makeCase(
  address: AssentIdentityCase["propertyAddress"],
  deceased: string,
  title: string,
  overrides: Partial<AssentIdentityCase> = {},
): AssentIdentityCase {
  const ref = overrides.reference ?? newCaseReference();
  return {
    id: newId(),
    reference: ref,
    externalReference: overrides.externalReference ?? null,
    referenceType: overrides.referenceType ?? "prototype_reference",
    initiationRoute: overrides.initiationRoute ?? "citizen_full",
    createdBy: overrides.createdBy ?? "citizen",
    propertyAddress: address,
    titleNumber: title,
    deceasedOwnerName: deceased,
    coordinatorRole: "executor",
    coordinatorParticipantId: null,
    createdAt: daysAgo(5),
    updatedAt: daysAgo(1),
    status: "open",
    ...overrides,
  };
}

function person(caseId: string, p: Partial<Participant> & Pick<Participant, "firstName" | "lastName" | "email" | "roles">): Participant {
  return {
    id: newId(),
    requestId: newRequestId(),
    caseId,
    initiatedVia: "full",
    isCoordinator: false,
    identityCheckRequired: "yes",
    verificationRoute: "one_login",
    verificationStatus: "not_started",
    verificationOutcome: "none",
    verifiedAt: null,
    inPersonDeadline: null,
    evidenceDocumentType: null,
    assuranceOutcome: "not_assessed",
    additionalChecksRequired: false,
    createdAt: daysAgo(5),
    updatedAt: daysAgo(1),
    ...p,
  };
}

function verified(doc: Participant["evidenceDocumentType"], at: string, further = false): Partial<Participant> {
  return {
    verificationStatus: "verified",
    verificationOutcome: "verified",
    verifiedAt: at,
    evidenceDocumentType: doc,
    assuranceOutcome: further ? "further_assurance_needed" : "meets_prototype_threshold",
    additionalChecksRequired: further,
  };
}

function invite(caseId: string, p: Participant, sentAt: string, status: Invitation["status"] = "sent", openedAt: string | null = null, completedAt: string | null = null): Invitation {
  return { id: newId(), caseId, participantId: p.id, token: newInvitationToken(), status, selfService: false, sentAt, openedAt, completedAt };
}

function seedChecks(participants: Participant[]): IdentityCheck[] {
  return participants
    .map((p) => buildSeededIdentityCheck(p, newId()))
    .filter((c): c is IdentityCheck => c !== null);
}

const ADDRESSES = {
  oak: { line1: "14 Oakfield Road", line2: "", town: "Harrogate", postcode: "HG1 4PL" },
  mill: { line1: "3 Mill Lane Cottages", line2: "Little Bramford", town: "Ipswich", postcode: "IP8 2QT" },
};

export function buildScenario(id: string, base: PrototypeState): PrototypeState {
  const keep = { events: base.events, journeyMode: base.journeyMode, flash: null };
  if (id === "blank") return { scenarioId: "blank", cases: [], activeCaseId: null, participants: [], invitations: [], identityChecks: [], ...keep };

  if (id === "G") {
    const quickCase = makeCase(null, "", "", {
      reference: "HMLR-AS1-48219",
      externalReference: "HMLR-AS1-48219",
      referenceType: "application_reference",
      initiationRoute: "operational_quick",
      createdBy: "operational",
      coordinatorRole: null,
      createdAt: daysAgo(2),
      updatedAt: daysAgo(0, 4),
    });
    const q1 = person(quickCase.id, {
      initiatedVia: "quick",
      firstName: "",
      lastName: "",
      email: "claire.bennett@example.com",
      roles: [],
      verificationStatus: "invitation_sent",
      createdAt: daysAgo(2),
      updatedAt: daysAgo(2),
    });
    const q2 = person(quickCase.id, {
      initiatedVia: "quick",
      firstName: "David",
      lastName: "Bennett",
      email: "david.bennett@example.com",
      roles: [],
      ...verified("passport", daysAgo(0, 4)),
      createdAt: daysAgo(2),
      updatedAt: daysAgo(0, 4),
    });

    const opCase = makeCase(ADDRESSES.oak, "Margaret Thompson", "NYK305718", {
      reference: "HMLR-AS1-31904",
      externalReference: "HMLR-AS1-31904",
      referenceType: "application_reference",
      initiationRoute: "operational_full",
      createdBy: "operational",
      coordinatorRole: null,
      createdAt: daysAgo(4),
      updatedAt: daysAgo(1),
    });
    const op1 = person(opCase.id, { firstName: "Sarah", lastName: "Thompson", email: "sarah.thompson@example.com", roles: ["executor"], ...verified("driving_licence", daysAgo(2)) });
    const op2 = person(opCase.id, { firstName: "James", lastName: "Mitchell", email: "james.mitchell@example.com", roles: ["executor"], verificationStatus: "invitation_sent" });
    const op3 = person(opCase.id, { firstName: "Aisha", lastName: "Khan", email: "aisha.khan@example.com", roles: ["beneficiary"], verificationStatus: "needs_attention", verificationOutcome: "additional_verification_needed", additionalChecksRequired: true, assuranceOutcome: "further_assurance_needed" });

    const citCase = makeCase(ADDRESSES.mill, "Edward Hughes", "SK482913", {
      reference: "ASN-7K4P-2M9Q",
      referenceType: "prototype_reference",
      initiationRoute: "citizen_full",
      createdBy: "citizen",
    });
    const c1 = person(citCase.id, { firstName: "Helen", lastName: "Hughes", email: "helen.hughes@example.com", roles: ["executor", "beneficiary"], isCoordinator: true, ...verified("passport", daysAgo(3)) });
    const c2 = person(citCase.id, { firstName: "Tom", lastName: "Hughes", email: "tom.hughes@example.com", roles: ["executor"], verificationRoute: "existing", verificationStatus: "another_route" });
    citCase.coordinatorParticipantId = c1.id;

    const seededEvents: ActivityEvent[] = [
      { id: newId(), caseId: quickCase.id, participantId: q1.id, eventType: "quick_request_created", timestamp: daysAgo(2), metadata: { scenarioId: "G", reference: quickCase.reference } },
      { id: newId(), caseId: quickCase.id, participantId: q2.id, eventType: "quick_request_created", timestamp: daysAgo(2), metadata: { scenarioId: "G", reference: quickCase.reference } },
      { id: newId(), caseId: quickCase.id, participantId: q2.id, eventType: "identity_verification_completed", timestamp: daysAgo(0, 4), metadata: { scenarioId: "G", reference: quickCase.reference } },
      { id: newId(), caseId: opCase.id, participantId: null, eventType: "operational_case_created", timestamp: daysAgo(4), metadata: { scenarioId: "G", reference: opCase.reference } },
      { id: newId(), caseId: opCase.id, participantId: op1.id, eventType: "identity_verification_completed", timestamp: daysAgo(2), metadata: { scenarioId: "G", reference: opCase.reference } },
      { id: newId(), caseId: opCase.id, participantId: op2.id, eventType: "invitation_sent", timestamp: daysAgo(2), metadata: { scenarioId: "G", reference: opCase.reference } },
      { id: newId(), caseId: opCase.id, participantId: op3.id, eventType: "identity_verification_failed", timestamp: daysAgo(1), metadata: { scenarioId: "G", reference: opCase.reference } },
    ];

    const gParticipants = [q1, q2, op1, op2, op3, c1, c2];
    return {
      ...keep,
      events: [...base.events, ...seededEvents],
      scenarioId: "G",
      cases: [quickCase, opCase, citCase],
      activeCaseId: citCase.id,
      participants: gParticipants,
      invitations: [
        invite(quickCase.id, q1, daysAgo(2)),
        invite(quickCase.id, q2, daysAgo(2), "completed", daysAgo(1), daysAgo(0, 4)),
        invite(opCase.id, op2, daysAgo(2)),
        invite(opCase.id, op3, daysAgo(3), "opened", daysAgo(1)),
      ],
      identityChecks: seedChecks(gParticipants),
    };
  }

  const c = makeCase(id === "E" ? ADDRESSES.mill : ADDRESSES.oak, id === "E" ? "Edward Hughes" : "Margaret Thompson", id === "E" ? "SK482913" : "NYK305718");
  const coordName = id === "E" ? { firstName: "Helen", lastName: "Hughes", email: "helen.hughes@example.com" } : { firstName: "Sarah", lastName: "Thompson", email: "sarah.thompson@example.com" };

  let participants: Participant[] = [];
  let invitations: Invitation[] = [];

  if (id === "A") {
    participants = [person(c.id, { ...coordName, roles: ["executor", "beneficiary"], isCoordinator: true })];
  }
  if (id === "B") {
    const sarah = person(c.id, { ...coordName, roles: ["executor"], isCoordinator: true, ...verified("passport", daysAgo(3)) });
    const james = person(c.id, { firstName: "James", lastName: "Mitchell", email: "james.mitchell@example.com", roles: ["executor"], verificationStatus: "invitation_sent" });
    const priya = person(c.id, { firstName: "Priya", lastName: "Shah", email: "priya.shah@example.com", roles: ["beneficiary"] });
    participants = [sarah, james, priya];
    invitations = [invite(c.id, james, daysAgo(2))];
  }
  if (id === "C") {
    const sarah = person(c.id, { ...coordName, roles: ["executor"], isCoordinator: true, ...verified("driving_licence", daysAgo(2)) });
    const robert = person(c.id, { firstName: "Robert", lastName: "Evans", email: "robert.evans@example.com", roles: ["executor"], verificationRoute: "existing", verificationStatus: "another_route" });
    const aisha = person(c.id, { firstName: "Aisha", lastName: "Khan", email: "aisha.khan@example.com", roles: ["beneficiary"], verificationStatus: "needs_attention", verificationOutcome: "additional_verification_needed", additionalChecksRequired: true, assuranceOutcome: "further_assurance_needed" });
    participants = [sarah, robert, aisha];
    invitations = [invite(c.id, aisha, daysAgo(3), "opened", daysAgo(2))];
  }
  if (id === "D") {
    const sarah = person(c.id, { ...coordName, roles: ["executor"], isCoordinator: true, ...verified("passport", daysAgo(4)) });
    const daniel = person(c.id, { firstName: "Daniel", lastName: "Price", email: "daniel.price@example.com", roles: ["beneficiary"], verificationStatus: "in_progress", verificationOutcome: "incomplete" });
    participants = [sarah, daniel];
    invitations = [invite(c.id, daniel, daysAgo(2), "opened", daysAgo(1))];
  }
  if (id === "E") {
    const helen = person(c.id, { ...coordName, roles: ["executor", "beneficiary"], isCoordinator: true });
    const tom = person(c.id, { firstName: "Tom", lastName: "Hughes", email: "tom.hughes@example.com", roles: ["executor"], verificationStatus: "invitation_sent" });
    participants = [helen, tom];
    invitations = [invite(c.id, tom, daysAgo(1))];
  }
  if (id === "F") {
    const sarah = person(c.id, { ...coordName, roles: ["executor"], isCoordinator: true, ...verified("passport", daysAgo(4)) });
    const james = person(c.id, { firstName: "James", lastName: "Mitchell", email: "james.mitchell@example.com", roles: ["executor"], ...verified("driving_licence", daysAgo(2)) });
    const priya = person(c.id, { firstName: "Priya", lastName: "Shah", email: "priya.shah@example.com", roles: ["beneficiary"], ...verified("other", daysAgo(1), true) });
    participants = [sarah, james, priya];
    invitations = [invite(c.id, james, daysAgo(3), "completed", daysAgo(3), daysAgo(2)), invite(c.id, priya, daysAgo(3), "completed", daysAgo(2), daysAgo(1))];
  }
  if (id === "H") {
    const sarah = person(c.id, { ...coordName, roles: ["executor"], isCoordinator: true, ...verified("passport", daysAgo(4)) });
    const james = person(c.id, {
      firstName: "James",
      lastName: "Mitchell",
      email: "james.mitchell@example.com",
      roles: ["executor"],
      verificationStatus: "in_person_pending",
      verificationOutcome: "post_office_selected",
      inPersonDeadline: daysFromNow(12),
      updatedAt: daysAgo(4),
    });
    const priya = person(c.id, { firstName: "Priya", lastName: "Shah", email: "priya.shah@example.com", roles: ["beneficiary"], ...verified("driving_licence", daysAgo(2)) });
    participants = [sarah, james, priya];
    invitations = [
      invite(c.id, james, daysAgo(5), "opened", daysAgo(4)),
      invite(c.id, priya, daysAgo(4), "completed", daysAgo(3), daysAgo(2)),
    ];
  }

  const coordinator = participants.find((p) => p.isCoordinator);
  const builtCase = { ...c, coordinatorParticipantId: coordinator?.id ?? null };
  return {
    ...keep,
    scenarioId: id,
    cases: [builtCase],
    activeCaseId: builtCase.id,
    participants,
    invitations,
    identityChecks: seedChecks(participants),
  };
}
