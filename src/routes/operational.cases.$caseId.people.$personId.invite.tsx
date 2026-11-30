import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { BackLink, Main, SummaryList } from "@/components/govuk";
import { sendInvitation, setFlash } from "@/domain/actions";
import { displayName, displayRoles } from "@/domain/logic";
import { getCaseById, getCaseInvitations, getCaseParticipants, usePrototype } from "@/domain/store";
import { pageHead } from "@/lib/meta";

export const Route = createFileRoute("/operational/cases/$caseId/people/$personId/invite")({
  head: () => pageHead("Send identity-check invitation – Operational", "Confirm sending an identity-check invitation."),
  component: OperationalInvitePage,
});

function OperationalInvitePage() {
  const { caseId, personId } = Route.useParams();
  const s = usePrototype();
  const navigate = useNavigate();
  const c = getCaseById(s, caseId);
  const p = c ? getCaseParticipants(s, c.id).find((x) => x.id === personId) : undefined;
  if (!c || !p) return <Navigate to="/operational/cases/$caseId" params={{ caseId }} />;
  const resend = getCaseInvitations(s, c.id).some((i) => i.participantId === personId && !i.selfService && i.status !== "cancelled");
  const recipientLabel = p.firstName || p.lastName ? displayName(p) : p.email;

  return (
    <Main back={<BackLink to="/operational/cases/$caseId/people/$personId" params={{ caseId, personId }} />}>
      <h1 className="govuk-heading-l">{resend ? "Resend identity-check invitation" : "Send identity-check invitation"}</h1>
      <p className="govuk-body">
        You're about to invite {recipientLabel} to prove their identity for reference {c.reference}.
      </p>
      <SummaryList
        rows={[
          { key: "Application reference", value: c.reference },
          { key: "Name", value: displayName(p) },
          { key: "Email address", value: p.email },
          { key: "Role", value: displayRoles(p.roles) },
        ]}
      />
      {resend && <p className="govuk-body">Sending a new invitation will stop the previous link from working.</p>}
      <p className="govuk-body-s">This is a prototype. No real email will be sent.</p>
      <div className="govuk-button-group">
        <button
          type="button"
          className="govuk-button"
          onClick={() => {
            sendInvitation(personId);
            setFlash(`Invitation ${resend ? "resent" : "sent"} to ${p.email}`);
            navigate({ to: "/operational/cases/$caseId/people/$personId/invitation-preview", params: { caseId, personId } });
          }}
        >
          {resend ? "Resend invitation" : "Send invitation"}
        </button>
        <BackLink to="/operational/cases/$caseId/people/$personId" params={{ caseId, personId }}>
          Cancel
        </BackLink>
      </div>
    </Main>
  );
}