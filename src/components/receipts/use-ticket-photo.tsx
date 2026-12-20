"use client";

import { useRef, useState, type ChangeEvent, type ReactNode } from "react";
import type { NewTicket } from "@/lib/expenses/draft";
import { PHOTO_TYPES, describePhotoProblem } from "@/lib/photos/jpeg";
import { prepareTicket } from "@/lib/receipts/ticket-photo";

/**
 * Asks for the photo of a ticket with the phone's own camera or gallery, and shrinks it. `input` has to
 * be somewhere in the page; `ask` opens it, with the camera straight away if it can.
 */
export function useTicketPhoto(onPhoto: (ticket: NewTicket) => void): {
  input: ReactNode;
  ask: (from?: "camera") => void;
  preparing: boolean;
  problem: string | null;
  clearProblem: () => void;
} {
  const ref = useRef<HTMLInputElement>(null);
  const [preparing, setPreparing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // So choosing the same file again also counts as a change.
    if (!file) return;
    setProblem(null);
    setPreparing(true);
    try {
      onPhoto({ id: crypto.randomUUID(), photo: await prepareTicket(file) });
    } catch (error) {
      setProblem(describePhotoProblem(error));
    } finally {
      setPreparing(false);
    }
  }

  return {
    input: (
      <input
        ref={ref}
        type="file"
        aria-label="Foto del ticket"
        accept={PHOTO_TYPES}
        onChange={(event) => void choose(event)}
        hidden
      />
    ),
    ask(from) {
      const input = ref.current;
      if (!input) return;
      // https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/capture
      if (from === "camera") input.setAttribute("capture", "environment");
      else input.removeAttribute("capture");
      input.click();
    },
    preparing,
    problem,
    clearProblem: () => setProblem(null),
  };
}
