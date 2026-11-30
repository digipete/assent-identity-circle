import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { BackLink, Main, NotificationBanner, useFlash } from "@/components/govuk";
import { setFlash } from "@/domain/actions";
import { formatDateTime, fullName, rolesText } from "@/domain/logic";
import { getCaseById, getCaseInvitations, getCaseParticipants, usePrototype } from "@/domain/store";
import { pageHead } from "@/lib/meta";

export const Route = createFileRoute("/operational/cases/$caseId/people/$personId/invitation-preview")({
  head: () => pageHead("Invitation preview – Operational", "Preview of the simulated identity-check invitation email."),
  component: OperationalInvitationPreview,
});

function OperationalInvitationPreview() {
  const { caseId, personId } = Route.useParams();
  const s = usePrototype();
  const clear = useCallback(() => setFlash(null), []);
  const flash = useFlash(s.flash, clear);
  const c = getCaseById(s, caseId);
  const p = c ? getCaseParticipants(s, c.id).find((x) => x.id === personId) : undefined;
  const inv = c ? [...getCaseInvitations(s, c.id)].reverse().find((i) => i.participantId === personId && !i.selfService && i.status !== "cancelled") : undefined;
  if (!c || !p) return <Navigate to="/operational/cases/$caseId" params={{ caseId }} />;
  if (!inv) return <Navigate to="/operational/cases/$caseId/people/$personId" params={{ caseId, personId }} />;
  const name = fullName(p);

  return (
    <Main back={<BackLink to="/operational/cases/$caseId/people/$personId" params={{ caseId, personId }} />}>
      {flash && (
        <NotificationBanner success>
          <p className="govuk-notification-banner__heading">{flash}</p>
        </NotificationBanner>
      )}
      <h1 className="govuk-heading-l">Invitation preview</h1>
      <p className="govuk-body">
        This is what {name || p.email} would receive. Sent {formatDateTime(inv.sentAt)}.
      </p>

      <div className="app-email-preview" aria-label="Simulated email">
        <p className="govuk-body-s govuk-!-margin-bottom-1">
          <strong>From:</strong> HM Land Registry – Assent identity verification
        </p>
        <p className="govuk-body-s govuk-!-margin-bottom-1">
          <strong>To:</strong> {p.email}
        </p>
        <p className="govuk-body-s">
          <strong>Subject:</strong> Prove your identity for a property transfer – reference {c.reference}
        </p>
        <hr className="govuk-section-break govuk-section-break--m govuk-section-break--visible" />
        <p className="govuk-body">{name ? `Dear ${name},` : "Hello,"}</p>
        <p className="govuk-body">
          HM Land Registry has requested an identity check for an Assent property transfer application
          {p.roles.length > 0 ? ` where your role is recorded as ${rolesText(p.roles).toLowerCase()}` : ""}.
        </p>
        <p className="govuk-body">
          You can prove your identity online using GOV.UK One Login. It usually takes about 10 minutes.
        </p>
        <p className="govuk-body">
          Application reference: <strong>{c.reference}</strong>
        </p>
        <p className="govuk-body">
          <Link to="/invite/$token" params={{ token: inv.token }} className="govuk-link">
            Prove your identity
          </Link>
        </p>
        <p className="govuk-body">
          You do not need to pay anything. Proving your identity does not authorise a payment or transfer the property.
        </p>
        <p className="govuk-body">
          If you do not recognise this invitation, do not click the link. Contact HM Land Registry customer support and
          quote the reference above.
        </p>
        <p className="govuk-body">HM Land Registry</p>
      </div>

      <p className="govuk-body">
        <Link to="/operational/cases/$caseId" params={{ caseId }} className="govuk-link">
          Return to {c.reference}
        </Link>
      </p>
    </Main>
  );
}