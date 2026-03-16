import { useState, useEffect } from 'react';
import { useCart } from '../context/CartContext';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, ChevronLeft, QrCode } from 'lucide-react';

export default function Checkout() {
  const { cart, totalPrice, clearCart } = useCart();
  const navigate = useNavigate();
  const [isSuccess, setIsSuccess] = useState(false);
  const [currency, setCurrency] = useState<'CNY' | 'AUD'>('CNY');
  const [exchangeRate, setExchangeRate] = useState<number | null>(null);

  useEffect(() => {
    // Fetch real-time exchange rate
    fetch('https://open.er-api.com/v6/latest/CNY')
      .then(res => res.json())
      .then(data => {
        if (data && data.rates && data.rates.AUD) {
          setExchangeRate(data.rates.AUD);
        }
      })
      .catch(err => console.error('Failed to fetch exchange rate:', err));
  }, []);

  const handlePayment = () => {
    setIsSuccess(true);
    setTimeout(() => {
      clearCart();
      navigate('/');
    }, 3000);
  };

  const totalCNY = totalPrice + 15;
  const totalAUD = exchangeRate ? (totalCNY * exchangeRate).toFixed(2) : '...';

  if (isSuccess) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-white max-w-md mx-auto relative shadow-xl px-6 text-center font-sans">
        <div className="w-24 h-24 bg-gray-50 flex items-center justify-center mb-6">
          <CheckCircle size={48} strokeWidth={1} className="text-black" />
        </div>
        <h2 className="text-xl font-bold text-black uppercase tracking-widest mb-4">支付成功</h2>
        <p className="text-xs text-gray-500 uppercase tracking-widest mb-8 leading-relaxed">您的订单已提交，稍后将收到确认邮件。</p>
        <p className="text-[10px] text-black font-bold uppercase tracking-widest">正在返回首页...</p>
      </div>
    );
  }

  return (
    <div className="pb-32 min-h-screen bg-gray-50 flex flex-col font-sans max-w-md mx-auto relative shadow-xl">
      {/* Header */}
      <div className="bg-white px-4 py-4 flex items-center gap-4 border-b border-gray-200 sticky top-0 z-20">
        <button onClick={() => navigate(-1)} className="p-2 -ml-2 hover:bg-gray-100 transition-colors">
          <ChevronLeft size={24} strokeWidth={1.5} className="text-black" />
        </button>
        <h1 className="text-xs font-bold uppercase tracking-widest text-black">结算</h1>
      </div>

      <div className="px-5 py-6 space-y-6 flex-1">
        {/* Shipping Address */}
        <div className="bg-white p-6 border border-gray-200">
          <div className="flex justify-between items-center mb-6 border-b border-gray-100 pb-4">
            <h3 className="text-xs font-bold uppercase tracking-widest text-black">收货地址</h3>
            <button className="text-[10px] font-bold uppercase tracking-widest text-gray-500 hover:text-black hover:underline underline-offset-4">编辑</button>
          </div>
          <div className="text-xs text-gray-600 space-y-2 uppercase tracking-wider leading-relaxed">
            <p className="font-bold text-black text-sm mb-2">张三</p>
            <p>广东省 深圳市 南山区</p>
            <p>高尔夫大道123号 4栋 501室</p>
            <p className="mt-4 text-gray-400">138 0013 8000</p>
          </div>
        </div>

        {/* Order Summary */}
        <div className="bg-white p-6 border border-gray-200">
          <h3 className="text-xs font-bold uppercase tracking-widest text-black mb-6 border-b border-gray-100 pb-4">订单摘要</h3>
          <div className="space-y-6 mb-6">
            {cart.map((item) => (
              <div key={item.id} className="flex justify-between items-start text-sm">
                <div className="flex items-start gap-4 flex-1 min-w-0">
                  <div className="w-16 aspect-[4/5] bg-gray-100 overflow-hidden flex-shrink-0">
                    <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex flex-col min-w-0 pt-1">
                    <span className="text-black font-medium text-xs mb-1 line-clamp-2 leading-snug">{item.name}</span>
                    <span className="text-gray-500 text-[10px] uppercase tracking-widest">数量: {item.quantity}</span>
                  </div>
                </div>
                <span className="font-bold text-black text-xs pt-1 ml-4">¥{(item.price * item.quantity).toFixed(2)}</span>
              </div>
            ))}
          </div>
          
          <div className="border-t border-gray-200 pt-6 space-y-4 text-xs uppercase tracking-widest">
            <div className="flex justify-between text-gray-500">
              <span>小计</span>
              <span className="text-black font-medium">¥{totalPrice.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-gray-500">
              <span>运费</span>
              <span className="text-black font-medium">¥15.00</span>
            </div>
            <div className="flex justify-between font-bold text-sm text-black pt-4 border-t border-gray-200 mt-4">
              <span>总计</span>
              <span>¥{(totalPrice + 15).toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Payment Method */}
        <div className="bg-white p-6 border border-gray-200">
          <div className="flex justify-between items-center mb-6 border-b border-gray-100 pb-4">
            <h3 className="text-xs font-bold uppercase tracking-widest text-black">支付方式</h3>
          </div>
          
          <div className="space-y-4">
            <div 
              className={`flex items-center gap-4 p-4 border cursor-pointer transition-colors ${currency === 'CNY' ? 'border-black bg-gray-50' : 'border-gray-200 bg-white'}`}
              onClick={() => setCurrency('CNY')}
            >
              <div className="w-10 h-6 bg-green-500 text-white text-[9px] font-bold uppercase tracking-widest flex items-center justify-center">WX</div>
              <span className="text-xs font-bold uppercase tracking-widest text-black flex-1">微信支付 (CNY)</span>
              <div className={`w-4 h-4 rounded-full border-[5px] ${currency === 'CNY' ? 'border-black bg-white' : 'border-gray-300 bg-white'}`}></div>
            </div>

            <div 
              className={`flex items-center gap-4 p-4 border cursor-pointer transition-colors ${currency === 'AUD' ? 'border-black bg-gray-50' : 'border-gray-200 bg-white'}`}
              onClick={() => setCurrency('AUD')}
            >
              <div className="w-10 h-6 bg-blue-600 text-white text-[9px] font-bold uppercase tracking-widest flex items-center justify-center">AUD</div>
              <span className="text-xs font-bold uppercase tracking-widest text-black flex-1">澳币结算 (人工处理)</span>
              <div className={`w-4 h-4 rounded-full border-[5px] ${currency === 'AUD' ? 'border-black bg-white' : 'border-gray-300 bg-white'}`}></div>
            </div>
          </div>

          {currency === 'AUD' && (
            <div className="mt-6 p-4 border border-gray-200 bg-gray-50 text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-black mb-2">请添加客服微信进行澳币结算</p>
              <div className="w-32 h-32 bg-white border border-gray-200 mx-auto flex items-center justify-center mb-2">
                <QrCode size={64} strokeWidth={1} className="text-gray-400" />
              </div>
              <p className="text-[10px] text-gray-500 uppercase tracking-widest">实时汇率: 1 CNY = {exchangeRate ? exchangeRate.toFixed(4) : '...'} AUD</p>
              <p className="text-[10px] text-gray-500 uppercase tracking-widest mt-1">需支付: A${totalAUD}</p>
            </div>
          )}
        </div>
      </div>

      {/* Pay Button */}
      <div className="fixed bottom-0 w-full max-w-md bg-white border-t border-gray-200 p-5 pb-safe z-30">
        {currency === 'CNY' ? (
          <button 
            onClick={handlePayment}
            className="w-full bg-black text-white py-4 font-bold text-xs uppercase tracking-widest hover:bg-gray-800 transition-colors flex justify-center items-center gap-2"
          >
            微信支付 ¥{totalCNY.toFixed(2)}
          </button>
        ) : (
          <button 
            onClick={handlePayment}
            className="w-full bg-black text-white py-4 font-bold text-xs uppercase tracking-widest hover:bg-gray-800 transition-colors flex justify-center items-center gap-2"
          >
            我已联系客服 (A${totalAUD})
          </button>
        )}
      </div>
    </div>
  );
}
