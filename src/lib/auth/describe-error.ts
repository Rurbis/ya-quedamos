import { isAuthApiError, isAuthRetryableFetchError } from "@supabase/supabase-js";
import { BotCheckError } from "./bot-check";

const GENERIC = "Algo falló de nuestro lado. Inténtalo de nuevo en un momento.";
const OFFLINE = "No hay conexión. Revisa tu internet e inténtalo de nuevo.";
const EMAIL_NOT_SENT =
  "No pudimos mandar el correo. Inténtalo en unos minutos o entra de otra forma.";
const WRONG_PASSWORD =
  "El correo o la contraseña no coinciden. Revísalos, o entra con un código a tu correo.";
const BAD_EMAIL = "Ese correo no existe o está mal escrito. Revísalo.";
const BOT_CHECK =
  "No pudimos comprobar que no eres un robot. Recarga la página e inténtalo de nuevo.";

// None of these may say whether an email has an account (SPEC-identity §4).
// Codes: https://supabase.com/docs/guides/auth/debugging/error-codes
const BY_CODE: Record<string, string> = {
  otp_expired: "Ese código no es correcto o ya venció. Revísalo o pide otro.",
  invalid_credentials: WRONG_PASSWORD,
  email_not_confirmed: WRONG_PASSWORD,
  over_request_rate_limit: "Van demasiados intentos. Espera cinco minutos y vuelve a probar.",
  over_email_send_rate_limit:
    "Se mandaron demasiados correos. Espera una hora o entra de otra forma.",
  weak_password: "Esa contraseña es muy fácil de adivinar. Escribe una más larga.",
  same_password: "Esa ya es tu contraseña. Úsala para entrar o escribe otra distinta.",
  captcha_failed: BOT_CHECK,
  email_address_invalid: BAD_EMAIL,
  validation_failed: BAD_EMAIL,
  email_address_not_authorized:
    "Esta versión de prueba solo manda correos a personas invitadas. Entra con Google.",
  signup_disabled: "Por ahora no estamos abriendo cuentas nuevas. Vuelve pronto.",
};

const messageOf = (error: unknown) =>
  typeof error === "object" && error !== null && "message" in error ? String(error.message) : "";

// Each browser words it differently: Chrome, Safari and Firefox.
const isOffline = (error: unknown) =>
  isAuthRetryableFetchError(error)
    ? !error.status
    : /failed to fetch|load failed|networkerror/i.test(messageOf(error));

/** What went wrong and what to do about it, in plain Spanish. Never shows the technical message. */
export function describeError(error: unknown): string {
  if (error instanceof BotCheckError) return BOT_CHECK;
  if (isOffline(error)) return OFFLINE;
  if (isAuthApiError(error)) {
    if (/^error sending .*email/i.test(error.message)) return EMAIL_NOT_SENT;
    return BY_CODE[error.code ?? ""] ?? GENERIC;
  }
  return GENERIC;
}

/** Seconds until another code can be sent, when that is the error: the one already sent still works. */
export function waitSeconds(error: unknown): number | null {
  if (!isAuthApiError(error) || error.code !== "over_email_send_rate_limit") return null;
  const seconds = /after (\d+) second/.exec(error.message)?.[1];
  return seconds === undefined ? null : Number(seconds);
}
