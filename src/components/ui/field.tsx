import { ChevronDown, CircleAlert } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";
import { currencySymbol } from "@/lib/money/format-money";
import { cx } from "@/lib/cx";

/*
 * Form fields: a visible label above, optional help below, and an error with an icon under it.
 * The control is tied to both through aria-describedby, and marked aria-invalid on error.
 * Server-safe (no client hooks), so pages can render them directly.
 */

type FieldText = {
  /** Visible label. Never replaced by a placeholder. */
  label: ReactNode;
  help?: ReactNode;
  /** What is wrong and how to fix it, e.g. "Escribe un monto mayor a cero". */
  error?: ReactNode;
};

const CONTROL =
  "w-full rounded-md border border-line-strong bg-surface px-3.5 text-body text-ink " +
  "placeholder:text-ink-muted transition-colors duration-120 ease-out " +
  "aria-[invalid=true]:border-danger disabled:cursor-not-allowed disabled:opacity-50";

function useFieldIds(id: string | undefined) {
  const generated = useId();
  const controlId = id ?? generated;
  return { controlId, helpId: `${controlId}-help`, errorId: `${controlId}-error` };
}

function describedBy(
  ids: ReturnType<typeof useFieldIds>,
  { help, error }: FieldText,
  ...extra: (string | undefined)[]
): string | undefined {
  const list = [help ? ids.helpId : undefined, error ? ids.errorId : undefined, ...extra].filter(
    Boolean,
  );
  return list.length > 0 ? list.join(" ") : undefined;
}

function FieldShell({
  ids,
  label,
  help,
  error,
  className,
  children,
}: FieldText & { ids: ReturnType<typeof useFieldIds>; className?: string; children: ReactNode }) {
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={ids.controlId} className="text-label text-ink">
        {label}
      </label>
      {children}
      {help ? (
        <p id={ids.helpId} className="text-body-sm text-ink-muted">
          {help}
        </p>
      ) : null}
      {error ? (
        <p id={ids.errorId} className="flex items-start gap-1.5 text-body-sm text-danger">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

type TextFieldProps = FieldText & Omit<ComponentProps<"input">, "id"> & { id?: string };

export function TextField({ id, label, help, error, className, ...props }: TextFieldProps) {
  const ids = useFieldIds(id);
  return (
    <FieldShell ids={ids} label={label} help={help} error={error} className={className}>
      <input
        {...props}
        id={ids.controlId}
        aria-describedby={describedBy(ids, { label, help, error })}
        aria-invalid={error ? true : undefined}
        className={cx(CONTROL, "h-12")}
      />
    </FieldShell>
  );
}

type MoneyFieldProps = FieldText &
  Omit<ComponentProps<"input">, "id" | "type" | "inputMode"> & {
    id?: string;
    /** ISO 4217 code of the Plan, e.g. "MXN". Read the value with parseMoney(text, currency). */
    currency: string;
  };

/** Amount input: decimal keypad on phones, the currency symbol inside, tabular figures. */
export function MoneyField({
  id,
  label,
  help,
  error,
  currency,
  className,
  ...props
}: MoneyFieldProps) {
  const ids = useFieldIds(id);
  const symbol = currencySymbol(currency);
  return (
    <FieldShell
      ids={ids}
      label={
        <>
          {label}
          <span className="sr-only"> ({currency})</span>
        </>
      }
      help={help}
      error={error}
      className={className}
    >
      <div className="relative">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-body text-ink-muted"
        >
          {symbol}
        </span>
        <input
          autoComplete="off"
          enterKeyHint="done"
          {...props}
          id={ids.controlId}
          type="text"
          inputMode="decimal"
          aria-describedby={describedBy(ids, { label, help, error })}
          aria-invalid={error ? true : undefined}
          className={cx(CONTROL, "h-12 tabular-nums", symbol.length > 1 ? "pl-14" : "pl-8")}
        />
      </div>
    </FieldShell>
  );
}

type TextAreaFieldProps = FieldText & Omit<ComponentProps<"textarea">, "id"> & { id?: string };

export function TextAreaField({
  id,
  label,
  help,
  error,
  className,
  rows = 3,
  ...props
}: TextAreaFieldProps) {
  const ids = useFieldIds(id);
  return (
    <FieldShell ids={ids} label={label} help={help} error={error} className={className}>
      <textarea
        {...props}
        rows={rows}
        id={ids.controlId}
        aria-describedby={describedBy(ids, { label, help, error })}
        aria-invalid={error ? true : undefined}
        className={cx(CONTROL, "min-h-24 resize-y py-3")}
      />
    </FieldShell>
  );
}

type SelectFieldProps = FieldText & Omit<ComponentProps<"select">, "id"> & { id?: string };

/** Native select: the phone's own picker is the most usable one. */
export function SelectField({
  id,
  label,
  help,
  error,
  className,
  children,
  ...props
}: SelectFieldProps) {
  const ids = useFieldIds(id);
  return (
    <FieldShell ids={ids} label={label} help={help} error={error} className={className}>
      <div className="relative">
        <select
          {...props}
          id={ids.controlId}
          aria-describedby={describedBy(ids, { label, help, error })}
          aria-invalid={error ? true : undefined}
          className={cx(CONTROL, "h-12 appearance-none pr-11")}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-3.5 size-5 -translate-y-1/2 text-ink-muted"
        />
      </div>
    </FieldShell>
  );
}

type CheckboxProps = Omit<ComponentProps<"input">, "type"> & { label: ReactNode };

/** The whole row is the touch target, so it stays at 44 px even though the box is 20 px. */
export function Checkbox({ label, className, ...props }: CheckboxProps) {
  return (
    <label
      className={cx(
        "flex min-h-11 cursor-pointer items-center gap-3 text-body text-ink",
        className,
      )}
    >
      <input type="checkbox" {...props} className="size-5 shrink-0 cursor-pointer accent-brand" />
      <span>{label}</span>
    </label>
  );
}
