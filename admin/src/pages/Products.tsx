import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Edit2, Trash2, Search } from 'lucide-react';
import {
  fetchProducts,
  deleteProduct,
  updateProduct,
  type Product,
} from '../api';
import { useCategories } from '../hooks/useSharedData';

export default function Products() {
  const navigate = useNavigate();
  const [products, setProducts] = useState<Product[]>([]);
  const { categories } = useCategories();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);

  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm), 500);
    return () => clearTimeout(t);
  }, [searchTerm]);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchProducts({
        page: 1,
        pageSize: 100,
        keyword: debouncedSearch,
        category: filterCategory,
      });
      if (res.success) setProducts(res.data.list);
    } catch (err) {
      console.error('Failed to load products:', err);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, filterCategory]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  async function handleToggleCarousel(product: Product) {
    try {
      await updateProduct(product._id, { inCarousel: !product.inCarousel } as Partial<Product>);
      setProducts(prev =>
        prev.map(p => (p._id === product._id ? { ...p, inCarousel: !p.inCarousel } : p)),
      );
    } catch (err) {
      console.error('Failed to toggle carousel:', err);
    }
  }

  async function handleDelete(product: Product) {
    if (!window.confirm(`确定要删除商品「${product.name}」吗？此操作不可撤销。`)) return;

    setDeleting(product._id);
    try {
      const res = await deleteProduct(product._id);
      if (res.success) {
        setProducts(prev => prev.filter(p => p._id !== product._id));
      }
    } catch (err) {
      console.error('Failed to delete product:', err);
      alert('删除失败，请重试');
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="space-y-8 font-sans">
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-bold text-black uppercase tracking-widest">商品管理</h1>
        <button
          onClick={() => navigate('/add-product')}
          className="bg-black text-white py-2 px-6 text-xs uppercase tracking-widest font-bold hover:bg-gray-800 transition-colors flex items-center gap-2"
        >
          <Plus size={16} strokeWidth={1.5} />
          上架商品
        </button>
      </div>

      <div className="bg-white border border-gray-200 overflow-hidden">
        {/* Search & Filter Bar */}
        <div className="p-6 border-b border-gray-200 flex justify-between items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={16} strokeWidth={1.5} />
            <input
              type="text"
              placeholder="搜索商品..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-3 border border-gray-200 text-xs uppercase tracking-widest focus:outline-none focus:border-black transition-colors placeholder-gray-400"
            />
          </div>
          <div className="flex gap-4">
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="bg-white border border-gray-200 text-black py-3 px-4 text-xs uppercase tracking-widest font-bold focus:outline-none focus:border-black transition-colors"
            >
              <option value="">所有分类</option>
              {categories.map(c => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Products Table */}
        {loading ? (
          <div className="p-8 text-center text-gray-500 text-xs uppercase tracking-widest">加载中...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 text-gray-500 text-[10px] uppercase tracking-widest border-b border-gray-200">
                  <th className="p-4 font-bold w-20">图片</th>
                  <th className="p-4 font-bold">名称</th>
                  <th className="p-4 font-bold">分类</th>
                  <th className="p-4 font-bold">标签</th>
                  <th className="p-4 font-bold">价格</th>
                  <th className="p-4 font-bold">库存</th>
                  <th className="p-4 font-bold">首页轮播</th>
                  <th className="p-4 font-bold text-right">操作</th>
                </tr>
              </thead>
              <tbody className="text-xs divide-y divide-gray-200">
                {products.map((product) => (
                  <tr key={product._id} className="hover:bg-gray-50 transition-colors">
                    <td className="p-4">
                      <div className="w-12 aspect-[4/5] bg-gray-100 overflow-hidden">
                        {product.imageUrl ? (
                          <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-gray-300 text-[9px]">N/A</div>
                        )}
                      </div>
                    </td>
                    <td className="p-4 font-bold text-black uppercase tracking-widest">{product.name}</td>
                    <td className="p-4 text-gray-500">
                      <span className="border border-gray-300 px-2 py-1 text-[9px] uppercase tracking-widest">{product.category}</span>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-1">
                        {product.labels && product.labels.map((lbl, i) => (
                          <span key={i} className="px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest bg-black text-white">{lbl}</span>
                        ))}
                      </div>
                    </td>
                    <td className="p-4">
                      {product.salePrice != null && product.salePrice > 0 ? (
                        <div>
                          <span className="font-bold text-black">${product.salePrice.toFixed(2)}</span>
                          <span className="text-gray-400 line-through ml-2 text-[10px]">${product.price.toFixed(2)}</span>
                          <span className="text-gray-400 ml-1 text-[10px]">/{product.unit || '件'}</span>
                        </div>
                      ) : (
                        <span className="font-bold text-black">${product.price.toFixed(2)}<span className="text-gray-400 font-normal ml-1 text-[10px]">/{product.unit || '件'}</span></span>
                      )}
                    </td>
                    <td className="p-4">
                      {(product.stock ?? 0) > 0 ? (
                        <span className="font-bold text-black">{product.stock}</span>
                      ) : (
                        <span className="font-bold text-red-600">售罄</span>
                      )}
                    </td>
                    <td className="p-4">
                      <button
                        onClick={() => handleToggleCarousel(product)}
                        className={`relative inline-flex h-5 w-9 items-center transition-colors border ${
                          product.inCarousel ? 'bg-black border-black' : 'bg-white border-gray-300'
                        }`}
                      >
                        <span
                          className={`inline-block h-3 w-3 transform bg-white border transition-transform ${
                            product.inCarousel ? 'translate-x-5 border-black' : 'translate-x-1 border-gray-300'
                          }`}
                        />
                      </button>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex justify-end gap-4">
                        <button
                          onClick={() => navigate(`/edit-product/${product._id}`)}
                          className="text-gray-500 hover:text-black transition-colors"
                        >
                          <Edit2 size={16} strokeWidth={1.5} />
                        </button>
                        <button
                          onClick={() => handleDelete(product)}
                          disabled={deleting === product._id}
                          className="text-gray-500 hover:text-red-600 transition-colors disabled:opacity-50"
                        >
                          <Trash2 size={16} strokeWidth={1.5} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {products.length === 0 && (
              <div className="p-8 text-center text-gray-500 text-xs uppercase tracking-widest">
                未找到商品。
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
