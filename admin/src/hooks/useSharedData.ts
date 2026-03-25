/**
 * Shared data hooks — cached globally with SWR so page switches are instant.
 *
 * Categories, brands, labels rarely change and are needed by multiple pages.
 * Wrapping them in useSWR means:
 *   - First visit: fetch from server, cache in memory
 *   - Page switch: return cache instantly (0 ms), refresh in background if stale
 *   - Create/update/delete: call mutate* to update cache immediately
 */
import { useCallback } from 'react';
import { useSWR, mutateCache, invalidateCache } from '../utils/cache';
import {
  fetchCategories,
  fetchBrands,
  fetchLabels,
  type Category,
  type Brand,
  type Label,
} from '../api';

// Unwrap ApiResponse → T
async function unwrap<T>(promise: Promise<{ success: boolean; data: T; errMsg?: string }>): Promise<T> {
  const res = await promise;
  if (!res.success) throw new Error(res.errMsg || 'Request failed');
  return res.data;
}

// ── Categories ─────────────────────────────────────────────────

const CAT_KEY = 'categories';
const catFetcher = () => unwrap(fetchCategories());

export function useCategories() {
  const { data, loading, refresh } = useSWR<Category[]>(CAT_KEY, catFetcher);
  const mutate = useCallback((list: Category[]) => mutateCache(CAT_KEY, list), []);
  const invalidate = useCallback(() => { invalidateCache(CAT_KEY); refresh(); }, [refresh]);
  return { categories: data ?? [], loading, refresh, mutate, invalidate };
}

// ── Brands ─────────────────────────────────────────────────────

const BRAND_KEY = 'brands';
const brandFetcher = () => unwrap(fetchBrands());

export function useBrands() {
  const { data, loading, refresh } = useSWR<Brand[]>(BRAND_KEY, brandFetcher);
  const mutate = useCallback((list: Brand[]) => mutateCache(BRAND_KEY, list), []);
  const invalidate = useCallback(() => { invalidateCache(BRAND_KEY); refresh(); }, [refresh]);
  return { brands: data ?? [], loading, refresh, mutate, invalidate };
}

// ── Labels ─────────────────────────────────────────────────────

const LABEL_KEY = 'labels';
const labelFetcher = () => unwrap(fetchLabels());

export function useLabels() {
  const { data, loading, refresh } = useSWR<Label[]>(LABEL_KEY, labelFetcher);
  const mutate = useCallback((list: Label[]) => mutateCache(LABEL_KEY, list), []);
  const invalidate = useCallback(() => { invalidateCache(LABEL_KEY); refresh(); }, [refresh]);
  return { labels: data ?? [], loading, refresh, mutate, invalidate };
}
