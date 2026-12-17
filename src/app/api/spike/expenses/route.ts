import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Spike route 3 of 3 (SPEC-foundation §5): an API route that queries Supabase.
// Reads 100 rows of the temporary spike_expenses table (RLS: signed-in users only).
export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("spike_expenses")
    .select("id, description, amount_minor, paid_by, spent_at")
    .order("id")
    .limit(100);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const totalMinor = data.reduce((sum, row) => sum + Number(row.amount_minor), 0);
  return NextResponse.json({ count: data.length, totalMinor, expenses: data });
}
