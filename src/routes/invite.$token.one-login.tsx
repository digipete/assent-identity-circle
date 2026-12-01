import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { Main } from "@/components/govuk";
import { InvalidInvitation } from "@/components/InvalidInvitation";
import { OneLoginFlow } from "@/components/OneLoginFlow";
import { completeMockVerification, markVerificationStarted } from "@/domain/actions";
import { usePrototype } from "@/domain/store";
import { pageHead } from "@/lib/meta";

export const Route = createFileRoute("/invite/$token/one-login")({
  head: () => pageHead("GOV.UK One Login (simulated)", "Simulated GOV.UK One Login identity check for research."),
  component: MockOneLogin,
});

function MockOneLogin() {
  const { token } = Route.useParams();
  const s = usePrototype();
  const navigate = useNavigate();
  const inv = s.invitations.find((i) => i.token === token && i.status !== "cancelled");
  const p = inv ? s.participants.find((x) => x.id === inv.participantId) : undefined;

  useEffect(() => {
    if (inv) markVerificationStarted(token);
  }, [token, inv?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!inv || !p) return <InvalidInvitation />;

  return (
    <Main>
      <OneLoginFlow
        participant={p}
        onComplete={async (sim) => {
          await completeMockVerification(token, sim);
          navigate({ to: "/invite/$token/outcome", params: { token }, search: { alt: undefined } });
        }}
        onChooseAlternative={() => navigate({ to: "/invite/$token/outcome", params: { token }, search: { alt: "1" } })}
      />
    </Main>
  );
}
