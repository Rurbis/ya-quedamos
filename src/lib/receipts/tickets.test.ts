import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import type { Receipt } from "./receipt";
import { loadMyScans, removeTicket, scanTicket, ticketUrl, uploadTicket } from "./tickets";

const PLAN = "aaaaaaaa-0000-4000-8000-000000000001";
const photo = new Blob(["photo"], { type: "image/jpeg" });

type Options = {
  photos?: string[];
  /** What the bucket answers to a new photo. */
  refusal?: { statusCode?: string; message: string };
  scans?: unknown;
  session?: boolean;
};

/** A small stand-in for Supabase that keeps the photos of the tickets. */
function fakeSupabase({ photos = [], refusal, scans, session = true }: Options = {}) {
  const state = { photos: [...photos], marks: [] as unknown[] };
  const missing = { data: null, error: { message: "Object not found" } };
  const client = {
    storage: {
      from: () => ({
        upload: async (path: string, _photo: Blob, options: { metadata?: unknown }) => {
          if (refusal) return { data: null, error: refusal };
          state.photos.push(path);
          state.marks.push(options.metadata);
          return { data: { path }, error: null };
        },
        remove: async ([path = ""]: string[]) => {
          if (!state.photos.includes(path)) return missing;
          state.photos = state.photos.filter((other) => other !== path);
          return { data: [], error: null };
        },
        createSignedUrl: async (path: string, seconds: number) =>
          state.photos.includes(path)
            ? { data: { signedUrl: `https://photos.example/${path}?for=${seconds}` }, error: null }
            : missing,
      }),
    },
    rpc: async () => ({ data: scans, error: null }),
    auth: {
      getSession: async () => ({ data: { session: session ? { access_token: "ana" } : null } }),
    },
  };
  return { client: client as unknown as SupabaseClient<Database>, state };
}

describe("the photo of a ticket", () => {
  it("goes in the folder of its Plan", async () => {
    const { client, state } = fakeSupabase();
    expect(await uploadTicket(client, PLAN, { id: "one", photo })).toBe(`${PLAN}/one.jpg`);
    expect(state.photos).toEqual([`${PLAN}/one.jpg`]);
  });

  it("carries its mark, if this browser could take it", async () => {
    const { client, state } = fakeSupabase();
    await uploadTicket(client, PLAN, { id: "one", photo, mark: "0f" });
    await uploadTicket(client, PLAN, { id: "two", photo });
    expect(state.marks).toEqual([{ mark: "0f" }, undefined]);
  });

  it("is already there when the first answer got lost", async () => {
    const { client } = fakeSupabase({ refusal: { statusCode: "409", message: "Duplicate" } });
    expect(await uploadTicket(client, PLAN, { id: "one", photo })).toBe(`${PLAN}/one.jpg`);
  });

  it("says why it was refused", async () => {
    const full = fakeSupabase({ refusal: { statusCode: "403", message: "violates policy" } });
    await expect(uploadTicket(full.client, PLAN, { id: "one", photo })).rejects.toThrow(
      "ticket_refused",
    );
    const offline = fakeSupabase({ refusal: { message: "Failed to fetch" } });
    await expect(uploadTicket(offline.client, PLAN, { id: "one", photo })).rejects.toEqual({
      message: "Failed to fetch",
    });
  });

  it("is shown for ten minutes", async () => {
    const { client } = fakeSupabase({ photos: ["a/one.jpg"] });
    expect(await ticketUrl(client, "a/one.jpg")).toBe("https://photos.example/a/one.jpg?for=600");
    await expect(ticketUrl(client, "a/two.jpg")).rejects.toBeDefined();
  });

  it("is really deleted", async () => {
    const { client, state } = fakeSupabase({ photos: ["a/one.jpg"] });
    await removeTicket(client, "a/one.jpg");
    expect(state.photos).toEqual([]);
    await expect(removeTicket(client, "a/one.jpg")).rejects.toBeDefined();
  });
});

describe("loadMyScans", () => {
  it("says how many are left", async () => {
    const scans = { remaining: 28, monthly: 30, refusal: null };
    expect(await loadMyScans(fakeSupabase({ scans: [scans] }).client)).toEqual(scans);
  });

  it("does not accept anything else", async () => {
    await expect(loadMyScans(fakeSupabase({ scans: [] }).client)).rejects.toThrow();
  });
});

describe("scanTicket", () => {
  const RECEIPT: Receipt = {
    is_receipt: true,
    shop: null,
    date: null,
    currency: null,
    items: [],
    tax_added: 0,
    tip: 0,
    discount: 0,
    total: 75,
    category: "other",
    doubtful: ["shop"],
  };
  const scan = (options?: Options) =>
    scanTicket(fakeSupabase(options).client, {
      planId: PLAN,
      currency: "MXN",
      photos: [new Blob(["top"]), new Blob(["bottom"])],
      signal: new AbortController().signal,
    });

  afterEach(() => vi.unstubAllGlobals());

  it("sends the parts of the photo with the session, and returns what it read", async () => {
    const ask = vi.fn<typeof fetch>(async () => Response.json(RECEIPT));
    vi.stubGlobal("fetch", ask);
    expect(await scan()).toEqual(RECEIPT);
    const [url, init] = ask.mock.calls[0] ?? [];
    expect(url).toBe(`/api/receipts/scan?plan=${PLAN}&currency=MXN&sizes=3%2C6`);
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer ana");
    expect(await new Response(init?.body).text()).toBe("topbottom");
  });

  it("does not trust an answer with another shape", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ ...RECEIPT, total: "mucho" }));
    await expect(scan()).rejects.toThrow();
  });

  it("passes on why it could not", async () => {
    vi.stubGlobal("fetch", async () =>
      Response.json({ error: "scan_limit_reached" }, { status: 409 }),
    );
    await expect(scan()).rejects.toThrow("scan_limit_reached");
  });

  it("takes a page of the server as a busy moment", async () => {
    vi.stubGlobal("fetch", async () => new Response("<html>Error 1102</html>", { status: 503 }));
    await expect(scan()).rejects.toThrow("scan_busy");
  });

  it("needs a session", async () => {
    vi.stubGlobal("fetch", async () => Response.json(RECEIPT));
    await expect(scan({ session: false })).rejects.toThrow("session_expired");
  });
});
