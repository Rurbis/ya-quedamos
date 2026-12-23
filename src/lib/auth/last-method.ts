/** The ways to sign in. */
export type SignInMethod = "google" | "code" | "password";

const STORAGE_KEY = "yq-sign-in";
const METHODS: readonly SignInMethod[] = ["google", "code", "password"];

/**
 * How somebody last signed in on this device, or null when nobody has. It only says which way, never
 * who: the screen to sign in is there for anybody who picks up the phone.
 */
export function readLastMethod(): SignInMethod | null {
  try {
    const saved = globalThis.localStorage.getItem(STORAGE_KEY);
    return METHODS.find((method) => method === saved) ?? null;
  } catch {
    return null; // Storage is blocked: the screen shows no mark.
  }
}

export function rememberMethod(method: SignInMethod): void {
  try {
    globalThis.localStorage.setItem(STORAGE_KEY, method);
  } catch {
    return; // It is only a hint.
  }
}

/** For whoever deletes their account: nothing of it stays on the device. */
export function forgetMethod(): void {
  try {
    globalThis.localStorage.removeItem(STORAGE_KEY);
  } catch {
    return;
  }
}
