import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { BackLink, Main, OperationalStatusTag } from "@/components/govuk";
import { track } from "@/domain/actions";
import {
  computeProgress,
  displayName,
  displayRoles,
  formatDate,
  INITIATION_ROUTE_LABELS,
  isRequired,
  progressSentence,
  REFERENCE_TYPE_LABELS,
  ROUTE_LABELS,
} from "@/domain/logic";
import { getCaseById, getCaseParticipants, usePrototype } from "@/domain/store";
import { pageHead } from "@/lib/meta";

export const Route = createFileRoute("/operational/cases/$caseId/summary")({
  head: () => pageHead("Operational identity-check summary", "Printable summary of identity checks for an Assent case."),
  component: OperationalSummary,
});

function OperationalSummary() {
  const { caseId } = Route.useParams();
  const s = usePrototype();
  const c = getCaseById(s, caseId);
  useEffect(() => {
    if (c) track("summary_viewed", null, { view: "operational" }, c.id);
  }, [c?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!c) return <Navigate to="/operational/find" />;

  const participants = getCaseParticipants(s, c.id);
  const progress = computeProgress(participants);
  const a = c.propertyAddress;

  return (
    <Main wide back={<BackLink to="/operational/cases/$caseId" params={{ caseId: c.id }}>Back to case</BackLink>}>
      <h1 className="govuk-heading-l">Identity-check summary for {c.reference}</h1>
      <div className="govuk-inset-text">
        This is a prototype identity-check summary. It is not proof of ownership, a completed Assent application or an
        official HM Land Registry identity certificate.
      </div>
      <dl className="govuk-summary-list">
        <div className="govuk-summary-list__row govuk-summary-list__row--no-actions">
          <dt className="govuk-summary-list__key">{REFERENCE_TYPE_LABELS[c.referenceType]}</dt>
          <dd className="govuk-summary-list__value">{c.reference}</dd>
        </div>
        <div className="govuk-summary-list__row govuk-summary-list__row--no-actions">
          <dt className="govuk-summary-list__key">Case initiation route</dt>
          <dd className="govuk-summary-list__value">{INITIATION_ROUTE_LABELS[c.initiationRoute]}</dd>
        </div>
        {a && (
          <div className="govuk-summary-list__row govuk-summary-list__row--no-actions">
            <dt className="govuk-summary-list__key">Property</dt>
            <dd className="govuk-summary-list__value">
              {[a.line1, a.line2, a.town, a.postcode].filter(Boolean).join(", ")}
              {c.titleNumber && (
                <>
                  <br />
                  Title number {c.titleNumber}
                </>
              )}
            </dd>
          </div>
        )}
        <div className="govuk-summary-list__row govuk-summary-list__row--no-actions">
          <dt className="govuk-summary-list__key">Progress</dt>
          <dd className="govuk-summary-list__value">{progressSentence(progress)}</dd>
        </div>
      </dl>

      <table className="govuk-table">
        <caption className="govuk-table__caption govuk-table__caption--m">Identity-check requests</caption>
        <thead className="govuk-table__head">
          <tr className="govuk-table__row">
            <th scope="col" className="govuk-table__header">Name</th>
            <th scope="col" className="govuk-table__header">Email</th>
            <th scope="col" className="govuk-table__header">Role</th>
            <th scope="col" className="govuk-table__header">Route</th>
            <th scope="col" className="govuk-table__header">Status</th>
            <th scope="col" className="govuk-table__header">Date completed</th>
            <th scope="col" className="govuk-table__header">Further checks</th>
          </tr>
        </thead>
        <tbody className="govuk-table__body">
          {participants.map((p) => (
            <tr className="govuk-table__row" key={p.id}>
              <th scope="row" className="govuk-table__header">{displayName(p)}</th>
              <td className="govuk-table__cell">{p.email}</td>
              <td className="govuk-table__cell">{displayRoles(p.roles)}</td>
              <td className="govuk-table__cell">{isRequired(p) ? ROUTE_LABELS[p.verificationRoute] : "No check needed"}</td>
              <td className="govuk-table__cell"><OperationalStatusTag participant={p} /></td>
              <td className="govuk-table__cell">{p.verifiedAt ? formatDate(p.verifiedAt) : "Not completed"}</td>
              <td className="govuk-table__cell">
                {p.additionalChecksRequired
                  ? "Further assurance needed"
                  : p.verificationStatus === "in_person_pending"
                    ? p.inPersonDeadline
                      ? `Waiting for Post Office visit (by ${formatDate(p.inPersonDeadline)})`
                      : "Waiting for Post Office visit"
                    : p.verificationRoute === "existing" && isRequired(p)
                      ? "Paper evidence expected"
                      : "None indicated"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="govuk-button-group app-no-print">
        <button type="button" className="govuk-button" onClick={() => window.print()}>
          Print this summary
        </button>
        <Link to="/operational/cases/$caseId" params={{ caseId: c.id }} className="govuk-link">
          Return to case
        </Link>
      </div>
    </Main>
  );
}