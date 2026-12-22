import { readFileSync, readdirSync } from "node:fs";
import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { BotCheckError } from "@/lib/auth/bot-check";
import { describeError, waitSeconds } from "./describe-error";

const apiError = (code: string, status = 400, message = "English text") =>
  new AuthApiError(message, status, code);

/** The app deals with these before anybody sees them, or never causes them. */
const NEVER_SHOWN = [
  "recent_sign_in_required",
  "photo_not_deleted",
  "profile_incomplete",
  "use_leave_plan",
  "invite_duration_unknown",
];

describe("describeError", () => {
  it("explains each known error in Spanish and says what to do", () => {
    const known = [
      "otp_expired",
      "invalid_credentials",
      "email_not_confirmed",
      "over_request_rate_limit",
      "over_email_send_rate_limit",
      "weak_password",
      "same_password",
      "captcha_failed",
      "email_address_invalid",
      "email_address_not_authorized",
      "signup_disabled",
    ];
    const generic = describeError(apiError("something_new"));
    for (const code of known) {
      const text = describeError(apiError(code));
      expect(text, code).not.toBe(generic);
      expect(text, code).not.toContain("English");
    }
  });

  it("answers the same whether the password is wrong or the email was never confirmed", () => {
    expect(describeError(apiError("email_not_confirmed"))).toBe(
      describeError(apiError("invalid_credentials")),
    );
  });

  it("knows when there is no internet, in every browser and library", () => {
    const offline = describeError(new AuthRetryableFetchError("Failed to fetch", 0));
    expect(offline).toContain("conexión");
    expect(describeError(new TypeError("Failed to fetch"))).toBe(offline);
    expect(describeError(new TypeError("Load failed"))).toBe(offline);
    expect(describeError({ message: "TypeError: NetworkError when attempting", code: "" })).toBe(
      offline,
    );
  });

  it("asks to reload when part of the app belongs to a version that is gone", () => {
    const missing = Object.assign(new Error("Failed to load chunk a.js"), {
      name: "ChunkLoadError",
    });
    vi.stubGlobal("navigator", { onLine: true });
    expect(describeError(missing)).toContain("Recarga la página");
    vi.stubGlobal("navigator", { onLine: false });
    expect(describeError(missing)).toContain("conexión");
    vi.unstubAllGlobals();
  });

  it("does not blame the connection when the server fails", () => {
    expect(describeError(new AuthRetryableFetchError("Bad gateway", 502))).not.toContain(
      "conexión",
    );
  });

  it("says when the email could not be sent", () => {
    const text = describeError(
      apiError("unexpected_failure", 500, "Error sending confirmation email"),
    );
    expect(text).toContain("correo");
  });

  it("explains a failed bot check", () => {
    expect(describeError(new BotCheckError())).toBe(describeError(apiError("captcha_failed")));
  });

  it("explains every refusal of the database", () => {
    const folder = "supabase/migrations";
    const refusals = readdirSync(folder).flatMap((file) =>
      [...readFileSync(`${folder}/${file}`, "utf8").matchAll(/raise exception '(\w+)'/g)].map(
        ([, name]) => name ?? "",
      ),
    );
    expect(refusals.length).toBeGreaterThan(10);

    const generic = describeError(new Error("something_new"));
    for (const message of new Set(refusals)) {
      if (NEVER_SHOWN.includes(message)) continue;
      expect(describeError({ message, code: "P0001" }), message).not.toBe(generic);
    }
  });

  it("has an answer for anything", () => {
    expect(describeError("boom")).toContain("Inténtalo de nuevo");
    expect(describeError(undefined)).toContain("Inténtalo de nuevo");
    expect(describeError(null)).toContain("Inténtalo de nuevo");
  });
});

describe("waitSeconds", () => {
  it("reads how long to wait for another code", () => {
    const error = apiError(
      "over_email_send_rate_limit",
      429,
      "For security purposes, you can only request this after 43 seconds.",
    );
    expect(waitSeconds(error)).toBe(43);
  });

  it("is null for the limit of the whole app, which says no time", () => {
    const error = apiError("over_email_send_rate_limit", 429, "email rate limit exceeded");
    expect(waitSeconds(error)).toBeNull();
  });

  it("is null for other errors", () => {
    expect(waitSeconds(apiError("otp_expired", 403, "after 43 seconds"))).toBeNull();
    expect(waitSeconds(new Error("after 43 seconds"))).toBeNull();
  });
});
