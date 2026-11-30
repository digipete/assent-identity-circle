import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Details, Main, SummaryList } from "@/components/govuk";
import { completeMockVerification, markInvitationOpened } from "@/domain/actions";
import { formatDate, fullName, rolesText } from "@/domain/logic";
import { getCaseById, usePrototype } from "@/domain/store";
import { pageHead } from "@/lib/meta";
import { InvalidInvitation } from "@/components/InvalidInvitation";

export const Route = createFileRoute("/invite/$token/")({
  head: () => pageHead("You've been invited to prove your identity", "Prove your identity for a property transfer using GOV.UK One Login."),
  component: InviteLanding,
});

function InviteLanding() {
  const { token } = Route.useParams();
  const s = usePrototype();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const inv = s.invitations.find((i) => i.token === token && i.status !== "cancelled");
  useEffect(() => {
    if (inv) markInvitationOpened(token);
  }, [token, inv?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const p = inv && s.participants.find((x) => x.id === inv.participantId);
  const c = inv ? getCaseById(s, inv.caseId) : null;
  if (!inv || !p || !c) return <InvalidInvitation />;
  const coordinator = s.participants.find((x) => x.id === c.coordinatorParticipantId);
  const isOperational = c.createdBy === "operational";
  const name = fullName(p);
  const rows = [
    { key: c.referenceType === "application_reference" ? "Application reference" : "Property transfer reference", value: c.reference },
    { key: "Invited by", value: isOperational ? "HM Land Registry" : coordinator ? fullName(coordinator) : "The person managing this property transfer" },
  ];
  if (name) rows.push({ key: "Your name", value: name });
  if (p.roles.length > 0) rows.push({ key: "Your recorded role", value: rolesText(p.roles) });

  if (p.verificationStatus === "verified")
    return (
      <Main>
        <h1 className="govuk-heading-l">You've already proved your identity</h1>
        <p className="govuk-body">You do not need to do anything else for this property transfer.</p>
      </Main>
    );

  if (p.verificationStatus === "in_person_pending") {
    const postOfficeRows = [
      ...rows,
      ...(p.inPersonDeadline ? [{ key: "Complete Post Office visit by", value: formatDate(p.inPersonDeadline) }] : []),
    ];
    return (
      <Main>
        <h1 className="govuk-heading-l">Finish proving your identity at a Post Office</h1>
        <p className="govuk-body">
          You chose to finish your GOV.UK One Login identity check in person at a participating Post Office branch.
        </p>
        <p className="govuk-body">
          Take your photo ID and your GOV.UK One Login customer letter to the Post Office before the deadline. You have
          up to 16 days to complete your visit.
        </p>
        <SummaryList rows={postOfficeRows} />
        <p className="govuk-body">
          If you cannot get to a Post Office in time, you can prove your identity another way instead.
        </p>
        <div className="govuk-button-group">
          <Link to="/invite/$token/outcome" params={{ token }} search={{ alt: "1" }} className="govuk-button govuk-button--secondary">
            Prove my identity another way
          </Link>
          <Link to="/invite/$token/one-login" params={{ token }} className="govuk-link">
            Return to GOV.UK One Login
          </Link>
        </div>
        <div className="app-simulation govuk-!-margin-top-6">
          <p className="govuk-body govuk-!-font-weight-bold govuk-!-margin-bottom-1">Researcher controls – Post Office outcome</p>
          <p className="govuk-body govuk-!-margin-bottom-3">
            Simulate what happens after the participant visits (or misses) the Post Office.
          </p>
          <div className="govuk-button-group govuk-!-margin-bottom-0">
            <button
              type="button"
              className="govuk-button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await completeMockVerification(token, { outcome: "success", documentType: "passport", flagForAssuranceReview: false });
                navigate({ to: "/invite/$token/outcome", params: { token }, search: { alt: undefined } });
              }}
            >
              Simulate Post Office check verified
            </button>
            <button
              type="button"
              className="govuk-button govuk-button--secondary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await completeMockVerification(token, { outcome: "incomplete", documentType: "not_provided", flagForAssuranceReview: false });
                navigate({ to: "/invite/$token/outcome", params: { token }, search: { alt: undefined } });
              }}
            >
              Simulate 16-day window expired
            </button>
          </div>
        </div>
      </Main>
    );
  }

  return (
    <Main>
      <h1 className="govuk-heading-l">You've been invited to prove your identity</h1>
      <p className="govuk-body">
        {isOperational
          ? "HM Land Registry has asked you to prove your identity for an Assent property transfer application."
          : "Someone has added you as a person involved in a property transfer."}
      </p>
      <p className="govuk-body">You need to prove your identity before the identity-check stage can be completed.</p>
      <SummaryList rows={rows} />
      <h2 className="govuk-heading-m">What happens next</h2>
      <p className="govuk-body">
        You'll sign in or create a GOV.UK One Login and prove your identity, usually with photo ID such as a passport or
        driving licence. Only you can do this – nobody else can prove your identity for you.
      </p>
      <h2 className="govuk-heading-m">How your information will be used</h2>
      <p className="govuk-body">
        HM Land Registry will receive confirmation that you have proved your identity and the date you did it. The person
        who invited you will only see that your check is complete. They will not see your identity documents.
      </p>
      <div className="govuk-inset-text">You do not need to pay anything. This does not transfer the property or approve an application.</div>
      <Details summary="If you do not recognise this invitation">
        <p className="govuk-body">Do not continue. Contact HM Land Registry customer support and quote the reference above.</p>
      </Details>
      <button type="button" className="govuk-button" onClick={() => navigate({ to: "/invite/$token/one-login", params: { token } })}>
        Continue to GOV.UK One Login
      </button>
      <p className="govuk-body">
        <Link to="/invite/$token/outcome" params={{ token }} search={{ alt: "1" }} className="govuk-link">
          I want to prove my identity another way
        </Link>
      </p>
    </Main>
  );
}
