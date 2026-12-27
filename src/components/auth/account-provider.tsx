"use client";

import { isAuthRetryableFetchError, type User } from "@supabase/supabase-js";
import { RotateCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { chooseTheme, currentTheme } from "@/components/theme/theme-store";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/screen-states";
import { describeError } from "@/lib/errors/describe-error";
import { entryPath, SIGN_IN_PATH } from "@/lib/auth/entry-path";
import { readLastMethod } from "@/lib/auth/last-method";
import { readReturnPath, safeReturnPath, withReturnPath } from "@/lib/auth/return-path";
import { queryCache } from "@/lib/data/query-cache";
import { cleanDisplayName } from "@/lib/profile/display-name";
import { loadProfile, type Profile } from "@/lib/profile/profile";
import { forgetDevices } from "@/lib/push/device";
import { unsavedTickets } from "@/lib/receipts/unsaved-tickets";
import { createClient } from "@/lib/supabase/client";

export type Account = {
  id: string;
  email: string;
  /** The name Google gave, to fill in the welcome screen. Anyone can edit it: never trust it. */
  suggestedName: string;
  profile: Profile;
};

type AccountContextValue = {
  account: Account;
  /** Shows a change that was already saved. */
  updateProfile: (changes: Partial<Profile>) => void;
  /** Closes the session here ("local") or on every device ("global") and goes to the given screen. */
  signOut: (scope: "local" | "global", destination?: string) => Promise<void>;
};

const AccountContext = createContext<AccountContextValue | null>(null);

export function useAccount(): AccountContextValue {
  const value = useContext(AccountContext);
  if (!value) throw new Error("useAccount needs an AccountProvider above it");
  return value;
}

function suggestName({ user_metadata: metadata }: User): string {
  const name: unknown = metadata.full_name ?? metadata.name;
  return typeof name === "string" ? cleanDisplayName(name) : "";
}

type State =
  | { status: "loading" }
  | { status: "failed"; message: string }
  | { status: "ready"; account: Account };

type AccountProviderProps = {
  /** "welcome" is the one screen for people who have not said their name yet. */
  screen?: "app" | "welcome";
  /** What shows while the account loads. */
  fallback: ReactNode;
  children: ReactNode;
};

/**
 * Loads the person's account for the screens under it, and sends away whoever should not be there. It
 * is a courtesy, not a lock: these screens are public files, and the database is what gives nothing to
 * people without a session (ADR-0003).
 */
export function AccountProvider({ screen = "app", fallback, children }: AccountProviderProps) {
  const router = useRouter();
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const destination = useRef<string | null>(null);

  useEffect(() => {
    const client = createClient();
    let isCurrent = true;
    let loadedId: string | null = null;

    const { pathname, search, hash } = window.location;
    const here =
      screen === "app" ? safeReturnPath(`${pathname}${search}${hash}`) : readReturnPath(search);

    async function load() {
      const { data, error } = await client.auth.getSession();
      // Without internet the session may still be good; any other error means that it is over.
      if (isAuthRetryableFetchError(error)) throw error;
      if (!isCurrent) return;
      const user = data.session?.user;
      if (!user) return router.replace(entryPath(here, readLastMethod() !== null));

      const profile = await loadProfile(client, user.id);
      if (!isCurrent) return;
      if (!profile) {
        // The account was deleted from another device: this session is of no use.
        destination.current = SIGN_IN_PATH;
        await client.auth.signOut({ scope: "local" });
        return;
      }
      if (screen === "app" && profile.displayName === null) {
        return router.replace(withReturnPath("/bienvenida", here));
      }
      if (screen === "welcome" && profile.displayName !== null) return router.replace(here);

      if (screen === "app" && profile.theme !== currentTheme()) chooseTheme(profile.theme);
      loadedId = user.id;
      setState({
        status: "ready",
        account: {
          id: user.id,
          email: user.email ?? "",
          suggestedName: suggestName(user),
          profile,
        },
      });
    }

    load().catch((error: unknown) => {
      if (isCurrent) setState({ status: "failed", message: describeError(error) });
    });

    // Also fires for what happens in other tabs.
    const { data: listener } = client.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        queryCache.clear();
        router.replace(destination.current ?? withReturnPath(SIGN_IN_PATH, here));
      } else if (loadedId && session && session.user.id !== loadedId) {
        window.location.reload();
      }
    });
    return () => {
      isCurrent = false;
      listener.subscription.unsubscribe();
    };
  }, [attempt, router, screen]);

  if (state.status === "loading") return fallback;

  if (state.status === "failed") {
    return (
      <ErrorState
        title="No pudimos abrir tu cuenta"
        description={state.message}
        action={
          <Button
            variant="secondary"
            icon={<RotateCw aria-hidden />}
            onClick={() => {
              setState({ status: "loading" });
              setAttempt(attempt + 1);
            }}
          >
            Reintentar
          </Button>
        }
      />
    );
  }

  const { account } = state;

  function updateProfile(changes: Partial<Profile>) {
    setState((previous) =>
      previous.status === "ready"
        ? {
            status: "ready",
            account: {
              ...previous.account,
              profile: { ...previous.account.profile, ...changes },
            },
          }
        : previous,
    );
  }

  async function signOut(scope: "local" | "global", to = SIGN_IN_PATH) {
    destination.current = to;
    const client = createClient();
    // Without its pushes too. If that fails, signing out still goes ahead.
    await forgetDevices(client, scope).catch(() => undefined);
    const { error } = await client.auth.signOut({ scope });
    if (error) {
      destination.current = null;
      throw error;
    }
    // Somebody else may use this device next.
    await unsavedTickets.clear();
  }

  return <AccountContext value={{ account, updateProfile, signOut }}>{children}</AccountContext>;
}
