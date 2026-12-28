import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AccountProvider } from "@/components/auth/account-provider";
import { LiveChanges } from "@/components/data/live-changes";
import { AppShell } from "@/components/shell/app-shell";
import { LiveAppNav } from "@/components/shell/live-app-nav";
import { ListSkeleton } from "@/components/ui/screen-states";

// Screens for signed-in people: nothing here belongs in search results.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AppLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <AppShell nav={<LiveAppNav />}>
      <AccountProvider
        fallback={
          <div className="px-4 pt-20">
            <ListSkeleton />
          </div>
        }
      >
        <LiveChanges />
        {children}
      </AccountProvider>
    </AppShell>
  );
}
