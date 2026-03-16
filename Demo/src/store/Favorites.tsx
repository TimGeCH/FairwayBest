import { useState } from 'react';
import { ArrowLeft, Heart, ShoppingCart } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { products } from '../data/mockData';
import { useCart } from '../context/CartContext';

export default function Favorites() {
  const navigate = useNavigate();
  const { addToCart } = useCart();
  
  // Mock favorites
  const [favorites, setFavorites] = useState([products[0], products[3], products[5]]);

  const removeFavorite = (id: number) => {
    setFavorites(favorites.filter(p => p.id !== id));
  };

  return (
    <div className="min-h-[100dvh] bg-gray-50 font-sans flex flex-col max-w-md mx-auto relative shadow-xl">
      {/* Header */}
      <header className="bg-white text-black p-4 sticky top-0 z-20 flex items-center border-b border-gray-200">
        <button onClick={() => navigate(-1)} className="p-2 -ml-2 hover:bg-gray-100 transition-colors">
          <ArrowLeft size={20} strokeWidth={1.5} />
        </button>
        <div className="flex-1 flex justify-center pr-8">
          <h1 className="text-sm font-bold uppercase tracking-widest">我的收藏</h1>
        </div>
      </header>

      {/* Favorites List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {favorites.length > 0 ? (
          favorites.map(product => (
            <div key={product.id} className="bg-white border border-gray-200 p-4 flex gap-4 relative group">
              <div 
                className="w-24 aspect-[4/5] bg-gray-100 flex-shrink-0 cursor-pointer"
                onClick={() => navigate(`/product/${product.id}`)}
              >
                <img src={product.image} alt={product.name} className="w-full h-full object-cover" />
              </div>
              
              <div className="flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start">
                    <h4 
                      className="text-xs font-medium text-black line-clamp-2 leading-snug cursor-pointer pr-6"
                      onClick={() => navigate(`/product/${product.id}`)}
                    >
                      {product.name}
                    </h4>
                    <button 
                      onClick={() => removeFavorite(product.id)}
                      className="absolute top-4 right-4 text-gray-400 hover:text-red-500 transition-colors"
                    >
                      <Heart size={16} strokeWidth={2} className="fill-current text-red-500" />
                    </button>
                  </div>
                  <span className="text-[9px] text-gray-500 uppercase tracking-widest mt-1 block">{product.category}</span>
                </div>
                
                <div className="flex justify-between items-end mt-4">
                  <span className="text-sm font-bold text-black">¥{product.price.toFixed(2)}</span>
                  <button 
                    onClick={() => addToCart(product)}
                    className="w-8 h-8 bg-black text-white flex items-center justify-center hover:bg-gray-800 transition-colors"
                  >
                    <ShoppingCart size={14} strokeWidth={2} />
                  </button>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="flex flex-col items-center justify-center py-32 text-gray-400">
            <Heart size={48} strokeWidth={1} className="mb-4 opacity-50" />
            <p className="text-xs uppercase tracking-widest mb-6">暂无收藏商品</p>
            <button 
              onClick={() => navigate('/')}
              className="px-8 py-3 bg-black text-white text-xs font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors"
            >
              去逛逛
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
