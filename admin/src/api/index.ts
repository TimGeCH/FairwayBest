// ── Enums ────────────────────────────────────────────────────────

export const PRODUCT_TYPES = [
  { value: 'grip', label: '握把 Grip' },
  { value: 'shaft', label: '杆身 Shaft' },
  { value: 'head', label: '杆头 Head' },
  { value: 'adapter', label: '接头 Adapter' },
  { value: 'ferrule', label: '护套管 Ferrule' },
  { value: 'extension', label: '加长件 Extension' },
  { value: 'supply', label: '耗材 Supply' },
  { value: 'tool', label: '工具 Tool' },
  { value: 'accessory', label: '配件 Accessory' },
] as const;

export const CLUB_TYPES = [
  { value: 'driver', label: '开球木 Driver' },
  { value: 'fairway', label: '球道木 Fairway' },
  { value: 'hybrid', label: '混合杆 Hybrid' },
  { value: 'iron', label: '铁杆 Iron' },
  { value: 'wedge', label: '挖起杆 Wedge' },
  { value: 'putter', label: '推杆 Putter' },
  { value: 'universal', label: '通用 Universal' },
] as const;

export const FLEX_OPTIONS = ['L', 'A', 'R', 'S', 'X', 'XX'] as const;
export const KICK_POINT_OPTIONS = ['low', 'mid', 'mid-high', 'high'] as const;
export const GRIP_SIZE_OPTIONS = ['undersize', 'standard', 'midsize', 'oversize'] as const;
export const GRIP_MATERIAL_OPTIONS = ['rubber', 'cord', 'synthetic', 'leather'] as const;
export const COMPATIBILITY_OPTIONS = ['perfect', 'good', 'possible', 'manual'] as const;

export type ProductType = typeof PRODUCT_TYPES[number]['value'];
export type ClubType = typeof CLUB_TYPES[number]['value'];
export type Compatibility = typeof COMPATIBILITY_OPTIONS[number];

// ── Interfaces ───────────────────────────────────────────────────

export interface ProductSpecs {
  // Shaft
  flex?: string;
  weight?: number;
  length?: number;
  torque?: number;
  kickPoint?: string;
  tipDiameter?: number;
  buttDiameter?: number;
  // Head
  loft?: number;
  handedness?: string;
  finish?: string;
  hoselDiameter?: number;
  adjustable?: boolean;
  // Grip
  size?: string;
  material?: string;
  coreSize?: number;
  // Adapter
  fitsBrand?: string;
  fitsModel?: string;
  tipSize?: number;
  // Ferrule
  outerDiameter?: number;
  innerDiameter?: number;
  // Universal
  color?: string;
  notes?: string;
}

export interface ComponentSlot {
  slotKey: string;
  label: string;
  required: boolean;
  allowedProductTypes: string[];
  allowedClubTypes: string[];
  maxQuantity: number;
  assemblyAvailable: boolean;
  assemblyFee: number;
  assemblyLabel: string;
  assemblyDescription: string;
}

export interface Variant {
  variantId: string;
  name: string;
  price: number;
  specs?: Partial<ProductSpecs>;
  stock?: number;
  sku?: string;
}

export interface Product {
  _id: string;
  id: number;
  name: string;
  brand: string;
  model: string;
  sku: string;
  price: number;
  compareAtPrice: number;
  // New category system
  categoryId: string;
  subCategoryId: string;
  productType: ProductType;
  clubType: ClubType;
  specs: ProductSpecs;
  // Legacy (backward compat)
  category: string;
  // Images
  image: string;
  imageUrl?: string;
  images?: string[];
  imageUrls?: string[];
  detailImages?: string[];
  detailImageUrls?: string[];
  // Content
  description: string;
  features: string[];
  // Display flags
  inCarousel: boolean;
  isNew: boolean;
  isHot: boolean;
  isFeatured: boolean;
  isActive: boolean;
  // Variants & components
  variants: Variant[];
  componentSlots: ComponentSlot[];
  // Sorting
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  _id?: string;
  id: number | string;
  name: string;
  nameEn?: string;
  parentId: string | null;
  level: number;
  productType?: string;
  clubType?: string;
  icon?: string;
  sortOrder: number;
  isActive: boolean;
}

export interface ProductRelation {
  _id?: string;
  productIdA: string;
  productIdB: string;
  relationType: string;
  slotKeyForA: string;
  slotKeyForB: string;
  compatibility: Compatibility;
  notes: string;
  assemblyFeeOverride?: number | null;
  createdAt?: string;
  updatedAt?: string;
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

// Default component slots per product type
export function getDefaultComponentSlots(productType: ProductType, clubType: ClubType): ComponentSlot[] {
  const ct = clubType || 'universal';
  switch (productType) {
    case 'shaft':
      return [
        {
          slotKey: 'head',
          label: '配杆头',
          required: false,
          allowedProductTypes: ['head'],
          allowedClubTypes: [ct === 'universal' ? 'driver' : ct],
          maxQuantity: 1,
          assemblyAvailable: true,
          assemblyFee: 30,
          assemblyLabel: '需要商家安装杆头 (+$30)',
          assemblyDescription: '包含杆头上杆、环氧胶粘合、固化检测',
        },
        {
          slotKey: 'grip',
          label: '配握把',
          required: false,
          allowedProductTypes: ['grip'],
          allowedClubTypes: [ct, 'universal'],
          maxQuantity: 1,
          assemblyAvailable: true,
          assemblyFee: 10,
          assemblyLabel: '需要商家安装握把 (+$10)',
          assemblyDescription: '包含拆除旧握把、缠绕带、安装、固化',
        },
        {
          slotKey: 'adapter',
          label: '配接头',
          required: false,
          allowedProductTypes: ['adapter'],
          allowedClubTypes: [ct, 'universal'],
          maxQuantity: 1,
          assemblyAvailable: false,
          assemblyFee: 0,
          assemblyLabel: '',
          assemblyDescription: '',
        },
      ];
    case 'head':
      return [
        {
          slotKey: 'shaft',
          label: '配杆身',
          required: false,
          allowedProductTypes: ['shaft'],
          allowedClubTypes: [ct === 'universal' ? 'driver' : ct],
          maxQuantity: 1,
          assemblyAvailable: true,
          assemblyFee: 30,
          assemblyLabel: '需要商家安装杆身 (+$30)',
          assemblyDescription: '包含杆身上杆、环氧胶粘合、固化检测',
        },
        {
          slotKey: 'adapter',
          label: '配接头',
          required: false,
          allowedProductTypes: ['adapter'],
          allowedClubTypes: [ct, 'universal'],
          maxQuantity: 1,
          assemblyAvailable: false,
          assemblyFee: 0,
          assemblyLabel: '',
          assemblyDescription: '',
        },
      ];
    default:
      return [];
  }
}

// ── API Functions ────────────────────────────────────────────────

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
  productType?: string;
  clubType?: string;
}): Promise<ApiResponse<ProductListData>> {
  const query = new URLSearchParams();
  if (params?.page) query.set('page', String(params.page));
  if (params?.pageSize) query.set('pageSize', String(params.pageSize));
  if (params?.keyword) query.set('keyword', params.keyword);
  if (params?.category) query.set('category', params.category);
  if (params?.productType) query.set('productType', params.productType);
  if (params?.clubType) query.set('clubType', params.clubType);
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

export async function createCategory(data: Partial<Category>): Promise<ApiResponse<{ _id: string; id: number }>> {
  return request('/api/categories', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function updateCategory(id: string, data: Partial<Category>): Promise<ApiResponse<{ updated: number }>> {
  return request(`/api/categories/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function deleteCategory(id: string): Promise<ApiResponse<{ removed: number }>> {
  return request(`/api/categories/${id}`, { method: 'DELETE' });
}

// ── Product Relations ───────────────────────────────────────────

export async function fetchProductRelations(productId: string): Promise<ApiResponse<ProductRelation[]>> {
  return request(`/api/product-relations?productId=${productId}`);
}

export async function createProductRelation(data: Omit<ProductRelation, '_id'>): Promise<ApiResponse<{ _id: string }>> {
  return request('/api/product-relations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function deleteProductRelation(id: string): Promise<ApiResponse<{ removed: number }>> {
  return request(`/api/product-relations/${id}`, { method: 'DELETE' });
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
