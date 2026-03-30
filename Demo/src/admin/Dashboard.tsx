import { orders, products } from '../data/mockData';
import { DollarSign, ShoppingBag, Users, TrendingUp } from 'lucide-react';

export default function Dashboard() {
  const stats = [
    { label: '总收入', value: '$12,426.00', icon: <DollarSign size={20} strokeWidth={1.5} />, color: 'text-black', bg: 'bg-gray-100' },
    { label: '总订单数', value: '156', icon: <ShoppingBag size={20} strokeWidth={1.5} />, color: 'text-black', bg: 'bg-gray-100' },
    { label: '总客户数', value: '1,240', icon: <Users size={20} strokeWidth={1.5} />, color: 'text-black', bg: 'bg-gray-100' },
    { label: '转化率', value: '3.2%', icon: <TrendingUp size={20} strokeWidth={1.5} />, color: 'text-black', bg: 'bg-gray-100' },
  ];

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
        {stats.map((stat, index) => (
          <div key={index} className="bg-white p-6 border border-gray-200 flex items-center gap-4">
            <div className={`w-12 h-12 flex items-center justify-center ${stat.bg} ${stat.color}`}>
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
        {/* Recent Orders */}
        <div className="lg:col-span-2 bg-white border border-gray-200 overflow-hidden">
          <div className="p-6 border-b border-gray-200 flex justify-between items-center">
            <h3 className="text-sm font-bold text-black uppercase tracking-widest">最新订单</h3>
            <button className="text-gray-500 text-[10px] font-bold uppercase tracking-widest hover:text-black hover:underline underline-offset-4">查看全部</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 text-gray-500 text-[10px] uppercase tracking-widest border-b border-gray-200">
                  <th className="p-4 font-bold">订单号</th>
                  <th className="p-4 font-bold">客户</th>
                  <th className="p-4 font-bold">日期</th>
                  <th className="p-4 font-bold">总计</th>
                  <th className="p-4 font-bold">状态</th>
                </tr>
              </thead>
              <tbody className="text-xs divide-y divide-gray-200">
                {orders.map((order) => (
                  <tr key={order.id} className="hover:bg-gray-50 transition-colors">
                    <td className="p-4 font-bold text-black">{order.id}</td>
                    <td className="p-4 text-gray-600">{order.customer}</td>
                    <td className="p-4 text-gray-500">{order.date}</td>
                    <td className="p-4 font-bold text-black">${order.total.toFixed(2)}</td>
                    <td className="p-4">
                      <span className={`px-2 py-1 text-[9px] font-bold uppercase tracking-widest border ${
                        order.status === 'Shipped' ? 'border-black text-black' :
                        order.status === 'Processing' ? 'border-gray-400 text-gray-600' :
                        'border-gray-300 text-gray-500'
                      }`}>
                        {order.status === 'Shipped' ? '已发货' : order.status === 'Processing' ? '处理中' : order.status === 'Completed' ? '已完成' : '待处理'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Top Products */}
        <div className="bg-white border border-gray-200 overflow-hidden">
          <div className="p-6 border-b border-gray-200 flex justify-between items-center">
            <h3 className="text-sm font-bold text-black uppercase tracking-widest">热销商品</h3>
          </div>
          <div className="p-6 space-y-6">
            {products.slice(0, 4).map((product) => (
              <div key={product.id} className="flex items-center gap-4">
                <div className="w-16 aspect-[4/5] bg-gray-100 overflow-hidden flex-shrink-0">
                  <img src={product.image} alt={product.name} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs font-bold text-black uppercase tracking-widest truncate mb-1">{product.name}</h4>
                  <p className="text-[10px] text-gray-500 uppercase tracking-widest">{product.category}</p>
                </div>
                <span className="font-bold text-black text-xs">${product.price.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
