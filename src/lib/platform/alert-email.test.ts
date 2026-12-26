import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import {
  DEFAULT_FROM,
  readAlertEmailSettings,
  sendAlertEmail,
  writeAlertEmail,
  type AlertEmailSettings,
} from "./alert-email";

const SETTINGS: AlertEmailSettings = {
  supabaseUrl: "https://db.example",
  secretKey: "sb_secret_test",
  resendKey: "re_test_key",
  from: DEFAULT_FROM,
  siteUrl: "https://app.example",
};

const OUT_OF_CREDIT = {
  id: 3,
  kind: "scan_out_of_credit",
  times: 2,
  created_at: "2026-12-22T21:05:00Z",
};
const CLAIMED = {
  alerts: [OUT_OF_CREDIT],
  to: ["autora@example.com"],
  claimed_at: "2026-12-22T21:10:00.123456+00:00",
};

const CLAIM = "https://db.example/rest/v1/rpc/claim_alert_email";
const RELEASE = "https://db.example/rest/v1/rpc/release_alert_email";
const RESEND = "https://api.resend.com/emails";

type Call = { url: string; headers: Record<string, string>; body: Record<string, unknown> };

/** A Supabase and a Resend that only pretend: each address answers what the test says, and keeps what it got. */
function fakeServices(answers: Record<string, () => Response>) {
  const calls: Call[] = [];
  const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({
      url,
      headers: init?.headers as Record<string, string>,
      body: JSON.parse(String(init?.body)) as Record<string, unknown>,
    });
    const answer = answers[url];
    if (!answer) throw new TypeError("fetch failed");
    return answer();
  });
  return { calls, fetcher: fetcher as unknown as typeof fetch };
}

let logs: MockInstance<typeof console.log>;
let errors: MockInstance<typeof console.error>;

beforeEach(() => {
  logs = vi.spyOn(console, "log").mockImplementation(() => undefined);
  errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => vi.restoreAllMocks());

const printed = (spy: MockInstance<(...data: unknown[]) => void>) =>
  spy.mock.calls.map(([line]) => JSON.parse(String(line)) as unknown);

describe("readAlertEmailSettings", () => {
  const env = {
    SUPABASE_URL: "https://db.example/",
    SUPABASE_SECRET_KEY: "sb_secret_test",
    RESEND_API_KEY: "re_test_key",
  };

  it("sends from the address of Resend until there is a domain", () => {
    expect(readAlertEmailSettings(env)).toEqual({ ...SETTINGS, siteUrl: null });
  });

  it("takes the sender and the address of the app when the Worker has them", () => {
    expect(
      readAlertEmailSettings({
        ...env,
        ALERT_EMAIL_FROM: "Ya Quedamos <avisos@example.com>",
        SITE_URL: "https://app.example/",
      }),
    ).toEqual({ ...SETTINGS, from: "Ya Quedamos <avisos@example.com>" });
  });

  it("sends nothing without the key of Resend", () => {
    expect(readAlertEmailSettings({ ...env, RESEND_API_KEY: " " })).toBeNull();
    expect(readAlertEmailSettings({ ...env, SUPABASE_SECRET_KEY: undefined })).toBeNull();
  });
});

describe("writeAlertEmail", () => {
  it("says what happened, what the app did, what to check and where", () => {
    const { subject, text } = writeAlertEmail([OUT_OF_CREDIT], "https://app.example");
    expect(subject).toBe("Ya Quedamos: se acabó el crédito de la IA");
    expect(text).toContain("- Se acabó el crédito de la IA (2 veces desde el 22 de diciembre");
    expect(text).toContain("3:05 p.m."); // 21:05 UTC is 15:05 in central Mexico.
    expect(text).toContain(
      "Revisa el saldo y el tope de gasto en Google AI Studio, en Billing y en Spend.",
    );
    expect(text).toContain("pausó la lectura de tickets una hora y después vuelve a probar sola");
    expect(text).toContain("Revisa el panel: https://app.example/admin");
  });

  it("counts several alerts in the subject, and says where the panel is without an address", () => {
    const { subject, text } = writeAlertEmail(
      [OUT_OF_CREDIT, { ...OUT_OF_CREDIT, id: 4, kind: "scan_misconfigured", times: 1 }],
      null,
    );
    expect(subject).toBe("Ya Quedamos: 2 alertas por revisar");
    expect(text).toContain("- La llave de la IA no funciona (el 22 de diciembre");
    expect(text).toContain("Ajustes > Panel de la plataforma");
  });
});

describe("writeAlertEmail about the space", () => {
  it("does not say that the reading of tickets is paused", () => {
    const { subject, text } = writeAlertEmail(
      [{ ...OUT_OF_CREDIT, kind: "photos_almost_full", times: 1 }],
      "https://app.example",
    );
    expect(subject).toBe("Ya Quedamos: las fotos están por llenar su espacio");
    expect(text).toContain("80 % del GB");
    expect(text).not.toContain("pausó");
  });
});

describe("sendAlertEmail", () => {
  it("sets the alerts aside, sends one email to the author and keeps no address in the logs", async () => {
    const { calls, fetcher } = fakeServices({
      [CLAIM]: () => Response.json(CLAIMED),
      [RESEND]: () => Response.json({ id: "email-1" }),
    });
    expect(await sendAlertEmail(SETTINGS, fetcher)).toBe("sent");

    expect(calls.map(({ url }) => url)).toEqual([CLAIM, RESEND]);
    const [claim, email] = calls;
    expect(claim?.headers).toEqual({
      "Content-Type": "application/json",
      apikey: "sb_secret_test",
    });
    expect(email?.headers).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer re_test_key",
      "Idempotency-Key": "platform-alerts/3/2026-12-22T21:10:00.123456+00:00",
    });
    expect(email?.body).toMatchObject({
      from: DEFAULT_FROM,
      to: ["autora@example.com"],
      subject: "Ya Quedamos: se acabó el crédito de la IA",
    });
    expect(printed(logs)).toEqual([{ event: "alert_email.sent", alerts: 1, status: 200 }]);
    const everything = JSON.stringify([logs.mock.calls, errors.mock.calls]);
    expect(everything).not.toContain("autora@example.com");
    expect(everything).not.toContain("re_test_key");
  });

  it("sends nothing when no alert waits, or an email already went in the last 24 hours", async () => {
    const { calls, fetcher } = fakeServices({ [CLAIM]: () => Response.json(null) });
    expect(await sendAlertEmail(SETTINGS, fetcher)).toBe("nothing");
    expect(calls).toHaveLength(1);
  });

  it("gives the alerts back when Resend refuses, so the next try sends them", async () => {
    const { calls, fetcher } = fakeServices({
      [CLAIM]: () => Response.json(CLAIMED),
      [RESEND]: () =>
        Response.json(
          {
            statusCode: 429,
            name: "daily_quota_exceeded",
            message: "You have reached your daily email sending quota.",
          },
          { status: 429 },
        ),
      [RELEASE]: () => new Response(null, { status: 204 }),
    });
    expect(await sendAlertEmail(SETTINGS, fetcher)).toBe("failed");
    expect(calls.map(({ url }) => url)).toEqual([CLAIM, RESEND, RELEASE]);
    expect(calls.at(-1)?.body).toEqual({
      alert_ids: [3],
      claimed_at: "2026-12-22T21:10:00.123456+00:00",
    });
    expect(printed(errors)).toEqual([
      { event: "alert_email.refused", status: 429, name: "daily_quota_exceeded" },
    ]);
  });

  it("gives them back when Resend does not answer at all", async () => {
    const { calls, fetcher } = fakeServices({
      [CLAIM]: () => Response.json(CLAIMED),
      [RELEASE]: () => new Response(null, { status: 204 }),
    });
    expect(await sendAlertEmail(SETTINGS, fetcher)).toBe("failed");
    expect(calls.map(({ url }) => url)).toEqual([CLAIM, RESEND, RELEASE]);
    expect(printed(errors)).toEqual([{ event: "alert_email.refused", detail: "TypeError" }]);
  });

  it("never throws, not even when the database or the way back fail", async () => {
    const down = fakeServices({ [CLAIM]: () => new Response("down", { status: 503 }) });
    expect(await sendAlertEmail(SETTINGS, down.fetcher)).toBe("failed");

    const noWayBack = fakeServices({
      [CLAIM]: () => Response.json(CLAIMED),
      [RESEND]: () => new Response("not json", { status: 500 }),
      [RELEASE]: () => new Response("down", { status: 500 }),
    });
    expect(await sendAlertEmail(SETTINGS, noWayBack.fetcher)).toBe("failed");
    expect(printed(errors)).toEqual([
      { event: "alert_email.claim_failed", detail: "claim_alert_email answered 503" },
      { event: "alert_email.refused", status: 500, name: "unknown" },
      { event: "alert_email.release_failed", status: 500 },
    ]);
  });
});
