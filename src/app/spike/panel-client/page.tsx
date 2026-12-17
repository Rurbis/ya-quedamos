import type { Metadata } from "next";
import { PanelClient } from "./panel-client";

// Spike optimization (SPEC-foundation §5, step 1 "move work to the browser"): the same
// panel as /spike/panel, but the Worker only serves a prerendered shell. The browser
// reads the session and queries Supabase directly; RLS decides what it can see.
export const dynamic = "force-static";

export const metadata: Metadata = { title: "Spike · panel (navegador)", robots: { index: false } };

export default function SpikePanelClientPage() {
  return <PanelClient />;
}
