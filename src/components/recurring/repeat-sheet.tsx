"use client";

import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { RadioList } from "@/components/ui/radio-list";
import type { LayerState } from "@/components/ui/use-modal-dialog";
import { nameDayInside } from "@/lib/dates/format-date";
import {
  FREQUENCIES,
  FREQUENCY_NAMES,
  describeSchedule,
  isFrequency,
  nextAfterCreating,
  todayInMexico,
  type Frequency,
} from "@/lib/recurring/schedule";

const NEVER = "never";

const isDay = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day);

/** When the next one is written down, for an expense of that day: none while the day is unreadable. */
export function nextOfNew(frequency: Frequency, spentOn: string): string | null {
  return isDay(spentOn) ? nextAfterCreating(frequency, spentOn, todayInMexico()) : null;
}

function Choice({ name, detail }: Readonly<{ name: string; detail: string }>) {
  return (
    <span className="flex flex-col gap-0.5 py-1">
      <span>{name}</span>
      <span className="text-body-sm font-normal text-ink-muted">{detail}</span>
    </span>
  );
}

type RepeatSheetProps = LayerState & {
  value: Frequency | null;
  /** The day of the expense: it sets the day it repeats on. */
  spentOn: string;
  hasTicket: boolean;
  onChange: (value: Frequency | null) => void;
};

/** "¿Se repite?": whether the expense being added is the first of many (SPEC-recurring §4). */
export function RepeatSheet({
  open,
  onOpenChange,
  value,
  spentOn,
  hasTicket,
  onChange,
}: RepeatSheetProps) {
  const anchor = isDay(spentOn) ? spentOn : todayInMexico();
  const next = value && nextOfNew(value, spentOn);
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="¿Se repite?"
      description="Se anota solo el día que toca, con el mismo monto y dividido igual."
      footer={
        <Button block onClick={() => onOpenChange(false)}>
          Listo
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <RadioList
          legend={<span className="sr-only">Cada cuándo se repite</span>}
          options={[
            { value: NEVER, label: <Choice name="No se repite" detail="Solo esta vez" /> },
            ...FREQUENCIES.map((frequency) => ({
              value: frequency,
              label: (
                <Choice
                  name={FREQUENCY_NAMES[frequency]}
                  detail={describeSchedule(frequency, anchor)}
                />
              ),
            })),
          ]}
          value={value ?? NEVER}
          onValueChange={(chosen) => onChange(isFrequency(chosen) ? chosen : null)}
        />
        {next ? (
          <p className="text-body-sm text-ink-muted" aria-live="polite">
            Este gasto es el primero. El siguiente se anota solo {nameDayInside(next)}, a las 6 de
            la mañana.{hasTicket ? " La foto del ticket no se repite." : ""} Lo puedes pausar o
            cambiar en los ajustes del Plan.
          </p>
        ) : null}
      </div>
    </Sheet>
  );
}
