"use client";

import { LogOut, Settings, Users } from "lucide-react";
import { useId, useState, type ToggleEvent } from "react";
import { useAccount } from "@/components/auth/account-provider";
import { MenuItem, MenuLink } from "@/components/ui/menu";
import { OneLine } from "@/components/ui/one-line";
import { FRIENDS_PATH } from "@/lib/friends/friend-link";
import { ProfilePhoto } from "./profile-photo";
import { SignOutSheet } from "./sign-out-sheet";

/**
 * The person's photo at the top right and what it opens: whose account this is, Amigos, Ajustes and
 * signing out. A native popover, as the "+" menu (AddMenu).
 */
export function AccountMenu() {
  const { email, profile } = useAccount().account;
  const menuId = `${useId()}-account-menu`;
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);

  return (
    <>
      <button
        type="button"
        popoverTarget={menuId}
        aria-expanded={open}
        aria-controls={menuId}
        className="yq-press flex size-12 items-center justify-center rounded-full"
      >
        <span className="sr-only">Tu perfil</span>
        <span aria-hidden>
          <ProfilePhoto size="md" />
        </span>
      </button>
      <div
        id={menuId}
        popover="auto"
        onToggle={(event: ToggleEvent<HTMLDivElement>) => setOpen(event.newState === "open")}
        className="yq-pop yq-account-menu w-72 max-w-[calc(100vw-2rem)] rounded-lg bg-surface-raised p-2 text-ink shadow-raised"
      >
        <div className="px-3 pt-2 pb-2.5">
          <p className="text-heading">
            <OneLine>{profile.displayName ?? ""}</OneLine>
          </p>
          <p className="text-body-sm text-ink-muted">
            <OneLine>{email}</OneLine>
          </p>
        </div>
        <ul className="flex flex-col gap-0.5">
          <MenuLink icon={<Users />} href={FRIENDS_PATH}>
            Amigos
          </MenuLink>
          <MenuLink icon={<Settings />} href="/ajustes">
            Ajustes
          </MenuLink>
          <MenuItem icon={<LogOut />} onSelect={() => setLeaving(true)}>
            Cerrar sesión
          </MenuItem>
        </ul>
      </div>
      <SignOutSheet open={leaving} onOpenChange={setLeaving} />
    </>
  );
}
