import { useState } from 'react';
import { ArrowLeft, Package, Truck, Star, RefreshCcw, Search } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';

export default function OrdersList() {
  const navigate = useNavigate();
  const location = useLocation();
  const initialTab = location.state?.tab || 'all';
  const [activeTab, setActiveTab] = useState(initialTab);

  const tabs = [
    { id: 'all', label: '全部' },
    { id: 'pending_payment', label: '待付款' },
    { id: 'pending_receipt', label: '待收货' },
    { id: 'pending_review', label: '待评价' },
    { id: 'returns', label: '退换/售后' },
  ];

  // Mock orders for the user
  const userOrders = [
    { 
      id: 'ORD-20231025-01', 
      date: '2023-10-25 14:30', 
      status: 'pending_receipt', 
      statusLabel: '卖家已发货',
      total: 4880.00, 
      items: [
        { name: 'TaylorMade Stealth 2 Driver', price: 4500.00, quantity: 1, image: 'https://images.unsplash.com/photo-1592916314725-54d5d3953921?auto=format&fit=crop&q=80&w=400', variant: '9.0° Stiff' },
        { name: 'Titleist Pro V1 Golf Balls', price: 380.00, quantity: 1, image: 'https://justgolfstuff.ca/cdn/shop/articles/pexels-tyler-hendy-54123_1.jpg?v=1690501702&width=1200', variant: '1盒 (12个)' }
      ]
    },
    { 
      id: 'ORD-20231020-02', 
      date: '2023-10-20 09:15', 
      status: 'pending_review', 
      statusLabel: '交易成功',
      total: 1280.00, 
      items: [
        { name: 'FootJoy Pro|SL Spikeless Shoes', price: 1280.00, quantity: 1, image: 'https://images.unsplash.com/photo-1595341888016-a392ef81b7de?auto=format&fit=crop&q=80&w=400', variant: '42码' }
      ]
    },
    { 
      id: 'ORD-20231015-03', 
      date: '2023-10-15 18:45', 
      status: 'pending_payment', 
      statusLabel: '等待买家付款',
      total: 499.00, 
      items: [
        { name: 'Nike Dri-FIT Polo Shirt', price: 499.00, quantity: 1, image: 'https://images.unsplash.com/photo-1581655353564-df123a1eb820?auto=format&fit=crop&q=80&w=400', variant: 'L码 黑色' }
      ]
    }
  ];

  const filteredOrders = activeTab === 'all' 
    ? userOrders 
    : userOrders.filter(order => order.status === activeTab);

  return (
    <div className="min-h-[100dvh] bg-gray-50 font-sans flex flex-col max-w-md mx-auto relative shadow-xl">
      {/* Header */}
      <header className="bg-white text-black p-4 sticky top-0 z-20 flex items-center border-b border-gray-200">
        <button onClick={() => navigate(-1)} className="p-2 -ml-2 hover:bg-gray-100 transition-colors">
          <ArrowLeft size={20} strokeWidth={1.5} />
        </button>
        <div className="flex-1 flex justify-center pr-8">
          <h1 className="text-sm font-bold uppercase tracking-widest">我的订单</h1>
        </div>
      </header>

      {/* Search Bar */}
      <div className="bg-white px-4 py-3 border-b border-gray-100">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} strokeWidth={1.5} />
          <input 
            type="text" 
            placeholder="搜索订单编号、商品名称" 
            className="w-full bg-gray-50 pl-10 pr-4 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-black transition-shadow border border-gray-200"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white flex overflow-x-auto hide-scrollbar border-b border-gray-200 sticky top-[60px] z-10">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 min-w-[72px] py-3 text-[11px] uppercase tracking-widest font-bold text-center relative whitespace-nowrap px-2 transition-colors ${
              activeTab === tab.id ? 'text-black' : 'text-gray-500'
            }`}
          >
            {tab.label}
            {activeTab === tab.id && (
              <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-6 h-0.5 bg-black" />
            )}
          </button>
        ))}
      </div>

      {/* Orders List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {filteredOrders.length > 0 ? (
          filteredOrders.map(order => (
            <div key={order.id} className="bg-white border border-gray-200 p-4">
              <div className="flex justify-between items-center mb-4 pb-3 border-b border-gray-100">
                <span className="text-[10px] text-gray-500 uppercase tracking-widest">{order.date}</span>
                <span className={`text-[10px] font-bold uppercase tracking-widest ${order.status === 'pending_payment' ? 'text-red-600' : 'text-black'}`}>
                  {order.statusLabel}
                </span>
              </div>
              
              <div className="space-y-4 mb-4">
                {order.items.map((item, idx) => (
                  <div key={idx} className="flex gap-3">
                    <div className="w-20 h-20 bg-gray-100 flex-shrink-0">
                      <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 flex flex-col justify-between">
                      <div>
                        <h4 className="text-xs font-medium text-black line-clamp-2 leading-snug">{item.name}</h4>
                        {item.variant && (
                          <p className="text-[10px] text-gray-500 mt-1">{item.variant}</p>
                        )}
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-bold text-black">¥{item.price.toFixed(2)}</span>
                        <span className="text-[10px] text-gray-500">x{item.quantity}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="flex justify-end items-center mb-4 text-xs">
                <span className="text-gray-500 mr-2">共 {order.items.reduce((acc, curr) => acc + curr.quantity, 0)} 件商品</span>
                <span className="font-bold">实付款: ¥{order.total.toFixed(2)}</span>
              </div>
              
              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                {order.status === 'pending_payment' && (
                  <>
                    <button 
                      onClick={() => navigate('/cancel-order', { state: { order } })}
                      className="px-4 py-2 border border-gray-300 text-black text-[10px] font-bold uppercase tracking-widest hover:bg-gray-50 transition-colors"
                    >
                      取消订单
                    </button>
                    <button 
                      onClick={() => navigate('/payment', { state: { order } })}
                      className="px-4 py-2 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors"
                    >
                      立即付款
                    </button>
                  </>
                )}
                {order.status === 'pending_receipt' && (
                  <>
                    <button 
                      onClick={() => navigate('/logistics', { state: { order } })}
                      className="px-4 py-2 border border-gray-300 text-black text-[10px] font-bold uppercase tracking-widest hover:bg-gray-50 transition-colors"
                    >
                      查看物流
                    </button>
                    <button 
                      onClick={() => navigate('/confirm-receipt', { state: { order } })}
                      className="px-4 py-2 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors"
                    >
                      确认收货
                    </button>
                  </>
                )}
                {order.status === 'pending_review' && (
                  <>
                    <button 
                      onClick={() => navigate('/return-form', { state: { order } })}
                      className="px-4 py-2 border border-gray-300 text-black text-[10px] font-bold uppercase tracking-widest hover:bg-gray-50 transition-colors"
                    >
                      申请售后
                    </button>
                    <button 
                      onClick={() => navigate('/review-form', { state: { order } })}
                      className="px-4 py-2 border border-black text-black text-[10px] font-bold uppercase tracking-widest hover:bg-gray-50 transition-colors"
                    >
                      评价商品
                    </button>
                  </>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-gray-400">
            <Package size={48} strokeWidth={1} className="mb-4 opacity-50" />
            <p className="text-xs uppercase tracking-widest">暂无相关订单</p>
          </div>
        )}
      </div>
    </div>
  );
}
