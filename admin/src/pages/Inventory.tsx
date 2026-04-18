import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Search, Settings2 } from 'lucide-react';
import { fetchInventory, type Product, type Variant, type Category } from '../api';
import { showToast } from '../utils/toast';
import { useSWR } from '../utils/cache';
import { useCategories } from '../hooks/useSharedData';
import * as XLSX from 'xlsx';

interface LeafVariant {
  pathLabel: string;
  costPrice: number;
  price: number;
  salePrice: number | null;
  stock: number;
}

function collectLeaves(nodes: Variant[], path: string[] = []): LeafVariant[] {
  const leaves: LeafVariant[] = [];
  for (const n of nodes) {
    const cur = [...path, n.name];
    if (!n.children || n.children.length === 0) {
      leaves.push({ pathLabel: cur.join(' / '), costPrice: n.costPrice ?? 0, price: n.price, salePrice: n.salePrice ?? null, stock: n.stock });
    } else {
      leaves.push(...collectLeaves(n.children, cur));
    }
  }
  return leaves;
}

function calcMargin(selling: number, cost: number, gstPct: number): string {
  if (!selling || selling <= 0) return '-';
  const totalCost = cost * (1 + (gstPct || 0) / 100);
  if (totalCost <= 0) return '-';
  return (((selling - totalCost) / selling) * 100).toFixed(1) + '%';
}

export default function Inventory() {
  const navigate = useNavigate();
  const [searchKeyword, setSearchKeyword] = useState('');
  const [filterCategory, setFilterCategory] = useState('');

  const { categories } = useCategories();

  const invKey = `inventory:${filterCategory}`;
  const { data: products = [], loading } = useSWR<Product[]>(
    invKey,
    async () => {
      const res = await fetchInventory({ page: 1, pageSize: 200, category: filterCategory });
      if (!res.success) throw new Error('Failed');
      return res.data.list;
    },
  );

  const filteredProducts = products.filter(p => {
    if (!searchKeyword.trim()) return true;
    const kw = searchKeyword.trim().toLowerCase();
    return (p.name || '').toLowerCase().includes(kw)
      || (p.brand || '').toLowerCase().includes(kw)
      || String(p.id).includes(kw);
  });

  const handleExport = () => {
    const rows: Record<string, any>[] = [];
    for (const p of filteredProducts) {
      const hasVariants = p.variants && p.variants.length > 0;
      const sellingPrice = (p.salePrice && p.salePrice > 0) ? p.salePrice : p.price;
      const gst = p.gst ?? 10;

      if (!hasVariants) {
        rows.push({
          '商品ID': p.id, '商品名称': p.name, '品类': p.category, '品牌': p.brand || '',
          '规格': '-', '进货价(AUD)': p.costPrice ?? 0, 'GST(%)': gst,
          '原价(AUD)': p.price, '折后价(AUD)': sellingPrice !== p.price ? sellingPrice : '', '库存': p.stock,
          '利润率': calcMargin(sellingPrice, p.costPrice ?? 0, gst),
        });
      } else {
        for (const leaf of collectLeaves(p.variants)) {
          const leafBasePrice = leaf.price || p.price;
          const leafEffective = (leaf.salePrice != null && leaf.salePrice > 0) ? leaf.salePrice : leafBasePrice;
          rows.push({
            '商品ID': p.id, '商品名称': p.name, '品类': p.category, '品牌': p.brand || '',
            '规格': leaf.pathLabel, '进货价(AUD)': leaf.costPrice, 'GST(%)': gst,
            '原价(AUD)': leafBasePrice, '折后价(AUD)': leafEffective !== leafBasePrice ? leafEffective : '', '库存': leaf.stock,
            '利润率': calcMargin(leafEffective, leaf.costPrice, gst),
          });
        }
      }
    }
    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [
      { wch: 8 }, { wch: 30 }, { wch: 12 }, { wch: 15 }, { wch: 20 },
      { wch: 12 }, { wch: 8 }, { wch: 12 }, { wch: 12 }, { wch: 8 }, { wch: 10 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '库存清单');
    XLSX.writeFile(wb, `库存清单_${new Date().toISOString().slice(0, 10)}.xlsx`);
    showToast('已导出 Excel', 'success');
  };

  const th = 'px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-gray-400 border-b border-gray-200';
  const td = 'px-4 py-3.5 text-xs border-b border-gray-100';

  return (
    <div className="space-y-6">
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

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="搜索商品名称 / 品牌 / ID..."
            value={searchKeyword}
            onChange={e => setSearchKeyword(e.target.value)}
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

      <div className="bg-white border border-gray-200">
        {loading ? (
          <div className="p-12 text-center text-xs text-gray-400 uppercase tracking-widest font-bold">加载中...</div>
        ) : filteredProducts.length === 0 ? (
          <div className="p-12 text-center text-xs text-gray-400 uppercase tracking-widest font-bold">暂无数据</div>
        ) : (
          <table className="w-full table-fixed">
            <colgroup>
              <col className="w-[40%]" />
              <col className="w-[14%]" />
              <col className="w-[10%]" />
              <col className="w-[10%]" />
              <col className="w-[12%]" />
              <col className="w-[14%]" />
            </colgroup>
            <thead>
              <tr className="bg-gray-50">
                <th className={th}>商品名称</th>
                <th className={th}>品类</th>
                <th className={`${th} text-center`}>规格数</th>
                <th className={`${th} text-center`}>总库存</th>
                <th className={`${th} text-center`}>售价</th>
                <th className={`${th} text-center`}>操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map(p => {
                const hasVariants = p.variants && p.variants.length > 0;
                const leafCount = hasVariants ? collectLeaves(p.variants).length : 0;
                const sellingPrice = (p.salePrice && p.salePrice > 0) ? p.salePrice : p.price;

                return (
                  <tr key={p._id} className="hover:bg-gray-50 transition-colors">
                    <td className={td}>
                      <div className="font-bold text-black truncate" title={p.name}>{p.name}</div>
                      {p.brand && <div className="text-[10px] text-gray-400 mt-0.5 truncate">{p.brand}</div>}
                    </td>
                    <td className={`${td} text-gray-500 truncate`}>{p.category}</td>
                    <td className={`${td} text-center tabular-nums`}>
                      {hasVariants ? (
                        <span className="inline-block px-2 py-0.5 bg-gray-100 text-gray-600 text-[10px] font-bold rounded">
                          {leafCount} 种
                        </span>
                      ) : (
                        <span className="text-gray-300">-</span>
                      )}
                    </td>
                    <td className={`${td} text-center font-bold tabular-nums ${p.stock <= 0 ? 'text-red-500' : ''}`}>
                      {p.stock <= 0 ? '售罄' : p.stock}
                    </td>
                    <td className={`${td} text-center font-bold tabular-nums`}>
                      ${sellingPrice.toFixed(2)}
                      {p.unit && <span className="text-gray-400 font-normal text-[10px]">/{p.unit}</span>}
                    </td>
                    <td className={`${td} text-center`}>
                      <button
                        onClick={() => navigate(`/inventory/${p._id}`)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 text-[10px] font-bold uppercase tracking-widest text-gray-600 hover:bg-black hover:text-white hover:border-black transition-colors whitespace-nowrap"
                      >
                        <Settings2 size={12} strokeWidth={1.5} />
                        配置
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
