import { isAuthApiError, isAuthRetryableFetchError } from "@supabase/supabase-js";
import { BotCheckError } from "@/lib/auth/bot-check";
import { isMissingFile } from "./old-version";

const GENERIC = "Algo falló de nuestro lado. Inténtalo de nuevo en un momento.";
const OFFLINE = "No hay conexión. Revisa tu internet e inténtalo de nuevo.";
const NEW_VERSION = "Hay una versión nueva de la app. Recarga la página e inténtalo de nuevo.";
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

// What the functions of the database refuse to do: each raises one of these (supabase/migrations).
const BY_REFUSAL: Record<string, string> = {
  plan_not_found: "Este Plan no existe o ya no eres parte de él.",
  not_allowed: "Esto solo lo puede hacer quien administra Ya Quedamos.",
  scan_limits_out_of_range:
    "Los límites van de 0 a 100 tickets por persona al mes y de 0 a 500 lecturas al día.",
  plan_archived: "Este Plan está archivado. Un admin lo puede reabrir desde los ajustes.",
  plan_trashed: "Este Plan está en la papelera. Un admin lo puede recuperar desde ahí.",
  plan_not_in_trash: "Este Plan ya no está en la papelera.",
  too_many_changes: "Hiciste muchos cambios hoy en este Plan. Mañana puedes seguir.",
  plan_full: "Este Plan ya llegó a 50 personas, el máximo.",
  plan_has_movements: "Este Plan ya tiene gastos o pagos. Archívalo: así nadie pierde sus cuentas.",
  too_many_plans: "Creaste muchos Planes hoy. Mañana puedes crear más.",
  currency_locked: "La moneda ya no se puede cambiar, porque el Plan ya tiene gastos.",
  admin_only: "Solo un admin del Plan puede hacer eso.",
  last_admin: "Eres la única persona admin. Nombra a otra y vuelve a intentarlo.",
  only_account: "Nadie más tiene cuenta en este Plan. Mejor archívalo o elimínalo.",
  creator_protected: "Quien creó el Plan siempre es admin, y nadie más lo puede sacar.",
  balance_not_zero: "Primero hay que saldar sus cuentas: el saldo tiene que quedar en cero.",
  member_not_found: "Esa persona ya no está en el Plan.",
  member_has_account: "Esa persona ya tiene cuenta, y cada quien elige su nombre.",
  member_without_account: "Para ser admin hace falta tener cuenta.",
  too_many_invites: "Este Plan ya tiene 10 links activos. Cancela alguno para crear otro.",
  invite_limit_out_of_range: "Un link puede ser para 1 a 50 personas.",
  too_many_attempts: "Abriste demasiados links que no sirven. Espera una hora y vuelve a probar.",
  too_many_requests: "Mucha gente está esperando entrar a este Plan. Inténtalo más tarde.",
  asked_too_often:
    "Pediste entrar y cancelaste varias veces hoy. Vuelve a pedirlo mañana, o dile a quien te invitó.",
  request_rejected: "Un admin no aceptó tu solicitud. Pídele un link nuevo a quien te invitó.",
  request_not_found: "Esa solicitud ya se atendió o la cancelaron.",
  place_taken: "Ese lugar ya es de alguien con cuenta. Elige otro.",
  has_own_place: "Esa persona ya tenía un lugar en el Plan. Acéptala sin elegir otro.",
  expense_not_found: "Ese gasto ya no está: alguien lo eliminó o lo restauró.",
  not_your_expense: "Solo quien registró el gasto o un admin lo puede cambiar.",
  expense_changed:
    "Alguien más cambió este gasto mientras lo editabas. Ciérralo y ábrelo otra vez para ver cómo quedó.",
  payers_do_not_add_up: "Lo que pagó cada quien no suma el total. Revísalo y vuelve a guardar.",
  split_does_not_add_up: "Las partes no suman el total. Revísalas y vuelve a guardar.",
  items_do_not_add_up:
    "Falta decir quién pidió alguno de los artículos. Revísalos y vuelve a guardar.",
  receipt_not_found:
    "La foto del ticket no se guardó. Quítala, agrégala otra vez y vuelve a guardar.",
  day_out_of_range: "Esa fecha no se puede usar. Elige la de hoy o una anterior.",
  too_many_expenses: "Registraste muchos gastos hoy en este Plan. Mañana puedes agregar más.",
  frequency_unknown: "Elige cada cuándo se repite: cada semana, cada quincena o cada mes.",
  too_many_recurring:
    "Este Plan ya tiene 20 gastos recurrentes, el máximo. Elimina uno que ya no se use en Ajustes.",
  recurring_not_found: "Ese gasto recurrente ya no está en el Plan.",
  not_your_recurring: "Solo quien creó el gasto recurrente o un admin lo puede cambiar.",
  recurring_changed:
    "Alguien más cambió este gasto recurrente mientras lo editabas. Ciérralo y ábrelo otra vez para ver cómo quedó.",
  next_day_out_of_range: "La siguiente vez tiene que ser después de hoy y antes de un año.",
  settlement_not_found: "Ese pago ya no está en el Plan.",
  settlement_already_answered: "Ese pago ya se había respondido o cancelado. Mira cómo quedó.",
  not_your_settlement:
    "Ese pago no te toca a ti: lo registra quien pagó o quien recibió, y lo confirma quien recibió.",
  too_many_settlements: "Registraste muchos pagos hoy en este Plan. Mañana puedes agregar más.",
  not_signed_in: "Tu sesión se cerró. Vuelve a entrar para guardar los cambios.",
  nothing_to_remind: "Esa persona ya no te debe en este Plan. Mira cómo quedaron los saldos.",
  reminder_needs_account: "Esa persona no tiene cuenta en Ya Quedamos. Recuérdale por WhatsApp.",
  reminded_recently:
    "Ya le recordaste hoy. Puedes volver a recordarle 24 horas después del último.",
  ticket_refused:
    "No se pudo guardar la foto del ticket. Quítala y guarda el gasto sin ella, o inténtalo mañana.",
  scan_off:
    "Por ahora no podemos leer tickets. Anota el gasto a mano: lo puedes guardar con la foto.",
  scans_full_today:
    "Hoy ya se leyeron todos los tickets que podíamos. Anota este a mano, o vuelve mañana.",
  scan_limit_reached:
    "Ya usaste tus tickets de este mes. Puedes anotar el gasto a mano con la foto del ticket.",
  too_many_scans: "Van muchos intentos seguidos. Espera una hora o anota el gasto a mano.",
  too_many_scans_today:
    "Hoy ya leíste muchos tickets. Mañana puedes leer más, o anota este gasto a mano con la foto.",
  person_not_found: "No encontramos a esa persona, o ya no comparten ningún Plan.",
  that_is_you: "Ese link es tuyo. Mándalo a quien quieras agregar.",
  person_blocked: "Bloqueaste a esa persona. Desbloquéala en Amigos y vuelve a intentarlo.",
  takes_no_requests: "Por ahora esa persona no recibe solicitudes de amistad.",
  friend_asked_too_often: "Ya le mandaste varias solicitudes hoy. Inténtalo mañana.",
  too_many_friend_requests: "Mandaste muchas solicitudes. Espera a que contesten algunas.",
  too_many_friends: "Ya se llegó a 500 amigos, el máximo.",
  friend_request_not_found: "Esa solicitud ya no está: se contestó o la cancelaron.",
  too_many_blocks: "Ya bloqueaste a muchas personas. Desbloquea a alguien para poder seguir.",
  person_not_reachable: "Solo puedes invitar a tus amigos y a la gente de tus otros Planes.",
  already_member: "Esa persona ya está en el Plan.",
  has_asked: "Esa persona ya pidió entrar. Acepta su solicitud en los ajustes del Plan.",
  declined_recently: "Dijo que no hace poco. Espera unos días para volver a invitarle.",
  invited_too_often: "Ya le invitaste varias veces hoy. Inténtalo mañana.",
  too_many_person_invites:
    "Este Plan ya tiene 50 invitaciones sin contestar. Cancela alguna para mandar otra.",
  place_promised:
    "Ese lugar ya se lo ofreciste a otra persona. Cancela esa invitación o elige otro.",
  person_invite_not_found: "Esa invitación ya no está: venció, la contestaron o la cancelaron.",
  // These come from /api/receipts/scan.
  session_expired: "Tu sesión se cerró. Vuelve a entrar para leer el ticket.",
  scan_busy: "La IA está muy ocupada en este momento. Inténtalo otra vez o anota el gasto a mano.",
  scan_failed: "No pudimos leer este ticket. Inténtalo con otra foto o anota el gasto a mano.",
  not_a_receipt:
    "No encontramos un ticket en la foto. Tómala de cerca, con buena luz y con todo el ticket dentro.",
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
  // Part of the app loads only when it is used, like the one that makes the Excel file.
  if (isMissingFile(error)) return navigator.onLine ? NEW_VERSION : OFFLINE;
  if (isAuthApiError(error)) {
    if (/^error sending .*email/i.test(error.message)) return EMAIL_NOT_SENT;
    return BY_CODE[error.code ?? ""] ?? GENERIC;
  }
  return BY_REFUSAL[messageOf(error)] ?? GENERIC;
}

/** Seconds until another code can be sent, when that is the error: the one already sent still works. */
export function waitSeconds(error: unknown): number | null {
  if (!isAuthApiError(error) || error.code !== "over_email_send_rate_limit") return null;
  const seconds = /after (\d+) second/.exec(error.message)?.[1];
  return seconds === undefined ? null : Number(seconds);
}
