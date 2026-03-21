import { useState, useEffect, useCallback } from 'react';
import { Search, ChevronDown, Truck, CheckCircle } from 'lucide-react';
import {
  fetchOrders,
  updateOrderStatus,
  type Order,
} from '../api';
import { showToast } from '../utils/toast';

const STATUS_OPTIONS = [
  { value: 'all', label: '全部状态' },
  { value: 'pending_payment', label: '待付款' },
  { value: 'paid', label: '已付款' },
  { value: 'shipped', label: '待收货' },
  { value: 'received', label: '已收货' },
  { value: 'reviewed', label: '已评价' },
  { value: 'cancelled', label: '已取消' },
];

function getStatusStyle(status: string): string {
  switch (status) {
    case 'pending_payment': return 'text-red-600 bg-red-50 border-red-200';
    case 'paid': return 'text-blue-700 bg-blue-50 border-blue-200';
    case 'shipped': return 'text-yellow-700 bg-yellow-50 border-yellow-200';
    case 'received': return 'text-green-700 bg-green-50 border-green-200';
    case 'reviewed': return 'text-gray-600 bg-gray-50 border-gray-200';
    case 'cancelled': return 'text-gray-400 bg-gray-50 border-gray-200';
    default: return 'text-gray-500 bg-gray-50 border-gray-200';
  }
}

export default function Orders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [keyword, setKeyword] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Shipping modal state
  const [shippingOrderId, setShippingOrderId] = useState<string | null>(null);
  const [trackingCompany, setTrackingCompany] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchOrders({
        page,
        pageSize: 20,
        status: statusFilter,
        keyword: searchTerm,
      });
      if (res.success) {
        setOrders(res.data.list);
        setTotal(res.data.total);
      }
    } catch (err) {
      console.error('Failed to load orders:', err);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, searchTerm]);

  useEffect(() => { loadOrders(); }, [loadOrders]);

  async function handleStatusChange(orderId: string, newStatus: string) {
    if (newStatus === 'shipped') {
      setShippingOrderId(orderId);
      return;
    }
    try {
      const res = await updateOrderStatus(orderId, { status: newStatus });
      if (!res.success) throw new Error(res.errMsg);
      showToast('状态已更新');
      loadOrders();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '更新失败', 'error');
    }
  }

  async function handleShipSubmit() {
    if (!shippingOrderId) return;
    try {
      const res = await updateOrderStatus(shippingOrderId, {
        status: 'shipped',
        trackingCompany,
        trackingNumber,
      });
      if (!res.success) throw new Error(res.errMsg);
      showToast('已发货');
      setShippingOrderId(null);
      setTrackingCompany('');
      setTrackingNumber('');
      loadOrders();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '操作失败', 'error');
    }
  }

  function handleSearch() {
    setPage(1);
    setSearchTerm(keyword);
  }

  function formatDate(dateStr: string) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  return (
    <div className="space-y-8 font-sans">
      <h1 className="text-xl font-bold text-black uppercase tracking-widest">订单管理</h1>

      <div className="bg-white border border-gray-200 overflow-hidden">
        {/* Filters */}
        <div className="p-6 border-b border-gray-200 flex items-center gap-4 flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={16} strokeWidth={1.5} />
            <input
              type="text"
              placeholder="搜索订单号..."
              value={keyword}
              onChange={e => setKeyword(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSearch()}
              className="w-full pl-12 pr-4 py-3 border border-gray-200 text-xs uppercase tracking-widest focus:outline-none focus:border-black transition-colors placeholder-gray-400"
            />
          </div>
          <select
            value={statusFilter}
            onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
            className="border border-gray-200 py-3 px-4 text-xs uppercase tracking-widest font-bold focus:outline-none focus:border-black"
          >
            {STATUS_OPTIONS.map(s => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </div>

        {/* Table */}
        {loading ? (
          <div className="p-8 text-center text-gray-500 text-xs uppercase tracking-widest">加载中...</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 text-gray-500 text-[10px] uppercase tracking-widest border-b border-gray-200">
                    <th className="p-4 font-bold">订单号</th>
                    <th className="p-4 font-bold">商品</th>
                    <th className="p-4 font-bold">金额</th>
                    <th className="p-4 font-bold">状态</th>
                    <th className="p-4 font-bold">日期</th>
                    <th className="p-4 font-bold text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="text-xs divide-y divide-gray-200">
                  {orders.map(order => (
                    <tr key={order._id} className="hover:bg-gray-50 transition-colors">
                      <td className="p-4">
                        <div className="font-bold text-black">{order.orderNo}</div>
                        <div className="text-[10px] text-gray-400 mt-1">
                          {order.createdBy === 'admin' ? '管理员代下' : '用户下单'}
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="max-w-[200px]">
                          {order.items.slice(0, 2).map((item, i) => (
                            <div key={i} className="text-gray-700 truncate">{item.name} x{item.quantity}</div>
                          ))}
                          {order.items.length > 2 && (
                            <div className="text-gray-400">等 {order.items.length} 件商品</div>
                          )}
                        </div>
                      </td>
                      <td className="p-4 font-bold text-black">¥{order.totalAmount.toFixed(2)}</td>
                      <td className="p-4">
                        <span className={`inline-block px-2 py-1 text-[9px] font-bold uppercase tracking-widest border ${getStatusStyle(order.status)}`}>
                          {order.statusLabel}
                        </span>
                      </td>
                      <td className="p-4 text-gray-500">{formatDate(order.createdAt)}</td>
                      <td className="p-4 text-right">
                        <div className="flex justify-end gap-2">
                          {order.status === 'paid' && (
                            <button
                              onClick={() => handleStatusChange(order._id, 'shipped')}
                              className="flex items-center gap-1 px-3 py-1.5 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors"
                              title="发货"
                            >
                              <Truck size={12} />
                              发货
                            </button>
                          )}
                          {order.status === 'pending_payment' && (
                            <button
                              onClick={() => handleStatusChange(order._id, 'paid')}
                              className="flex items-center gap-1 px-3 py-1.5 border border-gray-300 text-[10px] font-bold uppercase tracking-widest hover:border-black transition-colors"
                              title="标记已付款"
                            >
                              <CheckCircle size={12} />
                              确认付款
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {orders.length === 0 && (
                <div className="p-8 text-center text-gray-500 text-xs uppercase tracking-widest">
                  暂无订单
                </div>
              )}
            </div>

            {/* Pagination */}
            {total > 20 && (
              <div className="p-4 border-t border-gray-200 flex items-center justify-between">
                <span className="text-[10px] text-gray-400 uppercase tracking-widest">共 {total} 条</span>
                <div className="flex gap-2">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage(p => p - 1)}
                    className="px-3 py-1 border border-gray-200 text-[10px] font-bold disabled:opacity-30"
                  >上一页</button>
                  <span className="px-3 py-1 text-[10px] font-bold">{page}</span>
                  <button
                    disabled={page * 20 >= total}
                    onClick={() => setPage(p => p + 1)}
                    className="px-3 py-1 border border-gray-200 text-[10px] font-bold disabled:opacity-30"
                  >下一页</button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Shipping modal */}
      {shippingOrderId && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white border border-gray-200 w-full max-w-md mx-4 p-8 space-y-6">
            <h2 className="text-sm font-bold uppercase tracking-widest text-black">填写发货信息</h2>
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500">快递公司</label>
                <input
                  value={trackingCompany}
                  onChange={e => setTrackingCompany(e.target.value)}
                  placeholder="如：顺丰、圆通..."
                  className="w-full p-3 border border-gray-200 text-xs focus:outline-none focus:border-black"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500">快递单号</label>
                <input
                  value={trackingNumber}
                  onChange={e => setTrackingNumber(e.target.value)}
                  placeholder="输入快递单号"
                  className="w-full p-3 border border-gray-200 text-xs focus:outline-none focus:border-black"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => { setShippingOrderId(null); setTrackingCompany(''); setTrackingNumber(''); }}
                className="px-6 py-2.5 border border-gray-300 text-xs font-bold uppercase tracking-widest hover:border-black transition-colors"
              >取消</button>
              <button
                onClick={handleShipSubmit}
                className="px-6 py-2.5 bg-black text-white text-xs font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors"
              >确认发货</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
