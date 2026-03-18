import { useState } from 'react';
import { Search, Trash2, Link2, ExternalLink, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  fetchProducts,
  fetchProductRelations,
  createProductRelation,
  deleteProductRelation,
  PRODUCT_TYPES,
  COMPATIBILITY_OPTIONS,
  type Product,
  type ProductRelation,
  type Compatibility,
} from '../api';
import { showToast } from '../utils/toast';

export default function ProductRelations() {
  const navigate = useNavigate();
  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [relations, setRelations] = useState<ProductRelation[]>([]);
  const [relatedProducts, setRelatedProducts] = useState<Record<string, Product>>({});
  const [loading, setLoading] = useState(false);

  // Add relation form
  const [showAddPanel, setShowAddPanel] = useState(false);
  const [targetSearch, setTargetSearch] = useState('');
  const [targetResults, setTargetResults] = useState<Product[]>([]);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [selectedCompatibility, setSelectedCompatibility] = useState<Compatibility>('good');

  async function searchProducts() {
    if (!searchKeyword.trim()) return;
    const res = await fetchProducts({ keyword: searchKeyword, pageSize: 20 });
    if (res.success) setSearchResults(res.data.list);
  }

  async function selectProduct(product: Product) {
    setSelectedProduct(product);
    setSearchResults([]);
    setLoading(true);

    const relRes = await fetchProductRelations(product._id);
    if (relRes.success) {
      setRelations(relRes.data);

      const otherIds = relRes.data.map(r =>
        r.productIdA === product._id ? r.productIdB : r.productIdA
      );
      const uniqueIds = [...new Set(otherIds)];

      const productMap: Record<string, Product> = {};
      for (const id of uniqueIds) {
        try {
          const pRes = await fetchProducts({ keyword: '', pageSize: 1 });
          // Fetch by specific means is not ideal; we'll show ID for now
        } catch {}
      }
      setRelatedProducts(productMap);
    }
    setLoading(false);
  }

  async function searchTargets() {
    if (!targetSearch.trim()) return;
    const res = await fetchProducts({ keyword: targetSearch, pageSize: 20 });
    if (res.success) {
      setTargetResults(res.data.list.filter(p => p._id !== selectedProduct?._id));
    }
  }

  async function addRelation(target: Product) {
    if (!selectedProduct) return;

    const slotKeyForA = selectedSlot || target.productType || 'generic';
    const slotKeyForB = selectedProduct.productType || 'generic';

    const typeA = selectedProduct.productType || '';
    const typeB = target.productType || '';
    const pair = [typeA, typeB].sort().join('_');
    const relationTypeMap: Record<string, string> = {
      'head_shaft': 'shaft_head',
      'grip_shaft': 'shaft_grip',
      'adapter_shaft': 'shaft_adapter',
      'adapter_head': 'head_adapter',
      'ferrule_shaft': 'shaft_ferrule',
    };

    const res = await createProductRelation({
      productIdA: selectedProduct._id,
      productIdB: target._id,
      relationType: relationTypeMap[pair] || 'generic',
      slotKeyForA,
      slotKeyForB,
      compatibility: selectedCompatibility,
      notes: '',
    });

    if (res.success) {
      showToast('关联已添加');
      await selectProduct(selectedProduct);
      setShowAddPanel(false);
      setTargetSearch('');
      setTargetResults([]);
    }
  }

  async function removeRelation(relId: string) {
    if (!window.confirm('确定移除此关联？')) return;
    const res = await deleteProductRelation(relId);
    if (res.success) {
      showToast('关联已移除');
      setRelations(prev => prev.filter(r => r._id !== relId));
    }
  }

  return (
    <div className="space-y-8 font-sans">
      <h1 className="text-xl font-bold text-black uppercase tracking-widest">配件关联管理</h1>

      {/* Step 1: Search for a product */}
      <div className="bg-white border border-gray-200 p-6 space-y-4">
        <label className="text-xs font-bold uppercase tracking-widest text-black">1. 选择一个商品</label>
        <div className="flex gap-2">
          <input
            type="text"
            value={searchKeyword}
            onChange={e => setSearchKeyword(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && searchProducts()}
            className="flex-1 p-3 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors"
            placeholder="搜索商品名称..."
          />
          <button onClick={searchProducts} className="px-6 py-3 bg-black text-white text-xs font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors flex items-center gap-2">
            <Search size={14} /> 搜索
          </button>
        </div>

        {searchResults.length > 0 && (
          <div className="border border-gray-200 max-h-60 overflow-y-auto divide-y divide-gray-100">
            {searchResults.map(p => (
              <div key={p._id} onClick={() => selectProduct(p)} className="flex items-center justify-between px-4 py-3 hover:bg-gray-50 cursor-pointer transition-colors">
                <div>
                  <div className="text-sm font-bold">{p.name}</div>
                  <div className="text-[10px] text-gray-400 uppercase">{p.brand} · {p.productType} · {p.clubType}</div>
                </div>
                <span className="text-xs text-gray-500">${p.price}</span>
              </div>
            ))}
          </div>
        )}

        {selectedProduct && (
          <div className="bg-gray-50 border border-gray-200 px-4 py-3 flex items-center justify-between">
            <div>
              <div className="text-sm font-bold">{selectedProduct.name}</div>
              <div className="text-[10px] text-gray-400 uppercase">
                {selectedProduct.brand} · {selectedProduct.productType} · {selectedProduct.clubType} · {selectedProduct.componentSlots?.length || 0} 配件槽
              </div>
            </div>
            <button onClick={() => navigate(`/edit-product/${selectedProduct._id}`)} className="text-gray-400 hover:text-black transition-colors" title="编辑商品">
              <ExternalLink size={14} />
            </button>
          </div>
        )}
      </div>

      {/* Step 2: View / Manage relations */}
      {selectedProduct && (
        <div className="bg-white border border-gray-200 p-6 space-y-4">
          <div className="flex justify-between items-center">
            <label className="text-xs font-bold uppercase tracking-widest text-black">2. 管理关联商品</label>
            <button onClick={() => setShowAddPanel(true)} className="px-4 py-2 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors flex items-center gap-1">
              <Link2 size={14} /> 添加关联
            </button>
          </div>

          {loading ? (
            <div className="py-8 text-center text-gray-400 text-xs uppercase tracking-widest">加载中...</div>
          ) : relations.length === 0 ? (
            <div className="py-8 text-center text-gray-400 text-xs uppercase tracking-widest border-2 border-dashed border-gray-200">
              暂无关联 · 点击"添加关联"开始配置
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 text-[10px] uppercase tracking-widest text-gray-500 border-b border-gray-200">
                  <th className="p-3 font-bold">槽位 (本商品)</th>
                  <th className="p-3 font-bold">关联商品</th>
                  <th className="p-3 font-bold">关系类型</th>
                  <th className="p-3 font-bold">兼容性</th>
                  <th className="p-3 font-bold text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {relations.map(rel => {
                  const isA = rel.productIdA === selectedProduct._id;
                  const slotKey = isA ? rel.slotKeyForA : rel.slotKeyForB;
                  const otherId = isA ? rel.productIdB : rel.productIdA;
                  return (
                    <tr key={rel._id} className="hover:bg-gray-50 transition-colors">
                      <td className="p-3 text-xs font-bold uppercase">{slotKey}</td>
                      <td className="p-3 text-xs text-gray-600 font-mono">{otherId}</td>
                      <td className="p-3 text-xs">{rel.relationType}</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                          rel.compatibility === 'perfect' ? 'bg-green-100 text-green-800' :
                          rel.compatibility === 'good' ? 'bg-blue-100 text-blue-800' :
                          'bg-gray-100 text-gray-600'
                        }`}>{rel.compatibility}</span>
                      </td>
                      <td className="p-3 text-right">
                        <button onClick={() => removeRelation(rel._id!)} className="text-gray-400 hover:text-red-600 transition-colors">
                          <Trash2 size={14} strokeWidth={1.5} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {/* Add relation panel */}
          {showAddPanel && (
            <div className="border border-gray-200 p-4 bg-gray-50 space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold uppercase tracking-widest">搜索目标商品</span>
                <button onClick={() => { setShowAddPanel(false); setTargetResults([]); }}>
                  <X size={16} className="text-gray-400 hover:text-black" />
                </button>
              </div>
              <div className="flex gap-2">
                <select value={selectedSlot} onChange={e => setSelectedSlot(e.target.value)} className="p-2 border border-gray-200 text-xs focus:outline-none focus:border-black">
                  <option value="">槽位</option>
                  {(selectedProduct.componentSlots || []).map(s => (
                    <option key={s.slotKey} value={s.slotKey}>{s.label} ({s.slotKey})</option>
                  ))}
                  <option value="generic">通用</option>
                </select>
                <select value={selectedCompatibility} onChange={e => setSelectedCompatibility(e.target.value as Compatibility)} className="p-2 border border-gray-200 text-xs focus:outline-none focus:border-black">
                  {COMPATIBILITY_OPTIONS.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <input type="text" value={targetSearch} onChange={e => setTargetSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && searchTargets()} className="flex-1 p-2 border border-gray-200 text-xs focus:outline-none focus:border-black" placeholder="搜索商品名称..." />
                <button onClick={searchTargets} className="px-4 py-2 bg-black text-white text-[10px] font-bold hover:bg-gray-800 transition-colors">搜索</button>
              </div>
              {targetResults.length > 0 && (
                <div className="border border-gray-200 max-h-48 overflow-y-auto divide-y divide-gray-100 bg-white">
                  {targetResults.map(p => (
                    <div key={p._id} onClick={() => addRelation(p)} className="flex items-center justify-between px-4 py-2 hover:bg-gray-50 cursor-pointer transition-colors">
                      <div>
                        <span className="text-sm font-bold">{p.name}</span>
                        <span className="ml-2 text-[10px] text-gray-400 uppercase">{p.productType} · {p.clubType}</span>
                      </div>
                      <span className="text-[10px] text-gray-400">点击添加</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
