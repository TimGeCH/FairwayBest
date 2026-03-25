import { useState, useEffect, useCallback, useRef } from 'react';

interface CacheEntry<T> {
  data: T;
  ts: number;
}

const store = new Map<string, CacheEntry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

// Subscribers per key — so multiple mounted components sharing a key all update
const subs = new Map<string, Set<() => void>>();

function notify(key: string) {
  subs.get(key)?.forEach(fn => fn());
}

/**
 * Stale-While-Revalidate hook for admin data.
 *
 * - Returns cached data instantly (zero flash) on mount / page switch
 * - Revalidates in background if stale (default 60 s)
 * - Deduplicates concurrent fetches for the same key
 * - Shared across all components: navigate away & back = instant
 *
 * Usage:
 *   const { data, loading, refresh } = useSWR('categories', fetchCategories, { staleTTL: 120_000 });
 */
export function useSWR<T>(
  key: string,
  fetcher: () => Promise<T>,
  options?: { staleTTL?: number; enabled?: boolean },
) {
  const staleTTL = options?.staleTTL ?? 60_000;
  const enabled = options?.enabled ?? true;

  const cached = store.get(key) as CacheEntry<T> | undefined;
  const [data, setData] = useState<T | undefined>(cached?.data);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState<Error | null>(null);
  const mountedRef = useRef(true);

  const revalidate = useCallback(async () => {
    if (inflight.has(key)) {
      await inflight.get(key);
      const fresh = store.get(key) as CacheEntry<T> | undefined;
      if (mountedRef.current && fresh) {
        setData(fresh.data);
        setLoading(false);
      }
      return;
    }

    const promise = fetcher();
    inflight.set(key, promise);

    try {
      const result = await promise;
      store.set(key, { data: result, ts: Date.now() });
      notify(key);
      if (mountedRef.current) {
        setData(result);
        setError(null);
        setLoading(false);
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err : new Error(String(err)));
        setLoading(false);
      }
    } finally {
      inflight.delete(key);
    }
  }, [key, fetcher]);

  // Subscribe so if another component revalidates the same key, we update too
  useEffect(() => {
    mountedRef.current = true;
    if (!subs.has(key)) subs.set(key, new Set());
    const handler = () => {
      const entry = store.get(key) as CacheEntry<T> | undefined;
      if (entry) setData(entry.data);
    };
    subs.get(key)!.add(handler);
    return () => {
      mountedRef.current = false;
      subs.get(key)?.delete(handler);
    };
  }, [key]);

  useEffect(() => {
    if (!enabled) return;

    const entry = store.get(key) as CacheEntry<T> | undefined;
    if (entry) {
      setData(entry.data);
      setLoading(false);
      // Background revalidate if stale
      if (Date.now() - entry.ts > staleTTL) {
        revalidate();
      }
    } else {
      setLoading(true);
      revalidate();
    }
  }, [key, enabled, staleTTL, revalidate]);

  const refresh = useCallback(() => {
    setLoading(true);
    return revalidate();
  }, [revalidate]);

  return { data, loading, error, refresh };
}

/** Mutate (set) the cache for a key directly — useful after create/update/delete */
export function mutateCache<T>(key: string, data: T) {
  store.set(key, { data, ts: Date.now() });
  notify(key);
}

/** Invalidate a cache key so next mount triggers a fresh fetch */
export function invalidateCache(key: string) {
  store.delete(key);
}
