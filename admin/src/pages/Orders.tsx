import { useState } from 'react';
import { Search, Eye, Filter } from 'lucide-react';

const mockOrders = [
  { id: 'ORD-001', customer: 'Zhang San', date: '2023-10-25', total: 4880.00, status: 'Shipped' },
  { id: 'ORD-002', customer: 'Li Si', date: '2023-10-26', total: 1280.00, status: 'Processing' },
  { id: 'ORD-003', customer: 'Wang Wu', date: '2023-10-27', total: 380.00, status: 'Pending' },
];

const statusMap: Record<string, string> = {
  Shipped: '已发货',
  Processing: '处理中',
  Completed: '已完成',
  Pending: '待处理',
};

function getStatusStyle(status: string): string {
  switch (status) {
    case 'Shipped': return 'border-black text-black';
    case 'Processing': return 'border-gray-400 text-gray-600';
    default: return 'border-gray-300 text-gray-500';
  }
}

export default function Orders() {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredOrders = mockOrders.filter(o =>
    o.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
    o.customer.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  return (
    <div className="space-y-8 font-sans">
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-bold text-black uppercase tracking-widest">订单管理</h1>
        <button className="bg-white border border-gray-200 text-black py-2 px-6 text-xs uppercase tracking-widest font-bold hover:bg-gray-50 transition-colors flex items-center gap-2">
          <Filter size={16} strokeWidth={1.5} />
          筛选订单
        </button>
      </div>

      <div className="bg-white border border-gray-200 overflow-hidden">
        <div className="p-6 border-b border-gray-200 flex justify-between items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={16} strokeWidth={1.5} />
            <input
              type="text"
              placeholder="搜索订单或客户..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-3 border border-gray-200 text-xs uppercase tracking-widest focus:outline-none focus:border-black transition-colors placeholder-gray-400"
            />
          </div>
          <div className="flex gap-4">
            <select className="bg-white border border-gray-200 text-black py-3 px-4 text-xs uppercase tracking-widest font-bold focus:outline-none focus:border-black transition-colors">
              <option value="">所有状态</option>
              <option value="Pending">待处理</option>
              <option value="Processing">处理中</option>
              <option value="Shipped">已发货</option>
              <option value="Completed">已完成</option>
            </select>
          </div>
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
                <th className="p-4 font-bold text-right">操作</th>
              </tr>
            </thead>
            <tbody className="text-xs divide-y divide-gray-200">
              {filteredOrders.map(order => (
                <tr key={order.id} className="hover:bg-gray-50 transition-colors">
                  <td className="p-4 font-bold text-black">{order.id}</td>
                  <td className="p-4 text-gray-600">{order.customer}</td>
                  <td className="p-4 text-gray-500">{order.date}</td>
                  <td className="p-4 font-bold text-black">¥{order.total.toFixed(2)}</td>
                  <td className="p-4">
                    <select
                      className={`px-2 py-1 text-[9px] font-bold uppercase tracking-widest border focus:outline-none focus:border-black cursor-pointer appearance-none bg-white ${getStatusStyle(order.status)}`}
                      defaultValue={order.status}
                    >
                      <option value="Pending">待处理</option>
                      <option value="Processing">处理中</option>
                      <option value="Shipped">已发货</option>
                      <option value="Completed">已完成</option>
                    </select>
                  </td>
                  <td className="p-4 text-right">
                    <button className="p-2 text-gray-500 hover:text-black transition-colors inline-flex items-center gap-2">
                      <Eye size={16} strokeWidth={1.5} />
                      <span className="text-[10px] font-bold uppercase tracking-widest">查看</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredOrders.length === 0 && (
            <div className="p-8 text-center text-gray-500 text-xs uppercase tracking-widest">
              未找到订单。
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
