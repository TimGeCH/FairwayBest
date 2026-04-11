import { useState, useEffect, useCallback, useRef } from 'react';

interface CacheEntry<T> {
  data: T;
  ts: number;
}

const store = new Map<string, CacheEntry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

const subs = new Map<string, Set<() => void>>();

function notify(key: string) {
  subs.get(key)?.forEach(fn => fn());
}

/**
 * Stale-While-Revalidate hook with optimistic mutation support.
 *
 * - `data` / `loading` / `error` — reactive state
 * - `refresh()` — force refetch WITH loading spinner (initial load only)
 * - `softRefresh()` — background revalidate WITHOUT loading (for post-mutation sync)
 * - `mutate(updater)` — optimistically update cached data, then silently revalidate
 */
export function useSWR<T>(
  key: string,
  fetcher: () => Promise<T>,
  options?: { staleTTL?: number; enabled?: boolean },
) {
  const staleTTL = options?.staleTTL ?? 120_000;
  const enabled = options?.enabled ?? true;

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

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

    const promise = fetcherRef.current();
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
  }, [key]);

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

  const softRefresh = useCallback(() => {
    return revalidate();
  }, [revalidate]);

  const mutate = useCallback((updater: T | ((prev: T | undefined) => T)) => {
    const prev = (store.get(key) as CacheEntry<T> | undefined)?.data;
    const next = typeof updater === 'function' ? (updater as (p: T | undefined) => T)(prev) : updater;
    store.set(key, { data: next, ts: Date.now() });
    notify(key);
    if (mountedRef.current) setData(next);
  }, [key]);

  return { data, loading, error, refresh, softRefresh, mutate };
}

/** Mutate (set) the cache for a key directly */
export function mutateCache<T>(key: string, data: T) {
  store.set(key, { data, ts: Date.now() });
  notify(key);
}

/** Invalidate a cache key so next mount triggers a fresh fetch */
export function invalidateCache(key: string) {
  store.delete(key);
}

/** Invalidate all cache keys matching a prefix */
export function invalidateByPrefix(prefix: string) {
  for (const k of store.keys()) {
    if (k.startsWith(prefix)) store.delete(k);
  }
}
