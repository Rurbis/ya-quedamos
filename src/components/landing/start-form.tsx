"use client";

import { useRouter } from "next/navigation";
import { useRef, type SubmitEvent } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { keepDraftName, MAX_PLAN_NAME_LENGTH } from "@/lib/plans/plan-name";

const NEXT_STEP = "/planes/nuevo";

/** The first field of "Nuevo Plan". What is written here is already there after signing in. */
export function StartForm() {
  const router = useRouter();
  // Read when it is sent: somebody quick can write before the page reacts to them.
  const name = useRef<HTMLInputElement>(null);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    keepDraftName(name.current?.value.trim() ?? "");
    router.push(NEXT_STEP);
  }

  return (
    // The field has no name: without JavaScript the form still leads to the next step, and what was
    // written never ends up in an address.
    <form
      action={NEXT_STEP}
      onSubmit={submit}
      className="relative flex flex-col gap-4 rounded-lg bg-surface-raised p-5 text-ink sm:p-7"
    >
      <TextField
        ref={name}
        label="Nombre del Plan"
        placeholder="Viaje a la playa"
        autoComplete="off"
        enterKeyHint="go"
        maxLength={MAX_PLAN_NAME_LENGTH}
      />
      <Button type="submit" block>
        Crear mi primer Plan
      </Button>
    </form>
  );
}
