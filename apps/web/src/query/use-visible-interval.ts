import { focusManager } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

/**
 * `setInterval` that runs only while the tab is shown, for polling whose data is not kept in the query cache (it feeds
 * an editable form, or several loaders the page also calls itself). Visibility comes from TanStack Query's
 * focusManager, the same source `refetchInterval` uses: hidden → stopped; shown again → runs at once, then every `ms`.
 */
export function useVisibleInterval(callback: () => void, ms: number, enabled = true) {
  const latest = useRef(callback);
  latest.current = callback;
  useEffect(() => {
    if (!enabled) return;
    let timer: number | undefined;
    const start = () => { if (timer === undefined) timer = window.setInterval(() => latest.current(), ms); };
    const stop = () => { if (timer !== undefined) { window.clearInterval(timer); timer = undefined; } };
    if (focusManager.isFocused()) start();
    const unsubscribe = focusManager.subscribe((focused) => {
      if (!focused) { stop(); return; }
      if (timer === undefined) { latest.current(); start(); }
    });
    return () => { stop(); unsubscribe(); };
  }, [ms, enabled]);
}
