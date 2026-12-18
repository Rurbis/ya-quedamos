import { useId, type CSSProperties, type ReactNode } from "react";
import { cx } from "@/lib/cx";

export type SegmentedOption = { value: string; label: ReactNode; icon?: ReactNode };

type ChoiceProps = {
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

type ChoiceListProps = Pick<
  ChoiceProps,
  "name" | "options" | "value" | "defaultValue" | "onValueChange"
> & { itemClassName: string; labelClassName: string };

/** The options as native radio buttons: arrow keys, forms and screen readers need no extra code. */
function RadioLabels({
  name,
  options,
  value,
  defaultValue,
  onValueChange,
  itemClassName,
  labelClassName,
}: ChoiceListProps) {
  const baseId = useId();
  return options.map((option) => {
    const id = `${baseId}-${option.value}`;
    return (
      <div key={option.value} className={itemClassName}>
        <input
          type="radio"
          id={id}
          name={name}
          value={option.value}
          checked={value === undefined ? undefined : value === option.value}
          defaultChecked={defaultValue === undefined ? undefined : defaultValue === option.value}
          onChange={onValueChange ? () => onValueChange(option.value) : undefined}
          readOnly={value !== undefined && !onValueChange}
          className="peer sr-only"
        />
        <label
          htmlFor={id}
          className={cx(
            "flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full text-label select-none",
            "peer-focus-visible:outline-[2.5px] peer-focus-visible:outline-offset-3 peer-focus-visible:outline-brand-ink",
            labelClassName,
          )}
        >
          {option.icon}
          <span className="truncate">{option.label}</span>
        </label>
      </div>
    );
  });
}

function Choice({
  legend,
  hideLegend = false,
  className,
  children,
}: Pick<ChoiceProps, "legend" | "hideLegend" | "className"> & { children: ReactNode }) {
  return (
    <fieldset className={cx("min-w-0", className)}>
      <legend className={cx("mb-1.5 text-label text-ink", hideLegend && "sr-only")}>
        {legend}
      </legend>
      {children}
    </fieldset>
  );
}

/**
 * Two to four mutually exclusive choices side by side, with a thumb that slides to the chosen one.
 * Equal columns keep the thumb simple. The control is a size container: icons show only when they fit
 * with room to spare, and the options stack when their words no longer fit.
 */
export function SegmentedControl({ legend, hideLegend, className, ...list }: ChoiceProps) {
  return (
    <Choice legend={legend} hideLegend={hideLegend} className={className}>
      <div className="@container">
        <div
          className="yq-slide yq-slide-stack auto-cols-[minmax(0,1fr)] inset-ring-[1.5px] inset-ring-line"
          style={{ "--count": list.options.length } as CSSProperties}
        >
          <RadioLabels
            {...list}
            itemClassName="relative min-w-0"
            labelClassName={cx(
              "px-1 text-ink-muted transition-colors duration-200 ease-out hover:text-ink",
              "[&_svg]:hidden [&_svg]:size-4 [&_svg]:shrink-0 @min-[26rem]:[&_svg]:block",
              "peer-checked:text-on-brand",
            )}
          />
        </div>
      </div>
    </Choice>
  );
}

/**
 * Many choices, e.g. the category of an expense: a row that scrolls sideways under a finger and wraps
 * on wide screens, where a mouse could not scroll it. --chip-bleed lets the row reach the edges of the
 * sheet it is in.
 */
export function ChipGroup({ legend, hideLegend, className, ...list }: ChoiceProps) {
  return (
    <Choice legend={legend} hideLegend={hideLegend} className={className}>
      <div className="-mx-(--chip-bleed,0px) flex [scrollbar-width:none] gap-2 overflow-x-auto px-(--chip-bleed,0px) py-1 md:flex-wrap">
        <RadioLabels
          {...list}
          itemClassName="relative shrink-0"
          labelClassName={cx(
            "yq-press border-[1.5px] border-line-strong px-3.5 font-medium text-ink [&_svg]:size-4.5",
            "peer-checked:border-brand peer-checked:bg-brand peer-checked:text-on-brand",
          )}
        />
      </div>
    </Choice>
  );
}
