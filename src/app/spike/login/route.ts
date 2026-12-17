import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Spike only: signs in with email and password and returns the Supabase session cookies,
// so the load test can call the protected page and API like a signed-in browser.
export async function POST(request: NextRequest) {
  const body: unknown = await request.json().catch(() => null);
  const email = typeof body === "object" && body && "email" in body ? String(body.email) : "";
  const password =
    typeof body === "object" && body && "password" in body ? String(body.password) : "";
  if (!email || !password) {
    return NextResponse.json({ error: "email and password are required" }, { status: 400 });
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return NextResponse.json({ error: "invalid credentials" }, { status: 401 });
  }
  return new NextResponse(null, { status: 204 });
}
