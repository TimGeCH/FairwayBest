import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, Package } from 'lucide-react';
import RetryImage from '../components/RetryImage';
import { fetchProduct, updateProduct, type Product, type Variant } from '../api';
import { showToast } from '../utils/toast';
import { useSWR, invalidateByPrefix } from '../utils/cache';

interface LeafRow {
  id: string;
  pathLabels: string[];
  costPrice: number;
  price: number;
  salePrice: number | null;
  stock: number;
}

function collectLeaves(nodes: Variant[], path: string[] = []): LeafRow[] {
  const leaves: LeafRow[] = [];
  for (const n of nodes) {
    const cur = [...path, n.name];
    if (!n.children || n.children.length === 0) {
      leaves.push({ id: n.id, pathLabels: cur, costPrice: n.costPrice ?? 0, price: n.price, salePrice: n.salePrice ?? null, stock: n.stock });
    } else {
      leaves.push(...collectLeaves(n.children, cur));
    }
  }
  return leaves;
}

function applyDefaultCostToLeaves(nodes: Variant[], defaultCost: number): Variant[] {
  return nodes.map(n => {
    if (!n.children || n.children.length === 0) {
      if (!n.costPrice || n.costPrice === 0) {
        return { ...n, costPrice: defaultCost };
      }
      return n;
    }
    return { ...n, children: applyDefaultCostToLeaves(n.children, defaultCost) };
  });
}

function syncAllLeafCost(nodes: Variant[], cost: number): Variant[] {
  return nodes.map(n => {
    if (!n.children || n.children.length === 0) {
      return { ...n, costPrice: cost };
    }
    return { ...n, children: syncAllLeafCost(n.children, cost) };
  });
}

function syncAllLeafPrice(nodes: Variant[], price: number): Variant[] {
  return nodes.map(n => {
    if (!n.children || n.children.length === 0) {
      return { ...n, price };
    }
    return { ...n, children: syncAllLeafPrice(n.children, price) };
  });
}

function syncAllLeafSalePrice(nodes: Variant[], sp: number | null): Variant[] {
  return nodes.map(n => {
    if (!n.children || n.children.length === 0) {
      return { ...n, salePrice: sp };
    }
    return { ...n, children: syncAllLeafSalePrice(n.children, sp) };
  });
}

function updateLeafFieldInTree(nodes: Variant[], targetId: string, field: 'costPrice' | 'stock' | 'price' | 'salePrice', value: number | null): Variant[] {
  return nodes.map(n => {
    if (n.id === targetId && (!n.children || n.children.length === 0)) {
      return { ...n, [field]: value };
    }
    if (n.children && n.children.length > 0) {
      return { ...n, children: updateLeafFieldInTree(n.children, targetId, field, value) };
    }
    return n;
  });
}

function calcTotalStock(nodes: Variant[]): number {
  let total = 0;
  for (const n of nodes) {
    if (!n.children || n.children.length === 0) {
      total += n.stock || 0;
    } else {
      total += calcTotalStock(n.children);
    }
  }
  return total;
}

function calcMargin(selling: number, cost: number, gstPct: number): string {
  if (!selling || selling <= 0 || !cost || cost <= 0) return '-';
  const totalCost = cost * (1 + (gstPct || 0) / 100);
  return (((selling - totalCost) / selling) * 100).toFixed(1) + '%';
}

export default function InventoryDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [inited, setInited] = useState(false);

  const [basePrice, setBasePrice] = useState(0);
  const [salePrice, setSalePrice] = useState<number | null>(null);
  const [costPrice, setCostPrice] = useState(0);
  const [gst, setGst] = useState(10);
  const [stock, setStock] = useState(0);
  const [variants, setVariants] = useState<Variant[]>([]);

  const detailKey = `inventory-detail:${id}`;
  const { data: product, loading } = useSWR<Product | null>(
    detailKey,
    async () => {
      if (!id) return null;
      const res = await fetchProduct(id);
      if (!res.success || !res.data) return null;
      return res.data;
    },
    { enabled: !!id },
  );

  useEffect(() => {
    if (product && !inited) {
      const parentCost = product.costPrice ?? 0;
      setBasePrice(product.price ?? 0);
      setSalePrice(product.salePrice ?? null);
      setCostPrice(parentCost);
      setGst(product.gst ?? 10);
      setStock(product.stock ?? 0);
      const raw = product.variants || [];
      setVariants(parentCost > 0 ? applyDefaultCostToLeaves(raw, parentCost) : raw);
      setInited(true);
      setDirty(false);
    }
    if (!loading && !product && id) {
      showToast('商品不存在', 'error');
      navigate('/inventory');
    }
  }, [product, loading, id, navigate, inited]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <span className="text-xs text-gray-400 uppercase tracking-widest font-bold">加载中...</span>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="flex items-center justify-center h-64">
        <span className="text-xs text-gray-400 uppercase tracking-widest font-bold">商品不存在</span>
      </div>
    );
  }

  const hasVariants = variants.length > 0;
  const leaves = hasVariants ? collectLeaves(variants) : [];
  const effectiveSellingPrice = (salePrice != null && salePrice > 0) ? salePrice : basePrice;

  const handleBasePriceChange = (val: number) => {
    setBasePrice(val);
    setDirty(true);
  };

  const handleSalePriceChange = (val: string) => {
    const num = parseFloat(val);
    setSalePrice(val === '' ? null : (isNaN(num) ? null : num));
    setDirty(true);
  };

  const handleCostChange = (val: number) => {
    setCostPrice(val);
    setDirty(true);
  };

  const handleGstChange = (val: number) => {
    setGst(val);
    setDirty(true);
  };

  const handleStockChange = (val: number) => {
    setStock(Math.max(0, Math.round(val)));
    setDirty(true);
  };

  const handleLeafCostChange = (leafId: string, val: number) => {
    setVariants(prev => updateLeafFieldInTree(prev, leafId, 'costPrice', val));
    setDirty(true);
  };

  const handleLeafPriceChange = (leafId: string, val: number) => {
    setVariants(prev => updateLeafFieldInTree(prev, leafId, 'price', val));
    setDirty(true);
  };

  const handleLeafSalePriceChange = (leafId: string, val: string) => {
    const num = parseFloat(val);
    const sp = val === '' ? null : (isNaN(num) ? null : num);
    setVariants(prev => updateLeafFieldInTree(prev, leafId, 'salePrice', sp));
    setDirty(true);
  };

  const handleLeafStockChange = (leafId: string, val: number) => {
    setVariants(prev => updateLeafFieldInTree(prev, leafId, 'stock', Math.max(0, Math.round(val))));
    setDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload: Record<string, any> = {
        price: basePrice,
        salePrice: (salePrice != null && salePrice > 0) ? salePrice : null,
        costPrice,
        gst,
      };
      if (hasVariants) {
        payload.variants = variants;
        payload.stock = calcTotalStock(variants);
      } else {
        payload.stock = stock;
      }
      await updateProduct(product._id, payload);
      invalidateByPrefix('inventory:');
      invalidateByPrefix('products:');
      setDirty(false);
      showToast('保存成功', 'success');
    } catch (err: any) {
      showToast('保存失败: ' + err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const inputClass = 'w-full px-3 py-2.5 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors tabular-nums';
  const labelClass = 'text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1.5';
  const th = 'px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-gray-400 border-b border-gray-200';
  const td = 'px-4 py-3 text-xs border-b border-gray-100';

  return (
    <div className="space-y-8 max-w-5xl">
      {/* Top bar */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate('/inventory')}
          className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-gray-500 hover:text-black transition-colors"
        >
          <ArrowLeft size={16} strokeWidth={1.5} />
          返回库存列表
        </button>
        <button
          onClick={handleSave}
          disabled={!dirty || saving}
          className="flex items-center gap-2 px-5 py-2.5 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <Save size={14} strokeWidth={1.5} />
          {saving ? '保存中...' : '保存'}
        </button>
      </div>

      {/* Product info card */}
      <div className="bg-white border border-gray-200 p-6">
        <div className="flex items-start gap-5">
          {(product.imageUrl || product.image) ? (
            <RetryImage src={product.imageUrl || ''} cloudFileId={product.image} alt="" className="w-20 h-20 object-cover bg-gray-100 flex-shrink-0" />
          ) : (
            <div className="w-20 h-20 bg-gray-100 flex items-center justify-center flex-shrink-0">
              <Package size={24} strokeWidth={1} className="text-gray-300" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h1 className="text-base font-bold text-black leading-tight">{product.name}</h1>
            <div className="flex items-center gap-4 mt-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{product.category}</span>
              {product.brand && (
                <>
                  <span className="text-gray-200">|</span>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{product.brand}</span>
                </>
              )}
              {product.unit && (
                <>
                  <span className="text-gray-200">|</span>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">单位: {product.unit}</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-6 mt-3">
              <div>
                <span className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">现价</span>
                <span className="ml-2 text-sm font-bold text-black tabular-nums">${effectiveSellingPrice.toFixed(2)}</span>
                {salePrice != null && salePrice > 0 && salePrice !== basePrice && (
                  <span className="ml-2 text-xs text-gray-400 line-through tabular-nums">${basePrice.toFixed(2)}</span>
                )}
              </div>
              <div>
                <span className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">总库存</span>
                <span className={`ml-2 text-sm font-bold tabular-nums ${(hasVariants ? calcTotalStock(variants) : stock) <= 0 ? 'text-red-500' : 'text-black'}`}>
                  {(hasVariants ? calcTotalStock(variants) : stock) <= 0 ? '售罄' : (hasVariants ? calcTotalStock(variants) : stock)}
                </span>
              </div>
              {hasVariants && (
                <div>
                  <span className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">规格</span>
                  <span className="ml-2 text-sm font-bold text-black">{leaves.length} 种</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Cost & GST section */}
      <div className="bg-white border border-gray-200 p-6 space-y-6">
        <h2 className="text-xs font-bold uppercase tracking-widest text-black border-b border-gray-100 pb-3">
          成本、税率与库存配置
        </h2>

        <div className={`grid grid-cols-1 gap-6 ${hasVariants ? 'md:grid-cols-5' : 'md:grid-cols-6'}`}>
          {/* GST */}
          <div>
            <div className={labelClass}>GST 税率 (%)</div>
            <input
              type="number"
              min="0"
              max="100"
              step="1"
              value={gst}
              onChange={e => handleGstChange(parseFloat(e.target.value) || 0)}
              className={inputClass}
            />
            <div className="text-[10px] text-gray-300 mt-1">澳洲标准 10%，免税商品填 0</div>
          </div>

          {!hasVariants && (
            <>
              <div>
                <div className={labelClass}>原价 (AUD)</div>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={basePrice}
                  onChange={e => handleBasePriceChange(parseFloat(e.target.value) || 0)}
                  className={inputClass}
                />
                <div className="text-[10px] text-gray-300 mt-1">前端"原价"，有折后价时划线显示</div>
              </div>
              <div>
                <div className={labelClass}>折后价 (AUD)</div>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="留空 = 无折扣"
                  value={salePrice != null && salePrice > 0 ? salePrice : ''}
                  onChange={e => handleSalePriceChange(e.target.value)}
                  className={inputClass}
                />
                <div className="text-[10px] text-gray-300 mt-1">前端"现价"，留空则不打折</div>
              </div>
              <div>
                <div className={labelClass}>进货价 (AUD)</div>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={costPrice}
                  onChange={e => handleCostChange(parseFloat(e.target.value) || 0)}
                  className={inputClass}
                />
              </div>
              <div>
                <div className={labelClass}>库存数量</div>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={stock}
                  onChange={e => handleStockChange(parseInt(e.target.value) || 0)}
                  className={inputClass}
                />
                <div className="text-[10px] text-gray-300 mt-1">填 0 前端显示"售罄"</div>
              </div>
              <div>
                <div className={labelClass}>利润率</div>
                <div className="px-3 py-2.5 border border-gray-100 bg-gray-50 text-sm font-bold tabular-nums">
                  {calcMargin(effectiveSellingPrice, costPrice, gst)}
                </div>
                <div className="text-[10px] text-gray-300 mt-1">
                  (售价 − 进货价×(1+GST%)) / 售价
                </div>
              </div>
            </>
          )}

          {hasVariants && (
            <>
              <div>
                <div className={labelClass}>统一原价 (AUD)</div>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={basePrice}
                  onChange={e => handleBasePriceChange(parseFloat(e.target.value) || 0)}
                  className={inputClass}
                />
                <div className="text-[10px] text-gray-300 mt-1">有折后价时划线显示</div>
              </div>
              <div>
                <div className={labelClass}>统一折后价 (AUD)</div>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="留空 = 无折扣"
                  value={salePrice != null && salePrice > 0 ? salePrice : ''}
                  onChange={e => handleSalePriceChange(e.target.value)}
                  className={inputClass}
                />
                <div className="text-[10px] text-gray-300 mt-1">前端"现价"，留空则不打折</div>
              </div>
              <div>
                <div className={labelClass}>统一进货价 (AUD)</div>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={costPrice}
                  onChange={e => handleCostChange(parseFloat(e.target.value) || 0)}
                  className={inputClass}
                />
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => {
                    if (basePrice <= 0 && costPrice <= 0) { showToast('请先填写统一原价或进货价', 'error'); return; }
                    setVariants(prev => {
                      let next = prev;
                      if (basePrice > 0) next = syncAllLeafPrice(next, basePrice);
                      next = syncAllLeafSalePrice(next, (salePrice != null && salePrice > 0) ? salePrice : null);
                      if (costPrice > 0) next = syncAllLeafCost(next, costPrice);
                      return next;
                    });
                    setDirty(true);
                    showToast('已同步原价、折后价、进货价至所有规格');
                  }}
                  className="w-full px-4 py-2.5 border border-black text-black text-[10px] font-bold uppercase tracking-widest hover:bg-black hover:text-white transition-colors"
                >
                  一键同步至所有规格
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Variant detail table */}
      {hasVariants && (
        <div className="bg-white border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-xs font-bold uppercase tracking-widest text-black">
              规格库存明细
            </h2>
          </div>
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50">
                <th className={th}>规格</th>
                <th className={`${th} w-28`}>进货价</th>
                <th className={`${th} w-28`}>原价</th>
                <th className={`${th} w-28`}>折后价</th>
                <th className={`${th} w-20 text-center`}>库存</th>
                <th className={`${th} w-20 text-center`}>利润率</th>
              </tr>
            </thead>
            <tbody>
              {leaves.map(leaf => {
                const leafBasePrice = leaf.price || basePrice;
                const leafEffective = (leaf.salePrice != null && leaf.salePrice > 0) ? leaf.salePrice : leafBasePrice;
                return (
                  <tr key={leaf.id} className="hover:bg-gray-50 transition-colors">
                    <td className={td}>
                      <span className="font-medium text-black">{leaf.pathLabels.join(' / ')}</span>
                    </td>
                    <td className={td}>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={leaf.costPrice}
                        onChange={e => handleLeafCostChange(leaf.id, parseFloat(e.target.value) || 0)}
                        className="w-full px-2.5 py-2 border border-gray-200 text-xs text-right focus:outline-none focus:border-black transition-colors tabular-nums"
                      />
                    </td>
                    <td className={td}>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={leafBasePrice}
                        onChange={e => handleLeafPriceChange(leaf.id, parseFloat(e.target.value) || 0)}
                        className="w-full px-2.5 py-2 border border-gray-200 text-xs text-right focus:outline-none focus:border-black transition-colors tabular-nums"
                      />
                    </td>
                    <td className={td}>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="无折扣"
                        value={leaf.salePrice != null && leaf.salePrice > 0 ? leaf.salePrice : ''}
                        onChange={e => handleLeafSalePriceChange(leaf.id, e.target.value)}
                        className="w-full px-2.5 py-2 border border-gray-200 text-xs text-right focus:outline-none focus:border-black transition-colors tabular-nums"
                      />
                    </td>
                    <td className={td}>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={leaf.stock}
                        onChange={e => handleLeafStockChange(leaf.id, parseInt(e.target.value) || 0)}
                        className={`w-full px-2.5 py-2 border border-gray-200 text-xs text-right focus:outline-none focus:border-black transition-colors tabular-nums ${leaf.stock <= 0 ? 'text-red-500' : ''}`}
                      />
                    </td>
                    <td className={`${td} text-center tabular-nums`}>
                      {calcMargin(leafEffective, leaf.costPrice, gst)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-gray-50">
                <td className="px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-gray-400">合计</td>
                <td className="px-4 py-3"></td>
                <td className="px-4 py-3"></td>
                <td className="px-4 py-3"></td>
                <td className="px-4 py-3 text-center text-xs font-bold tabular-nums">
                  {leaves.reduce((s, l) => s + l.stock, 0)}
                </td>
                <td className="px-4 py-3"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* Bottom save bar */}
      {dirty && (
        <div className="sticky bottom-0 bg-white border border-gray-200 p-4 flex items-center justify-between shadow-lg">
          <span className="text-xs text-gray-500">有未保存的更改</span>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-6 py-2.5 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors disabled:opacity-50"
          >
            <Save size={14} strokeWidth={1.5} />
            {saving ? '保存中...' : '保存更改'}
          </button>
        </div>
      )}
    </div>
  );
}
