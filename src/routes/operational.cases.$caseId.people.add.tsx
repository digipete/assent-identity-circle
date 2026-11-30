import { createFileRoute, Link, Navigate, useNavigate } from "@tanstack/react-router";
import { BackLink, Main } from "@/components/govuk";
import { PersonForm } from "@/components/PersonForm";
import { addParticipant, setFlash } from "@/domain/actions";
import { displayName } from "@/domain/logic";
import { getCaseById, getCaseParticipants, usePrototype } from "@/domain/store";
import { pageHead } from "@/lib/meta";

export const Route = createFileRoute("/operational/cases/$caseId/people/add")({
  head: () => pageHead("Add a person – Operational", "Add a person involved in this Assent application."),
  component: OperationalAddPerson,
});

function OperationalAddPerson() {
  const { caseId } = Route.useParams();
  const s = usePrototype();
  const navigate = useNavigate();
  const c = getCaseById(s, caseId);
  if (!c) return <Navigate to="/operational/find" />;
  const participants = getCaseParticipants(s, c.id);

  return (
    <Main back={<BackLink to="/operational/cases/$caseId" params={{ caseId: c.id }}>Back to case</BackLink>}>
      <span className="govuk-caption-l">Reference {c.reference}</span>
      <PersonForm
        mode="operational"
        participants={participants}
        coordinatorTaken={false}
        heading="Add a person involved in the transfer"
        submitLabel="Save and continue"
        duplicateAction={(dup) => (
          <Link to="/operational/cases/$caseId/people/$personId" params={{ caseId: c.id, personId: dup.id }} className="govuk-link">
            View existing record for {displayName(dup)} ({dup.email})
          </Link>
        )}
        onSubmit={(input) => {
          addParticipant(input, c.id);
          setFlash(`${input.firstName} ${input.lastName} has been added`);
          navigate({ to: "/operational/cases/$caseId", params: { caseId: c.id } });
        }}
      />
    </Main>
  );
}