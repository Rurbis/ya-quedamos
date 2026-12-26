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
        title: "Se acabó el cupo de la IA",
        check:
          "Cloudflare ya no lee más por hoy: se usaron las 10,000 neuronas gratis del día. No cobra nada. El cupo vuelve solo a las 00:00 UTC, las 6 de la tarde en el centro de México. Mientras tanto la lectura de tickets se pausa y vuelve a probar cada hora. Si pasa seguido, baja los límites en el panel.",
      };
    case "scan_misconfigured":
      return {
        title: "El modelo de la IA no funciona",
        check:
          "Cloudflare rechazó el modelo que lee los tickets: quizá lo retiró. La lectura de tickets se pausa una hora y vuelve a probar sola. Revisa la variable RECEIPT_MODEL del Worker y la lista de modelos de Workers AI.",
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
