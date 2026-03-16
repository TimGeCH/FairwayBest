import { Settings, Heart, MapPin, CreditCard, HelpCircle, ChevronRight, LogOut, Package, Truck, Star, RefreshCcw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function Profile() {
  const navigate = useNavigate();

  const menuItems = [
    { icon: <Heart size={18} strokeWidth={1.5} />, label: '我的收藏', path: '/favorites' },
    { icon: <MapPin size={18} strokeWidth={1.5} />, label: '收货地址', path: '/addresses' },
    { icon: <CreditCard size={18} strokeWidth={1.5} />, label: '支付方式', path: '#' },
    { icon: <HelpCircle size={18} strokeWidth={1.5} />, label: '帮助与客服', path: '/help' },
    { icon: <Settings size={18} strokeWidth={1.5} />, label: '设置', path: '#' },
  ];

  return (
    <div className="pb-32 bg-white min-h-full font-sans">
      {/* Header Profile Info */}
      <div className="bg-black text-white px-6 py-12 relative">
        <div className="flex flex-col items-center gap-4">
          <div className="w-20 h-20 bg-white text-black rounded-full flex items-center justify-center">
            <span className="text-3xl font-bold uppercase tracking-widest">ZS</span>
          </div>
          <div className="text-center">
            <h2 className="text-xl font-bold uppercase tracking-widest mb-1">张三</h2>
            <p className="text-gray-400 text-xs uppercase tracking-widest">138****8000</p>
          </div>
        </div>
      </div>

      {/* Order Status Cards */}
      <div className="px-5 py-8 border-b border-gray-200">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-sm font-bold uppercase tracking-widest text-black">我的订单</h3>
          <span 
            className="text-[10px] text-gray-500 uppercase tracking-widest cursor-pointer hover:text-black hover:underline underline-offset-4"
            onClick={() => navigate('/orders', { state: { tab: 'all' } })}
          >
            查看全部
          </span>
        </div>
        <div className="flex justify-between items-start">
          <div 
            className="flex flex-col items-center gap-3 cursor-pointer group"
            onClick={() => navigate('/orders', { state: { tab: 'pending_payment' } })}
          >
            <div className="text-black group-hover:text-gray-500 transition-colors">
              <Package size={24} strokeWidth={1.5} />
            </div>
            <span className="text-[9px] text-black uppercase tracking-widest font-semibold text-center">待付款</span>
          </div>
          <div 
            className="flex flex-col items-center gap-3 cursor-pointer group relative"
            onClick={() => navigate('/orders', { state: { tab: 'pending_receipt' } })}
          >
            <div className="text-black group-hover:text-gray-500 transition-colors">
              <Truck size={24} strokeWidth={1.5} />
            </div>
            <span className="absolute -top-1.5 -right-2 w-4 h-4 bg-black text-white text-[9px] font-bold flex items-center justify-center rounded-full">1</span>
            <span className="text-[9px] text-black uppercase tracking-widest font-semibold text-center">待收货</span>
          </div>
          <div 
            className="flex flex-col items-center gap-3 cursor-pointer group"
            onClick={() => navigate('/orders', { state: { tab: 'pending_review' } })}
          >
            <div className="text-black group-hover:text-gray-500 transition-colors">
              <Star size={24} strokeWidth={1.5} />
            </div>
            <span className="text-[9px] text-black uppercase tracking-widest font-semibold text-center">待评价</span>
          </div>
          <div 
            className="flex flex-col items-center gap-3 cursor-pointer group"
            onClick={() => navigate('/orders', { state: { tab: 'returns' } })}
          >
            <div className="text-black group-hover:text-gray-500 transition-colors">
              <RefreshCcw size={24} strokeWidth={1.5} />
            </div>
            <span className="text-[9px] text-black uppercase tracking-widest font-semibold text-center">退换/售后</span>
          </div>
        </div>
      </div>

      {/* Menu Items */}
      <div className="px-5 py-4">
        <div className="flex flex-col">
          {menuItems.map((item, index) => (
            <button 
              key={index} 
              onClick={() => item.path !== '#' && navigate(item.path)}
              className="w-full flex items-center justify-between py-5 border-b border-gray-100 hover:bg-gray-50 transition-colors group"
            >
              <div className="flex items-center gap-4">
                <div className="text-black group-hover:text-gray-600 transition-colors">
                  {item.icon}
                </div>
                <span className="text-xs font-bold uppercase tracking-widest text-black">{item.label}</span>
              </div>
              <ChevronRight size={16} strokeWidth={1.5} className="text-gray-400 group-hover:text-black transition-colors" />
            </button>
          ))}
        </div>

        {/* Admin Switcher (For Demo Purposes) */}
        <button 
          onClick={() => navigate('/admin')}
          className="w-full mt-8 bg-black text-white py-4 font-bold text-xs uppercase tracking-widest hover:bg-gray-800 transition-colors flex justify-center items-center gap-3"
        >
          <Settings size={16} strokeWidth={1.5} />
          管理后台
        </button>

        <button className="w-full mt-4 bg-white border border-black text-black py-4 font-bold text-xs uppercase tracking-widest hover:bg-gray-50 transition-colors flex justify-center items-center gap-3">
          <LogOut size={16} strokeWidth={1.5} />
          退出登录
        </button>
      </div>
    </div>
  );
}
