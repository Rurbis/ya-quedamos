"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
  type SubmitEvent,
} from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { TextLink } from "@/components/ui/text-link";
import { toast } from "@/components/ui/toaster";
import {
  MIN_PASSWORD_LENGTH,
  findPasswordProblem,
  parseEmail,
  type PasswordProblem,
} from "@/lib/auth/credentials";
import { lastDoor, SIGN_IN_PATH } from "@/lib/auth/entry-path";
import { rememberMethod } from "@/lib/auth/last-method";
import { withReturnPath } from "@/lib/auth/return-path";
import { createClient } from "@/lib/supabase/client";
import { StepHeader } from "./auth-parts";
import { FormError } from "@/components/ui/form-error";
import { BotCheck, type BotCheckHandle } from "./bot-check";
import { CodeStep, sendCode } from "./code-step";
import { PasswordField } from "./password-field";
import { useEarlyText, useReady } from "./use-ready";
import { useReturnPath } from "./use-return-path";
import { useTask } from "@/components/ui/use-task";

const PROBLEMS: Record<PasswordProblem, string> = {
  short: `Le faltan caracteres: necesita al menos ${MIN_PASSWORD_LENGTH}.`,
  long: "Es demasiado larga. Prueba con una frase de hasta diez palabras.",
  common: "Es de las primeras que alguien probaría. Escribe una frase que solo tú digas.",
};

const neverChanges = () => () => undefined;

type EmailStepProps = {
  email: string;
  onEmailChange: (email: string) => void;
  returnPath: string;
  botCheck: RefObject<BotCheckHandle | null>;
  onCodeSent: (email: string, wait: number) => void;
};

function EmailStep({ email, onEmailChange, returnPath, botCheck, onCodeSent }: EmailStepProps) {
  const input = useRef<HTMLInputElement>(null);
  const [emailError, setEmailError] = useState<string>();
  const form = useTask();
  const ready = useReady();
  const door = useSyncExternalStore(neverChanges, lastDoor, () => SIGN_IN_PATH);
  useEarlyText(input, onEmailChange);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.busy) return;
    const validEmail = parseEmail(email);
    if (!validEmail) {
      setEmailError("Escribe tu correo completo, por ejemplo ana@correo.com");
      input.current?.focus();
      return;
    }
    void form.run(async () => onCodeSent(validEmail, (await sendCode(validEmail, botCheck)).wait));
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <StepHeader title="Crea una contraseña">
        Sirve si nunca has tenido una, si la olvidaste o si la quieres cambiar. Primero te mandamos
        un código para saber que eres tú.
      </StepHeader>
      <TextField
        ref={input}
        label="Correo"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="go"
        value={email}
        onChange={(event) => {
          onEmailChange(event.target.value);
          setEmailError(undefined);
        }}
        error={emailError}
      />
      <FormError>{form.error}</FormError>
      <div className="flex flex-col items-center gap-3">
        <Button type="submit" block disabled={!ready} loading={form.busy}>
          Mandarme un código
        </Button>
        {/* Whoever is signed in goes on from there to the screen they came from. */}
        <TextLink
          href={withReturnPath(door, returnPath)}
          className="inline-flex min-h-11 items-center"
        >
          Regresar
        </TextLink>
      </div>
    </form>
  );
}

function NewPasswordStep({
  email,
  returnPath,
  onSaved,
}: Readonly<{ email: string; returnPath: string; onSaved: () => void }>) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<PasswordProblem | null>(null);
  const form = useTask();

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.busy) return;
    const found = findPasswordProblem(password, email);
    setProblem(found);
    if (found) {
      input.current?.focus();
      return;
    }
    void form.run(async () => {
      // The server also closes every other session of this account.
      const { error } = await createClient().auth.updateUser({ password });
      if (error) throw error;
      onSaved();
      toast("Contraseña guardada");
      router.replace(returnPath);
      return "leaving";
    });
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <StepHeader title="Escribe tu contraseña nueva">
        Una frase corta es fácil de recordar y difícil de adivinar. No hacen falta símbolos.
      </StepHeader>
      {/* Password managers save the new password next to this. */}
      <input type="text" autoComplete="username" value={email} readOnly hidden />
      <PasswordField
        ref={input}
        autoFocus
        label="Contraseña nueva"
        autoComplete="new-password"
        enterKeyHint="done"
        value={password}
        onChange={(event) => {
          setPassword(event.target.value);
          setProblem(null);
          form.clearError();
        }}
        help={`Al menos ${MIN_PASSWORD_LENGTH} caracteres. Se cierra la sesión en tus otros dispositivos.`}
        error={problem ? PROBLEMS[problem] : undefined}
      />
      <FormError>{form.error}</FormError>
      <Button type="submit" block loading={form.busy}>
        Guardar contraseña
      </Button>
    </form>
  );
}

type Step =
  | { name: "email" }
  | { name: "code"; email: string; wait: number }
  | { name: "password"; email: string };

/**
 * Creates, recovers or changes a password: always with a code sent to the email, so the three are the
 * same thing and the answers never tell who has an account.
 */
export function PasswordScreen() {
  const returnPath = useReturnPath();
  const botCheck = useRef<BotCheckHandle>(null);
  const [typedEmail, setTypedEmail] = useState<string | null>(null);
  const [ownEmail, setOwnEmail] = useState("");
  const [step, setStep] = useState<Step>({ name: "email" });

  // Whoever comes from Ajustes does not have to write their email again.
  useEffect(() => {
    let isCurrent = true;
    void createClient()
      .auth.getSession()
      .then(({ data }) => {
        if (isCurrent) setOwnEmail(data.session?.user.email ?? "");
      });
    return () => {
      isCurrent = false;
    };
  }, []);

  return (
    <>
      {step.name === "email" ? (
        <EmailStep
          email={typedEmail ?? ownEmail}
          onEmailChange={setTypedEmail}
          returnPath={returnPath}
          botCheck={botCheck}
          onCodeSent={(email, wait) => setStep({ name: "code", email, wait })}
        />
      ) : step.name === "code" ? (
        <CodeStep
          email={step.email}
          wait={step.wait}
          botCheck={botCheck}
          onVerified={() => setStep({ name: "password", email: step.email })}
          onChangeEmail={() => setStep({ name: "email" })}
        />
      ) : (
        <NewPasswordStep
          email={step.email}
          returnPath={returnPath}
          // Changing it from Ajustes is not a way to sign in.
          onSaved={() => (ownEmail === "" ? rememberMethod("password") : undefined)}
        />
      )}
      <BotCheck ref={botCheck} />
    </>
  );
}
