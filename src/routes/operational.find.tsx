import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { BackLink, ErrorSummary, errorFor, Main, TextInput, type FieldError } from "@/components/govuk";
import { track } from "@/domain/actions";
import { findCaseByReference } from "@/domain/logic";
import { usePrototype } from "@/domain/store";
import { pageHead } from "@/lib/meta";

export const Route = createFileRoute("/operational/find")({
  head: () => pageHead("Find identity checks", "Look up identity verification progress by application reference."),
  component: OperationalFind,
});

function OperationalFind() {
  const s = usePrototype();
  const navigate = useNavigate();
  const [reference, setReference] = useState("");
  const [errors, setErrors] = useState<FieldError[]>([]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = reference.trim();
    if (!trimmed) {
      setErrors([{ field: "reference", message: "Enter an application reference" }]);
      return;
    }
    const found = findCaseByReference(s.cases, trimmed);
    track("reference_lookup_searched", null, { query: trimmed, found: !!found }, found?.id ?? null);
    if (!found) {
      setErrors([
        {
          field: "reference",
          message: `No identity-check record found for reference ${trimmed}. Check the reference and try again.`,
        },
      ]);
      return;
    }
    setErrors([]);
    track("case_opened_by_reference", null, { reference: found.reference }, found.id);
    navigate({ to: "/operational/cases/$caseId", params: { caseId: found.id } });
  }

  return (
    <Main back={<BackLink to="/operational">Back to operational home</BackLink>}>
      <ErrorSummary errors={errors} />
      <h1 className="govuk-heading-l">Find identity checks</h1>
      <form onSubmit={submit} noValidate>
        <TextInput
          id="reference"
          label="Application reference"
          hint="Enter the Assent application reference or provisional prototype reference"
          value={reference}
          onChange={setReference}
          error={errorFor(errors, "reference")}
          widthClass="govuk-input--width-20"
          spellCheck={false}
        />
        <button type="submit" className="govuk-button">
          Find case
        </button>
      </form>
    </Main>
  );
}