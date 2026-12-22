export const MAX_PLAN_NAME_LENGTH = 50;

/*
 * The name that somebody wrote on the landing page for their first Plan. It waits in this tab while they
 * sign in, and never travels in an address.
 */

const STORAGE_KEY = "yq-plan-name";

export function keepDraftName(name: string): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, name);
  } catch {
    // Without storage the form simply starts empty.
  }
}

export function readDraftName(): string {
  try {
    return sessionStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function forgetDraftName(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing was kept.
  }
}
