export interface Product {
  _id: string;
  id: number;
  name: string;
  price: number;
  category: string;
  brand: string;
  image: string;        // = images[0], kept for backward compat
  imageUrl?: string;    // resolved temp URL for image
  images?: string[];    // array of cloud:// fileIDs for main images
  imageUrls?: string[]; // resolved temp URLs for images[]
  detailImages?: string[];
  detailImageUrls?: string[];
  description: string;
  inCarousel: boolean;
  isNew: boolean;
  isHot: boolean;
  isFeatured: boolean;
  variants: Variant[];
  createdAt: string;
  updatedAt: string;
}

export interface Variant {
  name: string;
  price: number;
}

export interface Category {
  _id?: string;
  id: number | string;
  name: string;
}

export interface Brand {
  _id?: string;
  id: number | string;
  name: string;
}

export interface Announcement {
  _id?: string;
  text: string;
  active: boolean;
  order: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  errMsg?: string;
}

export interface ProductListData {
  list: Product[];
  total: number;
  page: number;
  pageSize: number;
}

export interface StatsData {
  productCount: number;
  orderCount: number;
  totalRevenue: number;
}

async function request<T>(url: string, options?: RequestInit): Promise<ApiResponse<T>> {
  const res = await fetch(url, options);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ errMsg: res.statusText }));
    throw new Error(err.errMsg || `HTTP ${res.status}`);
  }
  return res.json();
}

// ── Products ────────────────────────────────────────────────────

export async function fetchProducts(params?: {
  page?: number;
  pageSize?: number;
  keyword?: string;
  category?: string;
}): Promise<ApiResponse<ProductListData>> {
  const query = new URLSearchParams();
  if (params?.page) query.set('page', String(params.page));
  if (params?.pageSize) query.set('pageSize', String(params.pageSize));
  if (params?.keyword) query.set('keyword', params.keyword);
  if (params?.category) query.set('category', params.category);
  const qs = query.toString();
  return request(`/api/products${qs ? '?' + qs : ''}`);
}

export async function fetchProduct(id: string): Promise<ApiResponse<Product>> {
  return request(`/api/products/${id}`);
}

export async function createProduct(data: Partial<Product>): Promise<ApiResponse<{ _id: string; id: number }>> {
  return request('/api/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function updateProduct(id: string, data: Partial<Product>): Promise<ApiResponse<{ updated: number }>> {
  return request(`/api/products/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function deleteProduct(id: string): Promise<ApiResponse<{ removed: number }>> {
  return request(`/api/products/${id}`, { method: 'DELETE' });
}

// ── Categories ──────────────────────────────────────────────────

export async function fetchCategories(): Promise<ApiResponse<Category[]>> {
  return request('/api/categories');
}

export async function createCategory(name: string): Promise<ApiResponse<{ _id: string; id: number; name: string }>> {
  return request('/api/categories', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
}

export async function updateCategory(id: string, name: string): Promise<ApiResponse<{ updated: number }>> {
  return request(`/api/categories/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
}

export async function deleteCategory(id: string): Promise<ApiResponse<{ removed: number }>> {
  return request(`/api/categories/${id}`, { method: 'DELETE' });
}

// ── Brands ──────────────────────────────────────────────────────

export async function fetchBrands(): Promise<ApiResponse<Brand[]>> {
  return request('/api/brands');
}

export async function createBrand(name: string): Promise<ApiResponse<{ _id: string; id: number; name: string }>> {
  return request('/api/brands', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
}

export async function updateBrand(id: string, name: string): Promise<ApiResponse<{ updated: number }>> {
  return request(`/api/brands/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
}

export async function deleteBrand(id: string): Promise<ApiResponse<{ removed: number }>> {
  return request(`/api/brands/${id}`, { method: 'DELETE' });
}

// ── Announcements ────────────────────────────────────────────────

export async function fetchAnnouncements(): Promise<ApiResponse<Announcement[]>> {
  return request('/api/announcements');
}

export async function createAnnouncement(data: Omit<Announcement, '_id'>): Promise<ApiResponse<{ _id: string }>> {
  return request('/api/announcements', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function updateAnnouncement(id: string, data: Partial<Omit<Announcement, '_id'>>): Promise<ApiResponse<{ updated: number }>> {
  return request(`/api/announcements/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function deleteAnnouncement(id: string): Promise<ApiResponse<{ removed: number }>> {
  return request(`/api/announcements/${id}`, { method: 'DELETE' });
}

// ── Stats ───────────────────────────────────────────────────────

export async function fetchStats(): Promise<ApiResponse<StatsData>> {
  return request('/api/stats');
}

// ── File Upload ─────────────────────────────────────────────────

export async function uploadFile(
  file: File,
  cloudPath: string,
): Promise<ApiResponse<{ fileID: string; cloudPath: string }>> {
  const form = new FormData();
  form.append('file', file);
  form.append('cloudPath', cloudPath);
  return request('/api/upload', { method: 'POST', body: form });
}

export async function deleteFiles(fileIds: string[]): Promise<ApiResponse<{ deleted: number }>> {
  return request('/api/delete-files', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fileIds }),
  });
}

export async function resolveFileUrls(fileIds: string[]): Promise<ApiResponse<Record<string, string>>> {
  return request('/api/resolve-urls', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fileIds }),
  });
}

// ── Helpers ─────────────────────────────────────────────────────

export function generateCloudPath(productId: number | string, type: 'main' | 'desc', filename: string): string {
  const ext = filename.split('.').pop() || 'jpg';
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now();
  return `product_images/${productId}/${type}/${ts}_${rand}.${ext}`;
}
