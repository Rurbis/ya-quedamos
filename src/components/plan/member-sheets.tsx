"use client";

import { Pencil, ShieldCheck, ShieldOff, UserMinus } from "lucide-react";
import { useRef, useState, type SubmitEvent } from "react";
import { PersonProfile } from "@/components/friends/person-profile";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { FormError } from "@/components/ui/form-error";
import { ListRow, RowIcon } from "@/components/ui/list";
import { toast } from "@/components/ui/toaster";
import { useTask } from "@/components/ui/use-task";
import { queryCache } from "@/lib/data/query-cache";
import { isSomebodyElse, memberActions } from "@/lib/plans/member-actions";
import {
  addPendingMember,
  removeMember,
  renamePendingMember,
  setMemberRole,
  type Member,
} from "@/lib/plans/plans";
import {
  MAX_NAME_LENGTH,
  cleanDisplayName,
  findNameProblem,
  type NameProblem,
} from "@/lib/profile/display-name";
import { createClient } from "@/lib/supabase/client";
import { usePlan } from "./plan-provider";

const NAME_PROBLEMS: Record<NameProblem, string> = {
  empty: "Escribe cómo se llama",
  long: `Es muy largo: usa hasta ${MAX_NAME_LENGTH} caracteres`,
};

type NameFormProps = {
  initialName?: string;
  submitLabel: string;
  onSave: (name: string) => Promise<void>;
};

/** The name of somebody without an account. */
function NameForm({ initialName = "", submitLabel, onSave }: Readonly<NameFormProps>) {
  const input = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(initialName);
  const [problem, setProblem] = useState<NameProblem | null>(null);
  const form = useTask();

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.busy) return;
    const cleanName = cleanDisplayName(name);
    const found = findNameProblem(cleanName);
    setProblem(found);
    if (found) {
      input.current?.focus();
      return;
    }
    void form.run(() => onSave(cleanName));
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <TextField
        ref={input}
        autoFocus
        label="Nombre"
        placeholder="Tío Juan"
        autoComplete="off"
        enterKeyHint="done"
        value={name}
        onChange={(event) => {
          setName(event.target.value);
          setProblem(null);
        }}
        error={problem ? NAME_PROBLEMS[problem] : undefined}
      />
      <FormError>{form.error}</FormError>
      <Button type="submit" block loading={form.busy}>
        {submitLabel}
      </Button>
    </form>
  );
}

/** Adds somebody without an account, or not yet. */
export function AddMemberForm({ onDone }: Readonly<{ onDone: () => void }>) {
  const { id } = usePlan();
  return (
    <NameForm
      submitLabel="Agregar al Plan"
      onSave={async (name) => {
        await addPendingMember(createClient(), id, name);
        await queryCache.refresh();
        onDone();
        toast(`${name} ya está en el Plan`);
      }}
    />
  );
}

function RemoveStep({
  member,
  onDone,
  onCancel,
}: Readonly<{ member: Member; onDone: () => void; onCancel: () => void }>) {
  const { id } = usePlan();
  const task = useTask();
  return (
    <div className="flex flex-col gap-4">
      <p className="text-body text-ink">
        Ya no verá el Plan. Lo que ya registraron con esa persona se queda como está.
      </p>
      <FormError>{task.error}</FormError>
      <div className="flex flex-col gap-2.5">
        <Button
          variant="danger"
          block
          loading={task.busy}
          onClick={() =>
            void task.run(async () => {
              await removeMember(createClient(), id, member.id);
              await queryCache.refresh();
              onDone();
              toast(`${member.name} ya no está en el Plan`);
            })
          }
        >
          Sacar del Plan
        </Button>
        <Button variant="secondary" block autoFocus onClick={onCancel}>
          Mejor no
        </Button>
      </div>
    </div>
  );
}

function ActionList({
  member,
  onDone,
  onStep,
}: Readonly<{ member: Member; onDone: () => void; onStep: (step: "rename" | "remove") => void }>) {
  const plan = usePlan();
  const actions = memberActions(plan, member);
  const task = useTask();
  if (actions.length === 0) return null;

  function changeRole(role: Member["role"]) {
    if (task.busy) return;
    void task.run(async () => {
      await setMemberRole(createClient(), plan.id, member.id, role);
      await queryCache.refresh();
      onDone();
      toast(role === "admin" ? `${member.name} ya es admin` : `${member.name} ya no es admin`);
    });
  }

  return (
    <>
      <FormError>{task.error}</FormError>
      <ul aria-busy={task.busy || undefined} className="divide-y divide-line">
        {actions.includes("promote") ? (
          <ListRow
            leading={
              <RowIcon>
                <ShieldCheck />
              </RowIcon>
            }
            title="Hacer admin"
            description="Podrá cambiar el Plan y a sus miembros"
            onSelect={() => changeRole("admin")}
          />
        ) : null}
        {actions.includes("demote") ? (
          <ListRow
            leading={
              <RowIcon>
                <ShieldOff />
              </RowIcon>
            }
            title={member.id === plan.me.id ? "Dejar de ser admin" : "Quitar como admin"}
            description="Seguirá en el Plan"
            onSelect={() => changeRole("member")}
          />
        ) : null}
        {actions.includes("rename") ? (
          <ListRow
            leading={
              <RowIcon>
                <Pencil />
              </RowIcon>
            }
            title="Cambiar nombre"
            onSelect={() => onStep("rename")}
          />
        ) : null}
        {actions.includes("remove") ? (
          <ListRow
            leading={
              <RowIcon tone="danger">
                <UserMinus />
              </RowIcon>
            }
            title={<span className="text-danger">Sacar del Plan</span>}
            description="Solo si su saldo está en cero"
            onSelect={() => onStep("remove")}
          />
        ) : null}
      </ul>
    </>
  );
}

/** Somebody without a profile to show: they have no account, or they deleted it. */
function NoProfile({ member }: Readonly<{ member: Member }>) {
  return (
    <div className="flex items-center gap-3.5">
      <Avatar
        size="lg"
        name={member.name}
        colorIndex={member.position}
        pending={member.status === "active"}
      />
      <p className="min-w-0 flex-1 text-body text-pretty text-ink">
        {member.status === "active"
          ? "Está en el Plan sin cuenta, así que no tiene perfil. Si un admin le manda un link, al entrar se puede quedar con este lugar y sus gastos."
          : "Eliminó su cuenta. Sus gastos se quedan para que las cuentas no cambien."}
      </p>
    </div>
  );
}

/** Who a member is, and what an admin can do with them. Open while there is a member. */
export function MemberSheet({
  member,
  onClose,
}: Readonly<{ member: Member | undefined; onClose: () => void }>) {
  const plan = usePlan();
  const [step, setStep] = useState<"actions" | "rename" | "remove">("actions");

  function close() {
    setStep("actions");
    onClose();
  }

  const titles = {
    actions: member?.name,
    rename: "Cambiar nombre",
    remove: `¿Sacar a ${member?.name}?`,
  };

  return (
    <Sheet open={member !== undefined} onOpenChange={close} title={titles[step]}>
      {member === undefined ? null : step === "actions" ? (
        isSomebodyElse(plan, member) && member.userId !== null ? (
          <PersonProfile
            person={{ id: member.userId, name: member.name }}
            colorIndex={member.position}
            onGone={close}
          >
            <ActionList member={member} onDone={close} onStep={setStep} />
          </PersonProfile>
        ) : (
          <div className="flex flex-col gap-4">
            {member.id === plan.me.id ? null : <NoProfile member={member} />}
            <ActionList member={member} onDone={close} onStep={setStep} />
          </div>
        )
      ) : step === "rename" ? (
        <NameForm
          initialName={member.name}
          submitLabel="Guardar"
          onSave={async (name) => {
            await renamePendingMember(createClient(), plan.id, member.id, name);
            await queryCache.refresh();
            close();
            toast("Nombre guardado");
          }}
        />
      ) : (
        <RemoveStep member={member} onDone={close} onCancel={() => setStep("actions")} />
      )}
    </Sheet>
  );
}
