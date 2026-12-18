import { Ticket } from "@/components/brand/ticket";
import { Wordmark } from "@/components/brand/wordmark";

// Placeholder until the landing module (SPEC.md §4.11).
export default function HomePage() {
  return (
    <main className="yq-hero flex min-h-dvh flex-col items-center justify-center gap-2 p-6 text-center text-on-brand">
      <Ticket mood="almost" className="mb-4 h-44" />
      <Wordmark as="h1" className="text-[min(2.625rem,17vw)] leading-tight" />
      <p className="text-body">En construcción.</p>
    </main>
  );
}
