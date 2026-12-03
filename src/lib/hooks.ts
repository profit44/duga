"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/** Poll an async loader every `ms` (paused when the tab is hidden). Public devnet RPC is rate-limited. */
export function usePoll<T>(loader: (() => Promise<T>) | null, ms = 20000, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const ref = useRef(loader);
  ref.current = loader;

  const run = useCallback(async () => {
    if (!ref.current) return;
    try {
      const v = await ref.current();
      setData(v);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!loader) return;
    run();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") run();
    }, ms);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!loader, ms, ...deps]);

  return { data, error, loading, reload: run };
}

/** Re-render every second (for countdowns). */
export function useNow() {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const id = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}
