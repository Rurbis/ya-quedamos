import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Ticket } from "@/components/brand/ticket";
import { Wordmark } from "@/components/brand/wordmark";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/**
 * Frame of the screens to sign in: the ticket on its sand-colored stage and a card over it. The card
 * fills the rest of a phone and floats in the middle of a wide screen.
 */
export default function AuthLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="flex min-h-dvh flex-col md:items-center md:justify-center md:py-10">
      <div className="flex w-full flex-1 flex-col overflow-hidden bg-panel md:max-w-112 md:flex-none md:rounded-lg">
        <div className="flex flex-col items-center gap-1 px-4 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-9">
          <Wordmark className="text-[min(1.75rem,14vw)] leading-tight text-brand-ink" />
          <Ticket mood="almost" className="h-29" />
        </div>
        <main className="-mt-7 flex flex-1 flex-col gap-3 rounded-t-xl bg-surface px-5 pt-7 pb-[calc(2rem+env(safe-area-inset-bottom))]">
          {children}
        </main>
      </div>
    </div>
  );
}
