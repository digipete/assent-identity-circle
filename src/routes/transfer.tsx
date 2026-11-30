import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { BackLink, Main } from "@/components/govuk";
import { TransferForm } from "@/components/TransferForm";
import { createCase } from "@/domain/actions";
import { getActiveCase, getState, usePrototype } from "@/domain/store";
import { pageHead } from "@/lib/meta";

export const Route = createFileRoute("/transfer")({
  head: () => pageHead("About the property transfer", "Tell us about the property and the person who has died."),
  component: TransferPage,
});

function TransferPage() {
  const s = usePrototype();
  const navigate = useNavigate();
  const active = getActiveCase(s);
  const c = active && active.createdBy === "citizen" ? active : null;

  return (
    <Main back={<BackLink to="/citizen" />}>
      <TransferForm
        mode="citizen"
        initial={{
          externalReference: c?.externalReference ?? "",
          line1: c?.propertyAddress?.line1 ?? "",
          line2: c?.propertyAddress?.line2 ?? "",
          town: c?.propertyAddress?.town ?? "",
          postcode: c?.propertyAddress?.postcode ?? "",
          titleNumber: c?.titleNumber ?? "",
          deceased: c?.deceasedOwnerName ?? "",
          role: c?.coordinatorRole ?? "",
        }}
        onSubmit={(values) => {
          createCase({
            externalReference: values.externalReference,
            address: values.address,
            titleNumber: values.titleNumber,
            deceasedOwnerName: values.deceasedOwnerName,
            role: values.role ?? "other",
          });
          const st = getState();
          const current = getActiveCase(st);
          if (st.journeyMode === "B" && !current?.coordinatorParticipantId) navigate({ to: "/your-details" });
          else navigate({ to: "/people" });
        }}
      />
    </Main>
  );
}
