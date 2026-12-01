import { useState, type ReactNode } from "react";
import { SummaryList } from "@/components/govuk";
import { formatDate, formatDateTime } from "@/domain/logic";
import type { IdentityCheck, Participant } from "@/domain/types";

const RETURN_CODE_CLAIM = "https://vocab.account.gov.uk/v1/returnCode";

export function CredentialInspector({ check, participant }: { check: IdentityCheck | undefined; participant: Participant }) {
  const [tab, setTab] = useState<"parsed" | "raw">("parsed");
  const [copied, setCopied] = useState(false);

  if (!check) {
    return (
      <section className="govuk-!-margin-top-6" aria-labelledby="vc-heading">
        <h2 id="vc-heading" className="govuk-heading-m">
          GOV.UK One Login identity claim
        </h2>
        <div className="govuk-inset-text">
          No GOV.UK One Login identity check result has been received for this request yet.
        </div>
      </section>
    );
  }

  const vc = check.verifiableCredential ?? null;
  const codes = check.returnCodes ?? [];
  const subject = vc?.vc.credentialSubject;
  const nameParts = subject?.name[0]?.nameParts ?? [];
  const given = nameParts.filter((n) => n.type === "GivenName").map((n) => n.value).join(" ");
  const family = nameParts.filter((n) => n.type === "FamilyName").map((n) => n.value).join(" ");
  const dob = subject?.birthDate[0]?.value;
  const addr = vc?.address[0];
  const ev = vc?.vc.evidence[0];
  const emailMismatch =
    check.signedInEmail &&
    participant.email &&
    check.signedInEmail.trim().toLowerCase() !== participant.email.trim().toLowerCase();

  const rawPayload = {
    sub: check.providerSubjectReference,
    vot: check.returnedConfidenceLevel ?? (check.outcome === "post_office_selected" ? "pending_in_person" : "P0"),
    ...(vc ? { vtm: vc.vtm, iss: vc.iss, iat: vc.iat, vc: vc.vc, address: vc.address } : {}),
    [RETURN_CODE_CLAIM]: codes.map((c) => ({ code: c.code })),
  };
  const rawJson = JSON.stringify(rawPayload, null, 2);

  const votTag =
    check.returnedConfidenceLevel === "P2" ? (
      <strong className="govuk-tag govuk-tag--green app-tag-wide">P2 – Medium confidence</strong>
    ) : check.outcome === "post_office_selected" ? (
      <strong className="govuk-tag govuk-tag--light-blue app-tag-wide">Pending – Post Office</strong>
    ) : (
      <strong className="govuk-tag govuk-tag--red app-tag-wide">{check.returnedConfidenceLevel ?? "P0"} – Not verified</strong>
    );

  const rows: Array<{ key: string; value: ReactNode }> = [
    { key: "Vector of trust (vot)", value: votTag },
    {
      key: "Return codes",
      value:
        codes.length === 0 ? (
          <>
            <strong className="govuk-tag govuk-tag--green app-tag-wide">None ([])</strong>
            <div className="govuk-body-s govuk-!-margin-top-1 govuk-!-margin-bottom-0">No return codes or flags returned</div>
          </>
        ) : (
          <ul className="govuk-list govuk-!-margin-bottom-0">
            {codes.map((c) => (
              <li key={c.code}>
                <strong className={`govuk-tag app-tag-wide ${check.returnedConfidenceLevel === "P2" ? "govuk-tag--yellow" : "govuk-tag--red"}`}>
                  Code {c.code}
                </strong>{" "}
                {c.description}
              </li>
            ))}
          </ul>
        ),
    },
    { key: "Pairwise subject (sub)", value: <span className="app-code">{check.providerSubjectReference ?? "Not returned"}</span> },
  ];

  if (vc) {
    rows.push(
      { key: "Proven current name", value: `${given} ${family}`.trim() },
      { key: "Date of birth", value: dob ? formatDate(dob) : "Not returned" },
      {
        key: "Verified address & UPRN",
        value: addr ? (
          <>
            {addr.buildingNumber} {addr.streetName}, {addr.addressLocality}, {addr.postalCode}
            <br />
            <span className="govuk-hint govuk-!-margin-bottom-0">UPRN {addr.uprn} (valid from {addr.validFrom})</span>
          </>
        ) : (
          "Not returned"
        ),
      },
      {
        key: "GPG 45 evidence scores",
        value: ev
          ? `Strength ${ev.strengthScore} · Validity ${ev.validityScore} · Verification ${ev.verificationScore} · Activity ${ev.activityHistoryScore}${ev.ci?.length ? ` · Contra-indicator ${ev.ci.join(", ")}` : ""}`
          : "Not returned",
      },
    );
  }

  if (check.signedInEmail) {
    rows.push({
      key: "One Login account email",
      value: (
        <>
          {check.signedInEmail}
          {emailMismatch && (
            <div className="govuk-hint govuk-!-margin-top-1 govuk-!-margin-bottom-0">
              Differs from invitation email ({participant.email}). One Login accounts are matched by invitation token and proven identity, not email address.
            </div>
          )}
        </>
      ),
    });
  }

  rows.push({
    key: "Checked / session logout",
    value: `${formatDateTime(check.checkedAt)}${check.sessionClearedAt ? " · RP logout sent" : ""}`,
  });

  return (
    <section className="govuk-!-margin-top-6" aria-labelledby="vc-heading">
      <h2 id="vc-heading" className="govuk-heading-m">
        GOV.UK One Login identity claim
      </h2>
      <p className="govuk-body-s">
        Simulated W3C Verifiable Credential (<code>coreIdentityJWT</code>) and <code>returnCode</code> payload shown to
        HMLR operational staff only. Not shown to citizen coordinators.
      </p>

      <div className="app-tabs" role="tablist" aria-label="Identity claim views">
        <button
          type="button"
          role="tab"
          id="tab-parsed"
          aria-selected={tab === "parsed"}
          aria-controls="panel-parsed"
          className={`app-tabs__tab${tab === "parsed" ? " app-tabs__tab--selected" : ""}`}
          onClick={() => setTab("parsed")}
        >
          Parsed identity claim
        </button>
        <button
          type="button"
          role="tab"
          id="tab-raw"
          aria-selected={tab === "raw"}
          aria-controls="panel-raw"
          className={`app-tabs__tab${tab === "raw" ? " app-tabs__tab--selected" : ""}`}
          onClick={() => setTab("raw")}
        >
          Raw W3C Verifiable Credential JSON
        </button>
      </div>

      {tab === "parsed" ? (
        <div id="panel-parsed" role="tabpanel" aria-labelledby="tab-parsed" className="app-tabs__panel">
          <SummaryList rows={rows} />
        </div>
      ) : (
        <div id="panel-raw" role="tabpanel" aria-labelledby="tab-raw" className="app-tabs__panel">
          <pre className="app-json-pre">{rawJson}</pre>
          <button
            type="button"
            className="govuk-button govuk-button--secondary govuk-!-margin-bottom-0"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(rawJson);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              } catch {
                /* clipboard blocked in headless */
              }
            }}
          >
            {copied ? "Copied JSON" : "Copy W3C credential JSON"}
          </button>
        </div>
      )}
    </section>
  );
}