import { useState, useEffect } from 'react';
import { products, categories, specialCategories } from '../data/mockData';
import { useCart } from '../context/CartContext';
import { Plus } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';

export default function Category() {
  const location = useLocation();
  const allCategories = [...specialCategories, ...categories];
  const [activeCategory, setActiveCategory] = useState(allCategories[0].name);
  const { addToCart } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    if (location.state && location.state.category) {
      setActiveCategory(location.state.category);
    }
  }, [location.state]);

  const filteredProducts = products.filter(p => {
    if (activeCategory === '新品上市') return p.isNew;
    if (activeCategory === '热门推荐') return p.isHot;
    if (activeCategory === '精选商品') return p.isFeatured;
    return p.category === activeCategory;
  });

  return (
    <div className="flex h-full bg-white pb-20 font-sans">
      {/* Sidebar */}
      <div className="w-28 bg-gray-50 h-full overflow-y-auto border-r border-gray-200">
        {allCategories.map(cat => (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.name)}
            className={`w-full py-5 px-3 text-[11px] text-left uppercase tracking-widest transition-colors relative ${
              activeCategory === cat.name 
                ? 'bg-white text-black font-bold' 
                : 'text-gray-500 hover:bg-gray-100'
            }`}
          >
            {activeCategory === cat.name && (
              <div className="absolute left-0 top-0 bottom-0 w-1 bg-black" />
            )}
            {cat.name}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 p-5 overflow-y-auto">
        <h2 className="text-xl font-bold uppercase tracking-widest text-black mb-6">{activeCategory}</h2>
        <div className="grid grid-cols-2 gap-4">
          {filteredProducts.map((product) => (
            <div 
              key={product.id} 
              className="flex flex-col cursor-pointer group"
              onClick={() => navigate(`/product/${product.id}`)}
            >
              <div className="aspect-[4/5] bg-gray-100 relative mb-3 overflow-hidden">
                <img 
                  src={product.image} 
                  alt={product.name} 
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                {product.isNew && (
                  <span className="absolute top-2 left-2 bg-black text-white text-[9px] uppercase tracking-widest font-bold px-2 py-1">新品</span>
                )}
                {product.isHot && !product.isNew && (
                  <span className="absolute top-2 left-2 bg-white text-black text-[9px] uppercase tracking-widest font-bold px-2 py-1">热卖</span>
                )}
              </div>
              <div className="flex flex-col flex-1">
                <h4 className="text-xs font-medium text-black line-clamp-2 leading-snug mb-2 flex-1">{product.name}</h4>
                <div className="flex justify-between items-center mt-auto">
                  <span className="text-black font-semibold text-sm">${product.price.toFixed(2)}</span>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      addToCart(product);
                    }}
                    className="w-7 h-7 bg-black text-white flex items-center justify-center hover:bg-gray-800 transition-colors"
                  >
                    <Plus size={14} strokeWidth={2} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
        {filteredProducts.length === 0 && (
          <div className="text-center text-gray-400 mt-12 text-xs uppercase tracking-widest">
            未找到商品
          </div>
        )}
      </div>
    </div>
  );
}
