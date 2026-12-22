import { isAppleTouch } from "./apple";

/*
 * Putting the app on the home screen (SPEC-landing §5). Chrome, Edge and Samsung Internet hand over their
 * own dialog in "beforeinstallprompt"; on iPhone and iPad the person does it from the Share menu.
 * https://web.dev/articles/customize-install
 */

export type InstallPrompt = Event & {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

declare global {
  interface Window {
    /** The browser's dialog, waiting for a tap. It opens only once. */
    yqInstall?: InstallPrompt | null;
  }
  interface Navigator {
    /** Safari's own way to say that the app runs from the home screen. */
    standalone?: boolean;
  }
}

/** Told to the page when window.yqInstall changes. */
export const INSTALL_CHANGE = "yq-install";

/** The browser may offer its dialog before any bundle loads: this keeps it. Plain ES5, for <head>. */
export const INSTALL_SCRIPT = `(function(){function k(e){window.yqInstall=e;dispatchEvent(new Event(${JSON.stringify(
  INSTALL_CHANGE,
)}))}addEventListener("beforeinstallprompt",function(e){e.preventDefault();k(e)});addEventListener("appinstalled",function(){k(null)})})()`;

export type InstallWay =
  /** The browser has its dialog ready. */
  | "dialog"
  /** The person follows the steps of the Share menu. */
  | "steps"
  /** Already installed, or this browser cannot. */
  | "none";

export function installWay({ matchMedia, navigator, yqInstall }: Window): InstallWay {
  if (navigator.standalone || matchMedia("(display-mode: standalone)").matches) return "none";
  if (yqInstall) return "dialog";
  return isAppleTouch(navigator) ? "steps" : "none";
}

/** Opens the browser's dialog. It has to be called within the tap. */
export async function openInstallDialog(): Promise<void> {
  const dialog = window.yqInstall;
  if (!dialog) return;
  await dialog.prompt();
  await dialog.userChoice;
  // Used up, whatever the answer was. Chrome offers another one later if it was "no".
  window.yqInstall = null;
  window.dispatchEvent(new Event(INSTALL_CHANGE));
}
