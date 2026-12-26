/*
 * The alerts of the platform in plain words. The panel and the email to the author both use them, so
 * this file stays small: the Worker carries it into the reading of tickets and the daily task.
 */

/** Whether it is about reading tickets, which the app pauses by itself. The others are about space. */
export const isAboutScans = (kind: string) => kind.startsWith("scan_");

/** What an alert means and what to check, in the words of the panel and of the email. */
export function describeAlert(kind: string): { title: string; check: string } {
  switch (kind) {
    case "scan_out_of_credit":
      return {
        title: "Se acabó el crédito de la IA",
        check:
          "Gemini dijo que no hay saldo o que se llegó a la cuota. La lectura de tickets se pausa una hora y vuelve a probar sola. Revisa el saldo y el tope de gasto en Google AI Studio, en Billing y en Spend.",
      };
    case "scan_misconfigured":
      return {
        title: "La llave de la IA no funciona",
        check:
          "Gemini rechazó la llave o el modelo. La lectura de tickets se pausa una hora y vuelve a probar sola. Revisa el secreto GEMINI_API_KEY del Worker y la variable RECEIPT_MODEL.",
      };
    case "database_almost_full":
      return {
        title: "La base de datos está casi llena",
        check:
          "Ya pasó del 80 % de los 500 MB que da el plan gratis de Supabase. Si se llena, nadie va a poder anotar gastos. Revisa en Supabase qué tabla creció, y borra lo que sobre o cambia de plan.",
      };
    case "photos_almost_full":
      return {
        title: "Las fotos están por llenar su espacio",
        check:
          "Ya pasaron del 80 % del GB que da el plan gratis de Supabase. Si se llena, nadie va a poder subir fotos. Borra las más viejas, muévelas a otro lado o cambia de plan.",
      };
    default:
      return {
        title: "Alerta sin nombre",
        check: `El tipo es «${kind}». Revisa la base de datos.`,
      };
  }
}
