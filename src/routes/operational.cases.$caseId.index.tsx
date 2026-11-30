import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { BackLink, Main, NotificationBanner, OperationalStatusTag, SummaryList, useFlash, type SummaryRow } from "@/components/govuk";
import { setFlash } from "@/domain/actions";
import {
  computeProgress,
  describeCaseEvent,
  displayName,
  displayRoles,
  formatDate,
  formatDateTime,
  INITIATION_ROUTE_LABELS,
  isCaseStatusEvent,
  isRequired,
  REFERENCE_TYPE_LABELS,
  ROUTE_LABELS,
} from "@/domain/logic";
import { getCaseById, getCaseEvents, getCaseParticipants, usePrototype } from "@/domain/store";
import type { Participant } from "@/domain/types";
import { pageHead } from "@/lib/meta";

export const Route = createFileRoute("/operational/cases/$caseId/")({
  head: () => pageHead("Identity checks for case", "Operational view of identity verification progress and activity history."),
  component: OperationalCasePage,
});

function routeLabel(p: Participant) {
  return isRequired(p) ? ROUTE_LABELS[p.verificationRoute] : "No check needed";
}

function canInvite(p: Participant) {
  return isRequired(p) && p.verificationRoute !== "existing" && p.verificationStatus !== "verified";
}

function OperationalCasePage() {
  const { caseId } = Route.useParams();
  const s = usePrototype();
  const clear = useCallback(() => setFlash(null), []);
  const flash = useFlash(s.flash, clear);
  const c = getCaseById(s, caseId);
  if (!c) return <Navigate to="/operational/find" />;

  const participants = getCaseParticipants(s, c.id);
  const events = getCaseEvents(s, c.id).filter(isCaseStatusEvent);
  const progress = computeProgress(participants);

  const summaryRows: SummaryRow[] = [
    { key: REFERENCE_TYPE_LABELS[c.referenceType], value: c.reference },
    { key: "Case initiation route", value: INITIATION_ROUTE_LABELS[c.initiationRoute] },
    { key: "Identity-check requests", value: String(progress.required) },
    { key: "Completed", value: String(progress.verified) },
    { key: "Outstanding", value: String(progress.outstanding) },
    { key: "Requiring further action", value: String(progress.requiringFurtherAction) },
    { key: "Most recent activity", value: formatDateTime(c.updatedAt) },
  ];
  if (c.propertyAddress) {
    const a = c.propertyAddress;
    summaryRows.push({
      key: "Property",
      value: (
        <>
          {[a.line1, a.line2, a.town, a.postcode].filter(Boolean).join(", ")}
          {c.titleNumber && (
            <>
              <br />
              Title number {c.titleNumber}
            </>
          )}
        </>
      ),
    });
  }
  if (c.deceasedOwnerName) {
    summaryRows.push({ key: "Deceased property owner", value: c.deceasedOwnerName });
  }

  return (
    <Main wide back={<BackLink to="/operational">Back to operational home</BackLink>}>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
          {flash && (
            <NotificationBanner success>
              <p className="govuk-notification-banner__heading">{flash}</p>
            </NotificationBanner>
          )}
          {progress.allRequestedComplete && (
            <NotificationBanner title="Important">
              <h3 className="govuk-notification-banner__heading">All requested identity checks are complete</h3>
              <p className="govuk-body">
                Completing GOV.UK One Login checks does not automatically satisfy HM Land Registry identity-evidence
                requirements.
              </p>
              {progress.furtherAssurance > 0 && (
                <p className="govuk-body">
                  {progress.furtherAssurance === 1 ? "1 request" : `${progress.furtherAssurance} requests`} flagged for
                  further assurance.
                </p>
              )}
            </NotificationBanner>
          )}
          <span className="govuk-caption-l">{INITIATION_ROUTE_LABELS[c.initiationRoute]}</span>
          <h1 className="govuk-heading-l">Identity checks for {c.reference}</h1>
          {c.referenceType === "prototype_reference" && (
            <p className="govuk-body-s">
              This case uses a provisional prototype reference rather than an official HM Land Registry application
              reference.
            </p>
          )}
          <SummaryList rows={summaryRows} />
          {progress.inPersonPending > 0 && (
            <div className="govuk-inset-text">
              {progress.inPersonPending === 1 ? "1 person is" : `${progress.inPersonPending} people are`} completing
              their GOV.UK One Login identity check in person at a Post Office. Participants have 16 days to visit a
              participating branch before the check expires.
            </div>
          )}
        </div>
      </div>

      {participants.length === 0 ? (
        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <p className="govuk-body">No people or identity-check requests have been added to this case yet.</p>
            <div className="govuk-button-group">
              <Link to="/operational/cases/$caseId/people/add" params={{ caseId: c.id }} className="govuk-button">
                Add a person
              </Link>
              <Link to="/operational/quick-request" search={{ ref: c.reference }} className="govuk-button govuk-button--secondary">
                Send a quick identity request
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="app-desktop-only">
            <table className="govuk-table">
              <caption className="govuk-table__caption govuk-table__caption--m">Identity-check requests</caption>
              <thead className="govuk-table__head">
                <tr className="govuk-table__row">
                  <th scope="col" className="govuk-table__header">Name</th>
                  <th scope="col" className="govuk-table__header">Email</th>
                  <th scope="col" className="govuk-table__header">Role</th>
                  <th scope="col" className="govuk-table__header">Verification route</th>
                  <th scope="col" className="govuk-table__header">Status</th>
                  <th scope="col" className="govuk-table__header">Date verified</th>
                  <th scope="col" className="govuk-table__header"><span className="govuk-visually-hidden">Actions</span></th>
                </tr>
              </thead>
              <tbody className="govuk-table__body">
                {participants.map((p) => (
                  <tr className="govuk-table__row" key={p.id}>
                    <th scope="row" className="govuk-table__header">{displayName(p)}</th>
                    <td className="govuk-table__cell">{p.email}</td>
                    <td className="govuk-table__cell">{displayRoles(p.roles)}</td>
                    <td className="govuk-table__cell">{routeLabel(p)}</td>
                    <td className="govuk-table__cell">
                      <OperationalStatusTag participant={p} />
                      {p.verificationStatus === "in_person_pending" && p.inPersonDeadline && (
                        <span className="govuk-body-s govuk-!-display-block govuk-!-margin-top-1 govuk-!-margin-bottom-0">
                          Due by {formatDate(p.inPersonDeadline)}
                        </span>
                      )}
                      {p.additionalChecksRequired && (
                        <span className="govuk-body-s govuk-!-display-block govuk-!-margin-top-1 govuk-!-margin-bottom-0">
                          Further review required
                        </span>
                      )}
                    </td>
                    <td className="govuk-table__cell">{p.verifiedAt ? formatDate(p.verifiedAt) : "Not yet"}</td>
                    <td className="govuk-table__cell">
                      <RowActions caseId={c.id} p={p} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="app-mobile-only">
            {participants.map((p) => (
              <div className="govuk-summary-card" key={p.id}>
                <div className="govuk-summary-card__title-wrapper">
                  <h2 className="govuk-summary-card__title">{displayName(p)}</h2>
                  <ul className="govuk-summary-card__actions">
                    <li className="govuk-summary-card__action">
                      <Link to="/operational/cases/$caseId/people/$personId" params={{ caseId: c.id, personId: p.id }} className="govuk-link">
                        View
                      </Link>
                    </li>
                  </ul>
                </div>
                <div className="govuk-summary-card__content">
                  <SummaryList
                    rows={[
                      { key: "Email", value: p.email },
                      { key: "Role", value: displayRoles(p.roles) },
                      { key: "Verification route", value: routeLabel(p) },
                      {
                        key: "Status",
                        value: (
                          <>
                            <OperationalStatusTag participant={p} />
                            {p.verificationStatus === "in_person_pending" && p.inPersonDeadline && (
                              <span className="govuk-body-s govuk-!-display-block govuk-!-margin-top-1 govuk-!-margin-bottom-0">
                                Due by {formatDate(p.inPersonDeadline)}
                              </span>
                            )}
                          </>
                        ),
                      },
                      { key: "Date verified", value: p.verifiedAt ? formatDate(p.verifiedAt) : "Not yet" },
                    ]}
                  />
                  <RowActions caseId={c.id} p={p} />
                </div>
              </div>
            ))}
          </div>

          <div className="govuk-button-group">
            <Link to="/operational/cases/$caseId/people/add" params={{ caseId: c.id }} className="govuk-button govuk-button--secondary">
              Add a person
            </Link>
            <Link to="/operational/quick-request" search={{ ref: c.reference }} className="govuk-button govuk-button--secondary">
              Send a quick request
            </Link>
            <Link to="/operational/cases/$caseId/summary" params={{ caseId: c.id }} className="govuk-link">
              View printable summary
            </Link>
          </div>
        </>
      )}

      <div className="govuk-grid-row govuk-!-margin-top-6">
        <div className="govuk-grid-column-two-thirds">
          <h2 className="govuk-heading-m">Activity history</h2>
          {events.length === 0 ? (
            <p className="govuk-body">No status changes have been recorded for this case yet.</p>
          ) : (
            <table className="govuk-table">
              <thead className="govuk-table__head">
                <tr className="govuk-table__row">
                  <th scope="col" className="govuk-table__header">Date and time</th>
                  <th scope="col" className="govuk-table__header">Event</th>
                </tr>
              </thead>
              <tbody className="govuk-table__body">
                {[...events].reverse().slice(0, 30).map((ev) => (
                  <tr className="govuk-table__row" key={ev.id}>
                    <td className="govuk-table__cell govuk-body-s">{formatDateTime(ev.timestamp)}</td>
                    <td className="govuk-table__cell">{describeCaseEvent(ev, participants)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </Main>
  );
}

function RowActions({ caseId, p }: { caseId: string; p: Participant }) {
  const invited = p.verificationStatus !== "not_started" && p.verificationStatus !== "request_created";
  return (
    <ul className="govuk-list govuk-!-margin-bottom-0">
      <li>
        <Link to="/operational/cases/$caseId/people/$personId" params={{ caseId, personId: p.id }} className="govuk-link">
          View<span className="govuk-visually-hidden"> {displayName(p)}</span>
        </Link>
      </li>
      {canInvite(p) && (
        <li>
          <Link to="/operational/cases/$caseId/people/$personId/invite" params={{ caseId, personId: p.id }} className="govuk-link">
            {invited ? "Resend invitation" : "Send invitation"}
            <span className="govuk-visually-hidden"> to {p.email}</span>
          </Link>
        </li>
      )}
    </ul>
  );
}