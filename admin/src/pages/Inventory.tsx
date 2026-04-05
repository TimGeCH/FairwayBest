import { useState, useEffect, useCallback } from 'react';
import { ChevronRight, Download, Save, Search } from 'lucide-react';
import { fetchInventory, updateProduct, fetchCategories, type Product, type Variant, type Category } from '../api';
import { showToast } from '../utils/toast';
import * as XLSX from 'xlsx';

interface LeafVariant {
  pathLabels: string[];
  pathIds: string[];
  costPrice: number;
  price: number;
  stock: number;
}

function collectLeaves(nodes: Variant[], pathLabels: string[] = [], pathIds: string[] = []): LeafVariant[] {
  const leaves: LeafVariant[] = [];
  for (const n of nodes) {
    const labels = [...pathLabels, n.name];
    const ids = [...pathIds, n.id];
    if (!n.children || n.children.length === 0) {
      leaves.push({ pathLabels: labels, pathIds: ids, costPrice: n.costPrice ?? 0, price: n.price, stock: n.stock });
    } else {
      leaves.push(...collectLeaves(n.children, labels, ids));
    }
  }
  return leaves;
}

function updateLeafCostPrice(nodes: Variant[], targetId: string, value: number): Variant[] {
  return nodes.map(n => {
    if (n.id === targetId && (!n.children || n.children.length === 0)) {
      return { ...n, costPrice: value };
    }
    if (n.children && n.children.length > 0) {
      return { ...n, children: updateLeafCostPrice(n.children, targetId, value) };
    }
    return n;
  });
}

function calcMargin(selling: number, cost: number, gstPct: number): string {
  if (!selling || selling <= 0) return '-';
  const gstMultiplier = 1 + (gstPct || 0) / 100;
  const totalCost = cost * gstMultiplier;
  if (totalCost <= 0) return '-';
  const margin = ((selling - totalCost) / selling) * 100;
  return margin.toFixed(1) + '%';
}

export default function Inventory() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [dirtyIds, setDirtyIds] = useState<Set<string>>(new Set());
  const [savingIds, setSavingIds] = useState<Set<string>>(new Set());
  const [searchKeyword, setSearchKeyword] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetchInventory({ page: 1, pageSize: 200, category: filterCategory });
      if (res.success) setProducts(res.data.list);
    } catch (err: any) {
      showToast('加载库存失败: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [filterCategory]);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    fetchCategories().then(r => { if (r.success) setCategories(r.data); });
  }, []);

  const toggleExpand = (id: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const markDirty = (id: string) => {
    setDirtyIds(prev => new Set(prev).add(id));
  };

  const updateProductField = (id: string, field: keyof Product, value: any) => {
    setProducts(prev => prev.map(p => p._id === id ? { ...p, [field]: value } : p));
    markDirty(id);
  };

  const updateVariantCostPrice = (productId: string, leafId: string, value: number) => {
    setProducts(prev => prev.map(p => {
      if (p._id !== productId) return p;
      return { ...p, variants: updateLeafCostPrice(p.variants, leafId, value) };
    }));
    markDirty(productId);
  };

  const handleSave = async (product: Product) => {
    setSavingIds(prev => new Set(prev).add(product._id));
    try {
      const payload: Record<string, any> = {
        costPrice: product.costPrice ?? 0,
        gst: product.gst ?? 10,
      };
      if (product.variants && product.variants.length > 0) {
        payload.variants = product.variants;
      }
      await updateProduct(product._id, payload);
      setDirtyIds(prev => { const n = new Set(prev); n.delete(product._id); return n; });
      showToast('已保存', 'success');
    } catch (err: any) {
      showToast('保存失败: ' + err.message, 'error');
    } finally {
      setSavingIds(prev => { const n = new Set(prev); n.delete(product._id); return n; });
    }
  };

  const handleExport = () => {
    const rows: Record<string, any>[] = [];
    for (const p of filteredProducts) {
      const hasVariants = p.variants && p.variants.length > 0;
      const sellingPrice = (p.salePrice && p.salePrice > 0) ? p.salePrice : p.price;
      const gst = p.gst ?? 10;

      if (!hasVariants) {
        rows.push({
          '商品ID': p.id,
          '商品名称': p.name,
          '品类': p.category,
          '品牌': p.brand || '',
          '规格': '-',
          '进货价(AUD)': p.costPrice ?? 0,
          'GST(%)': gst,
          '售价(AUD)': sellingPrice,
          '库存': p.stock,
          '利润率': calcMargin(sellingPrice, p.costPrice ?? 0, gst),
        });
      } else {
        const leaves = collectLeaves(p.variants);
        for (const leaf of leaves) {
          const leafPrice = leaf.price || sellingPrice;
          rows.push({
            '商品ID': p.id,
            '商品名称': p.name,
            '品类': p.category,
            '品牌': p.brand || '',
            '规格': leaf.pathLabels.join(' / '),
            '进货价(AUD)': leaf.costPrice,
            'GST(%)': gst,
            '售价(AUD)': leafPrice,
            '库存': leaf.stock,
            '利润率': calcMargin(leafPrice, leaf.costPrice, gst),
          });
        }
      }
    }

    const ws = XLSX.utils.json_to_sheet(rows);
    const colWidths = [
      { wch: 8 }, { wch: 30 }, { wch: 12 }, { wch: 15 }, { wch: 20 },
      { wch: 12 }, { wch: 8 }, { wch: 12 }, { wch: 8 }, { wch: 10 },
    ];
    ws['!cols'] = colWidths;
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '库存清单');
    const date = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `库存清单_${date}.xlsx`);
    showToast('已导出 Excel', 'success');
  };

  const handleSearch = (val: string) => {
    setSearchKeyword(val);
  };

  const filteredProducts = products.filter(p => {
    if (!searchKeyword.trim()) return true;
    const kw = searchKeyword.trim().toLowerCase();
    return (p.name || '').toLowerCase().includes(kw) ||
           (p.brand || '').toLowerCase().includes(kw) ||
           String(p.id).includes(kw);
  });

  const inputClass = 'w-full px-2 py-1.5 border border-gray-200 text-xs text-right focus:outline-none focus:border-black transition-colors tabular-nums';
  const thClass = 'px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-gray-400 border-b border-gray-200';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-sm font-bold uppercase tracking-widest text-black">库存管理</h1>
        <button
          onClick={handleExport}
          disabled={filteredProducts.length === 0}
          className="flex items-center gap-2 px-4 py-2 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors disabled:opacity-40"
        >
          <Download size={14} strokeWidth={1.5} />
          导出 Excel
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="搜索商品名称 / 品牌 / ID..."
            value={searchKeyword}
            onChange={e => handleSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 border border-gray-200 text-xs focus:outline-none focus:border-black transition-colors"
          />
        </div>
        <select
          value={filterCategory}
          onChange={e => setFilterCategory(e.target.value)}
          className="px-3 py-2 border border-gray-200 text-xs focus:outline-none focus:border-black transition-colors bg-white"
        >
          <option value="">全部品类</option>
          {categories.map(c => (
            <option key={c._id || c.name} value={c.name}>{c.name}</option>
          ))}
        </select>
        <span className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">
          共 {filteredProducts.length} 件商品
        </span>
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200">
        {loading ? (
          <div className="p-12 text-center text-xs text-gray-400 uppercase tracking-widest font-bold">加载中...</div>
        ) : filteredProducts.length === 0 ? (
          <div className="p-12 text-center text-xs text-gray-400 uppercase tracking-widest font-bold">暂无数据</div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50">
                <th className={`${thClass} w-8`}></th>
                <th className={thClass}>商品</th>
                <th className={thClass}>品类</th>
                <th className={`${thClass} w-28`}>进货价</th>
                <th className={`${thClass} w-20`}>GST%</th>
                <th className={`${thClass} w-28`}>售价</th>
                <th className={`${thClass} w-20`}>库存</th>
                <th className={`${thClass} w-20`}>利润率</th>
                <th className={`${thClass} w-20`}>操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map(product => {
                const hasVariants = product.variants && product.variants.length > 0;
                const isExpanded = expandedIds.has(product._id);
                const isDirty = dirtyIds.has(product._id);
                const isSaving = savingIds.has(product._id);
                const sellingPrice = (product.salePrice && product.salePrice > 0) ? product.salePrice : product.price;
                const gst = product.gst ?? 10;
                const leaves = hasVariants ? collectLeaves(product.variants) : [];

                return (
                  <ProductRows
                    key={product._id}
                    product={product}
                    hasVariants={hasVariants}
                    isExpanded={isExpanded}
                    isDirty={isDirty}
                    isSaving={isSaving}
                    sellingPrice={sellingPrice}
                    gst={gst}
                    leaves={leaves}
                    inputClass={inputClass}
                    onToggle={() => toggleExpand(product._id)}
                    onUpdateField={(field, value) => updateProductField(product._id, field, value)}
                    onUpdateVariantCost={(leafId, value) => updateVariantCostPrice(product._id, leafId, value)}
                    onSave={() => handleSave(product)}
                  />
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

interface ProductRowsProps {
  product: Product;
  hasVariants: boolean;
  isExpanded: boolean;
  isDirty: boolean;
  isSaving: boolean;
  sellingPrice: number;
  gst: number;
  leaves: LeafVariant[];
  inputClass: string;
  onToggle: () => void;
  onUpdateField: (field: keyof Product, value: any) => void;
  onUpdateVariantCost: (leafId: string, value: number) => void;
  onSave: () => void;
}

function ProductRows({
  product, hasVariants, isExpanded, isDirty, isSaving, sellingPrice, gst, leaves, inputClass,
  onToggle, onUpdateField, onUpdateVariantCost, onSave,
}: ProductRowsProps) {
  const tdClass = 'px-4 py-3 text-xs border-b border-gray-100';

  return (
    <>
      {/* Parent product row */}
      <tr className="hover:bg-gray-50 transition-colors group">
        <td className={`${tdClass} text-center`}>
          {hasVariants && (
            <button onClick={onToggle} className="p-0.5 hover:bg-gray-200 transition-colors rounded">
              <ChevronRight
                size={14}
                strokeWidth={2}
                className={`text-gray-400 transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`}
              />
            </button>
          )}
        </td>
        <td className={tdClass}>
          <div className="font-bold text-black">{product.name}</div>
          {product.brand && <div className="text-[10px] text-gray-400 mt-0.5">{product.brand}</div>}
          {hasVariants && (
            <div className="text-[10px] text-gray-400 mt-0.5">{leaves.length} 种规格</div>
          )}
        </td>
        <td className={`${tdClass} text-gray-500`}>{product.category}</td>
        <td className={tdClass}>
          {!hasVariants ? (
            <input
              type="number"
              min="0"
              step="0.01"
              value={product.costPrice ?? 0}
              onChange={e => onUpdateField('costPrice', parseFloat(e.target.value) || 0)}
              className={inputClass}
            />
          ) : (
            <span className="text-gray-300 text-[10px]">展开查看</span>
          )}
        </td>
        <td className={tdClass}>
          <input
            type="number"
            min="0"
            step="1"
            value={gst}
            onChange={e => onUpdateField('gst', parseFloat(e.target.value) || 0)}
            className={inputClass}
          />
        </td>
        <td className={`${tdClass} font-bold tabular-nums`}>
          ${sellingPrice.toFixed(2)}
          {product.unit && <span className="text-gray-400 font-normal text-[10px]">/{product.unit}</span>}
        </td>
        <td className={`${tdClass} text-center font-bold tabular-nums ${product.stock <= 0 ? 'text-red-500' : ''}`}>
          {product.stock}
        </td>
        <td className={`${tdClass} text-center tabular-nums`}>
          {!hasVariants ? calcMargin(sellingPrice, product.costPrice ?? 0, gst) : '-'}
        </td>
        <td className={`${tdClass} text-center`}>
          {isDirty && (
            <button
              onClick={onSave}
              disabled={isSaving}
              className="flex items-center gap-1 px-2 py-1 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors disabled:opacity-50"
            >
              <Save size={12} strokeWidth={1.5} />
              {isSaving ? '...' : '保存'}
            </button>
          )}
        </td>
      </tr>

      {/* Variant rows */}
      {hasVariants && isExpanded && leaves.map((leaf, idx) => {
        const leafPrice = leaf.price || sellingPrice;
        const leafId = leaf.pathIds[leaf.pathIds.length - 1];
        return (
          <tr key={leafId + '-' + idx} className="bg-gray-50/50 hover:bg-gray-100/50 transition-colors">
            <td className={tdClass}></td>
            <td className={`${tdClass} pl-10`}>
              <span className="text-gray-500">{leaf.pathLabels.join(' / ')}</span>
            </td>
            <td className={tdClass}></td>
            <td className={tdClass}>
              <input
                type="number"
                min="0"
                step="0.01"
                value={leaf.costPrice}
                onChange={e => onUpdateVariantCost(leafId, parseFloat(e.target.value) || 0)}
                className={inputClass}
              />
            </td>
            <td className={`${tdClass} text-center text-gray-400 tabular-nums`}>{gst}%</td>
            <td className={`${tdClass} tabular-nums`}>${leafPrice.toFixed(2)}</td>
            <td className={`${tdClass} text-center tabular-nums ${leaf.stock <= 0 ? 'text-red-500' : ''}`}>
              {leaf.stock}
            </td>
            <td className={`${tdClass} text-center tabular-nums`}>
              {calcMargin(leafPrice, leaf.costPrice, gst)}
            </td>
            <td className={tdClass}></td>
          </tr>
        );
      })}
    </>
  );
}
