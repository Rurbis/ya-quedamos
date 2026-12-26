import { afterEach, describe, expect, it, vi } from "vitest";
import { answerSecretRoute, readPushRoute, readScanRoute } from "./secret-routes";

const SITE = "https://app.example";
const PUBLIC = {
  SUPABASE_URL: "https://db.example",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x",
};
const KEYS = {
  SUPABASE_SECRET_KEY: "sb_secret_test",
  AI: { run: async () => ({}) },
  VAPID_PUBLIC_KEY: "public",
  VAPID_PRIVATE_KEY: "private",
};

const post = (path: string) => new Request(`${SITE}${path}`, { method: "POST" });

afterEach(() => vi.unstubAllGlobals());

describe("answerSecretRoute", () => {
  it("answers the two routes with keys without waking up Next.js", async () => {
    for (const path of ["/api/push", "/api/receipts/scan"]) {
      const response = await answerSecretRoute(post(path), { ...PUBLIC, ...KEYS });
      expect(response?.status).toBe(401);
      expect(await response?.json()).toEqual({ error: "session_expired" });
    }
  });

  it("says that they are off while there are no keys", async () => {
    const push = await answerSecretRoute(post("/api/push"), PUBLIC);
    expect([push?.status, await push?.json()]).toEqual([503, { error: "push_off" }]);
    const scan = await answerSecretRoute(post("/api/receipts/scan?plan=x"), PUBLIC);
    expect([scan?.status, await scan?.json()]).toEqual([503, { error: "scan_off" }]);
  });

  it("answers with the headers that Next.js puts in every response", async () => {
    const response = await answerSecretRoute(post("/api/push"), PUBLIC);
    expect(response?.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response?.headers.get("Strict-Transport-Security")).toContain("max-age=63072000");
    expect(response?.headers.get("Cache-Control")).toBe("no-store");
  });

  it("asks the database with the session of the person", async () => {
    const network = vi.fn(async () => Response.json({}, { status: 401 }));
    vi.stubGlobal("fetch", network);
    const request = new Request(`${SITE}/api/push`, {
      method: "POST",
      headers: { Authorization: "Bearer session" },
    });
    const response = await answerSecretRoute(request, { ...PUBLIC, ...KEYS });
    expect(response?.status).toBe(401);
    expect(network).toHaveBeenCalledWith(
      "https://db.example/auth/v1/user",
      expect.objectContaining({
        headers: { apikey: "sb_publishable_x", Authorization: "Bearer session" },
      }),
    );
  });

  it("leaves everything else to Next.js", () => {
    const env = { ...PUBLIC, ...KEYS };
    expect(answerSecretRoute(new Request(`${SITE}/api/push`), env)).toBeNull();
    expect(answerSecretRoute(post("/planes"), env)).toBeNull();
    expect(answerSecretRoute(post("/api/push/more"), env)).toBeNull();
    expect(answerSecretRoute(post("/constructor"), env)).toBeNull();
  });

  it("leaves them to Next.js too when the Worker does not know its database", () => {
    expect(answerSecretRoute(post("/api/push"), KEYS)).toBeNull();
    expect(
      answerSecretRoute(post("/api/push"), { ...KEYS, SUPABASE_URL: PUBLIC.SUPABASE_URL }),
    ).toBeNull();
  });
});

describe("readScanRoute", () => {
  const modelWith = (env: object) => readScanRoute(PUBLIC, { ...KEYS, ...env })?.parser.model;

  it("needs the AI of Cloudflare and the key of the database", () => {
    for (const AI of [undefined, null, "", {}]) expect(modelWith({ AI })).toBeUndefined();
    expect(modelWith({ SUPABASE_SECRET_KEY: undefined })).toBeUndefined();
  });

  it("reads with the model we measured unless the Worker says another", () => {
    expect(modelWith({})).toBe("@cf/google/gemma-4-26b-a4b-it");
    expect(modelWith({ RECEIPT_MODEL: "@cf/other/model" })).toBe("@cf/other/model");
  });

  it("goes back to Gemini with its model and its key", () => {
    const RECEIPT_MODEL = "gemini-3.5-flash-lite";
    expect(modelWith({ RECEIPT_MODEL, GEMINI_API_KEY: "key" })).toBe(RECEIPT_MODEL);
    expect(modelWith({ RECEIPT_MODEL })).toBeUndefined();
    // Its key alone changes nothing: the privacy notice says that Cloudflare reads.
    expect(modelWith({ GEMINI_API_KEY: "key" })).toBe("@cf/google/gemma-4-26b-a4b-it");
  });

  it("lets the tests answer instead of the real one", () => {
    expect(modelWith({ AI: undefined, WORKERS_AI_URL: "http://fake" })).toBe(
      "@cf/google/gemma-4-26b-a4b-it",
    );
  });

  it("emails the author only with the key of Resend", () => {
    expect(readScanRoute(PUBLIC, KEYS)?.alertEmail).toBeNull();
    expect(readScanRoute(PUBLIC, { ...KEYS, RESEND_API_KEY: "re_test" })?.alertEmail).toMatchObject(
      { supabaseUrl: "https://db.example", resendKey: "re_test" },
    );
  });
});

describe("readPushRoute", () => {
  it("goes without push while a key is missing", () => {
    expect(readPushRoute(PUBLIC, { ...KEYS, VAPID_PRIVATE_KEY: undefined })).toEqual({
      supabaseUrl: "https://db.example",
      publishableKey: "sb_publishable_x",
      push: null,
    });
    expect(readPushRoute(PUBLIC, KEYS).push).not.toBeNull();
  });
});
