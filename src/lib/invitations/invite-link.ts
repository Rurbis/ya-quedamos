const PATH = "/unirse";
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export const invitePath = (token: string) => `${PATH}/${token}`;

/** The token in an address such as "/unirse/…". Null when it cannot be one, e.g. it was cut short. */
export function readInviteToken(pathname: string): string | null {
  const [, screen, token = ""] = pathname.split("/");
  return `/${screen}` === PATH && TOKEN.test(token) ? token : null;
}

/** How a link ends: what the list of links shows of it (the column `ending`). */
export const endingOf = (url: string) => url.slice(-6);

/** Whether somebody signing in came from an invitation, to tell them why. */
export const isInvitePath = (path: string) => path.startsWith(`${PATH}/`);

/** What the person sends to their friends, ready to go. */
export const inviteMessage = (planName: string, url: string) =>
  `Únete a "${planName}" en Ya Quedamos, para dividir los gastos sin hacer cuentas: ${url}`;

/** Opens WhatsApp with the message written, to choose who gets it. https://faq.whatsapp.com/5913398998672934 */
export const whatsAppUrl = (message: string) =>
  `https://wa.me/?text=${encodeURIComponent(message)}`;
