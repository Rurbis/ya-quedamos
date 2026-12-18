import type { Metadata } from "next";
import { TopBar } from "@/components/shell/top-bar";
import { EmptyState } from "@/components/ui/screen-states";

export const metadata: Metadata = { title: "Planes · Ya Quedamos" };

// Placeholder until the plans module (SPEC.md §4.3) lists the person's Plans here.
export default function PlansPage() {
  return (
    <>
      <TopBar title="Planes" />
      <div className="px-4 pt-4">
        <EmptyState
          ticket="calm"
          title="Todavía no tienes Planes"
          description="Muy pronto podrás crear un Plan para un viaje, la casa o una salida, e invitar a tus amigos."
        />
      </div>
    </>
  );
}
