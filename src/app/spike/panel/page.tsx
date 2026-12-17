import type { Metadata } from "next";
import { buildFakePlan } from "@/lib/spike/fake-plan";
import { createClient } from "@/lib/supabase/server";

// Spike page 2 of 3 (SPEC-foundation §5): reads the Supabase session and renders, on the
// server, 100 fake expenses with totals and balances — the heaviest panel screen.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Spike · panel", robots: { index: false } };

export default async function SpikePanelPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  if (!data?.claims) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-2xl font-bold">Necesitas iniciar sesión</h1>
      </main>
    );
  }

  const plan = buildFakePlan(100);
  const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
  const day = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: "UTC" });

  return (
    <main className="mx-auto max-w-5xl px-6 py-10" data-spike="panel-authenticated">
      <h1 className="text-3xl font-bold">Viaje a la playa (datos ficticios)</h1>
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">
        {plan.expenses.length} gastos · total {money.format(plan.totalMinor / 100)}
      </p>

      <section className="mt-8 grid gap-4 sm:grid-cols-5">
        {plan.balances.map((balance) => (
          <div
            key={balance.member}
            className="rounded-xl border border-neutral-200 p-4 dark:border-neutral-800"
          >
            <p className="font-semibold">{balance.member}</p>
            <p className="text-sm">Pagó {money.format(balance.paidMinor / 100)}</p>
            <p className={balance.netMinor >= 0 ? "text-emerald-600" : "text-rose-600"}>
              {balance.netMinor >= 0 ? "Le deben " : "Debe "}
              {money.format(Math.abs(balance.netMinor) / 100)}
            </p>
          </div>
        ))}
      </section>

      <table className="mt-8 w-full text-left text-sm">
        <thead>
          <tr className="border-b border-neutral-200 dark:border-neutral-800">
            <th className="py-2">Fecha</th>
            <th>Gasto</th>
            <th>Pagó</th>
            <th className="text-right">Monto</th>
            <th className="text-right">Por persona</th>
          </tr>
        </thead>
        <tbody>
          {plan.expenses.map((expense) => (
            <tr key={expense.id} className="border-b border-neutral-100 dark:border-neutral-900">
              <td className="py-2">{day.format(new Date(expense.date))}</td>
              <td>{expense.description}</td>
              <td>{expense.paidBy}</td>
              <td className="text-right">{money.format(expense.amountMinor / 100)}</td>
              <td className="text-right">{money.format((expense.sharesMinor[0] ?? 0) / 100)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
