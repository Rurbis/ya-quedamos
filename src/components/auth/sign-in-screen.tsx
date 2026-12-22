"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type RefObject, type SubmitEvent } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { TextLink } from "@/components/ui/text-link";
import { parseEmail } from "@/lib/auth/credentials";
import { rememberReturnPath, withReturnPath } from "@/lib/auth/return-path";
import { isInvitePath } from "@/lib/invitations/invite-link";
import { createClient } from "@/lib/supabase/client";
import { StepHeader } from "./auth-parts";
import { FormError } from "@/components/ui/form-error";
import { BotCheck, type BotCheckHandle } from "./bot-check";
import { CodeStep, sendCode } from "./code-step";
import { SignInNote } from "./legal-notes";
import { PasswordField } from "./password-field";
import { useEarlyText, useReady } from "./use-ready";
import { useReturnPath } from "./use-return-path";
import { useTask } from "@/components/ui/use-task";

function GoogleButton({ returnPath }: Readonly<{ returnPath: string }>) {
  const google = useTask();
  const ready = useReady();

  async function signIn() {
    await google.run(async () => {
      rememberReturnPath(returnPath);
      const { error } = await createClient().auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/entrar/listo`,
          // On a shared phone, Google would otherwise pick the last person's account by itself.
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) throw error;
      return "leaving";
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <Button
        variant="secondary"
        block
        disabled={!ready}
        loading={google.busy}
        icon={<Image src="/google-g.svg" alt="" width={20} height={20} unoptimized />}
        onClick={() => void signIn()}
      >
        Continuar con Google
      </Button>
      <FormError>{google.error}</FormError>
    </div>
  );
}

type StartStepProps = {
  email: string;
  onEmailChange: (email: string) => void;
  returnPath: string;
  botCheck: RefObject<BotCheckHandle | null>;
  onCodeSent: (email: string, wait: number) => void;
};

function StartStep({ email, onEmailChange, returnPath, botCheck, onCodeSent }: StartStepProps) {
  const router = useRouter();
  const emailInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);
  const [withPassword, setWithPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string>();
  const [passwordError, setPasswordError] = useState<string>();
  const form = useTask();
  const ready = useReady();
  useEarlyText(emailInput, onEmailChange);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.busy) return;
    const validEmail = parseEmail(email);
    if (!validEmail) {
      setEmailError("Escribe tu correo completo, por ejemplo ana@correo.com");
      emailInput.current?.focus();
      return;
    }
    if (withPassword && password === "") {
      setPasswordError("Escribe tu contraseña");
      passwordInput.current?.focus();
      return;
    }
    void form.run(async () => {
      if (!withPassword) {
        onCodeSent(validEmail, (await sendCode(validEmail, botCheck)).wait);
        return;
      }
      const captchaToken = await botCheck.current?.takeToken();
      const { error } = await createClient().auth.signInWithPassword({
        email: validEmail,
        password,
        options: { captchaToken },
      });
      if (error) throw error;
      router.replace(returnPath);
      return "leaving";
    });
  }

  function switchMethod() {
    form.clearError();
    setPasswordError(undefined);
    setWithPassword(!withPassword);
  }

  return (
    <div className="flex flex-col gap-5">
      {isInvitePath(returnPath) ? (
        <StepHeader title="Te invitaron a un Plan">
          Entra para ver quién te invita. Es gratis, y si es tu primera vez, tu cuenta se crea sola.
        </StepHeader>
      ) : (
        <StepHeader title="Entra o crea tu cuenta">
          Es gratis. Si es tu primera vez, tu cuenta se crea sola.
        </StepHeader>
      )}
      <GoogleButton returnPath={returnPath} />
      <p className="flex items-center gap-3 text-body-sm text-ink-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
        o con tu correo
      </p>
      {/* No field has a name: the browser writes the named ones in the address if it ever sends the
          form by itself, and addresses end up in logs. */}
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <TextField
          ref={emailInput}
          label="Correo"
          type="email"
          inputMode="email"
          autoComplete={withPassword ? "username" : "email"}
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint={withPassword ? "next" : "go"}
          value={email}
          onChange={(event) => {
            onEmailChange(event.target.value);
            setEmailError(undefined);
          }}
          error={emailError}
        />
        {withPassword ? (
          <PasswordField
            ref={passwordInput}
            label="Contraseña"
            autoComplete="current-password"
            enterKeyHint="go"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setPasswordError(undefined);
            }}
            error={passwordError}
          />
        ) : null}
        <FormError>{form.error}</FormError>
        <Button type="submit" block disabled={!ready} loading={form.busy}>
          {withPassword ? "Entrar" : "Mandarme un código"}
        </Button>
      </form>
      <div className="flex flex-col items-center gap-1 text-center">
        <Button variant="quiet" size="sm" disabled={!ready} onClick={switchMethod}>
          {withPassword ? "Usar un código" : "Usar contraseña"}
        </Button>
        {withPassword ? (
          <p className="text-body-sm text-ink-muted">
            ¿La olvidaste o nunca has tenido una?{" "}
            <TextLink href={withReturnPath("/contrasena", returnPath)}>Crea una nueva</TextLink>
          </p>
        ) : null}
      </div>
      <SignInNote />
    </div>
  );
}

/** One screen to sign in and to sign up: nobody has to remember whether they already had an account. */
export function SignInScreen() {
  const router = useRouter();
  const returnPath = useReturnPath();
  const botCheck = useRef<BotCheckHandle>(null);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<{ email: string; wait: number } | null>(null);

  // Somebody already signed in has nothing to do here.
  useEffect(() => {
    let isCurrent = true;
    void createClient()
      .auth.getSession()
      .then(({ data }) => {
        if (isCurrent && data.session) router.replace(returnPath);
      });
    return () => {
      isCurrent = false;
    };
  }, [router, returnPath]);

  return (
    <>
      {sent ? (
        <CodeStep
          email={sent.email}
          wait={sent.wait}
          botCheck={botCheck}
          onVerified={() => {
            router.replace(returnPath);
            return "leaving";
          }}
          onChangeEmail={() => setSent(null)}
        />
      ) : (
        <StartStep
          email={email}
          onEmailChange={setEmail}
          returnPath={returnPath}
          botCheck={botCheck}
          onCodeSent={(address, wait) => setSent({ email: address, wait })}
        />
      )}
      <BotCheck ref={botCheck} />
    </>
  );
}
