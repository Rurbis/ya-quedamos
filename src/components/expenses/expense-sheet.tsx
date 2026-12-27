"use client";

import { ChartPie, HandCoins, Repeat, Sparkles, TriangleAlert } from "lucide-react";
import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type ReactNode,
  type SubmitEvent,
} from "react";
import { DiscardTicket } from "@/components/receipts/discard-ticket";
import { SimilarExpense } from "@/components/receipts/known-expense";
import { TicketRow } from "@/components/receipts/ticket-row";
import { useTicketScan } from "@/components/receipts/use-ticket-scan";
import { useUnsavedTickets } from "@/components/receipts/use-unsaved-tickets";
import { RepeatSheet, nextOfNew } from "@/components/recurring/repeat-sheet";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { AmountEntry, TextAreaField, TextField } from "@/components/ui/field";
import { FormError } from "@/components/ui/form-error";
import { ListRow, RowIcon } from "@/components/ui/list";
import { ChipGroup, SegmentedControl } from "@/components/ui/segmented-control";
import { toast } from "@/components/ui/toaster";
import type { LayerState } from "@/components/ui/use-modal-dialog";
import { useTask } from "@/components/ui/use-task";
import { queryCache } from "@/lib/data/query-cache";
import { nameDayInside, toDay } from "@/lib/dates/format-date";
import { isCategory } from "@/lib/expenses/categories";
import {
  crowdOf,
  describeDraft,
  describePayers,
  describeProblem,
  describeSplit,
  formatPercent,
} from "@/lib/expenses/describe-expense";
import {
  categoryOf,
  draftOf,
  readDraft,
  withNewcomers,
  withToday,
  type DraftReading,
  type ExpenseDraft,
  type NewTicket,
} from "@/lib/expenses/draft";
import {
  FIRST_DAY,
  MAX_DESCRIPTION_LENGTH,
  MAX_NOTE_LENGTH,
  createExpense,
  updateExpense,
  type Expense,
  type ExpenseDetails,
} from "@/lib/expenses/expenses";
import { formatMoney } from "@/lib/money/format-money";
import type { Plan } from "@/lib/plans/plans";
import { startForm, withReading, type ExpenseStart } from "@/lib/receipts/kept-form";
import type { Hints } from "@/lib/receipts/review";
import { removeTicket, uploadTicket } from "@/lib/receipts/tickets";
import { unsavedTickets } from "@/lib/receipts/unsaved-tickets";
import { asExpense, updateRecurring, type Recurring } from "@/lib/recurring/recurring";
import {
  FREQUENCIES,
  FREQUENCY_NAMES,
  addDays,
  describeSchedule,
  firstOnOrAfter,
  isFrequency,
  todayInMexico,
  type Frequency,
} from "@/lib/recurring/schedule";
import { createClient } from "@/lib/supabase/client";
import { CATEGORY_OPTIONS } from "./expense-icon";
import { PayersSheet, SplitSheet } from "./people-sheets";

const AMOUNT_PROBLEMS: Record<NonNullable<DraftReading["problems"]["amount"]>, string> = {
  missing: "Escribe cuánto fue, por ejemplo 150.50",
  unreadable: "Ese monto no se entiende. Escríbelo así: 1,250.50",
  too_large: "Es demasiado: el máximo son mil millones",
};

/** Brings the chosen category into view, also when the description chose it. */
function useChosenInView(category: string | null) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The sheet opens right after this: before that, nothing has a size.
    const frame = requestAnimationFrame(() => {
      const chip = ref.current?.querySelector("input:checked")?.parentElement;
      const row = chip?.parentElement;
      if (!chip || !row) return;
      const { left, width } = chip.getBoundingClientRect();
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      row.scrollBy({
        left: left - row.getBoundingClientRect().left - (row.clientWidth - width) / 2,
        behavior: still ? "instant" : "smooth",
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [category]);
  return ref;
}

/** What to check in what the AI read, next to where it is fixed. Goes away once it is changed. */
function Hint({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <span className="flex items-start gap-1.5 text-body-sm text-warning">
      <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0 wrap-break-word">{children}</span>
    </span>
  );
}

/** Always there after the AI fills the form (SPEC §6), and the first thing that is read out loud. */
function AiNotice({ takesFocus }: Readonly<{ takesFocus: boolean }>) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (takesFocus) ref.current?.focus();
  }, [takesFocus]);
  return (
    <p
      ref={ref}
      tabIndex={-1}
      data-autofocus
      className="flex items-start gap-2.5 rounded-md bg-brand-tint px-4 py-3 text-body-sm text-ink outline-none"
    >
      <Sparkles aria-hidden className="mt-0.5 size-4.5 shrink-0 text-brand-ink" />
      <span className="min-w-0">
        Esta información fue leída por inteligencia artificial y puede contener errores, sobre todo
        en precios y cantidades. Revísala antes de guardar.
      </span>
    </p>
  );
}

/** "No se repite", or how it does and when the next one is written down. */
function RepeatRow({
  repeats,
  spentOn,
  onSelect,
}: Readonly<{ repeats: Frequency | null; spentOn: string; onSelect: () => void }>) {
  const next = repeats && nextOfNew(repeats, spentOn);
  return (
    <ListRow
      leading={
        <RowIcon>
          <Repeat />
        </RowIcon>
      }
      title={repeats ? `Se repite ${FREQUENCY_NAMES[repeats].toLowerCase()}` : "No se repite"}
      description={
        next
          ? `El siguiente se anota solo ${nameDayInside(next)}`
          : "Para la renta, el internet o lo que se paga seguido"
      }
      // The day must be read whole.
      wrap
      onSelect={onSelect}
    />
  );
}

/** After the last change, how long until it is kept: nobody types one letter at a time. */
const KEEP_MS = 400;

const FREQUENCY_OPTIONS = FREQUENCIES.map((value) => ({
  value,
  // "Semana", "Quincena", "Mes": the legend says "Se repite cada".
  label: FREQUENCY_NAMES[value].replace(/^Cada (.)/, (_, first: string) => first.toUpperCase()),
}));

/** When the next one of a recurring expense falls, from the day chosen as "Siguiente vez". */
function describeNext(frequency: Frequency, day: string): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return undefined;
  const first = firstOnOrAfter(frequency, day);
  const schedule = describeSchedule(frequency, first);
  return first === day
    ? `${schedule}, desde ${nameDayInside(first)}`
    : `Toca ${nameDayInside(first)}: ${schedule.toLowerCase()}`;
}

type ExpenseSheetProps = LayerState & {
  plan: Plan;
  /** The one to change. Without it, the sheet adds a new one. */
  expense?: Expense;
  /** A recurring expense to change: the ones still to come. */
  recurring?: Recurring;
  /** The ticket that a new one starts from. */
  start?: ExpenseStart;
  onSaved?: (expenseId: string) => void;
  /** It was closed halfway and it waits as a draft in "Escanear": here, the next one starts over. */
  onKept?: () => void;
};

/**
 * Adds an expense or changes one. What was typed lives as long as this component: give it another `key`
 * to start over. One that came from a ticket is also kept on the device until it is saved.
 */
export function ExpenseSheet({
  open,
  onOpenChange,
  plan,
  expense: latestExpense,
  recurring: latestRecurring,
  start,
  onSaved,
  onKept,
}: ExpenseSheetProps) {
  // As it was when they started to change it. If somebody else saves another version meanwhile, the
  // database compares it with this one and refuses, instead of erasing what the other person did.
  const [expense] = useState(latestExpense);
  const [recurring] = useState(latestRecurring);
  // A recurring one is changed in the same form, as an expense on its next day.
  const [saved] = useState(() => (recurring ? asExpense(recurring) : expense));
  const [frequency, setFrequency] = useState<Frequency>(recurring?.frequency ?? "monthly");
  const { currency } = plan;
  const formId = useId();
  const amountRef = useRef<HTMLInputElement>(null);
  const dayRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<"payers" | "split" | "repeats" | null>(null);
  const [tried, setTried] = useState(false);
  const task = useTask();

  // Who can take part: those who are in the Plan, and those who already were in this expense.
  const taken = new Set(
    [...(saved?.payers ?? []), ...(saved?.split ?? [])].map(({ memberId }) => memberId),
  );
  const people = plan.members.filter(({ id, status }) => status === "active" || taken.has(id));
  const ids = people.map(({ id }) => id);
  const crowd = crowdOf(plan);

  const [first] = useState(() => startForm(start, { me: plan.me.id, people: ids, today: toDay() }));
  const newId = first.expenseId;
  const [draft, setDraft] = useState<ExpenseDraft>(() =>
    saved ? draftOf(saved, currency) : first.draft,
  );
  // Only a new one can repeat: an expense that already exists does not become recurring.
  const [repeats, setRepeats] = useState(first.repeats);
  // This form is ready before it opens, and the Plan can change meanwhile: somebody new is accepted, or
  // added without an account. An expense that already exists keeps who it had.
  const [known, setKnown] = useState(saved ? ids : first.people);
  const newcomers = saved ? [] : ids.filter((id) => !known.includes(id));
  if (newcomers.length > 0) {
    setKnown([...known, ...newcomers]);
    setDraft((current) => withNewcomers(current, known, newcomers));
  }
  // Null: nothing here was read by the AI.
  const [hints, setHints] = useState<Hints | null>(first.hints);
  const [readTicketId, setReadTicketId] = useState(first.readTicketId);
  function change(changes: Partial<ExpenseDraft>) {
    setDraft((current) => ({ ...current, ...changes }));
    setHints(
      (current) =>
        current &&
        Object.fromEntries(Object.entries(current).filter(([field]) => !(field in changes))),
    );
  }
  const scan = useTicketScan(plan, {
    onRead(read, ticket) {
      setDraft((current) => withReading(current, read));
      setHints(read.hints);
      setReadTicketId(ticket.id);
    },
  });

  // What came from a ticket is kept on the device while it is not saved, so that closing the app or
  // this sheet does not waste the reading.
  const unsaved = useUnsavedTickets().get(plan.me.id);
  const [isKept, setIsKept] = useState(start !== undefined);
  const isSaved = useRef(false);
  function keep() {
    if (isSaved.current) return;
    const { ticket, ...rest } = draft;
    unsavedTickets.change(plan.me.id, () => ({
      ticket: typeof ticket === "string" ? null : ticket,
      form: { draft: rest, hints, readTicketId, repeats, people: known, expenseId: newId },
    }));
  }
  const keepLatest = useEffectEvent(keep);
  useEffect(() => {
    if (!open || !isKept) return;
    const timer = setTimeout(() => keepLatest(), KEEP_MS);
    return () => clearTimeout(timer);
  }, [open, isKept, draft, hints, readTicketId, repeats, known]);

  function changeOpen(isOpen: boolean) {
    // Not after saving it: then `open` is no longer true.
    if (!isOpen && open && isKept && !isSaved.current) {
      keep();
      toast("Tu ticket quedó como borrador", {
        description: `Para continuar, toca Escanear en «${plan.name}».`,
      });
      onKept?.();
    }
    onOpenChange(isOpen);
  }

  /** The photo to read, while it waits for them to give up the other draft of this Plan. */
  const [waiting, setWaiting] = useState<NewTicket | null>(null);
  function readWithAi(ticket: NewTicket) {
    setIsKept(true);
    keep();
    void scan.read(ticket, { evenIfSame: scan.same !== null });
  }
  function askToRead(ticket: NewTicket) {
    if (unsaved && !isKept) setWaiting(ticket);
    else readWithAi(ticket);
  }

  // Where they wrote it down it may already be tomorrow.
  const today = toDay();
  const [lastSeen, setLastSeen] = useState(today);
  if (lastSeen !== today) {
    setLastSeen(today);
    if (!saved) setDraft((current) => withToday(current, lastSeen, today));
  }
  // A recurring one is due after today and within a year, in central Mexico, as the database says.
  const mexico = todayInMexico();
  const [firstDay, lastDay] = recurring
    ? [addDays(mexico, 1), addDays(mexico, 366)]
    : [FIRST_DAY, expense && expense.spentOn > today ? expense.spentOn : today];
  const reading = readDraft(draft, ids, currency, lastDay, firstDay);
  const { problems, details } = reading;
  const category = categoryOf(draft);
  const chips = useChosenInView(category);
  const isRead = typeof draft.ticket === "object" && draft.ticket?.id === readTicketId;

  const money = (value: number) => formatMoney(value, currency);
  const showsAmountProblem =
    problems.amount !== null && (tried || problems.amount !== "missing") ? problems.amount : null;

  async function save(read: Omit<ExpenseDetails, "receiptPath">) {
    const client = createClient();
    const { ticket } = draft;
    const receiptPath =
      ticket === null || typeof ticket === "string"
        ? ticket
        : await uploadTicket(client, plan.id, ticket);
    const ready = { ...read, receiptPath };
    if (recurring) {
      try {
        await updateRecurring(client, plan.id, recurring, ready, frequency);
      } catch (cause) {
        void queryCache.refresh();
        throw cause;
      }
    } else if (expense) {
      try {
        await updateExpense(client, plan.id, expense, ready);
      } catch (cause) {
        // Maybe somebody else changed it: leave the new version ready behind the sheet.
        void queryCache.refresh();
        throw cause;
      }
      if (expense.receiptPath !== null && expense.receiptPath !== receiptPath) {
        // The expense is already saved: if this fails, the daily cleaning takes the old photo away.
        await Promise.allSettled([removeTicket(client, expense.receiptPath)]);
      }
    } else {
      await createExpense(client, plan.id, newId, ready, repeats);
      isSaved.current = true;
      if (isKept) unsavedTickets.remove(plan.me.id);
    }
    await queryCache.refresh();
    onOpenChange(false);
    const repeating = recurring ? frequency : saved ? null : repeats;
    const often = repeating ? ` · ${FREQUENCY_NAMES[repeating].toLowerCase()}` : "";
    toast(
      recurring ? "Gasto recurrente actualizado" : expense ? "Gasto actualizado" : "Gasto guardado",
      { description: `${ready.description} · ${money(ready.amountMinor)}${often}` },
    );
    onSaved?.(saved?.id ?? newId);
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (task.busy) return;
    setTried(true);
    // Straight to the first thing that needs fixing.
    if (problems.amount) amountRef.current?.focus();
    else if (problems.payers) setStep("payers");
    else if (problems.split) setStep("split");
    else if (problems.day) dayRef.current?.focus();
    else if (details) {
      // They already know what it says: no need to wait for the AI.
      scan.cancel();
      void task.run(() => save(details));
    }
  }

  const layer = (name: NonNullable<typeof step>) => ({
    open: step === name,
    onOpenChange: (isOpen: boolean) =>
      setStep((current) => (isOpen ? name : current === name ? null : current)),
  });
  const stepState = (name: "payers" | "split") => ({
    ...layer(name),
    draft,
    reading,
    people,
    crowd,
    currency,
    onChange: change,
  });

  const payers = reading.payers.length > 0 ? reading.payers : [{ memberId: draft.payerId }];
  return (
    <>
      <Sheet
        open={open}
        onOpenChange={changeOpen}
        title={recurring ? "Editar gasto recurrente" : expense ? "Editar gasto" : "Nuevo gasto"}
        footer={
          <div className="flex flex-col gap-2.5">
            <FormError>{task.error}</FormError>
            <Button block type="submit" form={formId} loading={task.busy}>
              {saved ? "Guardar cambios" : "Guardar gasto"}
            </Button>
          </div>
        }
      >
        <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-5">
          {hints ? (
            <>
              <AiNotice key={readTicketId} takesFocus={readTicketId !== first.readTicketId} />
              <SimilarExpense
                plan={plan}
                amountMinor={reading.amountMinor}
                spentOn={draft.spentOn}
              />
            </>
          ) : null}
          <div className="flex flex-col gap-2">
            <AmountEntry
              ref={amountRef}
              data-autofocus={hints ? undefined : true}
              label="Monto del gasto"
              currency={currency}
              maxLength={16}
              value={draft.amount}
              onChange={(event) => change({ amount: event.target.value })}
              help={
                showsAmountProblem
                  ? undefined
                  : describeDraft(crowd, draft, reading, draft.payerId, currency)
              }
              error={showsAmountProblem ? AMOUNT_PROBLEMS[showsAmountProblem] : undefined}
            />
            {hints?.amount ? <Hint>{hints.amount}</Hint> : null}
          </div>
          <TextField
            label="¿En qué se fue?"
            placeholder="Tacos, gasolina, el súper…"
            autoComplete="off"
            enterKeyHint="done"
            maxLength={MAX_DESCRIPTION_LENGTH}
            value={draft.description}
            onChange={(event) => change({ description: event.target.value })}
            help={hints?.description && <Hint>{hints.description}</Hint>}
          />
          <div ref={chips}>
            <ChipGroup
              legend="Categoría"
              name="category"
              options={CATEGORY_OPTIONS}
              value={category ?? ""}
              onValueChange={(value) => {
                if (isCategory(value)) change({ category: value });
              }}
            />
          </div>
          <ul className="divide-y divide-line border-y border-line">
            <ListRow
              leading={
                <RowIcon>
                  <HandCoins />
                </RowIcon>
              }
              title={describePayers(crowd, payers)}
              description={
                draft.severalPayers && problems.payers ? (
                  <span className="text-danger">
                    {describeProblem(crowd, problems.payers, money)}
                  </span>
                ) : (
                  "Cambiar quién pagó"
                )
              }
              onSelect={() => setStep("payers")}
            />
            <ListRow
              leading={
                <RowIcon>
                  <ChartPie />
                </RowIcon>
              }
              title={describeSplit(crowd, draft.method, reading.split)}
              description={
                problems.split && (problems.split.kind !== "gap" || reading.amountMinor) ? (
                  <span className="text-danger">
                    {describeProblem(
                      crowd,
                      problems.split,
                      draft.method === "percent" ? formatPercent : money,
                    )}
                  </span>
                ) : hints?.items ? (
                  <span className="text-warning">{hints.items}</span>
                ) : draft.items.length > 0 && draft.method !== "items" ? (
                  "Toca para dividir por artículo"
                ) : (
                  "Cambiar cómo se divide"
                )
              }
              onSelect={() => setStep("split")}
            />
            {recurring ? null : (
              <TicketRow
                plan={plan}
                ticket={draft.ticket}
                onChange={(ticket) => {
                  scan.cancel();
                  change({ ticket });
                }}
                onRead={expense || isRead ? undefined : askToRead}
                reading={scan.reading}
                error={scan.error}
                same={scan.same}
              />
            )}
            {saved ? null : (
              <RepeatRow
                repeats={repeats}
                spentOn={draft.spentOn}
                onSelect={() => setStep("repeats")}
              />
            )}
          </ul>
          {recurring ? (
            <SegmentedControl
              legend="Se repite cada"
              name="frequency"
              options={FREQUENCY_OPTIONS}
              value={frequency}
              onValueChange={(value) => {
                if (isFrequency(value)) setFrequency(value);
              }}
            />
          ) : null}
          <TextField
            ref={dayRef}
            type="date"
            label={recurring ? "Siguiente vez" : "Fecha"}
            min={firstDay}
            max={lastDay}
            value={draft.spentOn}
            onChange={(event) => change({ spentOn: event.target.value })}
            error={
              problems.day
                ? recurring
                  ? "Elige un día después de hoy, dentro del próximo año"
                  : "Elige la fecha de hoy o una anterior"
                : undefined
            }
            help={
              recurring
                ? describeNext(frequency, draft.spentOn)
                : hints?.spentOn && <Hint>{hints.spentOn}</Hint>
            }
          />
          <TextAreaField
            label="Nota"
            placeholder="Algo que convenga recordar (opcional)"
            rows={2}
            maxLength={MAX_NOTE_LENGTH}
            value={draft.notes}
            onChange={(event) => change({ notes: event.target.value })}
          />
        </form>
      </Sheet>
      <PayersSheet {...stepState("payers")} />
      <SplitSheet {...stepState("split")} />
      {unsaved ? (
        <DiscardTicket
          open={waiting !== null}
          onOpenChange={() => setWaiting(null)}
          ticket={unsaved}
          confirmLabel="Descartar y leer este"
          onConfirm={() => {
            if (waiting) readWithAi(waiting);
            setWaiting(null);
          }}
        />
      ) : null}
      {saved ? null : (
        <RepeatSheet
          {...layer("repeats")}
          value={repeats}
          spentOn={draft.spentOn}
          hasTicket={draft.ticket !== null}
          onChange={setRepeats}
        />
      )}
    </>
  );
}
