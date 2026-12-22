/*
 * The alerts of the platform in plain words. The panel and the email to the author both use them, so
 * this file stays small: the Worker carries it into the reading of tickets and the daily task.
 */

/** What an alert means and what to check, in the words of the panel and of the email. */
export function describeAlert(kind: string): { title: string; check: string } {
  switch (kind) {
    case "scan_out_of_credit":
      return {
        title: "Se acabó el crédito de la IA",
        check:
          "Gemini dijo que no hay saldo o que se llegó a la cuota. La lectura de tickets se pausa una hora y vuelve a probar sola. Revisa la facturación y las cuotas del proyecto en Google Cloud.",
      };
    case "scan_misconfigured":
      return {
        title: "La llave de la IA no funciona",
        check:
          "Gemini rechazó la llave o el modelo. La lectura de tickets se pausa una hora y vuelve a probar sola. Revisa el secreto GEMINI_API_KEY del Worker y la variable RECEIPT_MODEL.",
      };
    default:
      return {
        title: "Alerta sin nombre",
        check: `El tipo es «${kind}». Revisa la base de datos.`,
      };
  }
}
