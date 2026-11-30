import { createFileRoute, Link } from "@tanstack/react-router";
import { Main } from "@/components/govuk";
import { track } from "@/domain/actions";
import { pageHead } from "@/lib/meta";

export const Route = createFileRoute("/")({
  head: () =>
    pageHead(
      "Check identities for an Assent application",
      "Choose how to enter the HM Land Registry Assent identity verification research prototype.",
    ),
  component: EntryPage,
});

function EntryPage() {
  return (
    <Main>
      <span className="govuk-caption-l">Research prototype</span>
      <h1 className="govuk-heading-xl">Assent identity verification</h1>
      <p className="govuk-body">
        Choose how you want to enter the prototype. Both routes share the same simulated prototype records in this
        browser.
      </p>

      <hr className="govuk-section-break govuk-section-break--m govuk-section-break--visible" />

      <h2 className="govuk-heading-m">Citizen</h2>
      <p className="govuk-body">
        Start or continue the citizen-facing service to set up an Assent identity-check record, invite the people
        involved and track their progress.
      </p>
      <Link
        to="/citizen"
        className="govuk-button"
        onClick={() => track("entry_role_selected", null, { role: "citizen" }, null)}
      >
        Continue as a citizen
      </Link>

      <hr className="govuk-section-break govuk-section-break--m govuk-section-break--visible" />

      <h2 className="govuk-heading-m">HM Land Registry operational user</h2>
      <p className="govuk-body">
        Enter the simulated internal operational view to start a full identity-check case, find identity checks by
        application reference, or send a quick identity-check request.
      </p>
      <div className="govuk-inset-text">
        Operational mode is simulated for user research. It does not represent real staff authentication or
        authorisation.
      </div>
      <Link
        to="/operational"
        className="govuk-button govuk-button--secondary"
        onClick={() => track("entry_role_selected", null, { role: "operational" }, null)}
      >
        Continue as an operational user
      </Link>

      <hr className="govuk-section-break govuk-section-break--m govuk-section-break--visible" />
      <p className="govuk-body">
        <Link to="/research" className="govuk-link">
          Open prototype research tools and scenarios
        </Link>
      </p>
    </Main>
  );
}
