import { useCallback, useEffect, useEffectEvent, useSyncExternalStore } from "react";
import { queryCache, type Query, type QueryState } from "@/lib/data/query-cache";

/**
 * Data for a screen: what was already loaded shows at once, and it is asked for again each time the
 * screen opens, the person comes back to the app or the internet returns.
 */
export function useQuery<T>(query: Query<T>): QueryState<T> {
  const { key } = query;
  const subscribe = useCallback(
    (listener: () => void) => queryCache.subscribe(key, listener),
    [key],
  );
  const read = () => queryCache.read<T>(key);
  const state = useSyncExternalStore(subscribe, read, read);

  const load = useEffectEvent(() => {
    if (document.visibilityState === "visible") void queryCache.load(query);
  });
  useEffect(() => {
    const onReturn = () => load();
    onReturn();
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("online", onReturn);
    return () => {
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("online", onReturn);
    };
  }, [key]);

  return state;
}
