import type { Metadata } from "next";
import { AccountProvider } from "@/components/auth/account-provider";
import { JoinScreen } from "@/components/invitations/join-screen";
import { LiveNotices } from "@/components/notifications/live-notices";
import { ListSkeleton } from "@/components/ui/screen-states";

// WhatsApp shows these under the link, with the picture of the app (src/app/layout.tsx). They are the
// same for every Plan, so they tell nothing.
export const metadata: Metadata = {
  title: "Te invitaron a un Plan · Ya Quedamos",
  description: "Entra para ver quién te invita y dividir los gastos juntos, sin hacer cuentas.",
};

// One prerendered page serves every link: next.config.ts rewrites /unirse/<token> to it.
export default function JoinPage() {
  return (
    <AccountProvider fallback={<ListSkeleton rows={2} />}>
      {/* The screen changes by itself when an admin lets them in. */}
      <LiveNotices />
      <JoinScreen />
    </AccountProvider>
  );
}
