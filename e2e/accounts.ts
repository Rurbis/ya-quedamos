import { randomUUID } from "node:crypto";
import type { BrowserContext } from "@playwright/test";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "../src/lib/supabase/database.types";

/*
 * People for the tests, created in the local Supabase the same way the app does it: a code by email,
 * read from the test inbox (Mailpit). Nothing here can reach a published project.
 */

const INBOX = "http://127.0.0.1:54324/api/v1";
/** What Cloudflare's test site key hands out; the test secret in supabase/config.jsonc accepts it. */
const CAPTCHA_TOKEN = "XXXX.DUMMY.TOKEN.XXXX";
const APP_URL = "http://localhost:3000";

function localSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
  if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url) || !key) {
    throw new Error("These tests create accounts: point .env.local to `npx supabase start`.");
  }
  return { url, key };
}

export const newEmail = () => `e2e-${randomUUID()}@example.com`;

/** The newest code sent to an address, once at least `count` emails have arrived. */
export async function readCode(email: string, count = 1): Promise<string> {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const search = await fetch(`${INBOX}/search?query=${encodeURIComponent(`to:"${email}"`)}`);
    const { messages } = (await search.json()) as { messages: { ID: string; Subject: string }[] };
    const codes = messages.filter(({ Subject }) => Subject === "Tu código de Ya Quedamos");
    if (codes.length >= count && codes[0]) {
      const message = await fetch(`${INBOX}/message/${codes[0].ID}`);
      const { Text } = (await message.json()) as { Text: string };
      const code = /\b\d{6}\b/.exec(Text)?.[0];
      if (code) return code;
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`No code arrived for ${email}`);
}

/** A device of its own: a Supabase client plus the cookies a browser needs to be that device. */
function newDevice() {
  const { url, key } = localSupabase();
  const jar = new Map<string, string>();
  const client = createServerClient<Database>(url, key, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (cookies) => {
        for (const { name, value } of cookies) {
          if (value) jar.set(name, value);
          else jar.delete(name);
        }
      },
    },
  });
  return { client, jar };
}

export type Device = Awaited<ReturnType<typeof signInDevice>>;

/** Signs in with a code, creating the account the first time. */
export async function signInDevice(email: string, sentBefore = 0) {
  const { client, jar } = newDevice();
  const sent = await client.auth.signInWithOtp({
    email,
    options: { captchaToken: CAPTCHA_TOKEN },
  });
  if (sent.error) throw sent.error;
  const token = await readCode(email, sentBefore + 1);
  const { data, error } = await client.auth.verifyOtp({ email, token, type: "email" });
  if (error) throw error;
  if (!data.user || !data.session) throw new Error("The code did not open a session");

  return {
    email,
    userId: data.user.id,
    session: data.session,
    client,
    /** Whether the server still accepts this session. */
    isOpen: async () => (await client.auth.getUser()).error === null,
    /** Opens the session in a browser. */
    enter: (context: BrowserContext) =>
      context.addCookies([...jar].map(([name, value]) => ({ name, value, url: APP_URL }))),
  };
}

/** A new person. With `displayName: null` they have not gone through the welcome screen. */
export async function createPerson(displayName: string | null = "Ana Prueba"): Promise<Device> {
  const device = await signInDevice(newEmail());
  if (displayName !== null) {
    const { error } = await device.client
      .from("profiles")
      .update({ display_name: displayName })
      .eq("id", device.userId);
    if (error) throw error;
  }
  return device;
}
