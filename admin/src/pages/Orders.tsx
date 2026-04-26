import { useState, useEffect, useRef } from 'react';
import {
  Search,
  Truck,
  CheckCircle,
  X,
  Printer,
  Eye,
  ChevronLeft,
  ChevronRight,
  Phone,
  MapPin,
  Package,
  FileText,
  User,
  CreditCard,
  RotateCcw,
  Zap,
  Copy,
  Check,
  RefreshCw,
} from 'lucide-react';
import {
  fetchOrders,
  fetchOrder,
  updateOrderStatus,
  mockConfirmPayment,
  queryOmipayStatus,
  refundOrder,
  refundPointsOrder,
  queryRefundStatus,
  autoCloseExpiredOrders,
  type Order,
} from '../api';
import { showToast } from '../utils/toast';
import { useSWR } from '../utils/cache';

const STATUS_OPTIONS = [
  { value: 'all', label: '全部状态' },
  { value: 'pending_payment', label: '待付款' },
  { value: 'paid', label: '已付款' },
  { value: 'shipped', label: '待收货' },
  { value: 'received', label: '已收货' },
  { value: 'completed', label: '已完成' },
  { value: 'refunded', label: '已退款' },
  { value: 'cancelled', label: '已取消' },
];

function getStatusStyle(status: string): string {
  switch (status) {
    case 'pending_payment': return 'text-red-600 bg-red-50 border-red-200';
    case 'paid': return 'text-blue-700 bg-blue-50 border-blue-200';
    case 'shipped': return 'text-yellow-700 bg-yellow-50 border-yellow-200';
    case 'received': return 'text-green-700 bg-green-50 border-green-200';
    case 'completed': return 'text-gray-600 bg-gray-50 border-gray-200';
    case 'refunded': return 'text-orange-600 bg-orange-50 border-orange-200';
    case 'cancelled': return 'text-gray-400 bg-gray-50 border-gray-200';
    default: return 'text-gray-500 bg-gray-50 border-gray-200';
  }
}

function formatDateTime(dateStr: string) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatDate(dateStr: string) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function Orders() {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('all');
  const [keyword, setKeyword] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const [shippingOrderId, setShippingOrderId] = useState<string | null>(null);
  const [trackingCompany, setTrackingCompany] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');

  const [detailOrder, setDetailOrder] = useState<Order | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const orderKey = `orders:${page}:${statusFilter}:${searchTerm}`;
  const { data: orderData, loading, mutate, softRefresh } = useSWR<{ list: Order[]; total: number }>(
    orderKey,
    async () => {
      const res = await fetchOrders({ page, pageSize: 20, status: statusFilter, keyword: searchTerm });
      if (!res.success) throw new Error('Failed');
      return res.data;
    },
  );
  const orders = orderData?.list ?? [];
  const total = orderData?.total ?? 0;

  async function openDetail(orderId: string) {
    setDetailLoading(true);
    setDetailOrder(null);
    try {
      const res = await fetchOrder(orderId);
      if (res.success) setDetailOrder(res.data);
    } catch (err) {
      showToast('加载订单详情失败', 'error');
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleStatusChange(orderId: string, newStatus: string) {
    if (newStatus === 'shipped') {
      setShippingOrderId(orderId);
      return;
    }
    mutate(prev => prev ? { ...prev, list: prev.list.map(o => o._id === orderId ? { ...o, status: newStatus } : o) } : prev!);
    try {
      const res = await updateOrderStatus(orderId, { status: newStatus });
      if (!res.success) throw new Error(res.errMsg);
      showToast('状态已更新');
      softRefresh();
      if (detailOrder && detailOrder._id === orderId) openDetail(orderId);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '更新失败', 'error');
      softRefresh();
    }
  }

  async function handleShipSubmit() {
    if (!shippingOrderId) return;
    const shipId = shippingOrderId;
    mutate(prev => prev ? { ...prev, list: prev.list.map(o => o._id === shipId ? { ...o, status: 'shipped' } : o) } : prev!);
    setShippingOrderId(null);
    setTrackingCompany('');
    setTrackingNumber('');
    try {
      const res = await updateOrderStatus(shipId, {
        status: 'shipped',
        trackingCompany,
        trackingNumber,
      });
      if (!res.success) throw new Error(res.errMsg);
      showToast('已发货');
      softRefresh();
      if (detailOrder && detailOrder._id === shipId) openDetail(shipId);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '操作失败', 'error');
      softRefresh();
    }
  }

  function handleSearch() {
    setPage(1);
    setSearchTerm(keyword);
  }

  const totalPages = Math.ceil(total / 20);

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
                    <tr
                      key={order._id}
                      className="hover:bg-gray-50 transition-colors cursor-pointer"
                      onClick={() => openDetail(order._id)}
                    >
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
                      <td className="p-4 font-bold">
                        {order.paymentMethod === 'points' ? (
                          <span className="inline-flex items-center gap-1 text-amber-600">
                            <Zap size={13} strokeWidth={2.5} className="text-amber-500" />
                            {order.totalAmount.toFixed(0)} 点
                          </span>
                        ) : (
                          <span className="text-black">${order.totalAmount.toFixed(2)}</span>
                        )}
                      </td>
                      <td className="p-4">
                        <span className={`inline-block px-2 py-1 text-[9px] font-bold uppercase tracking-widest border ${getStatusStyle(order.status)}`}>
                          {order.statusLabel}
                        </span>
                      </td>
                      <td className="p-4 text-gray-500">{formatDate(order.createdAt)}</td>
                      <td className="p-4 text-right">
                        <div className="flex justify-end gap-2" onClick={e => e.stopPropagation()}>
                          <button
                            onClick={() => openDetail(order._id)}
                            className="flex items-center gap-1 px-3 py-1.5 border border-gray-200 text-[10px] font-bold uppercase tracking-widest hover:border-black transition-colors"
                            title="查看详情"
                          >
                            <Eye size={12} />
                            详情
                          </button>
                          {order.status === 'paid' && (
                            <button
                              onClick={() => handleStatusChange(order._id, 'shipped')}
                              className="flex items-center gap-1 px-3 py-1.5 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors"
                            >
                              <Truck size={12} />
                              发货
                            </button>
                          )}
                          {order.status === 'pending_payment' && (
                            <button
                              onClick={() => handleStatusChange(order._id, 'paid')}
                              className="flex items-center gap-1 px-3 py-1.5 border border-gray-300 text-[10px] font-bold uppercase tracking-widest hover:border-black transition-colors"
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
                <div className="p-8 text-center text-gray-500 text-xs uppercase tracking-widest">暂无订单</div>
              )}
            </div>

            {totalPages > 1 && (
              <div className="p-4 border-t border-gray-200 flex items-center justify-between">
                <span className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">共 {total} 条</span>
                <div className="flex items-center gap-2">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage(p => p - 1)}
                    className="p-2 border border-gray-200 disabled:opacity-30 hover:border-black transition-colors"
                  ><ChevronLeft size={14} /></button>
                  <span className="text-xs font-bold">{page} / {totalPages}</span>
                  <button
                    disabled={page >= totalPages}
                    onClick={() => setPage(p => p + 1)}
                    className="p-2 border border-gray-200 disabled:opacity-30 hover:border-black transition-colors"
                  ><ChevronRight size={14} /></button>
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

      {/* Order detail modal */}
      {(detailOrder || detailLoading) && (
        <OrderDetailModal
          order={detailOrder}
          loading={detailLoading}
          onClose={() => { setDetailOrder(null); setDetailLoading(false); }}
          onStatusChange={handleStatusChange}
          onShip={(id) => { setShippingOrderId(id); }}
          onRefresh={(id) => { openDetail(id); softRefresh(); }}
        />
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// Order Detail Modal
// ═══════════════════════════════════════════════════════════════════

function OrderDetailModal({
  order,
  loading,
  onClose,
  onStatusChange,
  onShip,
  onRefresh,
}: {
  order: Order | null;
  loading: boolean;
  onClose: () => void;
  onStatusChange: (id: string, status: string) => void;
  onShip: (id: string) => void;
  onRefresh: (id: string) => void;
}) {
  const [refunding, setRefunding] = useState(false);
  const [mockConfirming, setMockConfirming] = useState(false);
  const [queryingRefund, setQueryingRefund] = useState(false);
  const [syncingPayment, setSyncingPayment] = useState(false);
  const [copiedOpenid, setCopiedOpenid] = useState(false);
  const autoSyncedRef = useRef('');

  useEffect(() => {
    if (
      order &&
      order.status === 'pending_payment' &&
      order.omipay?.orderNo &&
      !order.omipay.orderNo.startsWith('MOCK') &&
      autoSyncedRef.current !== order._id
    ) {
      autoSyncedRef.current = order._id;
      handleSyncPayment();
    }
  }, [order?._id, order?.status]);

  function copyOpenid() {
    if (!order) return;
    navigator.clipboard.writeText(order._openid);
    setCopiedOpenid(true);
    setTimeout(() => setCopiedOpenid(false), 2000);
  }

  async function handleQueryRefund() {
    if (!order || queryingRefund) return;
    setQueryingRefund(true);
    try {
      const res = await queryRefundStatus(order._id);
      if (res.success && res.data) {
        showToast(`退款状态: ${res.data.refundStatus}`);
        onRefresh(order._id);
      } else {
        showToast(res.errMsg || '查询失败', 'error');
      }
    } catch {
      showToast('查询失败', 'error');
    } finally {
      setQueryingRefund(false);
    }
  }

  async function handleSyncPayment() {
    if (!order || syncingPayment) return;
    setSyncingPayment(true);
    try {
      const res = await queryOmipayStatus(order._id);
      if (res.success && res.data) {
        if (res.data.autoSynced) {
          showToast('支付状态已同步: 已付款');
        } else if (res.data.omipayResult) {
          const rc = (res.data.omipayResult as Record<string, unknown>).result_code;
          showToast(`OmiPay 状态: ${rc || 'UNKNOWN'}`);
        } else {
          showToast('OmiPay 尚未确认付款');
        }
        onRefresh(order._id);
      } else {
        showToast(res.errMsg || '查询失败', 'error');
      }
    } catch {
      showToast('同步失败', 'error');
    } finally {
      setSyncingPayment(false);
    }
  }

  async function handleMockConfirm() {
    if (!order || mockConfirming) return;
    setMockConfirming(true);
    try {
      const res = await mockConfirmPayment(order._id);
      if (res.success) {
        showToast('模拟支付成功');
        onRefresh(order._id);
      } else {
        showToast(res.errMsg || '操作失败', 'error');
      }
    } catch (err) {
      showToast('操作失败', 'error');
    } finally {
      setMockConfirming(false);
    }
  }

  async function handleRefund() {
    if (!order || refunding) return;
    const amountStr = order.paymentMethod === 'points'
      ? `⚡${order.totalAmount.toFixed(0)} 点野兽能量`
      : `A$${order.totalAmount.toFixed(2)}`;

    let msg = `确认退款？\n订单号: ${order.orderNo}\n金额: ${amountStr}`;
    if (order.status === 'shipped') {
      msg = `⚠️ 该订单已发货，退款前请确认商品已退回或安排退回，否则可能钱货两空！\n\n${msg}`;
    } else if (order.status === 'received') {
      msg = `⚠️ 该订单客户已确认收货，退款前请确认商品已退回或安排退回，否则可能钱货两空！\n\n${msg}`;
    }
    const confirmed = window.confirm(msg);
    if (!confirmed) return;

    setRefunding(true);
    try {
      if (order.paymentMethod === 'points') {
        const res = await refundPointsOrder(order._id);
        if (res.success) {
          showToast(`已退还 ${res.data.refundPoints} 点野兽能量`);
          onRefresh(order._id);
        } else {
          showToast(res.errMsg || '退款失败', 'error');
        }
      } else {
        const res = await refundOrder(order._id);
        if (res.success) {
          showToast('退款申请已提交');
          onRefresh(order._id);
        } else {
          showToast(res.errMsg || '退款失败', 'error');
        }
      }
    } catch (err) {
      showToast('退款失败', 'error');
    } finally {
      setRefunding(false);
    }
  }

  function handlePrint() {
    if (!order) return;
    const addr = order.address || { name: '', phone: '' };
    const fullAddress = (addr.streetAddress || addr.detail)
      ? `${addr.streetAddress || addr.detail || ''}, ${addr.city || ''} ${addr.state || addr.province || ''} ${addr.postcode || addr.district || ''}`.trim()
      : `${addr.province || ''} ${addr.city || ''} ${addr.district || ''} ${addr.detail || ''}`.trim();
    const isAdmin = order.createdBy === 'admin';
    const now = new Date();
    const printTime = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const isPointsPay = order.paymentMethod === 'points';
    const currencySymbol = isPointsPay ? '⚡' : 'A$';

    const itemRows = order.items.map((item, i) => `
      <tr>
        <td style="padding:6px 8px;border:1px solid #ddd;text-align:center;">${i + 1}</td>
        <td style="padding:6px 8px;border:1px solid #ddd;">
          ${item.name}${item.variant ? `<br/><span style="color:#888;font-size:11px;">规格: ${item.variant}</span>` : ''}
        </td>
        <td style="padding:6px 8px;border:1px solid #ddd;text-align:center;">${item.quantity}</td>
        <td style="padding:6px 8px;border:1px solid #ddd;text-align:right;">${currencySymbol}${item.price.toFixed(2)}</td>
        <td style="padding:6px 8px;border:1px solid #ddd;text-align:right;">${currencySymbol}${(item.price * item.quantity).toFixed(2)}</td>
        <td style="padding:6px 8px;border:1px solid #ddd;text-align:center;">
          <span style="display:inline-block;width:18px;height:18px;border:1.5px solid #333;"></span>
        </td>
      </tr>
    `).join('');

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>配货单 - ${order.orderNo}</title>
  <style>
    @page { size: A4; margin: 12mm 15mm; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: "Microsoft YaHei", "PingFang SC", "Helvetica Neue", Arial, sans-serif; font-size: 13px; color: #111; line-height: 1.5; }
    .page { max-width: 750px; margin: 0 auto; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #000; padding-bottom: 10px; margin-bottom: 16px; }
    .header-left h1 { font-size: 22px; font-weight: 800; letter-spacing: 4px; }
    .header-left .subtitle { font-size: 13px; color: #555; margin-top: 2px; letter-spacing: 2px; }
    .header-right { text-align: right; font-size: 12px; color: #555; }
    .header-right .order-no { font-size: 16px; font-weight: 700; color: #000; letter-spacing: 1px; }
    .section { margin-bottom: 14px; }
    .section-title { font-size: 13px; font-weight: 700; letter-spacing: 2px; border-bottom: 1.5px solid #ccc; padding-bottom: 4px; margin-bottom: 8px; color: #333; }
    .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 24px; font-size: 13px; }
    .info-grid .label { color: #666; min-width: 70px; display: inline-block; }
    .info-grid .value { font-weight: 600; }
    .address-block { font-size: 14px; }
    .address-block .name-phone { font-size: 16px; font-weight: 700; margin-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { padding: 7px 8px; border: 1px solid #333; background: #f5f5f5; font-weight: 700; text-align: center; font-size: 12px; letter-spacing: 1px; }
    .total-section { text-align: right; margin-top: 10px; font-size: 13px; }
    .total-section .grand-total { font-size: 18px; font-weight: 800; }
    .note-box { border: 1.5px dashed #999; padding: 10px 12px; font-size: 12px; margin-top: 6px; min-height: 40px; }
    .footer { margin-top: 20px; padding-top: 10px; border-top: 1.5px solid #ccc; display: flex; justify-content: space-between; font-size: 11px; color: #888; }
    .sign-area { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 20px; margin-top: 20px; border-top: 1px solid #ddd; padding-top: 14px; }
    .sign-box { text-align: center; }
    .sign-box .sign-label { font-size: 12px; color: #666; letter-spacing: 1px; }
    .sign-box .sign-line { border-bottom: 1px solid #333; height: 32px; margin-top: 6px; }
    .badge { display: inline-block; padding: 2px 8px; font-size: 11px; font-weight: 700; border: 1px solid #333; letter-spacing: 1px; }
    .cut-line { border-top: 1px dashed #999; margin: 20px 0 16px; position: relative; }
    .cut-line::before { content: "✂ 裁切线"; position: absolute; top: -8px; left: 50%; transform: translateX(-50%); background: #fff; padding: 0 10px; font-size: 10px; color: #999; }
  </style>
</head>
<body>
<div class="page">
  <!-- ═══ WAREHOUSE PICKING SLIP ═══ -->
  <div class="header">
    <div class="header-left">
      <h1>FAIRWAYBEST</h1>
      <div class="subtitle">配货单 / PACKING SLIP</div>
    </div>
    <div class="header-right">
      <div class="order-no">${order.orderNo}</div>
      <div>下单时间: ${formatDateTime(order.createdAt)}</div>
      <div>打印时间: ${printTime}</div>
      <div style="margin-top:4px;">
        <span class="badge">${order.statusLabel}</span>
        <span class="badge" style="margin-left:4px;">${isAdmin ? '代客下单' : '客户自助'}</span>
        ${isPointsPay ? '<span class="badge" style="margin-left:4px;color:#b45309;border-color:#b45309;">⚡ 能量支付</span>' : ''}
      </div>
    </div>
  </div>

  <!-- Customer / Shipping info -->
  <div class="section">
    <div class="section-title">${order.deliveryMethod === 'pickup' ? '提货人信息 / PICKUP BY' : '收货人信息 / SHIPPING TO'}</div>
    <div class="address-block">
      <div class="name-phone">${addr.name || '—'}　　${addr.phone || '—'}</div>
      <div>${order.deliveryMethod === 'pickup' ? '自提地址：114/16 Orion Rd, Lane Cove West, NSW 2066' : (fullAddress || '未提供地址')}</div>
    </div>
  </div>

  <!-- Items -->
  <div class="section">
    <div class="section-title">商品明细 / ITEMS</div>
    <table>
      <thead>
        <tr>
          <th style="width:36px;">#</th>
          <th style="text-align:left;">商品名称 / 规格</th>
          <th style="width:54px;">数量</th>
          <th style="width:80px;">单价</th>
          <th style="width:80px;">小计</th>
          <th style="width:50px;">拣货 ✓</th>
        </tr>
      </thead>
      <tbody>${itemRows}</tbody>
    </table>
    <div class="total-section">
      <div>小计: ${currencySymbol}${order.subtotal.toFixed(2)}　　运费: ${currencySymbol}${order.shippingFee.toFixed(2)}</div>
      <div class="grand-total">${isPointsPay ? `⚡ 野兽能量支付: ${order.totalAmount.toFixed(0)} 点` : `应收合计: A$${order.totalAmount.toFixed(2)}`}</div>
      ${isPointsPay ? '<div style="margin-top:4px;font-size:12px;color:#b45309;font-weight:700;">⚡ BEAST ENERGY PAYMENT</div>' : ''}
      ${order.omipay?.paymentStatus === 'PAID' && order.omipay?.amountCNY ? `
      <div style="margin-top:6px;padding-top:6px;border-top:1px dashed #ccc;">
        <span style="color:#666;">CNY 实付:</span> <strong style="color:#16a34a;">¥${(order.omipay.amountCNY / 100).toFixed(2)}</strong>
        　<span style="color:#666;">汇率:</span> ${order.omipay.exchangeRate ? `1 AUD ≈ ${(order.omipay.exchangeRate / 100000000).toFixed(4)} CNY` : '—'}
      </div>` : ''}
    </div>
  </div>

  <!-- Remark -->
  <div class="section">
    <div class="section-title">备注 / NOTES</div>
    <div class="note-box">
      ${order.remark ? `<strong>客户备注:</strong> ${order.remark}` : '<span style="color:#aaa;">客户无备注</span>'}
      ${order.adminNote ? `<br/><strong>管理员备注:</strong> ${order.adminNote}` : ''}
    </div>
  </div>

  ${order.trackingNumber ? `
  <div class="section">
    <div class="section-title">物流信息 / TRACKING</div>
    <div style="font-size:13px;">${order.trackingCompany || ''} ${order.trackingNumber}</div>
  </div>` : ''}

  <!-- Sign area -->
  <div class="sign-area">
    <div class="sign-box">
      <div class="sign-label">拣货员</div>
      <div class="sign-line"></div>
    </div>
    <div class="sign-box">
      <div class="sign-label">核验员</div>
      <div class="sign-line"></div>
    </div>
    <div class="sign-box">
      <div class="sign-label">打包员</div>
      <div class="sign-line"></div>
    </div>
  </div>

  <div class="footer">
    <div>Fairway Beast 仓库配货单 — 仅供内部使用</div>
    <div>有问题联系买家: ${addr.phone || '—'}</div>
  </div>

  <!-- ═══ CUT LINE — buyer copy below ═══ -->
  <div class="cut-line"></div>

  <!-- BUYER COPY (short) -->
  <div class="header" style="border-bottom-width:2px; padding-bottom:8px; margin-bottom:12px;">
    <div class="header-left">
      <h1 style="font-size:18px;">FAIRWAYBEST</h1>
      <div class="subtitle" style="font-size:11px;">客户留存联</div>
    </div>
    <div class="header-right">
      <div class="order-no" style="font-size:14px;">${order.orderNo}</div>
      <div>${formatDateTime(order.createdAt)}</div>
    </div>
  </div>
  <table style="font-size:11px;">
    <thead>
      <tr>
        <th style="text-align:left;padding:4px 6px;border:1px solid #ccc;font-size:11px;">商品</th>
        <th style="width:40px;padding:4px 6px;border:1px solid #ccc;font-size:11px;">数量</th>
        <th style="width:70px;padding:4px 6px;border:1px solid #ccc;font-size:11px;">小计</th>
      </tr>
    </thead>
    <tbody>
      ${order.items.map(item => `
        <tr>
          <td style="padding:4px 6px;border:1px solid #ddd;">${item.name}${item.variant ? ` (${item.variant})` : ''}</td>
          <td style="padding:4px 6px;border:1px solid #ddd;text-align:center;">${item.quantity}</td>
          <td style="padding:4px 6px;border:1px solid #ddd;text-align:right;">${currencySymbol}${(item.price * item.quantity).toFixed(2)}</td>
        </tr>
      `).join('')}
    </tbody>
  </table>
  <div style="text-align:right;margin-top:6px;font-size:13px;font-weight:700;">
    ${isPointsPay
      ? `合计: ⚡${order.totalAmount.toFixed(0)} 点 <span style="color:#b45309;">野兽能量</span>`
      : `合计: A$${order.totalAmount.toFixed(2)}`}
    ${!isPointsPay && order.omipay?.paymentStatus === 'PAID' && order.omipay?.amountCNY ? `<br/><span style="font-size:12px;color:#16a34a;">CNY 实付: ¥${(order.omipay.amountCNY / 100).toFixed(2)}</span>` : ''}
  </div>
  <div style="margin-top:8px;font-size:11px;color:#888;">如有问题请联系客服 — Fairway Beast</div>
</div>
</body>
</html>`;

    const printWin = window.open('', '_blank', 'width=800,height=900');
    if (!printWin) {
      showToast('请允许弹出窗口以打印', 'error');
      return;
    }
    printWin.document.write(html);
    printWin.document.close();
    printWin.focus();
    setTimeout(() => { printWin.print(); }, 400);
  }

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
        <div className="bg-white p-12">
          <span className="text-xs uppercase tracking-widest text-gray-500 font-bold">加载订单详情...</span>
        </div>
      </div>
    );
  }

  if (!order) return null;

  const addr = order.address || { name: '', phone: '' };
  const fullAddress = (addr.streetAddress || addr.detail)
    ? `${addr.streetAddress || addr.detail || ''}, ${addr.city || ''} ${addr.state || addr.province || ''} ${addr.postcode || addr.district || ''}`.trim()
    : `${addr.province || ''} ${addr.city || ''} ${addr.district || ''} ${addr.detail || ''}`.trim();

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white border border-gray-200 w-full max-w-3xl mx-4 max-h-[90vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 flex-shrink-0">
          <div className="flex items-center gap-4">
            <h2 className="text-sm font-bold uppercase tracking-widest text-black">订单详情</h2>
            <span className={`inline-block px-2 py-1 text-[9px] font-bold uppercase tracking-widest border ${getStatusStyle(order.status)}`}>
              {order.statusLabel}
            </span>
            <span className={`inline-block px-2 py-1 text-[9px] font-bold uppercase tracking-widest border ${
              order.createdBy === 'admin' ? 'text-purple-600 bg-purple-50 border-purple-200' : 'text-gray-500 bg-gray-50 border-gray-200'
            }`}>
              {order.createdBy === 'admin' ? '代客下单' : '客户自助'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors"
            >
              <Printer size={13} strokeWidth={2} />
              打印配货单
            </button>
            <button onClick={onClose} className="text-gray-400 hover:text-black transition-colors ml-2">
              <X size={18} strokeWidth={2} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-6 space-y-6">
            {/* Order info */}
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">订单号</span>
                <div className="font-bold text-black mt-1 font-mono tracking-wider">{order.orderNo}</div>
              </div>
              <div>
                <span className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">下单时间</span>
                <div className="font-bold text-black mt-1">{formatDateTime(order.createdAt)}</div>
              </div>
              <div className="col-span-2">
                <span className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">用户 OpenID</span>
                <div className="flex items-center gap-2 mt-1">
                  <span className="font-mono text-[11px] text-gray-600 tracking-wider select-all">{order._openid}</span>
                  <button
                    onClick={copyOpenid}
                    className="inline-flex items-center gap-1 px-2 py-1 border border-gray-200 text-[10px] font-bold text-gray-500 hover:border-black hover:text-black transition-colors"
                  >
                    {copiedOpenid ? <><Check size={10} className="text-green-500" /> 已复制</> : <><Copy size={10} /> 复制</>}
                  </button>
                </div>
              </div>
            </div>

            {/* Customer & Address */}
            <div className="border border-gray-200 p-5 space-y-3">
              <div className="flex items-center gap-2 text-[10px] text-gray-500 uppercase tracking-widest font-bold">
                <User size={13} strokeWidth={2} />
                {order.deliveryMethod === 'pickup' ? '提货人信息' : '收货人信息'}
                {order.deliveryMethod === 'pickup' && (
                  <span className="ml-2 px-2 py-0.5 bg-gray-100 text-gray-500 text-[9px] font-bold tracking-widest">自提</span>
                )}
              </div>
              <div className="flex items-start gap-6">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-black">{addr.name || '—'}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Phone size={13} strokeWidth={1.5} />
                  {addr.phone || '—'}
                </div>
              </div>
              {order.deliveryMethod === 'pickup' ? (
                <div className="flex items-start gap-2 text-xs text-gray-500">
                  <MapPin size={14} strokeWidth={1.5} className="flex-shrink-0 mt-0.5" />
                  <span>自提地址：114/16 Orion Rd, Lane Cove West, NSW 2066</span>
                </div>
              ) : (
                <div className="flex items-start gap-2 text-xs text-gray-600">
                  <MapPin size={14} strokeWidth={1.5} className="flex-shrink-0 mt-0.5" />
                  <span>{fullAddress || '未提供地址'}</span>
                </div>
              )}
            </div>

            {/* Items */}
            <div className="border border-gray-200">
              <div className="px-5 py-3 border-b border-gray-100 flex items-center gap-2 text-[10px] text-gray-500 uppercase tracking-widest font-bold">
                <Package size={13} strokeWidth={2} />
                商品明细 ({order.items.length} 件)
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-gray-50 text-[10px] text-gray-500 uppercase tracking-widest">
                    <th className="p-3 font-bold">#</th>
                    <th className="p-3 font-bold">商品名称</th>
                    <th className="p-3 font-bold text-center">数量</th>
                    <th className="p-3 font-bold text-right">单价</th>
                    <th className="p-3 font-bold text-right">小计</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {order.items.map((item, i) => (
                    <tr key={i}>
                      <td className="p-3 text-gray-400">{i + 1}</td>
                      <td className="p-3">
                        <div className="font-bold text-black">{item.name}</div>
                        {item.variant && <div className="text-[10px] text-gray-400 mt-0.5">规格: {item.variant}</div>}
                      </td>
                      <td className="p-3 text-center font-bold">{item.quantity}</td>
                      <td className="p-3 text-right">${item.price.toFixed(2)}</td>
                      <td className="p-3 text-right font-bold">${(item.price * item.quantity).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="px-5 py-3 border-t border-gray-200 bg-gray-50 text-xs">
                <div className="flex justify-end gap-8 items-center">
                  <span className="text-gray-500">小计: <span className="text-black font-bold">${order.subtotal.toFixed(2)}</span></span>
                  <span className="text-gray-500">运费: <span className="text-black font-bold">${order.shippingFee.toFixed(2)}</span></span>
                  {(order.discount ?? 0) > 0 && (
                    <span className="text-red-500">折扣: <span className="font-bold">-${order.discount.toFixed(2)}</span></span>
                  )}
                  {order.paymentMethod === 'points' ? (
                    <span className="inline-flex items-center gap-1.5 text-amber-600 font-bold text-sm">
                      <Zap size={15} strokeWidth={2.5} className="text-amber-500" />
                      合计: {order.totalAmount.toFixed(0)} 点 野兽能量
                    </span>
                  ) : (
                    <span className="text-black font-bold text-sm">合计: ${order.totalAmount.toFixed(2)}</span>
                  )}
                </div>
              </div>
            </div>

            {/* Tracking */}
            {order.trackingNumber && (
              <div className="border border-gray-200 p-5 space-y-2">
                <div className="flex items-center gap-2 text-[10px] text-gray-500 uppercase tracking-widest font-bold">
                  <Truck size={13} strokeWidth={2} />
                  物流信息
                </div>
                <div className="text-xs">
                  <span className="text-gray-500">快递公司: </span>
                  <span className="font-bold text-black">{order.trackingCompany || '—'}</span>
                  <span className="text-gray-300 mx-2">|</span>
                  <span className="text-gray-500">快递单号: </span>
                  <span className="font-bold text-black font-mono tracking-wider">{order.trackingNumber}</span>
                </div>
              </div>
            )}

            {/* OmiPay Payment Info */}
            {order.omipay && (
              <div className="border border-gray-200">
                <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[10px] text-gray-500 uppercase tracking-widest font-bold">
                    <CreditCard size={13} strokeWidth={2} />
                    支付信息 · OmiPay
                  </div>
                  {order.omipay.orderNo?.startsWith('MOCK') && (
                    <span className="text-[9px] font-bold uppercase tracking-widest text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5">
                      Mock 模式
                    </span>
                  )}
                </div>
                <div className="p-5 space-y-3">
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">OmiPay 订单号</span>
                      <div className="font-bold text-black mt-1 font-mono tracking-wider text-[11px]">{order.omipay.orderNo || '—'}</div>
                    </div>
                    <div>
                      <span className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">支付状态</span>
                      <div className="mt-1">
                        <span className={`inline-block px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest border ${
                          order.omipay.paymentStatus === 'PAID' ? 'text-green-700 bg-green-50 border-green-200' :
                          order.omipay.paymentStatus === 'READY' ? 'text-yellow-700 bg-yellow-50 border-yellow-200' :
                          'text-gray-500 bg-gray-50 border-gray-200'
                        }`}>
                          {order.omipay.paymentStatus || '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {order.omipay.paymentStatus === 'PAID' && (
                    <div className="grid grid-cols-3 gap-3 text-xs border-t border-gray-100 pt-3">
                      <div>
                        <span className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">AUD 金额</span>
                        <div className="font-bold text-black mt-1">
                          A${order.omipay.amountAUD ? (order.omipay.amountAUD / 100).toFixed(2) : order.totalAmount.toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">CNY 金额</span>
                        <div className="font-bold text-black mt-1">
                          ¥{order.omipay.amountCNY ? (order.omipay.amountCNY / 100).toFixed(2) : '—'}
                        </div>
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">汇率</span>
                        <div className="font-bold text-black mt-1">
                          {order.omipay.exchangeRate ? (order.omipay.exchangeRate / 100000000).toFixed(4) : '—'}
                        </div>
                      </div>
                    </div>
                  )}

                  {order.omipay.payTime && (
                    <div className="text-xs border-t border-gray-100 pt-3">
                      <span className="text-gray-500">支付时间: </span>
                      <span className="font-bold text-black font-mono">
                        {order.omipay.payTime.replace(/(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/, '$1-$2-$3 $4:$5:$6')}
                      </span>
                    </div>
                  )}

                  {order.omipay.refundNo && (
                    <div className="text-xs border-t border-gray-100 pt-3 space-y-1">
                      <div>
                        <span className="text-gray-500">退款单号: </span>
                        <span className="font-bold text-black font-mono">{order.omipay.refundNo}</span>
                      </div>
                      <div>
                        <span className="text-gray-500">退款状态: </span>
                        <span className="font-bold text-orange-600">{order.omipay.refundStatus || '—'}</span>
                      </div>
                      {order.omipay.refundAmount > 0 && (
                        <div>
                          <span className="text-gray-500">退款金额: </span>
                          <span className="font-bold text-black">A${(order.omipay.refundAmount / 100).toFixed(2)}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Points Payment Info */}
            {order.paymentMethod === 'points' && (
              <div className="border border-amber-200 bg-gradient-to-r from-amber-50 to-yellow-50">
                <div className="px-5 py-3 border-b border-amber-200 flex items-center gap-2">
                  <Zap size={14} strokeWidth={2.5} className="text-amber-500" />
                  <span className="text-[10px] text-amber-700 uppercase tracking-widest font-bold">野兽能量支付</span>
                </div>
                <div className="p-5 flex items-baseline gap-3">
                  <span className="text-2xl font-bold text-amber-600">{order.totalAmount.toFixed(0)}</span>
                  <span className="text-xs text-amber-500 font-bold tracking-widest">点野兽能量已扣除</span>
                </div>
              </div>
            )}

            {/* Remark & Admin Note */}
            {(order.remark || order.adminNote) && (
              <div className="border border-gray-200 p-5 space-y-2">
                <div className="flex items-center gap-2 text-[10px] text-gray-500 uppercase tracking-widest font-bold">
                  <FileText size={13} strokeWidth={2} />
                  备注信息
                </div>
                {order.remark && (
                  <div className="text-xs">
                    <span className="text-gray-500">客户备注: </span>
                    <span className="text-black">{order.remark}</span>
                  </div>
                )}
                {order.adminNote && (
                  <div className="text-xs">
                    <span className="text-gray-500">管理员备注: </span>
                    <span className="text-black">{order.adminNote}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer actions */}
        <div className="px-6 py-4 border-t border-gray-200 flex justify-end gap-3 flex-shrink-0 bg-gray-50 flex-wrap">
          {order.status === 'pending_payment' && order.omipay?.orderNo && !order.omipay?.orderNo?.startsWith('MOCK') && (
            <button
              onClick={handleSyncPayment}
              disabled={syncingPayment}
              className="flex items-center gap-2 px-5 py-2.5 border border-blue-300 text-blue-700 text-xs font-bold uppercase tracking-widest hover:border-blue-500 transition-colors disabled:opacity-40"
            >
              <RefreshCw size={13} className={syncingPayment ? 'animate-spin' : ''} />
              {syncingPayment ? '同步中...' : '同步OmiPay状态'}
            </button>
          )}
          {order.status === 'pending_payment' && order.omipay?.orderNo?.startsWith('MOCK') && (
            <button
              onClick={handleMockConfirm}
              disabled={mockConfirming}
              className="flex items-center gap-2 px-5 py-2.5 border border-amber-300 text-amber-700 text-xs font-bold uppercase tracking-widest hover:border-amber-500 transition-colors disabled:opacity-40"
            >
              <Zap size={13} />
              {mockConfirming ? '处理中...' : '模拟支付成功'}
            </button>
          )}
          {order.status === 'pending_payment' && (
            <button
              onClick={() => onStatusChange(order._id, 'paid')}
              className="flex items-center gap-2 px-5 py-2.5 border border-gray-300 text-xs font-bold uppercase tracking-widest hover:border-black transition-colors"
            >
              <CheckCircle size={13} />
              手动确认付款
            </button>
          )}
          {['paid', 'shipped', 'received'].includes(order.status) && (
            (order.paymentMethod === 'points') ||
            (order.omipay?.orderNo && !order.omipay?.refundNo)
          ) && (
            <button
              onClick={handleRefund}
              disabled={refunding}
              className="flex items-center gap-2 px-5 py-2.5 border border-red-300 text-red-600 text-xs font-bold uppercase tracking-widest hover:border-red-500 transition-colors disabled:opacity-40"
            >
              <RotateCcw size={13} />
              {refunding ? '处理中...' : (order.paymentMethod === 'points' ? '退还能量' : '申请退款')}
            </button>
          )}
          {order.omipay?.refundNo && (
            <button
              onClick={handleQueryRefund}
              disabled={queryingRefund}
              className="flex items-center gap-2 px-5 py-2.5 border border-orange-300 text-orange-600 text-xs font-bold uppercase tracking-widest hover:border-orange-500 transition-colors disabled:opacity-40"
            >
              <RotateCcw size={13} />
              {queryingRefund ? '查询中...' : '刷新退款状态'}
            </button>
          )}
          {order.status === 'paid' && (
            <button
              onClick={() => onShip(order._id)}
              className="flex items-center gap-2 px-5 py-2.5 bg-black text-white text-xs font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors"
            >
              <Truck size={13} />
              标记发货
            </button>
          )}
          <button
            onClick={onClose}
            className="px-5 py-2.5 border border-gray-300 text-xs font-bold uppercase tracking-widest hover:border-black transition-colors text-gray-500"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  );
}
