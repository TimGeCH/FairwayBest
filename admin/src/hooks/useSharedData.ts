/**
 * Shared data hooks — cached globally with SWR so page switches are instant.
 *
 * Categories, brands, labels rarely change and are needed by multiple pages.
 * Wrapping them in useSWR means:
 *   - First visit: fetch from server, cache in memory
 *   - Page switch: return cache instantly (0 ms), refresh in background if stale
 *   - Create/update/delete: call mutate* to update cache immediately
 */
import { useCallback, useEffect, useRef } from 'react';
import { useSWR, invalidateCache, mutateCache } from '../utils/cache';
import {
  fetchCategories,
  fetchBrands,
  fetchLabels,
  fetchShippingRules,
  fetchCmsInit,
  resolveFileUrls,
  type Category,
  type Brand,
  type Label,
  type ShippingRule,
} from '../api';

async function unwrap<T>(promise: Promise<{ success: boolean; data: T; errMsg?: string }>): Promise<T> {
  const res = await promise;
  if (!res.success) throw new Error(res.errMsg || 'Request failed');
  return res.data;
}

let _preloaded = false;

export function useCmsPreload() {
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current || _preloaded) return;
    ran.current = true;
    _preloaded = true;

    fetchCmsInit().then(res => {
      if (!res.success || !res.data) return;
      const d = res.data;

      if (d.categories) {
        const cats: Category[] = d.categories.map((c: any) => ({
          ...c,
          iconUrl: c.iconUrl || c.icon,
        }));
        mutateCache(CAT_KEY, cats);
      }
      if (d.brands) mutateCache(BRAND_KEY, d.brands);
      if (d.labels) mutateCache(LABEL_KEY, d.labels);
      if (d.announcements) mutateCache('announcements', d.announcements);
      if (d.ads) mutateCache('ads', d.ads);
      if (d.stats) {
        mutateCache('dashboard', { stats: d.stats, topProducts: [] });
      }
    }).catch(() => {});
  }, []);
}

// ── Categories ─────────────────────────────────────────────────

const CAT_KEY = 'categories';
async function catFetcher(): Promise<Category[]> {
  const list = await unwrap(fetchCategories());
  const iconIds = list.map(c => c.icon).filter((f): f is string => !!f && f.startsWith('cloud://'));
  if (iconIds.length > 0) {
    try {
      const urlRes = await resolveFileUrls(iconIds);
      if (urlRes.success && urlRes.data) {
        const urlMap = urlRes.data as Record<string, string>;
        return list.map(c => ({ ...c, iconUrl: c.icon ? (urlMap[c.icon] || c.icon) : undefined }));
      }
    } catch { /* fall through */ }
  }
  return list;
}

export function useCategories() {
  const { data, loading, refresh, softRefresh, mutate } = useSWR<Category[]>(CAT_KEY, catFetcher, { staleTTL: 10 * 60 * 1000 });
  const setData = useCallback((list: Category[]) => mutate(list), [mutate]);
  const invalidate = useCallback(() => { invalidateCache(CAT_KEY); refresh(); }, [refresh]);
  return { categories: data ?? [], loading, refresh, softRefresh, mutate: setData, invalidate };
}

// ── Brands ─────────────────────────────────────────────────────

const BRAND_KEY = 'brands';
const brandFetcher = () => unwrap(fetchBrands());

export function useBrands() {
  const { data, loading, refresh, softRefresh, mutate } = useSWR<Brand[]>(BRAND_KEY, brandFetcher, { staleTTL: 10 * 60 * 1000 });
  const setData = useCallback((list: Brand[]) => mutate(list), [mutate]);
  const invalidate = useCallback(() => { invalidateCache(BRAND_KEY); refresh(); }, [refresh]);
  return { brands: data ?? [], loading, refresh, softRefresh, mutate: setData, invalidate };
}

// ── Labels ─────────────────────────────────────────────────────

const LABEL_KEY = 'labels';
const labelFetcher = () => unwrap(fetchLabels());

export function useLabels() {
  const { data, loading, refresh, softRefresh, mutate } = useSWR<Label[]>(LABEL_KEY, labelFetcher, { staleTTL: 10 * 60 * 1000 });
  const setData = useCallback((list: Label[]) => mutate(list), [mutate]);
  const invalidate = useCallback(() => { invalidateCache(LABEL_KEY); refresh(); }, [refresh]);
  return { labels: data ?? [], loading, refresh, softRefresh, mutate: setData, invalidate };
}

// ── Shipping Rules ──────────────────────────────────────────────

const SHIPPING_KEY = 'shipping_rules';
const shippingFetcher = () => unwrap(fetchShippingRules());

export function useShippingRules() {
  const { data, loading, refresh, softRefresh, mutate } = useSWR<ShippingRule[]>(SHIPPING_KEY, shippingFetcher, { staleTTL: 10 * 60 * 1000 });
  const setData = useCallback((list: ShippingRule[]) => mutate(list), [mutate]);
  const invalidate = useCallback(() => { invalidateCache(SHIPPING_KEY); refresh(); }, [refresh]);
  return { rules: data ?? [], loading, refresh, softRefresh, mutate: setData, invalidate };
}
