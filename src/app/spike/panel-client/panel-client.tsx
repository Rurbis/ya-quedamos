"use client";

import { useEffect, useState } from "react";
import { allocate } from "@/lib/money/allocate";
import { createClient } from "@/lib/supabase/client";

type Row = { id: number; description: string; amount_minor: number; paid_by: string };
type State =
  | { kind: "loading" }
  | { kind: "signed-out" }
  | { kind: "error"; message: string }
  | { kind: "ready"; rows: Row[] };

const MEMBERS = ["Ana", "Beto", "Caro", "Dani", "Eli"];

export function PanelClient() {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    const supabase = createClient();
    void (async () => {
      const { data: auth } = await supabase.auth.getClaims();
      if (!auth?.claims) return setState({ kind: "signed-out" });
      const { data, error } = await supabase
        .from("spike_expenses")
        .select("id, description, amount_minor, paid_by")
        .order("id")
        .limit(100);
      if (error) return setState({ kind: "error", message: error.message });
      setState({ kind: "ready", rows: data });
    })();
  }, []);

  if (state.kind === "loading") return <main className="p-10">Cargando…</main>;
  if (state.kind === "signed-out") return <main className="p-10">Necesitas iniciar sesión</main>;
  if (state.kind === "error") return <main className="p-10">Error: {state.message}</main>;

  const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
  const weights = MEMBERS.map(() => 1);
  const expenses = state.rows.map((row) => ({
    ...row,
    amountMinor: Number(row.amount_minor),
    shares: allocate(Number(row.amount_minor), weights),
  }));
  const totalMinor = expenses.reduce((sum, e) => sum + e.amountMinor, 0);
  const balances = MEMBERS.map((member, index) => {
    const paid = expenses
      .filter((e) => e.paid_by === member)
      .reduce((s, e) => s + e.amountMinor, 0);
    const owed = expenses.reduce((s, e) => s + (e.shares[index] ?? 0), 0);
    return { member, net: paid - owed };
  });

  return (
    <main className="mx-auto max-w-5xl px-6 py-10" data-spike="panel-client-ready">
      <h1 className="text-3xl font-bold">Viaje a la playa (datos ficticios)</h1>
      <p className="mt-2">
        {expenses.length} gastos · total {money.format(totalMinor / 100)}
      </p>
      <ul className="mt-6 grid gap-2 sm:grid-cols-5">
        {balances.map((b) => (
          <li key={b.member}>
            {b.member}: {b.net >= 0 ? "le deben" : "debe"} {money.format(Math.abs(b.net) / 100)}
          </li>
        ))}
      </ul>
      <table className="mt-8 w-full text-left text-sm">
        <tbody>
          {expenses.map((e) => (
            <tr key={e.id} data-spike-row>
              <td className="py-1">{e.description}</td>
              <td>{e.paid_by}</td>
              <td className="text-right">{money.format(e.amountMinor / 100)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
