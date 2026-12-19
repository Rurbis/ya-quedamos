import { Check } from "lucide-react";
import { useId, type ReactNode } from "react";

export type RadioListOption = { value: string; label: ReactNode; leading?: ReactNode };

type RadioListProps = {
  legend: ReactNode;
  help?: ReactNode;
  options: readonly RadioListOption[];
  value: string;
  onValueChange: (value: string) => void;
};

/** One choice among several with names, e.g. people. Native radio buttons, so the arrow keys work. */
export function RadioList({
  legend,
  help,
  options,
  value,
  onValueChange,
}: Readonly<RadioListProps>) {
  const name = useId();
  const helpId = useId();
  return (
    <fieldset className="min-w-0" aria-describedby={help ? helpId : undefined}>
      <legend className="text-label text-ink">{legend}</legend>
      {help ? (
        <p id={helpId} className="mt-0.5 text-body-sm text-ink-muted">
          {help}
        </p>
      ) : null}
      <div className="mt-2 flex flex-col gap-1.5">
        {options.map((option) => (
          <label key={option.value} className="relative flex cursor-pointer">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onValueChange(option.value)}
              className="peer sr-only"
            />
            <span className="yq-press flex min-h-14 w-full items-center gap-3 rounded-md border-[1.5px] border-line px-3 py-1.5 text-body font-medium text-ink peer-checked:border-brand-ink peer-checked:bg-brand-tint peer-focus-visible:outline-[2.5px] peer-focus-visible:outline-offset-3 peer-focus-visible:outline-brand-ink">
              {option.leading ? (
                <span className="flex shrink-0 max-xs:hidden">{option.leading}</span>
              ) : null}
              <span className="min-w-0 flex-1 wrap-break-word">{option.label}</span>
              {option.value === value ? (
                <Check aria-hidden className="size-5 shrink-0 text-brand-ink" />
              ) : null}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
