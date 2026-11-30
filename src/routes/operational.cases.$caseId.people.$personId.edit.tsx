import { createFileRoute, Link, Navigate, useNavigate } from "@tanstack/react-router";
import { BackLink, Main } from "@/components/govuk";
import { PersonForm } from "@/components/PersonForm";
import { setFlash, updateParticipant } from "@/domain/actions";
import { displayName } from "@/domain/logic";
import { getCaseById, getCaseParticipants, usePrototype } from "@/domain/store";
import { pageHead } from "@/lib/meta";

export const Route = createFileRoute("/operational/cases/$caseId/people/$personId/edit")({
  head: () => pageHead("Change request details – Operational", "Update details for an identity-check request."),
  component: OperationalEditPerson,
});

function OperationalEditPerson() {
  const { caseId, personId } = Route.useParams();
  const s = usePrototype();
  const navigate = useNavigate();
  const c = getCaseById(s, caseId);
  const participants = c ? getCaseParticipants(s, c.id) : [];
  const p = participants.find((x) => x.id === personId);
  if (!c || !p) return <Navigate to="/operational/cases/$caseId" params={{ caseId }} />;

  return (
    <Main back={<BackLink to="/operational/cases/$caseId/people/$personId" params={{ caseId, personId }} />}>
      <span className="govuk-caption-l">Reference {c.reference}</span>
      <PersonForm
        key={p.id}
        mode="operational"
        participants={participants}
        existing={p}
        coordinatorTaken={false}
        heading={`Change details for ${p.firstName || p.lastName ? displayName(p) : p.email}`}
        submitLabel="Save changes"
        duplicateAction={(dup) => (
          <Link to="/operational/cases/$caseId/people/$personId" params={{ caseId, personId: dup.id }} className="govuk-link">
            View existing record for {displayName(dup)} ({dup.email})
          </Link>
        )}
        onSubmit={(input) => {
          const reset = updateParticipant(personId, input);
          setFlash(reset ? "Details changed. This person will need to complete a new identity check" : "Details changed");
          navigate({ to: "/operational/cases/$caseId/people/$personId", params: { caseId, personId } });
        }}
      />
    </Main>
  );
}