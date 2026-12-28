export const FRIENDS_PATH = "/amigos";

const PATH = "/amigo";
const CODE = /^[A-Za-z0-9_-]{22}$/;

export const friendPath = (code: string) => `${PATH}/${code}`;

/** The code in an address such as "/amigo/…". Null when it cannot be one, e.g. it was cut short. */
export function readFriendCode(pathname: string): string | null {
  const [, screen, code = ""] = pathname.split("/");
  return `/${screen}` === PATH && CODE.test(code) ? code : null;
}

/** Whether somebody signing in came from the link of a friend, to tell them why. */
export const isFriendPath = (path: string) => path.startsWith(`${PATH}/`);

/** What the person sends along with their link. */
export const friendMessage = (url: string) =>
  `Agrégame como amigo en Ya Quedamos, para invitarnos a nuestros Planes y dividir los gastos: ${url}`;
