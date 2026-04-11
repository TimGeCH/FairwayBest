import { useNavigate } from 'react-router-dom';
import { DollarSign, ShoppingBag, Package, TrendingUp, Zap, Eye } from 'lucide-react';
import RetryImage from '../components/RetryImage';
import { fetchStats, type Product, type StatsData, type Order, fetchProducts } from '../api';
import { useSWR } from '../utils/cache';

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

function formatDate(dateStr: string) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export default function Dashboard() {
  const navigate = useNavigate();

  const { data: dashData, loading } = useSWR<{ stats: StatsData | null; topProducts: Product[] }>(
    'dashboard',
    async () => {
      const [statsRes, productsRes] = await Promise.all([
        fetchStats(),
        fetchProducts({ page: 1, pageSize: 4 }),
      ]);
      return {
        stats: statsRes.success ? statsRes.data : null,
        topProducts: productsRes.success ? productsRes.data.list : [],
      };
    },
  );
  const stats = dashData?.stats ?? null;
  const topProducts = dashData?.topProducts ?? [];
  const recentOrders = stats?.recentOrders ?? [];

  const netCash = stats ? stats.cashRevenue - stats.refundedCash : 0;
  const netPoints = stats ? stats.pointsRevenue - stats.refundedPoints : 0;

  const statCards = [
    {
      label: '现金收入 (AUD)',
      value: stats ? `$${netCash.toLocaleString('en-AU', { minimumFractionDigits: 2 })}` : '—',
      sub: stats ? [
        stats.todayCash > 0 ? `今日 +$${stats.todayCash.toFixed(2)}` : null,
        stats.refundedCash > 0 ? `已退 $${stats.refundedCash.toFixed(2)}` : null,
      ].filter(Boolean).join('  ') || undefined : undefined,
      icon: <DollarSign size={20} strokeWidth={1.5} />,
      subColor: stats && stats.refundedCash > 0 ? 'mixed' as const : 'green' as const,
    },
    {
      label: '能量收入',
      value: stats ? `⚡${Math.round(netPoints)}` : '—',
      sub: stats ? [
        stats.todayPoints > 0 ? `今日 +${Math.round(stats.todayPoints)}` : null,
        stats.refundedPoints > 0 ? `已退 ${Math.round(stats.refundedPoints)}` : null,
      ].filter(Boolean).join('  ') || undefined : undefined,
      icon: <Zap size={20} strokeWidth={1.5} />,
      subColor: 'amber' as const,
    },
    {
      label: '总订单数',
      value: stats ? String(stats.orderCount) : '—',
      sub: stats && stats.todayOrders > 0 ? `今日 +${stats.todayOrders}` : undefined,
      icon: <ShoppingBag size={20} strokeWidth={1.5} />,
    },
    {
      label: '商品总数',
      value: stats ? String(stats.productCount) : '—',
      icon: <Package size={20} strokeWidth={1.5} />,
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-gray-500 text-xs uppercase tracking-widest font-bold">加载中...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 font-sans">
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-bold text-black uppercase tracking-widest">数据概览</h1>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat, index) => {
          const sc = 'subColor' in stat ? stat.subColor : 'green';
          const subCls = sc === 'amber' ? 'text-amber-600' : sc === 'mixed' ? 'text-gray-500' : 'text-green-600';
          return (
            <div key={index} className="bg-white p-6 border border-gray-200 flex items-center gap-4">
              <div className="w-12 h-12 flex items-center justify-center bg-gray-100 text-black">
                {stat.icon}
              </div>
              <div>
                <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest mb-1">{stat.label}</p>
                <h3 className="text-xl font-bold text-black">{stat.value}</h3>
                {stat.sub && (
                  <p className={`text-[10px] font-bold mt-0.5 ${subCls}`}>{stat.sub}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Orders */}
        <div className="lg:col-span-2 bg-white border border-gray-200 overflow-hidden">
          <div className="p-6 border-b border-gray-200 flex justify-between items-center">
            <h3 className="text-sm font-bold text-black uppercase tracking-widest">最新订单</h3>
            <button
              onClick={() => navigate('/orders')}
              className="text-gray-500 text-[10px] font-bold uppercase tracking-widest hover:text-black hover:underline underline-offset-4"
            >
              查看全部
            </button>
          </div>
          {recentOrders.length > 0 ? (
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left p-4 text-[10px] text-gray-400 font-bold uppercase tracking-widest">订单号</th>
                  <th className="text-left p-4 text-[10px] text-gray-400 font-bold uppercase tracking-widest">金额</th>
                  <th className="text-left p-4 text-[10px] text-gray-400 font-bold uppercase tracking-widest">状态</th>
                  <th className="text-left p-4 text-[10px] text-gray-400 font-bold uppercase tracking-widest">时间</th>
                  <th className="text-right p-4 text-[10px] text-gray-400 font-bold uppercase tracking-widest"></th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((order: Order) => {
                  const isPointsPay = order.paymentMethod === 'points';
                  return (
                    <tr key={order._id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                      <td className="p-4 text-xs font-mono text-black font-bold tracking-wider">{order.orderNo}</td>
                      <td className="p-4 text-xs font-bold text-black">
                        {isPointsPay ? (
                          <span className="text-amber-600">⚡{order.totalAmount.toFixed(0)}</span>
                        ) : (
                          `$${order.totalAmount.toFixed(2)}`
                        )}
                      </td>
                      <td className="p-4">
                        <span className={`inline-block px-2 py-1 text-[9px] font-bold uppercase tracking-widest border ${getStatusStyle(order.status)}`}>
                          {order.statusLabel}
                        </span>
                      </td>
                      <td className="p-4 text-xs text-gray-500">{formatDate(order.createdAt)}</td>
                      <td className="p-4 text-right">
                        <button
                          onClick={() => navigate('/orders')}
                          className="text-gray-400 hover:text-black transition-colors"
                        >
                          <Eye size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="p-8 text-center text-gray-400 text-xs uppercase tracking-widest">
              暂无订单数据
            </div>
          )}
        </div>

        {/* Top Products */}
        <div className="bg-white border border-gray-200 overflow-hidden">
          <div className="p-6 border-b border-gray-200 flex justify-between items-center">
            <h3 className="text-sm font-bold text-black uppercase tracking-widest">热销商品</h3>
          </div>
          <div className="p-6 space-y-6">
            {topProducts.map((product) => (
              <div key={product._id} className="flex items-center gap-4">
                <div className="w-16 aspect-[4/5] bg-gray-100 overflow-hidden flex-shrink-0">
                  {(product.imageUrl || product.image) ? (
                    <RetryImage src={product.imageUrl || ''} cloudFileId={product.image} alt={product.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-300 text-xs">N/A</div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs font-bold text-black uppercase tracking-widest truncate mb-1">{product.name}</h4>
                  <p className="text-[10px] text-gray-500 uppercase tracking-widest">{product.category}</p>
                </div>
                <span className="font-bold text-black text-xs">${product.price.toFixed(2)}</span>
              </div>
            ))}
            {topProducts.length === 0 && (
              <p className="text-gray-400 text-xs uppercase tracking-widest text-center">暂无商品数据</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
