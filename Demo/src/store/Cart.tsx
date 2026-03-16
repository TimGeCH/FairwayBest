import { useCart } from '../context/CartContext';
import { Minus, Plus, Trash2, ShoppingBag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function Cart() {
  const { cart, updateQuantity, removeFromCart, totalPrice, totalItems } = useCart();
  const navigate = useNavigate();

  if (cart.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full pt-32 text-gray-500 bg-white">
        <div className="w-24 h-24 bg-gray-50 flex items-center justify-center mb-6">
          <ShoppingBag size={48} strokeWidth={1} className="text-gray-300" />
        </div>
        <p className="text-sm font-bold uppercase tracking-widest text-black mb-2">您的购物车为空</p>
        <p className="text-xs text-gray-400 mb-8 uppercase tracking-widest">添加商品开始购物</p>
        <button 
          onClick={() => navigate('/')}
          className="bg-black text-white px-8 py-3 font-bold text-xs uppercase tracking-widest hover:bg-gray-800 transition-colors"
        >
          去购物
        </button>
      </div>
    );
  }

  return (
    <div className="pb-40 min-h-full bg-white flex flex-col">
      <div className="px-5 py-8">
        <h2 className="text-xl font-bold text-black uppercase tracking-widest mb-8 border-b border-gray-200 pb-4">购物车 ({totalItems})</h2>
        
        <div className="space-y-6">
          {cart.map((item) => (
            <div key={item.cartItemId} className="bg-white flex gap-4 items-start border-b border-gray-100 pb-6">
              <div className="w-24 aspect-[4/5] bg-gray-100 overflow-hidden flex-shrink-0 cursor-pointer" onClick={() => navigate(`/product/${item.id}`)}>
                <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
              </div>
              
              <div className="flex-1 min-w-0 flex flex-col h-full justify-between">
                <div>
                  <div className="flex justify-between items-start">
                    <h3 className="text-sm font-medium text-black mb-1 line-clamp-2 leading-snug pr-4 cursor-pointer hover:underline" onClick={() => navigate(`/product/${item.id}`)}>{item.name}</h3>
                    <button 
                      onClick={() => removeFromCart(item.cartItemId)}
                      className="p-1 text-gray-400 hover:text-black transition-colors"
                    >
                      <Trash2 size={16} strokeWidth={1.5} />
                    </button>
                  </div>
                  <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-1">{item.category}</p>
                  {item.variant && (
                    <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-3">规格: {item.variant.name}</p>
                  )}
                </div>
                
                <div className="flex justify-between items-end mt-4">
                  <span className="text-black font-bold text-sm">¥{item.price.toFixed(2)}</span>
                  
                  <div className="flex items-center border border-gray-200">
                    <button 
                      onClick={() => updateQuantity(item.cartItemId, item.quantity - 1)}
                      className="w-8 h-8 flex items-center justify-center text-gray-500 hover:bg-gray-50 transition-colors"
                    >
                      <Minus size={14} strokeWidth={1.5} />
                    </button>
                    <span className="text-xs font-medium w-8 text-center">{item.quantity}</span>
                    <button 
                      onClick={() => updateQuantity(item.cartItemId, item.quantity + 1)}
                      className="w-8 h-8 flex items-center justify-center text-gray-500 hover:bg-gray-50 transition-colors"
                    >
                      <Plus size={14} strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Checkout Bar */}
      <div className="fixed bottom-[60px] w-full max-w-md bg-white border-t border-gray-200 p-5 z-20">
        <div className="flex justify-between items-center mb-5">
          <span className="text-xs font-bold uppercase tracking-widest text-gray-500">小计</span>
          <span className="text-xl font-bold text-black tracking-wide">¥{totalPrice.toFixed(2)}</span>
        </div>
        <button 
          onClick={() => navigate('/checkout')}
          className="w-full bg-black text-white py-4 font-bold text-xs uppercase tracking-widest hover:bg-gray-800 transition-colors flex justify-center items-center gap-2"
        >
          去结算
        </button>
      </div>
    </div>
  );
}
