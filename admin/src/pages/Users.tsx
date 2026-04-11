import { useState, useEffect, type FormEvent } from 'react';
import RetryImage from '../components/RetryImage';
import {
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  Filter,
  User,
  Check,
  Zap,
} from 'lucide-react';
import {
  fetchUsers,
  fetchProducts,
  fetchCategories,
  adminCreateOrder,
  fetchPoints,
  fetchPointsLog,
  addPoints,
  setPoints,
  type UserProfile,
  type Product,
  type Category,
  type Variant,
  type PointsLogEntry,
} from '../api';
import { showToast } from '../utils/toast';
import { useSWR } from '../utils/cache';
import { useAuth } from '../contexts/AuthContext';

interface OrderLineItem {
  productId: string;
  productNumId: number;
  name: string;
  image: string;
  price: number;
  quantity: number;
  variant: string;
  variantPath?: string[];
}

function hasVariants(product: Product): boolean {
  return Array.isArray(product.variants) && product.variants.length > 0 &&
    product.variants.some((v) => v.id || (v.children && v.children.length > 0));
}

function getLeafVariant(path: Variant[]): Variant | null {
  if (path.length === 0) return null;
  const last = path[path.length - 1];
  if (!last.children || last.children.length === 0) return last;
  return null;
}

export default function Users() {
  const [page, setPage] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);

  const [pointsModalOpen, setPointsModalOpen] = useState(false);
  const [pointsUser, setPointsUser] = useState<UserProfile | null>(null);

  const pageSize = 20;

  const userKey = `users:${page}:${searchTerm}`;
  const { data: userData, loading } = useSWR<{ list: UserProfile[]; total: number }>(
    userKey,
    async () => {
      const res = await fetchUsers({ page, pageSize, keyword: searchTerm });
      if (!res.success || !res.data) throw new Error('Failed');
      return res.data;
    },
  );
  const users = userData?.list ?? [];
  const total = userData?.total ?? 0;
  const totalPages = Math.ceil(total / pageSize);

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setSearchTerm(keyword);
  }

  function openCreateOrder(user: UserProfile) {
    setSelectedUser(user);
    setModalOpen(true);
  }

  function openPointsModal(user: UserProfile) {
    setPointsUser(user);
    setPointsModalOpen(true);
  }

  function formatDate(dateStr: string) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });
  }

  function truncateId(openid: string) {
    if (!openid) return '—';
    return openid.length > 12 ? openid.slice(0, 6) + '...' + openid.slice(-6) : openid;
  }

  return (
    <div className="space-y-8 font-sans">
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-bold text-black uppercase tracking-widest">客户管理</h1>
        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="搜索 OpenID..."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              className="pl-9 pr-4 py-2 border border-gray-200 text-xs uppercase tracking-widest focus:outline-none focus:border-black transition-colors w-64"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-black text-white text-xs font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors"
          >
            搜索
          </button>
        </form>
      </div>

      <div className="bg-white border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500 text-xs uppercase tracking-widest">加载中...</div>
        ) : users.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-xs uppercase tracking-widest">暂无客户数据</div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 text-gray-500 text-[10px] uppercase tracking-widest border-b border-gray-200">
                <th className="p-4 font-bold">客户</th>
                <th className="p-4 font-bold">OpenID</th>
                <th className="p-4 font-bold">注册时间</th>
                <th className="p-4 font-bold text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {users.map((user) => (
                <tr key={user._id} className="hover:bg-gray-50 transition-colors">
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      {(user.avatarTempUrl || user.avatarUrl) ? (
                        <RetryImage
                          src={user.avatarTempUrl || ''}
                          cloudFileId={user.avatarUrl}
                          alt=""
                          className="w-8 h-8 rounded-full object-cover bg-gray-100"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center">
                          <User size={14} className="text-gray-400" />
                        </div>
                      )}
                      <span className="text-sm font-bold text-black">
                        {user.nickname || '未设置'}
                      </span>
                    </div>
                  </td>
                  <td className="p-4">
                    <span className="text-xs text-gray-500 font-mono tracking-wider" title={user._openid}>
                      {truncateId(user._openid)}
                    </span>
                  </td>
                  <td className="p-4">
                    <span className="text-xs text-gray-500">{formatDate(user.createdAt)}</span>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => openCreateOrder(user)}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors"
                    >
                      <ShoppingCart size={13} strokeWidth={2} />
                      代客下单
                    </button>
                    <button
                      onClick={() => openPointsModal(user)}
                      className="inline-flex items-center gap-2 px-4 py-2 border border-gray-200 text-[10px] font-bold uppercase tracking-widest text-gray-600 hover:border-black hover:text-black transition-colors"
                    >
                      <Zap size={13} strokeWidth={2} />
                      野兽能量
                    </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">
            共 {total} 位客户
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="p-2 border border-gray-200 disabled:opacity-30 hover:border-black transition-colors"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="text-xs font-bold uppercase tracking-widest">
              {page} / {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="p-2 border border-gray-200 disabled:opacity-30 hover:border-black transition-colors"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}

      {modalOpen && selectedUser && (
        <CreateOrderModal
          user={selectedUser}
          onClose={() => { setModalOpen(false); setSelectedUser(null); }}
          onSuccess={() => { setModalOpen(false); setSelectedUser(null); showToast('代客订单创建成功'); }}
        />
      )}

      {pointsModalOpen && pointsUser && (
        <PointsModal
          user={pointsUser}
          onClose={() => { setPointsModalOpen(false); setPointsUser(null); }}
        />
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// Create Order Modal
// ═══════════════════════════════════════════════════════════════════

function CreateOrderModal({
  user,
  onClose,
  onSuccess,
}: {
  user: UserProfile;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [productLoading, setProductLoading] = useState(true);

  const [productSearch, setProductSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [orderItems, setOrderItems] = useState<OrderLineItem[]>([]);
  const [adminNote, setAdminNote] = useState('');
  const [discount, setDiscount] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [specProduct, setSpecProduct] = useState<Product | null>(null);
  const [specPath, setSpecPath] = useState<Variant[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setProductLoading(true);
    try {
      const [prodRes, catRes] = await Promise.all([
        fetchProducts({ pageSize: 200 }),
        fetchCategories(),
      ]);
      if (prodRes.success) setProducts(prodRes.data.list);
      if (catRes.success) setCategories(catRes.data);
    } catch (err) {
      console.error('Failed to load products:', err);
    } finally {
      setProductLoading(false);
    }
  }

  const filteredProducts = products.filter((p) => {
    if (categoryFilter && p.category !== categoryFilter) return false;
    if (productSearch) {
      const term = productSearch.toLowerCase();
      return p.name.toLowerCase().includes(term) || String(p.id).includes(term);
    }
    return true;
  });

  function onProductClick(product: Product) {
    if (hasVariants(product)) {
      setSpecProduct(product);
      setSpecPath([]);
    } else {
      addSimpleProduct(product);
    }
  }

  function addSimpleProduct(product: Product) {
    setOrderItems((prev) => {
      const existing = prev.find((i) => i.productId === product._id && !i.variant);
      if (existing) {
        return prev.map((i) =>
          i.productId === product._id && !i.variant
            ? { ...i, quantity: i.quantity + 1 }
            : i,
        );
      }
      return [
        ...prev,
        {
          productId: product._id,
          productNumId: product.id,
          name: product.name,
          image: product.image || '',
          price: product.salePrice && product.salePrice > 0 ? product.salePrice : product.price,
          quantity: 1,
          variant: '',
        },
      ];
    });
  }

  function onSelectSpec(level: number, variant: Variant) {
    const newPath = specPath.slice(0, level);
    const alreadySelected = specPath[level]?.id === variant.id;
    if (alreadySelected) {
      setSpecPath(newPath);
    } else {
      newPath.push(variant);
      setSpecPath(newPath);
    }
  }

  function getSpecLevels(): Variant[][] {
    if (!specProduct) return [];
    const levels: Variant[][] = [specProduct.variants];
    for (const selected of specPath) {
      if (selected.children && selected.children.length > 0) {
        levels.push(selected.children);
      } else {
        break;
      }
    }
    return levels;
  }

  function confirmSpec() {
    if (!specProduct) return;
    const leaf = getLeafVariant(specPath);
    if (!leaf) {
      showToast('请选择完整规格', 'error');
      return;
    }
    const variantLabel = specPath.map((v) => v.name).join(' / ');
    const price = leaf.price || specProduct.price;

    setOrderItems((prev) => {
      const existing = prev.find((i) => i.productId === specProduct._id && i.variant === variantLabel);
      if (existing) {
        return prev.map((i) =>
          i.productId === specProduct._id && i.variant === variantLabel
            ? { ...i, quantity: i.quantity + 1 }
            : i,
        );
      }
      return [
        ...prev,
        {
          productId: specProduct._id,
          productNumId: specProduct.id,
          name: specProduct.name,
          image: specProduct.image || '',
          price,
          quantity: 1,
          variant: variantLabel,
          variantPath: specPath.map((v) => v.name),
        },
      ];
    });

    setSpecProduct(null);
    setSpecPath([]);
  }

  function updateQuantity(index: number, delta: number) {
    setOrderItems((prev) =>
      prev
        .map((item, i) => (i === index ? { ...item, quantity: Math.max(0, item.quantity + delta) } : item))
        .filter((item) => item.quantity > 0),
    );
  }

  function removeItem(index: number) {
    setOrderItems((prev) => prev.filter((_, i) => i !== index));
  }

  const orderSubtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discountAmount = Math.min(parseFloat(discount) || 0, orderSubtotal);
  const orderTotal = Math.max(0, orderSubtotal - discountAmount);

  async function handleSubmit() {
    if (orderItems.length === 0) {
      showToast('请至少添加一件商品', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await adminCreateOrder({
        buyerOpenid: user._openid,
        items: orderItems,
        adminNote,
        discount: discountAmount > 0 ? discountAmount : undefined,
      });
      if (!res.success) throw new Error(res.errMsg || '创建失败');
      onSuccess();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '创建失败', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  const specLevels = getSpecLevels();
  const specLeaf = getLeafVariant(specPath);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      <div className="relative bg-white w-[900px] max-h-[90vh] flex flex-col border border-gray-200 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <ShoppingCart size={18} strokeWidth={1.5} />
            <h2 className="text-sm font-bold uppercase tracking-widest">代客创建订单</h2>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-black transition-colors">
            <X size={18} strokeWidth={2} />
          </button>
        </div>

        {/* Customer info */}
        <div className="px-6 py-3 bg-gray-50 border-b border-gray-200 flex items-center gap-3">
          {(user.avatarTempUrl || user.avatarUrl) ? (
            <RetryImage src={user.avatarTempUrl || ''} cloudFileId={user.avatarUrl} alt="" className="w-7 h-7 rounded-full object-cover" />
          ) : (
            <div className="w-7 h-7 rounded-full bg-gray-200 flex items-center justify-center">
              <User size={12} className="text-gray-400" />
            </div>
          )}
          <span className="text-xs font-bold text-black">{user.nickname || '未设置昵称'}</span>
          <span className="text-[10px] font-mono text-gray-400 tracking-wider">{user._openid}</span>
        </div>

        <div className="flex-1 overflow-hidden flex">
          {/* Left: Product browser / Spec selector */}
          <div className="flex-1 border-r border-gray-200 flex flex-col overflow-hidden">
            {specProduct ? (
              /* ── Variant / Spec selection panel ── */
              <div className="flex flex-col h-full">
                <div className="p-4 border-b border-gray-100 flex items-center gap-3">
                  <button
                    onClick={() => { setSpecProduct(null); setSpecPath([]); }}
                    className="text-gray-400 hover:text-black transition-colors"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-10 h-10 bg-gray-100 flex-shrink-0 overflow-hidden">
                      {(specProduct.imageUrl || specProduct.imageUrls?.[0] || specProduct.image) && (
                        <RetryImage
                          src={specProduct.imageUrl || specProduct.imageUrls?.[0] || ''}
                          cloudFileId={specProduct.image}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-black truncate">{specProduct.name}</div>
                      <div className="text-[10px] text-gray-400">
                        ${specLeaf ? specLeaf.price.toFixed(2) : specProduct.price.toFixed(2)}
                        {specLeaf && <span className="ml-2 text-gray-500">库存: {specLeaf.stock}</span>}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-5">
                  {specLevels.map((levelVariants, levelIdx) => (
                    <div key={levelIdx}>
                      <div className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">
                        规格 {levelIdx + 1}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {levelVariants.map((v) => {
                          const isSelected = specPath[levelIdx]?.id === v.id;
                          return (
                            <button
                              key={v.id}
                              onClick={() => onSelectSpec(levelIdx, v)}
                              className={`px-3 py-1.5 text-xs border transition-colors ${
                                isSelected
                                  ? 'border-black bg-black text-white font-bold'
                                  : 'border-gray-200 text-gray-600 hover:border-black'
                              }`}
                            >
                              {v.name}
                              {(!v.children || v.children.length === 0) && (
                                <span className="ml-1 text-[10px] opacity-60">${v.price.toFixed(2)}</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                  {specPath.length > 0 && (
                    <div className="text-[10px] text-gray-500 mt-2">
                      已选: {specPath.map((v) => v.name).join(' → ')}
                      {!specLeaf && <span className="ml-2 text-amber-600">请继续选择</span>}
                    </div>
                  )}
                </div>

                <div className="p-4 border-t border-gray-200">
                  <button
                    onClick={confirmSpec}
                    disabled={!specLeaf}
                    className="w-full py-2.5 bg-black text-white text-xs font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors disabled:opacity-30 flex items-center justify-center gap-2"
                  >
                    <Check size={14} />
                    确认规格并添加
                  </button>
                </div>
              </div>
            ) : (
              /* ── Normal product list ── */
              <>
                <div className="p-4 border-b border-gray-100 space-y-3">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        type="text"
                        placeholder="搜索商品名称..."
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        className="w-full pl-8 pr-3 py-2 border border-gray-200 text-xs focus:outline-none focus:border-black transition-colors"
                      />
                    </div>
                    <div className="relative">
                      <Filter size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="pl-8 pr-6 py-2 border border-gray-200 text-xs focus:outline-none focus:border-black transition-colors appearance-none bg-white"
                      >
                        <option value="">全部品类</option>
                        {categories.map((cat) => (
                          <option key={cat._id ?? cat.id} value={cat.name}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto">
                  {productLoading ? (
                    <div className="p-8 text-center text-gray-400 text-xs uppercase tracking-widest">
                      加载商品中...
                    </div>
                  ) : filteredProducts.length === 0 ? (
                    <div className="p-8 text-center text-gray-400 text-xs uppercase tracking-widest">
                      无匹配商品
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {filteredProducts.map((product) => (
                        <div
                          key={product._id}
                          className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition-colors"
                        >
                          <div className="w-10 h-10 bg-gray-100 flex-shrink-0 overflow-hidden">
                            {(product.imageUrl || product.imageUrls?.[0] || product.image) && (
                              <RetryImage
                                src={product.imageUrl || product.imageUrls?.[0] || ''}
                                cloudFileId={product.image}
                                alt=""
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold text-black truncate">{product.name}</div>
                            <div className="text-[10px] text-gray-400 uppercase tracking-wider">
                              ${product.price.toFixed(2)}
                              {product.category && ` · ${product.category}`}
                              {hasVariants(product) && (
                                <span className="ml-1 text-amber-600 normal-case">· 多规格</span>
                              )}
                            </div>
                          </div>
                          <button
                            onClick={() => onProductClick(product)}
                            className="flex-shrink-0 w-7 h-7 bg-black text-white flex items-center justify-center hover:bg-gray-700 transition-colors"
                          >
                            <Plus size={14} strokeWidth={2} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Right: Order summary */}
          <div className="w-[320px] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100">
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                订单商品 ({orderItems.length})
              </span>
            </div>

            <div className="flex-1 overflow-y-auto">
              {orderItems.length === 0 ? (
                <div className="p-8 text-center text-gray-300 text-xs uppercase tracking-widest">
                  请从左侧添加商品
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {orderItems.map((item, idx) => (
                    <div key={`${item.productId}-${item.variant}-${idx}`} className="px-4 py-3">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <span className="text-xs font-bold text-black leading-snug line-clamp-2">
                          {item.name}
                        </span>
                        <button
                          onClick={() => removeItem(idx)}
                          className="text-gray-300 hover:text-red-500 transition-colors flex-shrink-0"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                      {item.variant && (
                        <div className="text-[10px] text-gray-400 mb-1">{item.variant}</div>
                      )}
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-gray-500">${item.price.toFixed(2)}</span>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => updateQuantity(idx, -1)}
                            className="w-6 h-6 border border-gray-200 flex items-center justify-center hover:border-black transition-colors"
                          >
                            <Minus size={11} />
                          </button>
                          <span className="w-8 text-center text-xs font-bold">{item.quantity}</span>
                          <button
                            onClick={() => updateQuantity(idx, 1)}
                            className="w-6 h-6 border border-gray-200 flex items-center justify-center hover:border-black transition-colors"
                          >
                            <Plus size={11} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Admin note */}
            <div className="px-4 py-3 border-t border-gray-100">
              <textarea
                placeholder="管理员备注 (选填)"
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                className="w-full border border-gray-200 px-3 py-2 text-xs resize-none h-16 focus:outline-none focus:border-black transition-colors"
              />
            </div>

            {/* Discount */}
            <div className="px-4 py-3 border-t border-gray-100">
              <div className="flex items-center gap-3">
                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest flex-shrink-0">折扣金额 $</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  className="flex-1 border border-gray-200 px-3 py-2 text-xs focus:outline-none focus:border-black transition-colors tabular-nums"
                />
              </div>
            </div>

            {/* Total + Submit */}
            <div className="px-4 py-4 border-t border-gray-200 bg-gray-50">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">小计</span>
                <span className="text-xs text-gray-500 tabular-nums">${orderSubtotal.toFixed(2)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-bold text-red-400 uppercase tracking-widest">折扣</span>
                  <span className="text-xs text-red-500 tabular-nums">-${discountAmount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex items-center justify-between mb-3">
                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">合计</span>
                <span className="text-sm font-bold text-black tabular-nums">${orderTotal.toFixed(2)}</span>
              </div>
              <button
                onClick={handleSubmit}
                disabled={submitting || orderItems.length === 0}
                className="w-full py-3 bg-black text-white text-xs font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors disabled:opacity-40"
              >
                {submitting ? '创建中...' : '创建待付款订单'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// Points (Beast Energy) Modal
// ═══════════════════════════════════════════════════════════════════

function PointsModal({ user, onClose }: { user: UserProfile; onClose: () => void }) {
  const { username: adminUser } = useAuth();
  const [currentPoints, setCurrentPoints] = useState(0);
  const [log, setLog] = useState<PointsLogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const [addAmount, setAddAmount] = useState('');
  const [addReason, setAddReason] = useState('');
  const [submittingAdd, setSubmittingAdd] = useState(false);

  const [editPoints, setEditPoints] = useState('');
  const [editReason, setEditReason] = useState('');
  const [submittingEdit, setSubmittingEdit] = useState(false);

  const [tab, setTab] = useState<'add' | 'edit'>('add');

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [pRes, lRes] = await Promise.all([
        fetchPoints(user._openid),
        fetchPointsLog(user._openid),
      ]);
      if (pRes.success) setCurrentPoints(pRes.data.points);
      if (lRes.success) setLog(lRes.data.list);
    } catch (err) {
      console.error('Failed to load points:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    const amount = Number(addAmount);
    if (!amount) { showToast('请输入充值积分', 'error'); return; }
    setSubmittingAdd(true);
    try {
      const res = await addPoints(user._openid, amount, addReason, adminUser || 'admin');
      if (!res.success) throw new Error(res.errMsg);
      setCurrentPoints(res.data.newPoints);
      setAddAmount('');
      setAddReason('');
      showToast(`已${amount > 0 ? '充值' : '扣除'} ${Math.abs(amount)} 积分`);
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '操作失败', 'error');
    } finally {
      setSubmittingAdd(false);
    }
  }

  async function handleEdit(e: FormEvent) {
    e.preventDefault();
    const pts = Number(editPoints);
    if (isNaN(pts) || pts < 0) { showToast('请输入有效积分值', 'error'); return; }
    setSubmittingEdit(true);
    try {
      const res = await setPoints(user._openid, pts, editReason || '管理员手动修改', adminUser || 'admin');
      if (!res.success) throw new Error(res.errMsg);
      setCurrentPoints(res.data.newPoints);
      setEditPoints('');
      setEditReason('');
      showToast('积分已修改');
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '操作失败', 'error');
    } finally {
      setSubmittingEdit(false);
    }
  }

  function formatDate(dateStr: string) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  }

  function typeLabel(type: string) {
    if (type === 'add') return '充值';
    if (type === 'deduct') return '扣除';
    return '修改';
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white w-[560px] max-h-[85vh] flex flex-col border border-gray-200 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <Zap size={18} strokeWidth={1.5} />
            <h2 className="text-sm font-bold uppercase tracking-widest">野兽能量</h2>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-black transition-colors">
            <X size={18} strokeWidth={2} />
          </button>
        </div>

        {/* User info + current points */}
        <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
          <div className="flex items-center gap-3 mb-3">
            {(user.avatarTempUrl || user.avatarUrl) ? (
              <RetryImage src={user.avatarTempUrl || ''} cloudFileId={user.avatarUrl} alt="" className="w-7 h-7 rounded-full object-cover" />
            ) : (
              <div className="w-7 h-7 rounded-full bg-gray-200 flex items-center justify-center">
                <User size={12} className="text-gray-400" />
              </div>
            )}
            <span className="text-xs font-bold text-black">{user.nickname || '未设置昵称'}</span>
            <span className="text-[10px] font-mono text-gray-400 tracking-wider">{user._openid}</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-black">{loading ? '...' : currentPoints}</span>
            <span className="text-xs text-gray-500 tracking-widest">野兽能量</span>
          </div>
        </div>

        {/* Tabs: Add / Edit */}
        <div className="flex border-b border-gray-200">
          <button
            onClick={() => setTab('add')}
            className={`flex-1 py-3 text-xs font-bold uppercase tracking-widest transition-colors ${tab === 'add' ? 'text-black border-b-2 border-black' : 'text-gray-400'}`}
          >
            充值 / 扣除
          </button>
          <button
            onClick={() => setTab('edit')}
            className={`flex-1 py-3 text-xs font-bold uppercase tracking-widest transition-colors ${tab === 'edit' ? 'text-black border-b-2 border-black' : 'text-gray-400'}`}
          >
            直接修改
          </button>
        </div>

        {/* Form */}
        <div className="px-6 py-4 border-b border-gray-100">
          {tab === 'add' ? (
            <form onSubmit={handleAdd} className="space-y-3">
              <div className="flex gap-3">
                <input
                  type="number"
                  placeholder="积分数量（正数充值，负数扣除）"
                  value={addAmount}
                  onChange={e => setAddAmount(e.target.value)}
                  className="flex-1 px-3 py-2 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors"
                />
                <button
                  type="submit"
                  disabled={submittingAdd}
                  className="px-5 py-2 bg-black text-white text-xs font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors disabled:opacity-40"
                >
                  {submittingAdd ? '...' : '确认'}
                </button>
              </div>
              <input
                type="text"
                placeholder="备注原因（选填）"
                value={addReason}
                onChange={e => setAddReason(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 text-xs focus:outline-none focus:border-black transition-colors"
              />
            </form>
          ) : (
            <form onSubmit={handleEdit} className="space-y-3">
              <div className="flex gap-3">
                <input
                  type="number"
                  placeholder="设置积分为..."
                  value={editPoints}
                  onChange={e => setEditPoints(e.target.value)}
                  min="0"
                  className="flex-1 px-3 py-2 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors"
                />
                <button
                  type="submit"
                  disabled={submittingEdit}
                  className="px-5 py-2 bg-black text-white text-xs font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors disabled:opacity-40"
                >
                  {submittingEdit ? '...' : '确认'}
                </button>
              </div>
              <input
                type="text"
                placeholder="备注原因（选填）"
                value={editReason}
                onChange={e => setEditReason(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 text-xs focus:outline-none focus:border-black transition-colors"
              />
            </form>
          )}
        </div>

        {/* Log */}
        <div className="flex-1 overflow-y-auto">
          <div className="px-6 py-3 border-b border-gray-100">
            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">操作记录</span>
          </div>
          {loading ? (
            <div className="p-6 text-center text-gray-400 text-xs">加载中...</div>
          ) : log.length === 0 ? (
            <div className="p-6 text-center text-gray-300 text-xs uppercase tracking-widest">暂无记录</div>
          ) : (
            <div className="divide-y divide-gray-100">
              {log.map((entry) => (
                <div key={entry._id} className="px-6 py-3 flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-xs font-bold ${entry.amount >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                        {entry.amount >= 0 ? '+' : ''}{entry.amount}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 bg-gray-100 text-gray-500 font-bold uppercase tracking-wider">
                        {typeLabel(entry.type)}
                      </span>
                    </div>
                    <div className="text-[10px] text-gray-400">
                      {entry.oldPoints} → {entry.newPoints}
                      {entry.reason && <span className="ml-2">· {entry.reason}</span>}
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0 ml-4">
                    <div className="text-[10px] text-gray-400">{formatDate(entry.createdAt)}</div>
                    <div className="text-[10px] text-gray-300">{entry.adminUser}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
