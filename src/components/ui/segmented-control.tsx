import { useId, type ReactNode } from "react";
import { cx } from "@/lib/cx";

export type SegmentedOption = { value: string; label: ReactNode; icon?: ReactNode };

type SegmentedControlProps = {
  /** What is being chosen, e.g. "Tema". Spoken always; shown unless hideLegend. */
  legend: ReactNode;
  hideLegend?: boolean;
  name: string;
  options: readonly SegmentedOption[];
  /** Controlled value (needs onValueChange). Or use defaultValue inside a form. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  className?: string;
};

/**
 * Two to four mutually exclusive choices shown side by side. Built on native radio buttons, so
 * arrow keys, form submission and screen readers work without extra code.
 */
export function SegmentedControl({
  legend,
  hideLegend = false,
  name,
  options,
  value,
  defaultValue,
  onValueChange,
  className,
}: SegmentedControlProps) {
  const baseId = useId();

  return (
    <fieldset className={className}>
      <legend className={cx("mb-1.5 text-label text-ink", hideLegend && "sr-only")}>
        {legend}
      </legend>
      {/*
        Each option starts at the width of its words and the spare room is shared, so a long label
        ("Automático") never depends on fonts rendering a pixel narrower. Below about 300 px labels
        truncate. The control is a size container: icons show only when they fit with room to spare.
      */}
      <div className="@container flex gap-0.5 rounded-md border border-line-strong bg-surface p-0.5">
        {options.map((option) => {
          const id = `${baseId}-${option.value}`;
          return (
            <div key={option.value} className="flex min-w-0 flex-auto">
              <input
                type="radio"
                id={id}
                name={name}
                value={option.value}
                checked={value === undefined ? undefined : value === option.value}
                defaultChecked={
                  defaultValue === undefined ? undefined : defaultValue === option.value
                }
                onChange={onValueChange ? () => onValueChange(option.value) : undefined}
                readOnly={value !== undefined && !onValueChange}
                className="peer sr-only"
              />
              <label
                htmlFor={id}
                className={cx(
                  "flex min-h-11 min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-sm px-2 text-label text-ink",
                  "transition-colors duration-120 ease-out hover:bg-brand-tint [&_svg]:hidden [&_svg]:size-4 [&_svg]:shrink-0 @min-[23rem]:[&_svg]:block",
                  "peer-checked:bg-brand peer-checked:text-on-brand",
                  "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand",
                )}
              >
                {option.icon}
                <span className="truncate">{option.label}</span>
              </label>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
