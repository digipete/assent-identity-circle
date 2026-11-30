import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { BackLink, ErrorSummary, errorFor, Main, SummaryList, TextInput, type FieldError } from "@/components/govuk";
import { TransferForm } from "@/components/TransferForm";
import { createOperationalCase, track } from "@/domain/actions";
import { findCaseByReference, formatDateTime, INITIATION_ROUTE_LABELS } from "@/domain/logic";
import { getCaseParticipants, usePrototype } from "@/domain/store";
import type { AssentIdentityCase } from "@/domain/types";
import { pageHead } from "@/lib/meta";

export const Route = createFileRoute("/operational/start")({
  head: () => pageHead("Start a full identity-check case", "Enter an application reference to start or open an Assent identity-check case."),
  component: OperationalStart,
});

function OperationalStart() {
  const s = usePrototype();
  const navigate = useNavigate();
  const [step, setStep] = useState<"reference" | "details">("reference");
  const [reference, setReference] = useState("");
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [matchedCase, setMatchedCase] = useState<AssentIdentityCase | null>(null);

  function submitReference(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = reference.trim();
    if (!trimmed) {
      setMatchedCase(null);
      setErrors([{ field: "reference", message: "Enter an application reference" }]);
      return;
    }
    setErrors([]);
    const existing = findCaseByReference(s.cases, trimmed);
    if (existing) {
      setMatchedCase(existing);
      return;
    }
    setMatchedCase(null);
    setStep("details");
  }

  if (step === "details") {
    return (
      <Main
        back={
          <a
            href="#back"
            className="govuk-back-link"
            onClick={(e) => {
              e.preventDefault();
              setStep("reference");
            }}
          >
            Change application reference
          </a>
        }
      >
        <TransferForm
          mode="operational"
          fixedReference={reference.trim()}
          onSubmit={(values) => {
            const res = createOperationalCase({
              reference: reference.trim(),
              address: values.address,
              titleNumber: values.titleNumber,
              deceasedOwnerName: values.deceasedOwnerName,
            });
            navigate({ to: "/operational/cases/$caseId", params: { caseId: res.caseId } });
          }}
        />
      </Main>
    );
  }

  return (
    <Main back={<BackLink to="/operational">Back to operational home</BackLink>}>
      <ErrorSummary errors={errors} />
      <h1 className="govuk-heading-l">Start a full identity-check case</h1>
      <p className="govuk-body">
        Enter the Assent application reference. If an identity-check case already exists for this reference, you can
        open it instead of creating a duplicate.
      </p>

      <form onSubmit={submitReference} noValidate>
        <TextInput
          id="reference"
          label="Application reference"
          hint="For example, HMLR-AS1-31904"
          value={reference}
          onChange={(v) => {
            setReference(v);
            if (matchedCase) setMatchedCase(null);
          }}
          error={errorFor(errors, "reference")}
          widthClass="govuk-input--width-20"
          spellCheck={false}
        />
        <button type="submit" className="govuk-button">
          Continue
        </button>
      </form>

      {matchedCase && (
        <>
          <div className="govuk-inset-text">
            A case already exists for reference <strong>{matchedCase.reference}</strong>. Open the existing case so
            identity checks are not split across duplicate records.
          </div>
          <SummaryList
            rows={[
              { key: "Application reference", value: matchedCase.reference },
              { key: "Initiation route", value: INITIATION_ROUTE_LABELS[matchedCase.initiationRoute] },
              { key: "People and requests", value: String(getCaseParticipants(s, matchedCase.id).length) },
              { key: "Most recent activity", value: formatDateTime(matchedCase.updatedAt) },
            ]}
          />
          <Link
            to="/operational/cases/$caseId"
            params={{ caseId: matchedCase.id }}
            className="govuk-button"
            onClick={() => track("case_opened_by_reference", null, { reference: matchedCase.reference }, matchedCase.id)}
          >
            Open existing case
          </Link>
        </>
      )}
    </Main>
  );
}