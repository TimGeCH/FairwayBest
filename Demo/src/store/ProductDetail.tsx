import { useParams, useNavigate } from 'react-router-dom';
import { products } from '../data/mockData';
import { useCart } from '../context/CartContext';
import { ChevronLeft, ShoppingCart, Heart, Share2 } from 'lucide-react';
import { useState } from 'react';

export default function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { addToCart, totalItems } = useCart();
  const [isAdded, setIsAdded] = useState(false);

  const product = products.find(p => p.id === Number(id));
  const [selectedVariant, setSelectedVariant] = useState(product?.variants?.[0] || null);

  if (!product) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-white max-w-md mx-auto relative shadow-xl">
        <p className="text-gray-500 mb-4 uppercase tracking-widest text-sm">未找到商品</p>
        <button onClick={() => navigate('/')} className="px-6 py-3 bg-black text-white uppercase tracking-widest text-xs font-bold">返回首页</button>
      </div>
    );
  }

  const handleAddToCart = () => {
    addToCart({ ...product, variant: selectedVariant });
    setIsAdded(true);
    setTimeout(() => setIsAdded(false), 2000);
  };

  const handleBuyNow = () => {
    addToCart({ ...product, variant: selectedVariant });
    navigate('/checkout');
  };

  return (
    <div className="flex justify-center min-h-screen bg-gray-50">
      <div className="w-full max-w-md bg-white min-h-screen relative shadow-xl flex flex-col pb-24 font-sans">
        {/* Header */}
        <div className="sticky top-0 w-full z-20 flex justify-between items-center p-4 bg-white border-b border-gray-200">
          <button onClick={() => navigate(-1)} className="p-2 hover:bg-gray-100 transition-colors">
            <ChevronLeft size={24} strokeWidth={1.5} />
          </button>
          <span className="text-xs font-bold uppercase tracking-widest">商品详情</span>
          <div className="flex gap-2">
            <button className="p-2 hover:bg-gray-100 transition-colors">
              <Share2 size={20} strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Image */}
        <div className="w-full aspect-[4/5] bg-gray-100 relative">
          <img src={product.image} alt={product.name} className="w-full h-full object-cover" />
          {product.isNew && (
            <span className="absolute top-4 left-4 bg-black text-white text-[10px] uppercase tracking-widest font-bold px-3 py-1.5">新品</span>
          )}
        </div>

        {/* Info */}
        <div className="bg-white p-6 border-b border-gray-200">
          <div className="flex justify-between items-start mb-4">
            <span className="text-[10px] text-gray-500 uppercase tracking-widest font-semibold">{product.category}</span>
            <button className="text-gray-400 hover:text-black transition-colors">
              <Heart size={22} strokeWidth={1.5} />
            </button>
          </div>
          <h1 className="text-2xl font-bold text-black leading-tight mb-4 tracking-wide">{product.name}</h1>
          <div className="flex items-center justify-between mb-6">
            <span className="text-black font-bold text-xl">¥{selectedVariant ? selectedVariant.price.toFixed(2) : product.price.toFixed(2)}</span>
          </div>

          {product.variants && product.variants.length > 0 && (
            <div className="mb-6">
              <h3 className="text-xs font-bold text-black uppercase tracking-widest mb-3">规格</h3>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v, idx) => (
                  <button
                    key={idx}
                    onClick={() => setSelectedVariant(v)}
                    className={`px-4 py-2 text-xs font-bold uppercase tracking-widest border transition-colors ${
                      selectedVariant?.name === v.name
                        ? 'border-black bg-black text-white'
                        : 'border-gray-200 bg-white text-black hover:border-black'
                    }`}
                  >
                    {v.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center gap-3 text-[10px] text-gray-500 uppercase tracking-widest font-semibold">
            <span className="border border-gray-200 px-3 py-1.5">已售 100+</span>
            <span className="border border-gray-200 px-3 py-1.5">免运费</span>
          </div>
        </div>

        {/* Details */}
        <div className="bg-white p-6 flex-1">
          <h3 className="text-sm font-bold text-black uppercase tracking-widest mb-4">商品描述</h3>
          <p className="text-gray-600 text-sm leading-relaxed mb-8">{product.description}</p>
          <div className="space-y-4">
            <img src={product.image} alt="detail 1" className="w-full bg-gray-100" />
          </div>
        </div>

        {/* Bottom Action Bar */}
        <div className="fixed bottom-0 w-full max-w-md bg-white border-t border-gray-200 p-4 pb-safe z-30 flex items-center gap-4">
          <button onClick={() => navigate('/cart')} className="flex flex-col items-center justify-center w-12 text-black relative">
            <ShoppingCart size={24} strokeWidth={1.5} />
            {totalItems > 0 && (
              <span className="absolute -top-1.5 -right-1 bg-black text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full min-w-[16px] text-center">
                {totalItems}
              </span>
            )}
          </button>
          <div className="flex-1 flex gap-3">
            <button 
              onClick={handleAddToCart}
              className="flex-1 bg-white border border-black text-black py-3.5 font-bold text-[11px] uppercase tracking-widest transition-colors hover:bg-gray-50"
            >
              {isAdded ? '已添加' : '加入购物车'}
            </button>
            <button 
              onClick={handleBuyNow}
              className="flex-1 bg-black border border-black text-white py-3.5 font-bold text-[11px] uppercase tracking-widest transition-colors hover:bg-gray-800"
            >
              立即购买
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
