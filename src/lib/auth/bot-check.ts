/**
 * Cloudflare Turnstile, which keeps bots away from the forms that send emails or try passwords. It
 * stays out of sight unless it doubts. Supabase checks the token, never this code.
 * https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/widget-configurations/
 */

export type TurnstileOptions = {
  sitekey: string;
  theme: "light" | "dark";
  language: string;
  size: "flexible" | "compact";
  appearance: "interaction-only";
  "response-field": boolean;
  callback: (token: string) => void;
  "expired-callback": () => void;
  /** Returning true says the error was handled, so Turnstile does not also log it. */
  "error-callback": (code: string) => boolean;
};

export type TurnstileApi = {
  render: (container: HTMLElement, options: TurnstileOptions) => string | null | undefined;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
/** Long enough to tick a box if it asks for it. */
const PATIENCE_MS = 45_000;
/** The "flexible" widget needs this much room. */
const WIDE_PX = 300;

export class BotCheckError extends Error {
  constructor(cause?: unknown) {
    super("The bot check did not finish", { cause });
    this.name = "BotCheckError";
  }
}

let script: Promise<TurnstileApi> | null = null;

/** Adds the official script once per page. A failed download can be tried again. */
function loadTurnstile(): Promise<TurnstileApi> {
  script ??= new Promise<TurnstileApi>((resolve, reject) => {
    const element = document.createElement("script");
    element.src = SCRIPT_URL;
    element.async = true;
    const fail = () => {
      script = null;
      element.remove();
      reject(new BotCheckError());
    };
    element.onload = () => (window.turnstile ? resolve(window.turnstile) : fail());
    element.onerror = fail;
    document.head.append(element);
  });
  return script;
}

export type BotCheck = {
  /** A token for one request. Waits for it if needed; throws BotCheckError if there is none. */
  takeToken: () => Promise<string>;
  close: () => void;
};

export function createBotCheck(
  container: HTMLElement,
  { siteKey, theme }: { siteKey: string; theme: "light" | "dark" },
  load: () => Promise<TurnstileApi> = loadTurnstile,
): BotCheck {
  let widget: { api: TurnstileApi; id: string } | null = null;
  let mounting: Promise<void> | null = null;
  let ready: string | null = null;
  let waiting: { resolve: (token: string) => void; reject: (error: Error) => void } | null = null;
  let closed = false;

  // Each token works once, so using one asks for the next.
  function handOut(token: string) {
    ready = null;
    if (widget) widget.api.reset(widget.id);
    return token;
  }

  async function mount() {
    const api = await load();
    if (closed) return;
    const id = api.render(container, {
      sitekey: siteKey,
      theme,
      language: "es",
      size: container.clientWidth < WIDE_PX ? "compact" : "flexible",
      appearance: "interaction-only",
      "response-field": false,
      callback: (token) => {
        if (waiting) waiting.resolve(handOut(token));
        else ready = token;
      },
      "expired-callback": () => {
        ready = null;
      },
      "error-callback": (code) => {
        waiting?.reject(new BotCheckError(code));
        return true;
      },
    });
    if (id) widget = { api, id };
  }

  function ensureMounted(): Promise<void> {
    mounting ??= mount().catch((error: unknown) => {
      mounting = null;
      throw new BotCheckError(error);
    });
    return mounting;
  }

  // A failure here is reported when a token is asked for.
  ensureMounted().catch(() => undefined);

  async function takeToken() {
    if (ready) return handOut(ready);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const token = new Promise<string>((resolve, reject) => {
      waiting = { resolve, reject };
      timer = setTimeout(() => reject(new BotCheckError("timeout")), PATIENCE_MS);
    });
    try {
      return await Promise.race([token, ensureMounted().then(() => token)]);
    } finally {
      clearTimeout(timer);
      waiting = null;
    }
  }

  function close() {
    closed = true;
    if (widget) widget.api.remove(widget.id);
    widget = null;
  }

  return { takeToken, close };
}
