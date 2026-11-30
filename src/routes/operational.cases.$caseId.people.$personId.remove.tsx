import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { BackLink, ErrorSummary, Main, Radios, type FieldError } from "@/components/govuk";
import { removeParticipant, setFlash } from "@/domain/actions";
import { displayName } from "@/domain/logic";
import { getCaseById, getCaseParticipants, usePrototype } from "@/domain/store";
import { pageHead } from "@/lib/meta";

export const Route = createFileRoute("/operational/cases/$caseId/people/$personId/remove")({
  head: () => pageHead("Remove identity-check request – Operational", "Remove an identity-check request from this case."),
  component: OperationalRemovePerson,
});

function OperationalRemovePerson() {
  const { caseId, personId } = Route.useParams();
  const s = usePrototype();
  const navigate = useNavigate();
  const [value, setValue] = useState("");
  const [errors, setErrors] = useState<FieldError[]>([]);
  const c = getCaseById(s, caseId);
  const p = c ? getCaseParticipants(s, c.id).find((x) => x.id === personId) : undefined;
  if (!c || !p) return <Navigate to="/operational/cases/$caseId" params={{ caseId }} />;
  const label = p.firstName || p.lastName ? displayName(p) : p.email;

  return (
    <Main back={<BackLink to="/operational/cases/$caseId/people/$personId" params={{ caseId, personId }} />}>
      <ErrorSummary errors={errors} />
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!value) return setErrors([{ field: "remove", message: `Select yes if you want to remove ${label}` }]);
          if (value === "yes") {
            removeParticipant(personId);
            setFlash(`${label} has been removed`);
            navigate({ to: "/operational/cases/$caseId", params: { caseId } });
          } else {
            navigate({ to: "/operational/cases/$caseId/people/$personId", params: { caseId, personId } });
          }
        }}
      >
        <Radios
          name="remove"
          isPageHeading
          legendClass="govuk-fieldset__legend--l"
          legend={`Are you sure you want to remove ${label}?`}
          hint="Any invitation sent to them will stop working. Their identity check result will be removed from this case."
          inline
          value={value}
          onChange={setValue}
          error={errors[0]?.message}
          options={[
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" },
          ]}
        />
        <button type="submit" className="govuk-button">
          Continue
        </button>
      </form>
    </Main>
  );
}