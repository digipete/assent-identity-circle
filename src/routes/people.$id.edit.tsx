import { createFileRoute, Link, Navigate, useNavigate } from "@tanstack/react-router";
import { BackLink, Main } from "@/components/govuk";
import { PersonForm } from "@/components/PersonForm";
import { setFlash, updateParticipant } from "@/domain/actions";
import { fullName } from "@/domain/logic";
import { getActiveCase, getCaseParticipants, usePrototype } from "@/domain/store";
import { pageHead } from "@/lib/meta";

export const Route = createFileRoute("/people/$id/edit")({
  head: () => pageHead("Change details", "Change the details of a person involved in the transfer."),
  component: EditPerson,
});

function EditPerson() {
  const { id } = Route.useParams();
  const s = usePrototype();
  const navigate = useNavigate();
  const c = getActiveCase(s);
  const participants = c ? getCaseParticipants(s, c.id) : [];
  const p = participants.find((x) => x.id === id);
  if (!c || !p) return <Navigate to="/people" />;
  return (
    <Main back={<BackLink to="/people/$id" params={{ id }} />}>
      <PersonForm
        key={p.id}
        participants={participants}
        existing={p}
        coordinatorTaken={!!c.coordinatorParticipantId}
        heading={`Change details for ${fullName(p)}`}
        submitLabel="Save changes"
        duplicateAction={(dup) => (
          <Link to="/people/$id/edit" params={{ id: dup.id }} className="govuk-link">
            Change roles for {fullName(dup) || dup.email}
          </Link>
        )}
        onSubmit={(input) => {
          const reset = updateParticipant(id, input);
          setFlash(
            reset
              ? `Details changed. ${input.firstName} ${input.lastName} will need to complete a new identity check`
              : "Details changed",
          );
          navigate({ to: "/people/$id", params: { id } });
        }}
      />
    </Main>
  );
}
