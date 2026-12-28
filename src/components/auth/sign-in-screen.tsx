"use client";

import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type RefObject, type SubmitEvent } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TextLink } from "@/components/ui/text-link";
import { parseEmail } from "@/lib/auth/credentials";
import { rememberDoor, SIGN_IN_PATH, SIGN_UP_PATH } from "@/lib/auth/entry-path";
import { rememberMethod } from "@/lib/auth/last-method";
import { rememberReturnPath, withReturnPath } from "@/lib/auth/return-path";
import { isFriendPath } from "@/lib/friends/friend-link";
import { isInvitePath } from "@/lib/invitations/invite-link";
import { createClient } from "@/lib/supabase/client";
import { StepHeader } from "./auth-parts";
import { FormError } from "@/components/ui/form-error";
import { BotCheck, type BotCheckHandle } from "./bot-check";
import { CodeStep, sendCode } from "./code-step";
import { LastUsed, useLastMethod } from "./last-used";
import { SignInNote } from "./legal-notes";
import { PasswordField } from "./password-field";
import { useEarlyText, useReady } from "./use-ready";
import { useReturnPath } from "./use-return-path";
import { useTask } from "@/components/ui/use-task";

const DOORS = [
  { value: SIGN_IN_PATH, label: "Entrar" },
  { value: SIGN_UP_PATH, label: "Crear cuenta" },
];

function describeScreen(isNew: boolean, returnPath: string) {
  if (isFriendPath(returnPath)) {
    return {
      title: "Te mandaron un link de amistad",
      text: isNew
        ? "Crea tu cuenta para ver de quién es. Es gratis."
        : "Entra para ver de quién es.",
    };
  }
  if (isInvitePath(returnPath)) {
    return {
      title: "Te invitaron a un Plan",
      text: isNew
        ? "Crea tu cuenta para ver quién te invita. Es gratis."
        : "Entra para ver quién te invita.",
    };
  }
  return isNew
    ? { title: "Crea tu cuenta", text: "Es gratis y toma menos de un minuto." }
    : { title: "Entra a tu cuenta", text: "Elige cómo quieres entrar." };
}

function GoogleButton({
  returnPath,
  isLastUsed,
}: Readonly<{ returnPath: string; isLastUsed: boolean }>) {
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
      <LastUsed when={isLastUsed}>
        {(described) => (
          <Button
            {...described}
            variant="secondary"
            block
            disabled={!ready}
            loading={google.busy}
            icon={<Image src="/google-g.svg" alt="" width={20} height={20} unoptimized />}
            onClick={() => void signIn()}
          >
            Continuar con Google
          </Button>
        )}
      </LastUsed>
      <FormError>{google.error}</FormError>
    </div>
  );
}

type StartStepProps = {
  /** "Crear cuenta" is chosen, and not "Entrar". */
  isNew: boolean;
  email: string;
  onEmailChange: (email: string) => void;
  returnPath: string;
  botCheck: RefObject<BotCheckHandle | null>;
  onCodeSent: (email: string, wait: number) => void;
};

function StartStep({
  isNew,
  email,
  onEmailChange,
  returnPath,
  botCheck,
  onCodeSent,
}: StartStepProps) {
  const router = useRouter();
  const emailInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);
  const [prefersPassword, setPrefersPassword] = useState(false);
  const withPassword = prefersPassword && !isNew;
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string>();
  const [passwordError, setPasswordError] = useState<string>();
  const form = useTask();
  const ready = useReady();
  const lastMethod = useLastMethod();
  const wasLast = (method: typeof lastMethod) => !isNew && lastMethod === method;
  const { title, text } = describeScreen(isNew, returnPath);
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
      rememberMethod("password");
      router.replace(returnPath);
      return "leaving";
    });
  }

  function clearErrors() {
    form.clearError();
    setEmailError(undefined);
    setPasswordError(undefined);
  }

  function switchMethod() {
    clearErrors();
    setPrefersPassword(!prefersPassword);
  }

  /**
   * Changes the address without loading the other screen, which is this one: what was written stays.
   * https://nextjs.org/docs/app/getting-started/linking-and-navigating#native-history-api
   */
  function chooseDoor(path: string) {
    clearErrors();
    window.history.replaceState(null, "", `${path}${window.location.search}`);
  }

  return (
    <div className="flex flex-col gap-5">
      <SegmentedControl
        legend="¿Ya tienes cuenta?"
        hideLegend
        name="puerta"
        options={DOORS}
        value={isNew ? SIGN_UP_PATH : SIGN_IN_PATH}
        onValueChange={chooseDoor}
      />
      <StepHeader title={title}>{text}</StepHeader>
      <GoogleButton returnPath={returnPath} isLastUsed={wasLast("google")} />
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
          help={isNew ? "Te mandamos un código de seis números para saber que es tuyo." : undefined}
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
        <LastUsed when={wasLast(withPassword ? "password" : "code")}>
          {(described) => (
            <Button {...described} type="submit" block disabled={!ready} loading={form.busy}>
              {isNew ? "Crear mi cuenta" : withPassword ? "Entrar" : "Mandarme un código"}
            </Button>
          )}
        </LastUsed>
      </form>
      <div className="flex flex-col items-center gap-1 text-center">
        {isNew ? null : (
          <LastUsed above when={wasLast(withPassword ? "code" : "password")}>
            {(described) => (
              <Button
                {...described}
                variant="quiet"
                size="sm"
                disabled={!ready}
                onClick={switchMethod}
              >
                {withPassword ? "Usar un código" : "Usar contraseña"}
              </Button>
            )}
          </LastUsed>
        )}
        {isNew || withPassword ? (
          <p className="text-body-sm text-ink-muted">
            {isNew
              ? "¿Prefieres entrar con contraseña? "
              : "¿La olvidaste o nunca has tenido una? "}
            <TextLink href={withReturnPath("/contrasena", returnPath)}>
              {isNew ? "Créala aquí" : "Crea una nueva"}
            </TextLink>
          </p>
        ) : null}
      </div>
      <SignInNote />
    </div>
  );
}

/**
 * The screen to sign in (/entrar) and to create an account (/crear-cuenta). They only differ in what
 * they say: Google and the code let in people with and without an account from both, so whoever picks
 * the wrong one gets in anyway, and nothing tells who has an account.
 */
export function SignInScreen() {
  const router = useRouter();
  const isNew = usePathname() === SIGN_UP_PATH;
  const returnPath = useReturnPath();
  const botCheck = useRef<BotCheckHandle>(null);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<{ email: string; wait: number } | null>(null);

  useEffect(() => rememberDoor(isNew ? SIGN_UP_PATH : SIGN_IN_PATH), [isNew]);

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
            rememberMethod("code");
            router.replace(returnPath);
            return "leaving";
          }}
          onChangeEmail={() => setSent(null)}
        />
      ) : (
        <StartStep
          isNew={isNew}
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
