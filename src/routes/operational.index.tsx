import { createFileRoute, Link } from "@tanstack/react-router";
import { Main } from "@/components/govuk";
import { pageHead } from "@/lib/meta";

export const Route = createFileRoute("/operational/")({
  head: () =>
    pageHead(
      "Assent identity verification – Operational",
      "Manage and check identity verification requests associated with Assent applications.",
    ),
  component: OperationalHome,
});

function OperationalHome() {
  return (
    <Main>
      <span className="govuk-caption-l">HM Land Registry operational view (simulated)</span>
      <h1 className="govuk-heading-xl">Assent identity verification</h1>
      <p className="govuk-body">Manage and check identity verification requests associated with Assent applications.</p>

      <hr className="govuk-section-break govuk-section-break--m govuk-section-break--visible" />

      <h2 className="govuk-heading-m">Start a full identity-check case</h2>
      <p className="govuk-body">Add the people involved in an Assent application and manage their identity checks.</p>
      <Link to="/operational/start" className="govuk-button">
        Start a case
      </Link>

      <hr className="govuk-section-break govuk-section-break--m govuk-section-break--visible" />

      <h2 className="govuk-heading-m">Check identity verification progress</h2>
      <p className="govuk-body">Find a case using its application reference and review the progress of identity checks.</p>
      <Link to="/operational/find" className="govuk-button govuk-button--secondary">
        Find a case
      </Link>

      <hr className="govuk-section-break govuk-section-break--m govuk-section-break--visible" />

      <h2 className="govuk-heading-m">Send a quick identity-check request</h2>
      <p className="govuk-body">Send someone a request to verify their identity using an application reference and email address.</p>
      <Link to="/operational/quick-request" className="govuk-button govuk-button--secondary">
        Send a request
      </Link>
    </Main>
  );
}