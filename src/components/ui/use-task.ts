import { useEffect, useState } from "react";
import { describeError } from "@/lib/errors/describe-error";

/** What a task returns when it leads to another screen: the button stays busy until that one shows. */
export type Leaving = "leaving";

/** Runs something that talks to the server: busy meanwhile, and the error in plain words if it fails. */
export function useTask() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Coming back with the browser's arrow can restore this screen just as it was left: still busy.
  useEffect(() => {
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) setBusy(false);
    }
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  async function run(task: () => Promise<Leaving | void>) {
    setBusy(true);
    setError(null);
    try {
      if ((await task()) !== "leaving") setBusy(false);
    } catch (cause) {
      setError(describeError(cause));
      setBusy(false);
    }
  }

  return { busy, error, run, clearError: () => setError(null) };
}
