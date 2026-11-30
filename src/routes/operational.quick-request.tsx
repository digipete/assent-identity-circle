import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { BackLink, ErrorSummary, errorFor, Main, SummaryList, TextInput, WarningText, type FieldError } from "@/components/govuk";
import { sendQuickIdentityRequest } from "@/domain/actions";
import { findCaseByReference, findDuplicateEmailInCase, isValidEmail, operationalStatusFor } from "@/domain/logic";
import { usePrototype } from "@/domain/store";
import { pageHead } from "@/lib/meta";

export const Route = createFileRoute("/operational/quick-request")({
  validateSearch: (search: Record<string, unknown>): { ref?: string } =>
    typeof search["ref"] === "string" && search["ref"].trim() ? { ref: search["ref"] } : {},
  head: () =>
    pageHead(
      "Send an identity-check request",
      "Send someone a quick request to verify their identity using an application reference and email address.",
    ),
  component: QuickRequestPage,
});

interface DuplicateInfo {
  caseId: string;
  participantId: string;
  reference: string;
  statusLabel: string;
  canResend: boolean;
}

interface ConfirmationInfo {
  caseId: string;
  participantId: string;
  reference: string;
  email: string;
  requestId: string;
}

function QuickRequestPage() {
  const { ref: initialRef } = Route.useSearch();
  const s = usePrototype();
  const [step, setStep] = useState<"input" | "check" | "done">("input");
  const [reference, setReference] = useState(initialRef ?? "");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [duplicate, setDuplicate] = useState<DuplicateInfo | null>(null);
  const [confirmed, setConfirmed] = useState<ConfirmationInfo | null>(null);

  function checkDuplicate(refVal: string, emailVal: string): DuplicateInfo | null {
    const existingCase = findCaseByReference(s.cases, refVal);
    if (!existingCase) return null;
    const dup = findDuplicateEmailInCase(s.participants, existingCase.id, emailVal);
    if (!dup) return null;
    return {
      caseId: existingCase.id,
      participantId: dup.id,
      reference: existingCase.reference,
      statusLabel: operationalStatusFor(dup).label,
      canResend: dup.verificationStatus !== "verified",
    };
  }

  function submitInput(e: React.FormEvent) {
    e.preventDefault();
    const errs: FieldError[] = [];
    if (!reference.trim()) errs.push({ field: "reference", message: "Enter an application reference" });
    if (!email.trim()) errs.push({ field: "email", message: "Enter an email address" });
    else if (!isValidEmail(email))
      errs.push({ field: "email", message: "Enter an email address in the correct format, like name@example.com" });
    setErrors(errs);
    if (errs.length) {
      setDuplicate(null);
      return;
    }
    const dup = checkDuplicate(reference, email);
    if (dup) {
      setDuplicate(dup);
      setErrors([
        {
          field: "email",
          message: `An identity-check request for ${email.trim()} already exists under reference ${dup.reference}`,
        },
      ]);
      return;
    }
    setDuplicate(null);
    setStep("check");
  }

  function sendRequest() {
    const result = sendQuickIdentityRequest({ reference, email });
    if (result.status === "duplicate") {
      const dup = checkDuplicate(reference, email);
      setDuplicate(dup);
      setStep("input");
      return;
    }
    setConfirmed({
      caseId: result.caseId,
      participantId: result.participantId,
      reference: result.reference,
      email: email.trim(),
      requestId: result.requestId,
    });
    setStep("done");
  }

  if (step === "done" && confirmed) {
    return (
      <Main>
        <div className="govuk-panel govuk-panel--confirmation">
          <h1 className="govuk-panel__title">Identity-check request created</h1>
          <div className="govuk-panel__body">
            Application reference
            <br />
            <strong>{confirmed.reference}</strong>
          </div>
        </div>

        <SummaryList
          rows={[
            { key: "Application reference", value: confirmed.reference },
            { key: "Email address", value: confirmed.email },
            { key: "Request status", value: <strong className="govuk-tag govuk-tag--blue">Invitation sent</strong> },
            { key: "Request ID", value: confirmed.requestId },
          ]}
        />

        <p className="govuk-body">
          The recipient will complete their own identity check independently using GOV.UK One Login. You can return to
          this reference at any time to check their progress.
        </p>
        <p className="govuk-body-s">
          This is a prototype. No real email was sent. You can preview or open the simulated invitation from the case
          page or prototype research tools.
        </p>

        <div className="govuk-button-group">
          <Link to="/operational/cases/$caseId" params={{ caseId: confirmed.caseId }} className="govuk-button">
            View identity checks for this reference
          </Link>
          <button
            type="button"
            className="govuk-button govuk-button--secondary"
            onClick={() => {
              setEmail("");
              setConfirmed(null);
              setDuplicate(null);
              setErrors([]);
              setStep("input");
            }}
          >
            Send another request
          </button>
        </div>
        <p className="govuk-body">
          <Link to="/operational" className="govuk-link">
            Return to operational home
          </Link>
        </p>
      </Main>
    );
  }

  if (step === "check") {
    const changeLink = (label: string) => (
      <a
        href={`#${label}`}
        className="govuk-link"
        onClick={(e) => {
          e.preventDefault();
          setStep("input");
        }}
      >
        Change<span className="govuk-visually-hidden"> {label}</span>
      </a>
    );
    return (
      <Main
        back={
          <a
            href="#back"
            className="govuk-back-link"
            onClick={(e) => {
              e.preventDefault();
              setStep("input");
            }}
          >
            Back
          </a>
        }
      >
        <h1 className="govuk-heading-l">Check the identity-check request</h1>
        <SummaryList
          rows={[
            { key: "Application reference", value: reference.trim(), action: changeLink("application reference") },
            { key: "Email address", value: email.trim(), action: changeLink("email address") },
            { key: "Verification method", value: "GOV.UK One Login" },
          ]}
        />
        <p className="govuk-body">
          An invitation will be sent to this email address. The recipient will complete their own identity check.
        </p>
        <p className="govuk-body-s">This is a prototype. No real email will be sent.</p>
        <button type="button" className="govuk-button" onClick={sendRequest}>
          Send request
        </button>
      </Main>
    );
  }

  return (
    <Main back={<BackLink to="/operational">Back to operational home</BackLink>}>
      <ErrorSummary errors={errors} />
      <h1 className="govuk-heading-l">Send an identity-check request</h1>
      <p className="govuk-body">
        Enter the application reference and email address of the person who needs to prove their identity.
      </p>

      {duplicate && (
        <>
          <WarningText>
            A request for this email address already exists under reference {duplicate.reference} (current status:{" "}
            {duplicate.statusLabel}). To avoid duplicate records, review or resend the existing request instead.
          </WarningText>
          <div className="govuk-button-group">
            <Link
              to="/operational/cases/$caseId/people/$personId"
              params={{ caseId: duplicate.caseId, personId: duplicate.participantId }}
              className="govuk-button govuk-button--secondary"
            >
              Review existing request
            </Link>
            {duplicate.canResend && (
              <Link
                to="/operational/cases/$caseId/people/$personId/invite"
                params={{ caseId: duplicate.caseId, personId: duplicate.participantId }}
                className="govuk-link"
              >
                Resend invitation
              </Link>
            )}
          </div>
        </>
      )}

      <form onSubmit={submitInput} noValidate>
        <TextInput
          id="reference"
          label="Application reference"
          hint="Enter the reference used to identify the Assent application."
          value={reference}
          onChange={(v) => {
            setReference(v);
            if (duplicate) setDuplicate(null);
          }}
          error={errorFor(errors, "reference")}
          widthClass="govuk-input--width-20"
          spellCheck={false}
        />
        <TextInput
          id="email"
          type="email"
          label="Email address"
          hint="We'll use this address to send an invitation to complete an identity check."
          value={email}
          onChange={(v) => {
            setEmail(v);
            if (duplicate) setDuplicate(null);
          }}
          error={errorFor(errors, "email")}
          spellCheck={false}
          autoComplete="off"
        />
        <button type="submit" className="govuk-button">
          Continue
        </button>
      </form>
    </Main>
  );
}