import type { Metadata } from "next";
import { AccountProvider } from "@/components/auth/account-provider";
import { LiveChanges } from "@/components/data/live-changes";
import { FriendLinkScreen } from "@/components/friends/friend-link-screen";
import { ListSkeleton } from "@/components/ui/screen-states";

// What WhatsApp shows under the link. The same for everybody, so it does not tell whose it is.
export const metadata: Metadata = {
  title: "Te quieren agregar como amigo · Ya Quedamos",
  description: "Entra para ver quién es, y dividan los gastos de sus Planes sin hacer cuentas.",
};

// One prerendered page serves every link: next.config.ts rewrites /amigo/<code> to it.
export default function FriendLinkPage() {
  return (
    <AccountProvider fallback={<ListSkeleton rows={2} />}>
      {/* The screen changes by itself when the other person accepts. */}
      <LiveChanges />
      <FriendLinkScreen />
    </AccountProvider>
  );
}
