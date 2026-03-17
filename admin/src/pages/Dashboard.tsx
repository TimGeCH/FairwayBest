import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { DollarSign, ShoppingBag, Users, TrendingUp } from 'lucide-react';
import { fetchStats, fetchProducts, type Product, type StatsData } from '../api';

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<StatsData | null>(null);
  const [topProducts, setTopProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const [statsRes, productsRes] = await Promise.all([
        fetchStats(),
        fetchProducts({ page: 1, pageSize: 4 }),
      ]);
      if (statsRes.success) setStats(statsRes.data);
      if (productsRes.success) setTopProducts(productsRes.data.list);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
    }
  }

  const statCards = [
    { label: '总收入', value: stats ? `¥${stats.totalRevenue.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}` : '—', icon: <DollarSign size={20} strokeWidth={1.5} /> },
    { label: '总订单数', value: stats ? String(stats.orderCount) : '—', icon: <ShoppingBag size={20} strokeWidth={1.5} /> },
    { label: '商品总数', value: stats ? String(stats.productCount) : '—', icon: <Users size={20} strokeWidth={1.5} /> },
    { label: '转化率', value: '—', icon: <TrendingUp size={20} strokeWidth={1.5} /> },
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
        <div className="flex gap-4">
          <select className="bg-white border border-gray-200 text-black py-2 px-4 text-xs uppercase tracking-widest font-bold focus:outline-none focus:border-black transition-colors">
            <option>最近 7 天</option>
            <option>最近 30 天</option>
            <option>今年</option>
          </select>
          <button className="bg-black text-white py-2 px-6 text-xs uppercase tracking-widest font-bold hover:bg-gray-800 transition-colors">
            下载报告
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat, index) => (
          <div key={index} className="bg-white p-6 border border-gray-200 flex items-center gap-4">
            <div className="w-12 h-12 flex items-center justify-center bg-gray-100 text-black">
              {stat.icon}
            </div>
            <div>
              <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest mb-1">{stat.label}</p>
              <h3 className="text-xl font-bold text-black">{stat.value}</h3>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Placeholder for Recent Orders */}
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
          <div className="p-8 text-center text-gray-500 text-xs uppercase tracking-widest">
            订单数据对接中...
          </div>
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
                  {product.imageUrl ? (
                    <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-300 text-xs">N/A</div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs font-bold text-black uppercase tracking-widest truncate mb-1">{product.name}</h4>
                  <p className="text-[10px] text-gray-500 uppercase tracking-widest">{product.category}</p>
                </div>
                <span className="font-bold text-black text-xs">¥{product.price.toFixed(2)}</span>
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
