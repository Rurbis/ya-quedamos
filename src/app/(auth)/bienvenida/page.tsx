import type { Metadata } from "next";
import { AccountProvider } from "@/components/auth/account-provider";
import { WelcomeScreen } from "@/components/profile/welcome-screen";
import { ListSkeleton } from "@/components/ui/screen-states";

export const metadata: Metadata = { title: "Bienvenida · Ya Quedamos" };

export default function WelcomePage() {
  return (
    <AccountProvider screen="welcome" fallback={<ListSkeleton rows={2} />}>
      <WelcomeScreen />
    </AccountProvider>
  );
}
