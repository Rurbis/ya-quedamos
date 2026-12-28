"use client";

import { Archive, Download, LogOut, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { JoinRequests } from "@/components/invitations/join-requests";
import { PlanRecurring } from "@/components/recurring/plan-recurring";
import { AppTopBar } from "@/components/shell/app-top-bar";
import { IconButton } from "@/components/ui/button";
import { ConfirmDialog, Sheet } from "@/components/ui/dialog";
import { ListCard, ListRow, RowIcon } from "@/components/ui/list";
import { Section } from "@/components/ui/section";
import { toast } from "@/components/ui/toaster";
import { useTask, type Leaving } from "@/components/ui/use-task";
import { queryCache } from "@/lib/data/query-cache";
import { currencyName } from "@/lib/plans/currencies";
import { planPath } from "@/lib/plans/plan-path";
import { currentMembers, deletePlan, leavePlan, updatePlan, type Plan } from "@/lib/plans/plans";
import { TRASH_DAYS } from "@/lib/plans/trash";
import { createClient } from "@/lib/supabase/client";
import { ArchivePlanDialog } from "./archive-plan-dialog";
import { PlanForm } from "./plan-form";
import { PlanMembers } from "./plan-members";
import { usePlan } from "./plan-provider";
import { plansQuery } from "./plan-queries";
import { ReadOnlyNotice } from "./read-only-notice";

function PlanDetailsCard() {
  const plan = usePlan();
  const { id, name, emoji, currency, isReadOnly, hasMovements, me } = plan;
  const [editing, setEditing] = useState(false);

  return (
    <section
      aria-label="El Plan"
      className="flex items-center gap-3.5 rounded-lg bg-surface py-4 pr-2.5 pl-4 max-xs:flex-wrap"
    >
      <span
        aria-hidden
        className="flex size-14 shrink-0 items-center justify-center rounded-full bg-panel text-[1.75rem]"
      >
        {emoji}
      </span>
      <div className="min-w-0 flex-1 max-xs:basis-full">
        <p className="text-heading wrap-anywhere text-ink">{name}</p>
        <p className="text-body-sm text-ink-muted">{`${currencyName(currency)} (${currency})`}</p>
      </div>
      {me.role === "admin" && !isReadOnly ? (
        <IconButton
          label="Editar Plan"
          icon={<Pencil aria-hidden />}
          onClick={() => setEditing(true)}
        />
      ) : null}
      <Sheet open={editing} onOpenChange={setEditing} title="Editar Plan">
        {/* Closing throws away what was not saved. */}
        {editing ? (
          <PlanForm
            details={plan}
            currencyLocked={hasMovements}
            submitLabel="Guardar"
            onSave={async (details) => {
              await updatePlan(createClient(), id, details);
              await queryCache.refresh();
              setEditing(false);
              toast("Plan guardado");
            }}
          />
        ) : null}
      </Sheet>
    </section>
  );
}

type Ending = "archive" | "leave" | "delete";

/** The ways a Plan ends for this person, or for everybody. */
function endingsFor(plan: Plan): Ending[] {
  const isAdmin = plan.me.role === "admin";
  const others = currentMembers(plan).filter(
    ({ id, userId }) => userId !== null && id !== plan.me.id,
  );
  return [
    ...(isAdmin && !plan.isReadOnly ? (["archive"] as const) : []),
    // Alone in it, nobody could open the Plan again: archiving and deleting are the way out.
    ...(others.length > 0 ? (["leave"] as const) : []),
    ...(isAdmin && !plan.hasMovements && plan.status !== "trashed" ? (["delete"] as const) : []),
  ];
}

const ROWS: Record<Ending, { icon: ReactNode; title: string; description: string }> = {
  archive: {
    icon: <Archive />,
    title: "Archivar Plan",
    description: "Se queda guardado, sin más cambios",
  },
  leave: { icon: <LogOut />, title: "Salir del Plan", description: "Con tu saldo en cero" },
  delete: {
    icon: <Trash2 />,
    title: "Eliminar Plan",
    description: `Se queda ${TRASH_DAYS} días en la papelera`,
  },
};

/** After one of these the person goes back to their Plans. Archiving asks by itself. */
type Goodbye = Exclude<Ending, "archive">;

const QUESTIONS: Record<Goodbye, { title: string; description: string; confirm: string }> = {
  leave: {
    title: "¿Salir de este Plan?",
    description: "Ya no verás sus gastos ni a sus miembros. Para volver te tienen que invitar.",
    confirm: "Salir",
  },
  delete: {
    title: "¿Eliminar este Plan?",
    description: `Se va a la papelera para todos sus miembros. Durante ${TRASH_DAYS} días un admin lo puede recuperar.`,
    confirm: "Eliminar",
  },
};

function PlanEndings() {
  const plan = usePlan();
  const router = useRouter();
  const task = useTask();
  const [archiving, setArchiving] = useState(false);
  const [asking, setAsking] = useState(false);
  const [ending, setEnding] = useState<Goodbye>("leave");
  const endings = endingsFor(plan);
  if (endings.length === 0) return null;

  const changes: Record<Goodbye, () => Promise<Leaving>> = {
    leave: () => goAway(leavePlan, "Saliste del Plan"),
    delete: () => goAway(deletePlan, "El Plan está en la papelera"),
  };

  /** Goes back to the list, which no longer has this Plan. */
  async function goAway(change: typeof leavePlan, notice: string): Promise<Leaving> {
    await change(createClient(), plan.id);
    await queryCache.load(plansQuery, { restart: true });
    router.replace("/planes");
    toast(notice);
    return "leaving";
  }

  const { title, description, confirm } = QUESTIONS[ending];
  return (
    <Section title="Este Plan">
      <ListCard>
        <ul className="divide-y divide-line">
          {endings.map((id) => {
            const row = ROWS[id];
            const isDanger = id === "delete";
            return (
              <ListRow
                key={id}
                leading={<RowIcon tone={isDanger ? "danger" : "brand"}>{row.icon}</RowIcon>}
                title={isDanger ? <span className="text-danger">{row.title}</span> : row.title}
                description={row.description}
                onSelect={() => {
                  if (id === "archive") {
                    setArchiving(true);
                    return;
                  }
                  task.clearError();
                  setEnding(id);
                  setAsking(true);
                }}
              />
            );
          })}
        </ul>
      </ListCard>
      <ArchivePlanDialog open={archiving} onOpenChange={setArchiving} />
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={title}
        description={description}
        confirmLabel={confirm}
        destructive
        loading={task.busy}
        error={task.error}
        onConfirm={() => void task.run(changes[ending])}
      />
    </Section>
  );
}

/** The files of the Plan are made on its charts screen, where the money is already counted. */
function PlanFiles() {
  const { id } = usePlan();
  return (
    <Section title="Las cuentas">
      <ListCard>
        <ul>
          <ListRow
            leading={
              <RowIcon tone="brand">
                <Download />
              </RowIcon>
            }
            title="Descargar las cuentas"
            description="Todo el Plan en Excel o en PDF"
            href={`${planPath(id, "graficas")}#descargar`}
          />
        </ul>
      </ListCard>
    </Section>
  );
}

export function PlanSettingsScreen() {
  const { id, name } = usePlan();
  return (
    <>
      <AppTopBar back={{ href: planPath(id), label: name }} title="Ajustes del Plan" />
      <div className="flex flex-col gap-8 px-4 pt-5">
        <div className="flex flex-col gap-3.5">
          <ReadOnlyNotice />
          <PlanDetailsCard />
        </div>
        <JoinRequests />
        <PlanMembers />
        <PlanRecurring />
        <PlanFiles />
        <PlanEndings />
      </div>
    </>
  );
}
