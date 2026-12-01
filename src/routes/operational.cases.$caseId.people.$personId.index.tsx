import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { BackLink, Main, NotificationBanner, OperationalStatusTag, SummaryList, useFlash, WarningText } from "@/components/govuk";
import { CredentialInspector } from "@/components/CredentialInspector";
import { chooseAlternativeRoute, setFlash } from "@/domain/actions";
import {
  displayName,
  displayRoles,
  DOCUMENT_LABELS,
  formatDate,
  formatDateTime,
  isRequired,
  OUTCOME_LABELS,
  ROUTE_LABELS,
} from "@/domain/logic";
import { getCaseById, getCaseInvitations, getCaseParticipants, usePrototype } from "@/domain/store";
import { pageHead } from "@/lib/meta";

export const Route = createFileRoute("/operational/cases/$caseId/people/$personId/")({
  head: () => pageHead("Identity-check request details", "Operational details for an individual identity-check request."),
  component: OperationalPersonDetail,
});

const REQUIRED_LABELS = { yes: "Yes", no: "No", not_sure: "Not sure – treated as needed" };
const INVITE_LABELS = { sent: "Sent", opened: "Opened", completed: "Completed", cancelled: "Cancelled" };

function OperationalPersonDetail() {
  const { caseId, personId } = Route.useParams();
  const s = usePrototype();
  const clear = useCallback(() => setFlash(null), []);
  const flash = useFlash(s.flash, clear);
  const c = getCaseById(s, caseId);
  const p = c ? getCaseParticipants(s, c.id).find((x) => x.id === personId) : undefined;
  if (!c || !p) return <Navigate to="/operational/cases/$caseId" params={{ caseId }} />;

  const invitation = [...getCaseInvitations(s, c.id)].reverse().find((i) => i.participantId === p.id && !i.selfService && i.status !== "cancelled");
  const latestCheck = [...s.identityChecks].reverse().find((chk) => chk.participantId === p.id);
  const required = isRequired(p);
  const verified = p.verificationStatus === "verified";
  const onlineRoute = p.verificationRoute !== "existing";
  const change = (label: string, hash: string) => (
    <Link to="/operational/cases/$caseId/people/$personId/edit" params={{ caseId, personId }} hash={hash} className="govuk-link">
      Change<span className="govuk-visually-hidden"> {label}</span>
    </Link>
  );

  const rows = [
    { key: "Request ID", value: p.requestId },
    { key: "Name", value: displayName(p), action: change("name", "firstName") },
    { key: "Email address", value: p.email, action: change("email address", "email") },
    { key: "Role", value: displayRoles(p.roles), action: change("role", "roles") },
    { key: "Identity check needed", value: REQUIRED_LABELS[p.identityCheckRequired], action: change("whether a check is needed", "required") },
    { key: "Verification route", value: required ? ROUTE_LABELS[p.verificationRoute] : "No check needed", action: change("verification route", "route") },
    {
      key: "Invitation",
      value: invitation ? `${INVITE_LABELS[invitation.status]} – sent ${formatDateTime(invitation.sentAt)}` : "Not sent",
    },
    { key: "Status", value: <OperationalStatusTag participant={p} /> },
    { key: "Latest result", value: OUTCOME_LABELS[p.verificationOutcome] },
  ];
  if (p.verificationStatus === "in_person_pending" && p.inPersonDeadline) {
    rows.push({ key: "Post Office deadline", value: `${formatDate(p.inPersonDeadline)} (16-day window)` });
  }
  if (p.verifiedAt) rows.push({ key: "Date verified", value: formatDate(p.verifiedAt) });
  if (verified && p.evidenceDocumentType) rows.push({ key: "Evidence category", value: DOCUMENT_LABELS[p.evidenceDocumentType] });
  if (p.assuranceOutcome !== "not_assessed") {
    rows.push({
      key: "Further checks",
      value: p.additionalChecksRequired ? "Further assurance or review required" : "None indicated by simulated result",
    });
  }

  return (
    <Main back={<BackLink to="/operational/cases/$caseId" params={{ caseId }}>Back to {c.reference}</BackLink>}>
      {flash && (
        <NotificationBanner success>
          <p className="govuk-notification-banner__heading">{flash}</p>
        </NotificationBanner>
      )}
      <span className="govuk-caption-l">Reference {c.reference}</span>
      <h1 className="govuk-heading-l">Identity check for {p.firstName || p.lastName ? displayName(p) : p.email}</h1>

      {verified && (
        <div className="govuk-inset-text">
          Identity check completed on {formatDate(p.verifiedAt)}. Changing the person's name or email address will
          require a new identity check.
        </div>
      )}
      {p.verificationStatus === "in_person_pending" && (
        <div className="govuk-inset-text">
          This person is completing their GOV.UK One Login identity check in person at a Post Office
          {p.inPersonDeadline ? ` (due by ${formatDate(p.inPersonDeadline)})` : ""}. They have 16 days to visit a
          participating branch with their photo ID, or the request can be switched to another identity verification route.
        </div>
      )}
      {p.additionalChecksRequired && (
        <WarningText>
          This result indicates that further checks or manual assurance may be needed before relying on it for the
          Assent application.
        </WarningText>
      )}

      <SummaryList rows={rows} />

      <CredentialInspector check={latestCheck} participant={p} />

      {required && !verified && onlineRoute && (
        <div className="govuk-button-group">
          <Link to="/operational/cases/$caseId/people/$personId/invite" params={{ caseId, personId }} className="govuk-button">
            {invitation ? "Resend invitation" : "Send invitation"}
          </Link>
          {invitation && (
            <Link to="/operational/cases/$caseId/people/$personId/invitation-preview" params={{ caseId, personId }} className="govuk-link">
              View simulated invitation
            </Link>
          )}
        </div>
      )}

      {required && !verified && onlineRoute && (
        <p className="govuk-body">
          <button
            type="button"
            className="govuk-button govuk-button--secondary"
            onClick={() => {
              chooseAlternativeRoute(p.id, "operational");
              setFlash("Marked as using another identity verification route");
            }}
          >
            Record as using another route
          </button>
        </p>
      )}

      <h2 className="govuk-heading-m">Other actions</h2>
      <ul className="govuk-list">
        <li>
          <Link to="/operational/cases/$caseId/people/$personId/remove" params={{ caseId, personId }} className="govuk-link">
            Remove request from this case
          </Link>
        </li>
        <li>
          <Link to="/operational/cases/$caseId" params={{ caseId }} className="govuk-link">
            Return to {c.reference}
          </Link>
        </li>
      </ul>
    </Main>
  );
}