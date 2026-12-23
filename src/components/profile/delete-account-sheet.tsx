"use client";

import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { useAccount } from "@/components/auth/account-provider";
import { FormError } from "@/components/ui/form-error";
import { useTask } from "@/components/ui/use-task";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { toast } from "@/components/ui/toaster";
import { SIGN_IN_PATH } from "@/lib/auth/entry-path";
import { forgetMethod } from "@/lib/auth/last-method";
import { withReturnPath } from "@/lib/auth/return-path";
import { signedInRecently } from "@/lib/auth/recent-sign-in";
import { deleteAccount } from "@/lib/profile/profile";
import { createClient } from "@/lib/supabase/client";

const CONFIRM_WORD = "ELIMINAR";

/** The last sign-in was too long ago: somebody else could be holding the phone. */
function SignInAgain({ returnPath }: Readonly<{ returnPath: string }>) {
  const { signOut } = useAccount();
  const task = useTask();
  return (
    <div className="flex flex-col gap-4">
      <p className="text-body text-ink">
        Para cuidar tu cuenta, vuelve a entrar antes de eliminarla. Después regresa aquí: tienes 15
        minutos.
      </p>
      <FormError>{task.error}</FormError>
      <Button
        block
        loading={task.busy}
        onClick={() =>
          void task.run(async () => {
            await signOut("local", withReturnPath(SIGN_IN_PATH, returnPath));
            return "leaving";
          })
        }
      >
        Volver a entrar
      </Button>
    </div>
  );
}

function ConfirmDeletion({ onTooOld }: Readonly<{ onTooOld: () => void }>) {
  const { account, signOut } = useAccount();
  const input = useRef<HTMLInputElement>(null);
  const [word, setWord] = useState("");
  const [mismatch, setMismatch] = useState(false);
  const task = useTask();

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (task.busy) return;
    if (word.trim().toUpperCase() !== CONFIRM_WORD) {
      setMismatch(true);
      input.current?.focus();
      return;
    }
    void task.run(async () => {
      if ((await deleteAccount(createClient(), account.id)) === "sign-in-again") {
        onTooOld();
        return;
      }
      forgetMethod();
      await signOut("local");
      toast("Tu cuenta se eliminó");
      return "leaving";
    });
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <p className="text-body text-ink">
        Se borran en este momento tu nombre, tu foto, tu correo y tu forma de entrar.{" "}
        <b className="font-semibold">No se puede deshacer.</b>
      </p>
      <TextField
        ref={input}
        label={`Escribe ${CONFIRM_WORD} para confirmar`}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        enterKeyHint="done"
        value={word}
        onChange={(event) => {
          setWord(event.target.value);
          setMismatch(false);
        }}
        error={mismatch ? `Escribe la palabra ${CONFIRM_WORD} completa` : undefined}
      />
      <FormError>{task.error}</FormError>
      <Button type="submit" variant="danger" block loading={task.busy}>
        Eliminar mi cuenta
      </Button>
    </form>
  );
}

function DeletionSteps({ returnPath }: Readonly<{ returnPath: string }>) {
  const [isRecent, setIsRecent] = useState<boolean | null>(null);

  useEffect(() => {
    let isCurrent = true;
    void createClient()
      .auth.getClaims()
      .then(({ data }) => {
        // Without internet there is nothing to read: the attempt itself will say what is wrong.
        if (isCurrent) setIsRecent(!data || signedInRecently(data.claims.amr, Date.now()));
      });
    return () => {
      isCurrent = false;
    };
  }, []);

  if (isRecent === null) return <div className="min-h-40" />;
  return isRecent ? (
    <ConfirmDeletion onTooOld={() => setIsRecent(false)} />
  ) : (
    <SignInAgain returnPath={returnPath} />
  );
}

type DeleteAccountSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where to come back after signing in again. */
  returnPath: string;
};

export function DeleteAccountSheet({ open, onOpenChange, returnPath }: DeleteAccountSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Eliminar mi cuenta">
      {open ? <DeletionSteps returnPath={returnPath} /> : null}
    </Sheet>
  );
}
