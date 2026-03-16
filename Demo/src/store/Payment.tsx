import { ArrowLeft, CreditCard } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';

export default function Payment() {
  const navigate = useNavigate();
  const location = useLocation();
  const order = location.state?.order;

  return (
    <div className="min-h-[100dvh] bg-gray-50 font-sans flex flex-col max-w-md mx-auto relative shadow-xl">
      <header className="bg-white text-black p-4 sticky top-0 z-20 flex items-center border-b border-gray-200">
        <button onClick={() => navigate(-1)} className="p-2 -ml-2 hover:bg-gray-100 transition-colors">
          <ArrowLeft size={20} strokeWidth={1.5} />
        </button>
        <div className="flex-1 flex justify-center pr-8">
          <h1 className="text-sm font-bold uppercase tracking-widest">收银台</h1>
        </div>
      </header>

      <div className="flex-1 flex flex-col items-center p-6">
        <div className="text-center my-8">
          <p className="text-xs text-gray-500 uppercase tracking-widest mb-2">支付剩余时间 14:59</p>
          <h2 className="text-3xl font-bold text-black">¥{order?.total?.toFixed(2) || '499.00'}</h2>
        </div>

        <div className="w-full bg-white border border-gray-200 p-4 mb-6">
          <div className="flex justify-between items-center py-3 border-b border-gray-100 last:border-0">
            <span className="text-xs text-gray-500">订单编号</span>
            <span className="text-xs font-bold">{order?.id || 'ORD-20231015-03'}</span>
          </div>
          <div className="flex justify-between items-center py-3 border-b border-gray-100 last:border-0">
            <span className="text-xs text-gray-500">收款方</span>
            <span className="text-xs font-bold">GolfMiniMall</span>
          </div>
        </div>

        <div className="w-full space-y-4">
          <button 
            onClick={() => navigate('/orders', { state: { tab: 'pending_receipt' } })}
            className="w-full bg-[#07C160] text-white py-4 text-xs font-bold uppercase tracking-widest hover:bg-[#06ad56] transition-colors flex justify-center items-center gap-2"
          >
            <CreditCard size={16} />
            微信支付
          </button>
        </div>
      </div>
    </div>
  );
}
