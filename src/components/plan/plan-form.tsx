"use client";

import { useRef, useState, type SubmitEvent } from "react";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { FormError } from "@/components/ui/form-error";
import { useTask, type Leaving } from "@/components/ui/use-task";
import { CURRENCIES, DEFAULT_CURRENCY } from "@/lib/plans/currencies";
import { DEFAULT_EMOJI } from "@/lib/plans/emojis";
import { MAX_PLAN_NAME_LENGTH } from "@/lib/plans/plan-name";
import type { PlanDetails } from "@/lib/plans/plans";
import { cleanDisplayName, findNameProblem, type NameProblem } from "@/lib/profile/display-name";
import { EmojiPicker } from "./emoji-picker";

const NAME_PROBLEMS: Record<NameProblem, string> = {
  empty: "Ponle un nombre al Plan",
  long: `Es muy largo: usa hasta ${MAX_PLAN_NAME_LENGTH} caracteres`,
};

export const NEW_PLAN: PlanDetails = { name: "", emoji: DEFAULT_EMOJI, currency: DEFAULT_CURRENCY };

type PlanFormProps = {
  details?: PlanDetails;
  /** The Plan already has expenses, so its currency stays. */
  currencyLocked?: boolean;
  submitLabel: string;
  onSave: (details: PlanDetails) => Promise<Leaving | void>;
};

/** Name, emoji and currency: the same form creates a Plan and edits it. */
export function PlanForm({
  details = NEW_PLAN,
  currencyLocked = false,
  submitLabel,
  onSave,
}: Readonly<PlanFormProps>) {
  const nameInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(details.name);
  const [emoji, setEmoji] = useState(details.emoji);
  const [currency, setCurrency] = useState(details.currency);
  const [problem, setProblem] = useState<NameProblem | null>(null);
  const form = useTask();

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.busy) return;
    const cleanName = cleanDisplayName(name);
    const found = findNameProblem(cleanName, MAX_PLAN_NAME_LENGTH);
    setProblem(found);
    if (found) {
      nameInput.current?.focus();
      return;
    }
    void form.run(() => onSave({ name: cleanName, emoji, currency }));
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <TextField
        ref={nameInput}
        label="Nombre del Plan"
        placeholder="Viaje a la playa"
        autoComplete="off"
        enterKeyHint="done"
        value={name}
        onChange={(event) => {
          setName(event.target.value);
          setProblem(null);
        }}
        error={problem ? NAME_PROBLEMS[problem] : undefined}
      />
      <EmojiPicker value={emoji} onValueChange={setEmoji} />
      <SelectField
        label="Moneda"
        help={
          currencyLocked
            ? "Ya no se puede cambiar, porque el Plan ya tiene gastos."
            : "Se puede cambiar hasta que agreguen el primer gasto."
        }
        disabled={currencyLocked}
        value={currency}
        onChange={(event) => setCurrency(event.target.value)}
      >
        {CURRENCIES.map(({ code, name: label }) => (
          <option key={code} value={code}>
            {`${label} (${code})`}
          </option>
        ))}
      </SelectField>
      <FormError>{form.error}</FormError>
      <Button type="submit" block loading={form.busy}>
        {submitLabel}
      </Button>
    </form>
  );
}
