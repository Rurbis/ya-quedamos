"use client";

import { useEffect, useRef, useState, type RefObject, type SubmitEvent } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { toast } from "@/components/ui/toaster";
import { CODE_LENGTH, cleanCode } from "@/lib/auth/credentials";
import { waitSeconds } from "@/lib/errors/describe-error";
import { createClient } from "@/lib/supabase/client";
import { StepHeader } from "./auth-parts";
import { FormError } from "@/components/ui/form-error";
import type { BotCheckHandle } from "./bot-check";
import { useTask, type Leaving } from "@/components/ui/use-task";

/** Supabase sends one email per minute to each address (max_frequency in its settings). */
const RESEND_SECONDS = 60;

/**
 * Sends a six-digit code. The same request serves people with and without an account, so nothing in
 * the answer tells them apart. `wait` is the seconds until another code can be asked for; `isNew` is
 * false when it was too soon to send another and the last one is still good.
 */
export async function sendCode(
  email: string,
  botCheck: RefObject<BotCheckHandle | null>,
): Promise<{ wait: number; isNew: boolean }> {
  const captchaToken = await botCheck.current?.takeToken();
  const { error } = await createClient().auth.signInWithOtp({ email, options: { captchaToken } });
  const wait = waitSeconds(error);
  if (wait !== null) return { wait, isNew: false };
  if (error) throw error;
  return { wait: RESEND_SECONDS, isNew: true };
}

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

function ResendButton({
  wait,
  busy,
  onResend,
}: Readonly<{ wait: number; busy: boolean; onResend: () => void }>) {
  const [left, setLeft] = useState(wait);

  useEffect(() => {
    const end = Date.now() + wait * 1000;
    const timer = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(seconds);
      if (seconds === 0) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [wait]);

  if (left > 0) {
    return (
      <p className="flex min-h-11 items-center justify-center text-center text-body-sm text-ink-muted tabular-nums">
        Puedes pedir otro código en {clock(left)}
      </p>
    );
  }
  return (
    <Button variant="quiet" size="sm" loading={busy} onClick={onResend}>
      Mandar otro código
    </Button>
  );
}

type CodeStepProps = {
  email: string;
  /** Seconds until another code can be asked for, as sendCode() returned them. */
  wait: number;
  botCheck: RefObject<BotCheckHandle | null>;
  /** The code was right and there is a session now. */
  onVerified: () => Leaving | void;
  onChangeEmail: () => void;
};

/** Writes the code that arrived by email. It is checked on its own once it has its six digits. */
export function CodeStep({ email, wait, botCheck, onVerified, onChangeEmail }: CodeStepProps) {
  const input = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState("");
  const [sent, setSent] = useState({ times: 1, wait });
  const [missing, setMissing] = useState(false);
  const check = useTask();
  const resend = useTask();

  async function verify(token: string) {
    await check.run(async () => {
      const { error } = await createClient().auth.verifyOtp({ email, token, type: "email" });
      if (error) {
        input.current?.select();
        throw error;
      }
      return onVerified();
    });
  }

  function write(text: string) {
    const digits = cleanCode(text);
    setCode(digits);
    setMissing(false);
    check.clearError();
    if (digits.length === CODE_LENGTH && digits !== code && !check.busy) void verify(digits);
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (check.busy) return;
    if (code.length < CODE_LENGTH) {
      setMissing(true);
      input.current?.focus();
      return;
    }
    void verify(code);
  }

  async function sendAgain() {
    await resend.run(async () => {
      const { wait: nextWait, isNew } = await sendCode(email, botCheck);
      setSent({ times: sent.times + 1, wait: nextWait });
      setCode("");
      check.clearError();
      input.current?.focus();
      toast(isNew ? "Te mandamos otro código" : "El último código que te mandamos todavía sirve");
    });
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <StepHeader title="Escribe el código">
        Te mandamos seis números a <b className="font-semibold break-all text-ink">{email}</b>. Si
        no los ves, revisa tu correo no deseado.
      </StepHeader>
      <TextField
        ref={input}
        autoFocus
        label="Código"
        inputMode="numeric"
        autoComplete="one-time-code"
        enterKeyHint="done"
        value={code}
        onChange={(event) => write(event.target.value)}
        help="Dura 10 minutos."
        error={missing ? "Faltan números: el código tiene seis." : check.error}
        inputClassName="text-center text-title! tracking-[0.35em] tabular-nums"
      />
      <FormError>{resend.error}</FormError>
      <div className="flex flex-col gap-2">
        <Button type="submit" block loading={check.busy}>
          Continuar
        </Button>
        <ResendButton
          key={sent.times}
          wait={sent.wait}
          busy={resend.busy}
          onResend={() => void sendAgain()}
        />
        <Button variant="quiet" size="sm" onClick={onChangeEmail}>
          Usar otro correo
        </Button>
      </div>
    </form>
  );
}
