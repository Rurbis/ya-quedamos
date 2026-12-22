"use client";

import { useId, useState, type ReactNode } from "react";
import { cx } from "@/lib/cx";

type SwitchProps = {
  label: ReactNode;
  description?: ReactNode;
  /** Controlled state. Leave undefined and use defaultChecked to let the switch keep its own. */
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
};

/**
 * On/off setting that applies at once (no "Guardar" needed). The whole row toggles it, so the touch
 * target is the row (44 px), not the 32 px track.
 */
export function Switch({
  label,
  description,
  checked,
  defaultChecked = false,
  onCheckedChange,
  disabled = false,
  className,
}: SwitchProps) {
  const [ownChecked, setOwnChecked] = useState(defaultChecked);
  const isOn = checked ?? ownChecked;
  const labelId = useId();
  const descriptionId = useId();

  function toggle() {
    const next = !isOn;
    if (checked === undefined) setOwnChecked(next);
    onCheckedChange?.(next);
  }

  return (
    <label
      className={cx(
        // With very large text the switch goes under its label rather than squeezing it.
        "flex min-h-11 cursor-pointer items-center justify-between gap-4 max-xs:flex-wrap max-xs:gap-y-1.5",
        disabled && "cursor-not-allowed opacity-50",
        className,
      )}
    >
      <span className="flex min-w-0 flex-col">
        <span id={labelId} className="text-body text-ink">
          {label}
        </span>
        {description ? (
          <span id={descriptionId} className="text-body-sm text-ink-muted">
            {description}
          </span>
        ) : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={isOn}
        aria-labelledby={labelId}
        aria-describedby={description ? descriptionId : undefined}
        disabled={disabled}
        onClick={toggle}
        className={cx(
          "relative inline-flex h-8 w-13 shrink-0 cursor-[inherit] items-center rounded-full border-[1.5px] transition-colors duration-200 ease-out",
          isOn ? "border-brand bg-brand" : "border-line-strong bg-canvas",
        )}
      >
        <span
          aria-hidden
          className={cx(
            "size-5.5 rounded-full transition-[translate,background-color] duration-400 ease-spring motion-reduce:transition-none",
            isOn ? "translate-x-6 bg-on-brand" : "translate-x-[3.5px] bg-line-strong",
          )}
        />
      </button>
    </label>
  );
}
