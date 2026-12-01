import { useState } from "react";
import { Details, ErrorSummary, Radios, TextInput, type FieldError } from "@/components/govuk";
import { addDays, formatDate, fullName, POST_OFFICE_WINDOW_DAYS } from "@/domain/logic";
import type { DocumentType, OneLoginProvingMethod, Participant } from "@/domain/types";
import type { MockScenarioOutcome, MockSimulation } from "@/identity/provider";

type Step = "email" | "otp" | "method" | "app" | "post_office";
type MethodChoice = "id_check_app" | "post_office" | "cannot_use";

interface Props {
  participant: Participant;
  onComplete: (sim: MockSimulation & { returnedFirstName?: string; returnedLastName?: string }) => Promise<void>;
  onChooseAlternative: () => void;
}

function SimulatedQrSvg() {
  const cells = [
    "11111110101001111111", "10000010011101000001", "10111010110001011101", "10111010001011011101",
    "10111010101101011101", "10000010110011000001", "11111110101011111111", "00000000110100000000",
    "10110111001011010110", "01001000110100101001", "11010111011010110101", "00101000100101001010",
    "00000000101101011100", "11111110010010100111", "10000010111001011001", "10111010001110100110",
    "10111010110001110010", "10111010011010001101", "10000010100101101000", "11111110110110010111",
  ];
  return (
    <svg viewBox="0 0 20 20" width="168" height="168" role="img" aria-label="Simulated GOV.UK ID Check QR code" className="app-qr-box">
      <rect width="20" height="20" fill="#ffffff" />
      {cells.map((row, y) =>
        row.split("").map((v, x) => (v === "1" ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#0b0c0c" /> : null)),
      )}
    </svg>
  );
}

function SimulatedBarcodeSvg({ code }: { code: string }) {
  const widths = [2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 3, 1, 1, 2, 2, 1, 3, 1, 2, 1, 1, 2, 3, 1, 2];
  let x = 8;
  return (
    <div className="app-barcode-box">
      <svg viewBox="0 0 220 56" width="220" height="56" role="img" aria-label={`Simulated Post Office barcode ${code}`}>
        <rect width="220" height="56" fill="#ffffff" />
        {widths.map((w, i) => {
          const curr = x;
          x += w * 3 + 2;
          return i % 2 === 0 ? <rect key={i} x={curr} y="4" width={w * 3} height="48" fill="#0b0c0c" /> : null;
        })}
      </svg>
      <p className="govuk-body-s govuk-!-margin-top-2 govuk-!-margin-bottom-0 app-code">{code}</p>
    </div>
  );
}

export function OneLoginFlow({ participant, onComplete, onChooseAlternative }: Props) {
  const missingName = !fullName(participant);
  const personLabel = fullName(participant) || participant.email;
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState(participant.email);
  const [otp, setOtp] = useState("");
  const [method, setMethod] = useState<MethodChoice>("id_check_app");
  const [appDoc, setAppDoc] = useState<DocumentType>("passport");
  const [retFirst, setRetFirst] = useState("");
  const [retLast, setRetLast] = useState("");
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [busy, setBusy] = useState(false);

  // Researcher quick-override state
  const [resOutcome, setResOutcome] = useState<MockScenarioOutcome>("success");
  const [resDoc, setResDoc] = useState<DocumentType>("passport");
  const [resFlag, setResFlag] = useState(false);

  const postOfficeCode = `PO-HMLR-${participant.requestId.replace(/[^A-Z0-9]/g, "").slice(-6)}`;
  const deadlinePreview = formatDate(addDays(new Date().toISOString(), POST_OFFICE_WINDOW_DAYS));

  async function submitResult(outcome: MockScenarioOutcome, documentType: DocumentType, flag: boolean, provingMethod?: OneLoginProvingMethod) {
    setBusy(true);
    await onComplete({
      outcome,
      documentType,
      flagForAssuranceReview: flag,
      signedInEmail: email.trim() || participant.email,
      ...(provingMethod ? { provingMethod } : {}),
      ...(retFirst.trim() ? { returnedFirstName: retFirst.trim() } : {}),
      ...(retLast.trim() ? { returnedLastName: retLast.trim() } : {}),
    });
  }

  return (
    <>
      {step !== "email" && (
        <a
          href="#back"
          className="govuk-back-link"
          onClick={(e) => {
            e.preventDefault();
            setErrors([]);
            setStep(step === "otp" ? "email" : step === "method" ? "otp" : "method");
          }}
        >
          Back
        </a>
      )}
      <ErrorSummary errors={errors} />

      {step === "email" && (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const v = email.trim();
            if (!v || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
              setErrors([{ field: "ol-email", message: "Enter an email address in the correct format, like name@example.com" }]);
              return;
            }
            setErrors([]);
            setStep("otp");
          }}
        >
          <span className="govuk-caption-l">Step 1 of 3 – Sign in</span>
          <h1 className="govuk-heading-l">Enter your email address to sign in to your GOV.UK One Login</h1>
          <div className="govuk-inset-text">
            You are proving the identity of <strong>{personLabel}</strong>. If someone else recently used GOV.UK One
            Login on this device, sign out of their account first.
          </div>
          <TextInput
            id="ol-email"
            label="Email address"
            hint="You can use any email address linked to your own GOV.UK One Login, even if it is different from your invitation email."
            type="email"
            value={email}
            onChange={setEmail}
            error={errors.find((x) => x.field === "ol-email")?.message}
            widthClass="govuk-!-width-two-thirds"
            autoComplete="email"
          />
          <button type="submit" className="govuk-button">
            Continue
          </button>
          <Details summary="I do not have a GOV.UK One Login">
            <p className="govuk-body">
              In the live service you would create a GOV.UK One Login here. In this prototype, enter your email address
              and continue to simulate creating an account and proving your identity.
            </p>
          </Details>
        </form>
      )}

      {step === "otp" && (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!/^\d{6}$/.test(otp.trim())) {
              setErrors([{ field: "ol-otp", message: "Enter the 6-digit security code" }]);
              return;
            }
            setErrors([]);
            setStep("method");
          }}
        >
          <span className="govuk-caption-l">Step 2 of 3 – Security code</span>
          <h1 className="govuk-heading-l">Check your phone</h1>
          <p className="govuk-body">
            We have sent a 6-digit security code to the mobile number ending in <strong>•••• 742</strong> for{" "}
            <strong>{email}</strong> (simulated – no real SMS is sent).
          </p>
          <TextInput
            id="ol-otp"
            label="Enter the 6-digit security code"
            hint="For this prototype, enter any 6 digits or use the button below."
            value={otp}
            onChange={setOtp}
            error={errors.find((x) => x.field === "ol-otp")?.message}
            widthClass="govuk-input--width-10"
            autoComplete="one-time-code"
          />
          <div className="govuk-button-group">
            <button type="submit" className="govuk-button">
              Continue
            </button>
            <button
              type="button"
              className="govuk-button govuk-button--secondary"
              onClick={() => {
                setOtp("123456");
                setErrors([]);
              }}
            >
              Fill simulated code (123456)
            </button>
          </div>
        </form>
      )}

      {step === "method" && (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (method === "cannot_use") {
              onChooseAlternative();
              return;
            }
            setStep(method === "id_check_app" ? "app" : "post_office");
          }}
        >
          <span className="govuk-caption-l">Step 3 of 3 – Prove your identity</span>
          <Radios
            name="ol-method"
            legend="How do you want to prove your identity?"
            legendClass="govuk-fieldset__legend--l"
            isPageHeading
            hint="Signing in confirms your account, not your identity. Choose how you want to prove who you are."
            value={method}
            onChange={(v) => setMethod(v as MethodChoice)}
            options={[
              {
                value: "id_check_app",
                label: "Use the GOV.UK ID Check app",
                hint: "Scan a biometric passport or UK photocard driving licence with your smartphone.",
              },
              {
                value: "post_office",
                label: "Prove your identity at a Post Office",
                hint: "Get a customer letter barcode and visit a participating Post Office branch within 16 days.",
              },
              {
                value: "cannot_use",
                label: "I cannot use either of these",
                hint: "Return to HM Land Registry to prove your identity another way, such as with a conveyancer or solicitor.",
              },
            ]}
          />
          {missingName && method !== "cannot_use" && (
            <fieldset className="govuk-fieldset govuk-!-margin-bottom-4">
              <legend className="govuk-fieldset__legend govuk-fieldset__legend--s">
                Name on your photo ID (optional in simulation)
              </legend>
              <div className="govuk-hint">Returned to HM Land Registry in the simulated identity credential.</div>
              <TextInput id="retFirst" label="First name" value={retFirst} onChange={setRetFirst} widthClass="govuk-!-width-one-half" />
              <TextInput id="retLast" label="Last name" value={retLast} onChange={setRetLast} widthClass="govuk-!-width-one-half" />
            </fieldset>
          )}
          <button type="submit" className="govuk-button">
            Continue
          </button>
        </form>
      )}

      {step === "app" && (
        <div>
          <span className="govuk-caption-l">GOV.UK ID Check app</span>
          <h1 className="govuk-heading-l">Use the GOV.UK ID Check app on your phone</h1>
          <p className="govuk-body">
            In the live service, scanning this QR code opens the GOV.UK ID Check app on your phone to scan your photo ID
            and your face.
          </p>
          <div className="govuk-!-margin-bottom-5">
            <SimulatedQrSvg />
          </div>
          <ol className="govuk-list govuk-list--number">
            <li>Open the camera on your smartphone and scan the code above.</li>
            <li>Take a photo of your passport or UK photocard driving licence.</li>
            <li>Scan your face so GOV.UK One Login can match it to your photo ID.</li>
          </ol>
          <Radios
            name="app-doc"
            legend="Simulated photo ID used in the app"
            legendClass="govuk-fieldset__legend--s"
            inline
            value={appDoc}
            onChange={(v) => setAppDoc(v as DocumentType)}
            options={[
              { value: "passport", label: "UK biometric passport" },
              { value: "driving_licence", label: "UK photocard driving licence" },
            ]}
          />
          <div className="govuk-button-group">
            <button
              type="button"
              className="govuk-button"
              disabled={busy}
              onClick={() => submitResult("success", appDoc, false, "id_check_app")}
            >
              I've finished in the app – continue to HM Land Registry
            </button>
            <button
              type="button"
              className="govuk-button govuk-button--secondary"
              disabled={busy}
              onClick={() => setStep("post_office")}
            >
              Switch to Post Office instead
            </button>
          </div>
        </div>
      )}

      {step === "post_office" && (
        <div>
          <span className="govuk-caption-l">Prove your identity at a Post Office</span>
          <h1 className="govuk-heading-l">Your Post Office customer letter</h1>
          <p className="govuk-body">
            Take this barcode and your original photo ID (passport, driving licence or biometric residence permit) to a
            participating Post Office branch by <strong>{deadlinePreview}</strong> (16 days).
          </p>
          <SimulatedBarcodeSvg code={postOfficeCode} />
          <div className="govuk-inset-text">
            Your identity check will show as <strong>Completing in person</strong> until after your Post Office visit is
            processed. You will be signed out of GOV.UK One Login when you return.
          </div>
          <button
            type="button"
            className="govuk-button"
            disabled={busy}
            onClick={() => submitResult("post_office", "not_provided", false, "post_office")}
          >
            Continue to HM Land Registry
          </button>
        </div>
      )}

      <div className="govuk-!-margin-top-7">
        <Details summary="Researcher controls – jump directly to a specific outcome">
          <p className="govuk-body-s">
            Skip the multi-step screens to test a specific GOV.UK One Login return state or returnCode flag.
          </p>
          <Radios
            name="res-outcome"
            legend="Choose simulated outcome"
            legendClass="govuk-fieldset__legend--s"
            value={resOutcome}
            onChange={(v) => setResOutcome(v as MockScenarioOutcome)}
            options={[
              { value: "success", label: "Identity verification successful (P2)" },
              { value: "post_office", label: "Verify in person at a Post Office (16-day window)" },
              { value: "incomplete", label: "Verification attempted but not completed" },
              { value: "unsuccessful", label: "Verification unsuccessful (P0, returnCode Z)" },
              { value: "declined", label: "User decides not to continue" },
              { value: "additional_needed", label: "Additional verification needed (P0, returnCode D)" },
            ]}
          />
          {resOutcome === "success" && (
            <>
              <Radios
                name="res-doc"
                legend="Evidence returned"
                legendClass="govuk-fieldset__legend--s"
                value={resDoc}
                onChange={(v) => setResDoc(v as DocumentType)}
                options={[
                  { value: "passport", label: "Passport" },
                  { value: "driving_licence", label: "Driving licence" },
                  { value: "other", label: "Other supported evidence" },
                  { value: "not_provided", label: "Not provided" },
                ]}
              />
              <div className="govuk-form-group">
                <div className="govuk-checkboxes govuk-checkboxes--small">
                  <div className="govuk-checkboxes__item">
                    <input className="govuk-checkboxes__input" id="res-flag" type="checkbox" checked={resFlag} onChange={(e) => setResFlag(e.target.checked)} />
                    <label className="govuk-label govuk-checkboxes__label" htmlFor="res-flag">
                      Include returnCode T (further assurance review needed)
                    </label>
                  </div>
                </div>
              </div>
            </>
          )}
          <button
            type="button"
            className="govuk-button govuk-button--secondary govuk-!-margin-bottom-0"
            disabled={busy}
            onClick={() => submitResult(resOutcome, resDoc, resFlag, resOutcome === "post_office" ? "post_office" : "id_check_app")}
          >
            Apply researcher outcome and return to HMLR
          </button>
        </Details>
      </div>
    </>
  );
}