"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { lastDoor } from "@/lib/auth/entry-path";
import { rememberMethod } from "@/lib/auth/last-method";
import { describeError } from "@/lib/errors/describe-error";
import { takeReturnPath, withReturnPath } from "@/lib/auth/return-path";
import { createClient } from "@/lib/supabase/client";
import { StepHeader } from "./auth-parts";

const CANCELED = "Cerraste la ventana de Google antes de terminar. Puedes intentarlo otra vez.";
const INCOMPLETE =
  "Google no nos confirmó quién eres. Puedes intentarlo otra vez o usar tu correo.";

/** Where Google returns. The library trades the code in the address for a session by itself. */
export function GoogleReturnScreen() {
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let isCurrent = true;

    async function finish() {
      const wasCanceled =
        new URLSearchParams(window.location.search).get("error") === "access_denied";
      const { auth } = createClient();
      const { error } = await auth.initialize();
      const { data } = await auth.getSession();
      if (!isCurrent) return;
      if (wasCanceled) setProblem(CANCELED);
      else if (data.session && !error) {
        rememberMethod("google");
        router.replace(takeReturnPath());
      } else setProblem(error && !error.status ? describeError(error) : INCOMPLETE);
    }

    void finish();
    return () => {
      isCurrent = false;
    };
  }, [router]);

  if (problem) {
    return (
      <div role="alert" className="flex flex-col gap-5">
        <StepHeader title="No pudiste entrar con Google">{problem}</StepHeader>
        <Button block onClick={() => router.replace(withReturnPath(lastDoor(), takeReturnPath()))}>
          Volver a intentar
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-4 py-6 text-center">
      <LoaderCircle aria-hidden className="size-8 animate-spin text-brand-ink" />
      <div role="status">
        <StepHeader title="Entrando…">Un momento, estamos abriendo tu cuenta.</StepHeader>
      </div>
    </div>
  );
}
