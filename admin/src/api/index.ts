export interface Product {
  _id: string;
  id: number;
  name: string;
  price: number;
  salePrice: number | null;
  unit: string;
  category: string;
  brand: string;
  labels: string[];
  image: string;        // = images[0], kept for backward compat
  imageUrl?: string;    // resolved temp URL for image
  images?: string[];    // array of cloud:// fileIDs for main images
  imageUrls?: string[]; // resolved temp URLs for images[]
  detailImages?: string[];
  detailImageUrls?: string[];
  description: string;
  inCarousel: boolean;
  isListed: boolean;
  isNew: boolean;
  isHot: boolean;
  isFeatured: boolean;
  variants: Variant[];
  stock: number;
  costPrice?: number;
  gst?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Label {
  _id?: string;
  name: string;
  color: string;
  textColor: string;
  sortOrder: number;
  isActive: boolean;
}

export interface Variant {
  id: string;
  name: string;
  price: number;
  salePrice?: number | null;
  stock: number;
  costPrice?: number;
  children: Variant[];
}

export interface Category {
  _id?: string;
  id: number | string;
  name: string;
  icon?: string;
  iconUrl?: string;
  sortOrder?: number;
}

export interface Brand {
  _id?: string;
  id: number | string;
  name: string;
  sortOrder?: number;
}

export interface Announcement {
  _id?: string;
  text: string;
  active: boolean;
  order: number;
}

export interface Ad {
  _id?: string;
  image: string;
  imageUrl?: string;
  title: string;
  titleColor: string;
  linkUrl: string;
  navType?: 'external' | 'internal';
  navBrand?: string;
  active: boolean;
  type: 'primary' | 'secondary';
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
  cashRevenue: number;
  pointsRevenue: number;
  refundedCash: number;
  refundedPoints: number;
  todayCash: number;
  todayPoints: number;
  todayOrders: number;
  recentOrders: Order[];
}

async function request<T>(url: string, options?: RequestInit): Promise<ApiResponse<T>> {
  const { getAuthToken } = await import('../contexts/AuthContext');
  const token = getAuthToken();

  const headers = new Headers(options?.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, { ...options, headers });

  if (res.status === 401) {
    localStorage.removeItem('fb_admin_auth');
    window.location.href = '/login';
    throw new Error('Session expired');
  }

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
  isListed?: string;
  inCarousel?: string;
}): Promise<ApiResponse<ProductListData>> {
  const query = new URLSearchParams();
  if (params?.page) query.set('page', String(params.page));
  if (params?.pageSize) query.set('pageSize', String(params.pageSize));
  if (params?.keyword) query.set('keyword', params.keyword);
  if (params?.category) query.set('category', params.category);
  if (params?.isListed) query.set('isListed', params.isListed);
  if (params?.inCarousel) query.set('inCarousel', params.inCarousel);
  query.set('withCount', 'true');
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

// ── Inventory ───────────────────────────────────────────────────

export async function fetchInventory(params?: {
  page?: number;
  pageSize?: number;
  category?: string;
}): Promise<ApiResponse<ProductListData>> {
  const query = new URLSearchParams();
  if (params?.page) query.set('page', String(params.page));
  if (params?.pageSize) query.set('pageSize', String(params.pageSize));
  if (params?.category) query.set('category', params.category);
  const qs = query.toString();
  return request(`/api/inventory${qs ? '?' + qs : ''}`);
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

export async function updateCategory(id: string, data: { name?: string; icon?: string }): Promise<ApiResponse<{ updated: number }>> {
  return request(`/api/categories/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function deleteCategory(id: string): Promise<ApiResponse<{ removed: number }>> {
  return request(`/api/categories/${id}`, { method: 'DELETE' });
}

export async function reorderCategories(items: { _id: string; sortOrder: number }[]): Promise<ApiResponse<{ updated: number }>> {
  return request('/api/categories/reorder', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items }),
  });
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

export async function reorderBrands(items: { _id: string; sortOrder: number }[]): Promise<ApiResponse<{ updated: number }>> {
  return request('/api/brands/reorder', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items }),
  });
}

// ── Labels ──────────────────────────────────────────────────────

export async function fetchLabels(): Promise<ApiResponse<Label[]>> {
  return request('/api/labels');
}

export async function createLabel(data: Omit<Label, '_id'>): Promise<ApiResponse<{ _id: string; name: string }>> {
  return request('/api/labels', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function updateLabel(id: string, data: Partial<Omit<Label, '_id'>>): Promise<ApiResponse<{ updated: number }>> {
  return request(`/api/labels/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function deleteLabel(id: string): Promise<ApiResponse<{ removed: number }>> {
  return request(`/api/labels/${id}`, { method: 'DELETE' });
}

export async function reorderLabels(items: { _id: string; sortOrder: number }[]): Promise<ApiResponse<{ updated: number }>> {
  return request('/api/labels/reorder', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items }),
  });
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

// ── Ads (home banners) ──────────────────────────────────────────

export async function fetchAds(): Promise<ApiResponse<Ad[]>> {
  return request('/api/ads');
}

export async function createAd(data: Omit<Ad, '_id' | 'imageUrl'>): Promise<ApiResponse<{ _id: string }>> {
  return request('/api/ads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function updateAd(id: string, data: Partial<Omit<Ad, '_id' | 'imageUrl'>>): Promise<ApiResponse<{ updated: number }>> {
  return request(`/api/ads/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function deleteAd(id: string, image?: string): Promise<ApiResponse<{ removed: number }>> {
  const query = image ? `?image=${encodeURIComponent(image)}` : '';
  return request(`/api/ads/${id}${query}`, { method: 'DELETE' });
}

// ── Orders ──────────────────────────────────────────────────────

export interface OrderItem {
  productId: string;
  productNumId: number;
  name: string;
  image: string;
  variant: string;
  price: number;
  quantity: number;
}

export interface OmipayInfo {
  orderNo: string;
  outOrderNo: string;
  paymentStatus: string;
  platform: string;
  amountAUD: number;
  amountCNY: number;
  payCurrency: string;
  exchangeRate: number;
  orderTime: string;
  payTime: string;
  refundNo: string;
  refundStatus: string;
  refundAmount: number;
  createdAt?: string;
}

export interface Order {
  _id: string;
  _openid: string;
  orderNo: string;
  status: string;
  statusLabel: string;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  discount: number;
  totalAmount: number;
  deliveryMethod?: 'delivery' | 'pickup';
  address: {
    name: string;
    phone: string;
    province?: string;
    city?: string;
    district?: string;
    detail?: string;
    streetAddress?: string;
    state?: string;
    postcode?: string;
  } | null;
  paymentMethod: string;
  remark: string;
  adminNote: string;
  createdBy: string;
  createdAt: string;
  paidAt?: string;
  trackingCompany: string;
  trackingNumber: string;
  omipay?: OmipayInfo;
}

export interface OrderListData {
  list: Order[];
  total: number;
  page: number;
  pageSize: number;
}

export async function fetchOrders(params?: {
  page?: number;
  pageSize?: number;
  status?: string;
  keyword?: string;
}): Promise<ApiResponse<OrderListData>> {
  const query = new URLSearchParams();
  if (params?.page) query.set('page', String(params.page));
  if (params?.pageSize) query.set('pageSize', String(params.pageSize));
  if (params?.status) query.set('status', params.status);
  if (params?.keyword) query.set('keyword', params.keyword);
  const qs = query.toString();
  return request(`/api/orders${qs ? '?' + qs : ''}`);
}

export async function fetchOrder(id: string): Promise<ApiResponse<Order>> {
  return request(`/api/orders/${id}`);
}

export async function updateOrderStatus(
  id: string,
  data: { status: string; trackingCompany?: string; trackingNumber?: string; adminNote?: string },
): Promise<ApiResponse<{ updated: boolean }>> {
  return request(`/api/orders/${id}/status`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function adminCreateOrder(data: {
  buyerOpenid: string;
  items: Partial<OrderItem>[];
  address?: Order['address'];
  shippingFee?: number;
  paymentMethod?: string;
  adminNote?: string;
  discount?: number;
}): Promise<ApiResponse<{ _id: string; orderNo: string }>> {
  return request('/api/orders/admin-create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

// ── Points (Beast Energy) ────────────────────────────────────────

export interface PointsLogEntry {
  _id: string;
  _openid: string;
  type: 'add' | 'deduct' | 'set';
  amount: number;
  oldPoints: number;
  newPoints: number;
  reason: string;
  adminUser: string;
  createdAt: string;
}

export async function fetchPoints(openid: string): Promise<ApiResponse<{ points: number }>> {
  return request(`/api/points/${openid}`);
}

export async function fetchPointsLog(openid: string, page?: number): Promise<ApiResponse<{ list: PointsLogEntry[] }>> {
  return request(`/api/points/${openid}/log?page=${page || 1}`);
}

export async function fetchAllPointsLog(params?: { openid?: string; page?: number; pageSize?: number }): Promise<ApiResponse<{ list: PointsLogEntry[]; total: number; page: number; pageSize: number }>> {
  const query = new URLSearchParams();
  if (params?.openid) query.set('openid', params.openid);
  if (params?.page) query.set('page', String(params.page));
  if (params?.pageSize) query.set('pageSize', String(params.pageSize));
  const qs = query.toString();
  return request(`/api/points/log/all${qs ? '?' + qs : ''}`);
}

export async function addPoints(openid: string, amount: number, reason: string, adminUser: string): Promise<ApiResponse<{ oldPoints: number; newPoints: number }>> {
  return request(`/api/points/${openid}/add`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount, reason, adminUser }),
  });
}

export async function setPoints(openid: string, points: number, reason: string, adminUser: string): Promise<ApiResponse<{ oldPoints: number; newPoints: number }>> {
  return request(`/api/points/${openid}/set`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ points, reason, adminUser }),
  });
}

// ── Payment ─────────────────────────────────────────────────────

export async function fetchExchangeRate(): Promise<ApiResponse<{ rate: number; mock: boolean }>> {
  return request('/api/payment/exchange-rate');
}

export async function queryOmipayStatus(orderId: string): Promise<ApiResponse<{ order: Order; isMock?: boolean; omipayResult?: Record<string, unknown>; autoSynced?: boolean }>> {
  return request('/api/payment/query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId }),
  });
}

export async function mockConfirmPayment(orderId: string): Promise<ApiResponse<{ paid: boolean; mock: boolean }>> {
  return request('/api/payment/mock-confirm', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId }),
  });
}

export async function refundPointsOrder(orderId: string, adminUser?: string): Promise<ApiResponse<{ refunded: boolean; refundPoints: number; newPoints: number }>> {
  return request('/api/payment/refund-points', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId, adminUser }),
  });
}

export async function refundOrder(orderId: string, amount?: number): Promise<ApiResponse<{ refunded: boolean; refundNo?: string; mock?: boolean }>> {
  return request('/api/payment/refund', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId, amount }),
  });
}

export async function queryRefundStatus(orderId: string): Promise<ApiResponse<{ refundNo: string; refundStatus: string; refundAmount: number; refundTime?: string; mock?: boolean }>> {
  return request('/api/payment/query-refund', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId }),
  });
}

export async function autoCloseExpiredOrders(timeoutMinutes = 30): Promise<ApiResponse<{ closed: number; timeoutMinutes: number }>> {
  return request('/api/orders/auto-close-expired', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ timeoutMinutes }),
  });
}

// ── Users ────────────────────────────────────────────────────────

export interface UserProfile {
  _id: string;
  _openid: string;
  nickname: string;
  avatarUrl: string;
  avatarTempUrl?: string;
  points: number;
  balance: number;
  createdAt: string;
  lastLoginAt?: string;
}

export interface UserListData {
  list: UserProfile[];
  total: number;
  page: number;
  pageSize: number;
}

export async function fetchUsers(params?: {
  page?: number;
  pageSize?: number;
  keyword?: string;
}): Promise<ApiResponse<UserListData>> {
  const query = new URLSearchParams();
  if (params?.page) query.set('page', String(params.page));
  if (params?.pageSize) query.set('pageSize', String(params.pageSize));
  if (params?.keyword) query.set('keyword', params.keyword);
  const qs = query.toString();
  return request(`/api/users${qs ? '?' + qs : ''}`);
}

// ── Stats ───────────────────────────────────────────────────────

export async function fetchStats(): Promise<ApiResponse<StatsData>> {
  return request('/api/stats');
}

export interface CmsInitData {
  stats: StatsData | null;
  categories: Category[];
  brands: Brand[];
  labels: Label[];
  announcements: Announcement[];
  ads: Ad[];
}

export async function fetchCmsInit(): Promise<ApiResponse<CmsInitData>> {
  return request('/api/cms-init');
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

export async function resolveFileUrls(fileIds: string[], forceRefresh = false): Promise<ApiResponse<Record<string, string>>> {
  return request('/api/resolve-urls', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fileIds, forceRefresh }),
  });
}

// ── Admin Accounts ──────────────────────────────────────────────

export interface AdminAccount {
  _id: string;
  username: string;
  role: 'owner' | 'admin';
  mustChangePassword: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  generatedPassword?: string;
}

export async function fetchAdminAccounts(): Promise<ApiResponse<AdminAccount[]>> {
  return request('/api/admin-accounts');
}

export async function createAdminAccount(username: string, role: 'owner' | 'admin' = 'admin'): Promise<ApiResponse<AdminAccount>> {
  return request('/api/admin-accounts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, role }),
  });
}

export async function deleteAdminAccount(id: string): Promise<ApiResponse<{ deleted: boolean }>> {
  return request(`/api/admin-accounts/${id}`, { method: 'DELETE' });
}

// ── Shipping ────────────────────────────────────────────────────

export interface ShippingRule {
  _id: string;
  zoneName: string;
  aliases?: string[];
  fee: number;
  isDefault: boolean;
  sortOrder: number;
  createdAt?: string;
}

export async function fetchShippingRules(): Promise<ApiResponse<ShippingRule[]>> {
  return request('/api/shipping');
}

export async function createShippingRule(data: Omit<ShippingRule, '_id' | 'createdAt'>): Promise<ApiResponse<{ _id: string }>> {
  return request('/api/shipping', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function updateShippingRule(id: string, data: Partial<Omit<ShippingRule, '_id' | 'createdAt'>>): Promise<ApiResponse<{ updated: boolean }>> {
  return request(`/api/shipping/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function deleteShippingRule(id: string): Promise<ApiResponse<{ deleted: boolean }>> {
  return request(`/api/shipping/${id}`, { method: 'DELETE' });
}

export async function initShippingDefaults(): Promise<ApiResponse<{ message: string }>> {
  return request('/api/shipping/init-defaults', { method: 'POST' });
}

export async function batchAddShippingRules(cities: string[], fee: number): Promise<ApiResponse<{ added: number; skipped: number }>> {
  return request('/api/shipping/batch-add', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cities, fee }),
  });
}

export async function deleteAllShippingRules(): Promise<ApiResponse<{ deleted: number }>> {
  return request('/api/shipping/all', { method: 'DELETE' });
}

// ── Helpers ─────────────────────────────────────────────────────

export function generateCloudPath(productId: number | string, type: 'main' | 'desc', filename: string): string {
  const ext = filename.split('.').pop() || 'jpg';
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now();
  return `product_images/${productId}/${type}/${ts}_${rand}.${ext}`;
}

export function generateAdCloudPath(filename: string): string {
  const ext = filename.split('.').pop() || 'jpg';
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now();
  return `ad_images/${ts}_${rand}.${ext}`;
}

export function generateCategoryIconPath(filename: string): string {
  const ext = filename.split('.').pop() || 'png';
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now();
  return `category_icons/${ts}_${rand}.${ext}`;
}

// ── Site Config (help page) ─────────────────────────────────────

export interface FaqItem {
  id: number;
  question: string;
  answer: string;
}

export interface SiteConfig {
  _id?: string;
  wechatId: string;
  phone: string;
  faqs: FaqItem[];
}

export async function fetchSiteConfig(): Promise<ApiResponse<SiteConfig>> {
  return request('/api/site-config');
}

export async function updateSiteConfig(data: Partial<Omit<SiteConfig, '_id'>>): Promise<ApiResponse<{ updated: number }>> {
  return request('/api/site-config', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}
