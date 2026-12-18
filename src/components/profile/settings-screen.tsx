"use client";

import { KeyRound, LogOut, Pencil, UserX } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { useAccount } from "@/components/auth/account-provider";
import { FormError } from "@/components/auth/auth-parts";
import { useTask } from "@/components/auth/use-task";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { IconButton, Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { ListCard, ListRow } from "@/components/ui/list";
import { toast } from "@/components/ui/toaster";
import { withReturnPath } from "@/lib/auth/return-path";
import { saveProfile } from "@/lib/profile/profile";
import { createClient } from "@/lib/supabase/client";
import type { ThemePreference } from "@/lib/theme/theme";
import { DeleteAccountSheet } from "./delete-account-sheet";
import { ProfileForm } from "./profile-form";
import { ProfilePhoto } from "./profile-photo";

const SETTINGS_PATH = "/ajustes";

function Section({
  title,
  description,
  children,
}: Readonly<{ title: string; description?: string; children: ReactNode }>) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-title text-ink">
          {title}
        </h2>
        {description ? <p className="text-body-sm text-ink-muted">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

function ProfileCard() {
  const { account } = useAccount();
  const [editing, setEditing] = useState(false);

  return (
    <section
      aria-label="Tu perfil"
      className="flex items-center gap-3.5 rounded-lg bg-surface py-4 pr-2.5 pl-4 max-xs:flex-wrap"
    >
      <ProfilePhoto />
      <div className="min-w-0 flex-1 max-xs:basis-full">
        <p className="text-heading wrap-anywhere text-ink">{account.profile.displayName}</p>
        <p className="text-body-sm wrap-anywhere text-ink-muted">{account.email}</p>
      </div>
      <IconButton
        label="Editar perfil"
        icon={<Pencil aria-hidden />}
        onClick={() => setEditing(true)}
      />
      <Sheet open={editing} onOpenChange={setEditing} title="Editar perfil">
        {/* Closing throws away what was not saved. */}
        {editing ? (
          <ProfileForm
            submitLabel="Guardar"
            onSaved={() => {
              setEditing(false);
              toast("Perfil guardado");
            }}
          />
        ) : null}
      </Sheet>
    </section>
  );
}

function SignOutSheet({
  open,
  onOpenChange,
}: Readonly<{ open: boolean; onOpenChange: (open: boolean) => void }>) {
  const { signOut } = useAccount();
  const here = useTask();
  const everywhere = useTask();

  const leave = (task: typeof here, scope: "local" | "global") => {
    if (here.busy || everywhere.busy) return;
    void task.run(async () => {
      await signOut(scope);
      return "leaving";
    });
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Cerrar sesión"
      description="Tus datos se quedan guardados en tu cuenta."
    >
      <div className="flex flex-col gap-2.5">
        <FormError>{here.error ?? everywhere.error}</FormError>
        <Button block loading={here.busy} onClick={() => leave(here, "local")}>
          En este dispositivo
        </Button>
        <Button
          block
          variant="secondary"
          loading={everywhere.busy}
          onClick={() => leave(everywhere, "global")}
        >
          En todos mis dispositivos
        </Button>
      </div>
    </Sheet>
  );
}

const rowIcon = "flex size-11 items-center justify-center rounded-full [&_svg]:size-5";

export function SettingsScreen() {
  const { account, updateProfile } = useAccount();
  const [open, setOpen] = useState<"sign-out" | "delete" | null>(null);

  async function saveTheme(theme: ThemePreference) {
    try {
      await saveProfile(createClient(), account.id, { theme });
      updateProfile({ theme });
    } catch {
      toast.error("El tema cambió aquí, pero no pudimos guardarlo en tu cuenta.");
    }
  }

  return (
    <div className="flex flex-col gap-8 px-4 pt-5">
      <ProfileCard />
      <Section
        title="Apariencia"
        description="Automático sigue el tema de tu celular o computadora."
      >
        <ThemeSwitcher onChoose={(theme) => void saveTheme(theme)} />
      </Section>
      <Section title="Cuenta">
        <ListCard>
          <ul className="divide-y divide-line">
            <ListRow
              leading={
                <span className={`${rowIcon} bg-brand-tint text-brand-ink`}>
                  <KeyRound aria-hidden />
                </span>
              }
              title="Contraseña"
              description="Crea una o cámbiala"
              href={withReturnPath("/contrasena", SETTINGS_PATH)}
            />
            <ListRow
              leading={
                <span className={`${rowIcon} bg-brand-tint text-brand-ink`}>
                  <LogOut aria-hidden />
                </span>
              }
              title="Cerrar sesión"
              description="Aquí o en todos tus dispositivos"
              onSelect={() => setOpen("sign-out")}
            />
            <ListRow
              leading={
                <span className={`${rowIcon} bg-danger/12 text-danger`}>
                  <UserX aria-hidden />
                </span>
              }
              title={<span className="text-danger">Eliminar mi cuenta</span>}
              description="Borra tus datos para siempre"
              onSelect={() => setOpen("delete")}
            />
          </ul>
        </ListCard>
      </Section>
      <SignOutSheet open={open === "sign-out"} onOpenChange={() => setOpen(null)} />
      <DeleteAccountSheet
        open={open === "delete"}
        onOpenChange={() => setOpen(null)}
        returnPath={SETTINGS_PATH}
      />
    </div>
  );
}
