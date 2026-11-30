import { createFileRoute, Link, Navigate, useNavigate } from "@tanstack/react-router";
import { BackLink, Main } from "@/components/govuk";
import { PersonForm } from "@/components/PersonForm";
import { addParticipant, setFlash } from "@/domain/actions";
import { fullName } from "@/domain/logic";
import { getActiveCase, getCaseParticipants, usePrototype } from "@/domain/store";
import { pageHead } from "@/lib/meta";

export const Route = createFileRoute("/people/add")({
  head: () => pageHead("Add a person involved in the transfer", "Add someone involved in the property transfer."),
  component: AddPerson,
});

function AddPerson() {
  const s = usePrototype();
  const navigate = useNavigate();
  const c = getActiveCase(s);
  if (!c) return <Navigate to="/transfer" />;
  const participants = getCaseParticipants(s, c.id);
  return (
    <Main back={<BackLink to="/people" />}>
      <PersonForm
        participants={participants}
        coordinatorTaken={!!c.coordinatorParticipantId}
        heading="Add a person involved in the transfer"
        submitLabel="Save and continue"
        duplicateAction={(dup) => (
          <Link to="/people/$id/edit" params={{ id: dup.id }} className="govuk-link">
            Change roles for {fullName(dup) || dup.email}
          </Link>
        )}
        onSubmit={(input) => {
          addParticipant(input, c.id);
          setFlash(`${input.firstName} ${input.lastName} has been added`);
          navigate({ to: "/people" });
        }}
      />
    </Main>
  );
}
