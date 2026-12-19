import type { Metadata } from "next";
import { AccountProvider } from "@/components/auth/account-provider";
import { JoinScreen } from "@/components/invitations/join-screen";
import { ListSkeleton } from "@/components/ui/screen-states";

const title = "Te invitaron a un Plan · Ya Quedamos";
const description =
  "Entra para ver quién te invita y dividir los gastos juntos, sin hacer cuentas.";

// WhatsApp shows these under the link. They are the same for every Plan, so they tell nothing.
export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, siteName: "Ya Quedamos", locale: "es_MX", type: "website" },
};

// One prerendered page serves every link: next.config.ts rewrites /unirse/<token> to it.
export default function JoinPage() {
  return (
    <AccountProvider fallback={<ListSkeleton rows={2} />}>
      <JoinScreen />
    </AccountProvider>
  );
}
