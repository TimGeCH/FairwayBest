import { ArrowLeft, CheckCircle } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';

export default function ConfirmReceipt() {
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
          <h1 className="text-sm font-bold uppercase tracking-widest">确认收货</h1>
        </div>
      </header>

      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
        <CheckCircle size={64} strokeWidth={1} className="text-black mb-6" />
        <h2 className="text-lg font-bold text-black mb-2">确认已收到商品？</h2>
        <p className="text-xs text-gray-500 mb-8 leading-relaxed">
          请确保您已收到商品，并且商品完好无损。<br/>
          确认收货后，订单将变更为已完成状态，货款将打给商家。
        </p>
        
        <div className="w-full space-y-4">
          <button 
            onClick={() => navigate('/orders', { state: { tab: 'pending_review' } })}
            className="w-full bg-black text-white py-4 text-xs font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors"
          >
            确认收货
          </button>
          <button 
            onClick={() => navigate(-1)}
            className="w-full bg-white border border-black text-black py-4 text-xs font-bold uppercase tracking-widest hover:bg-gray-50 transition-colors"
          >
            暂不确认
          </button>
        </div>
      </div>
    </div>
  );
}
