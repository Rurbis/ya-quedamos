import { Bell } from "lucide-react";
import type { Metadata } from "next";
import { TopBar } from "@/components/shell/top-bar";
import { EmptyState } from "@/components/ui/screen-states";

export const metadata: Metadata = { title: "Avisos · Ya Quedamos" };

// Placeholder until the notifications module (SPEC.md §4.9) fills the list.
export default function NotificationsPage() {
  return (
    <>
      <TopBar title="Avisos" />
      <div className="px-4 pt-4">
        <EmptyState
          icon={<Bell />}
          title="No tienes avisos"
          description="Aquí verás cuando alguien agregue un gasto o registre que te pagó."
        />
      </div>
    </>
  );
}
