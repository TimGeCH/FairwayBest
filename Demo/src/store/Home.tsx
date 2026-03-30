import { useState, useEffect } from 'react';
import { products, announcements } from '../data/mockData';
import { useCart } from '../context/CartContext';
import { Plus, ChevronRight, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function Home() {
  const { addToCart } = useCart();
  const navigate = useNavigate();
  
  const carouselProducts = products.filter(p => p.inCarousel);
  const newProducts = products.filter(p => p.isNew);
  const hotProducts = products.filter(p => p.isHot);
  const featuredProducts = products.filter(p => p.isFeatured);

  const [currentAnnouncement, setCurrentAnnouncement] = useState(0);
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentAnnouncement((prev) => (prev + 1) % announcements.length);
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (carouselProducts.length === 0) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % carouselProducts.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [carouselProducts.length]);

  const ProductGrid = ({ items, title }: { items: typeof products, title: string }) => (
    <div className="px-4 py-8 border-t border-gray-100">
      <div className="flex justify-between items-end mb-6">
        <h3 className="text-lg font-bold uppercase tracking-widest text-black">{title}</h3>
        <span 
          className="text-[10px] text-black font-bold uppercase tracking-widest cursor-pointer flex items-center hover:underline underline-offset-4" 
          onClick={() => navigate('/category', { state: { category: title } })}
        >
          查看全部 <ChevronRight size={14} className="ml-1" />
        </span>
      </div>
      
      <div className="flex overflow-x-auto gap-4 pb-4 hide-scrollbar snap-x">
        {items.map((product) => (
          <div 
            key={product.id} 
            className="w-[calc(50%-8px)] flex-shrink-0 snap-start flex flex-col cursor-pointer group"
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
              <span className="text-[9px] text-gray-500 uppercase tracking-widest font-semibold mb-1">{product.category}</span>
              <h4 className="text-sm font-medium text-black line-clamp-2 leading-snug mb-2 flex-1">{product.name}</h4>
              <div className="flex justify-between items-center mt-auto">
                <span className="text-black font-semibold text-sm">${product.price.toFixed(2)}</span>
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    addToCart(product);
                  }}
                  className="w-8 h-8 bg-black text-white flex items-center justify-center hover:bg-gray-800 transition-colors"
                >
                  <Plus size={16} strokeWidth={2} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="pb-24 bg-white">
      {/* Announcement Bar */}
      <div className="bg-black py-2 px-4 text-white text-[10px] uppercase tracking-widest text-center relative h-8 overflow-hidden">
        {announcements.map((announcement, index) => (
          <div 
            key={index}
            className={`absolute top-0 left-0 w-full h-full flex items-center justify-center transition-transform duration-500 ease-in-out ${
              index === currentAnnouncement ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0'
            }`}
          >
            <p className="truncate font-medium">{announcement}</p>
          </div>
        ))}
      </div>

      {/* Product Carousel */}
      <div className="relative h-[400px] bg-gray-100 overflow-hidden">
        <div 
          className="flex h-full transition-transform duration-700 ease-in-out"
          style={{ transform: `translateX(-${currentSlide * 100}%)` }}
        >
          {carouselProducts.map((product) => (
            <div 
              key={product.id} 
              className="w-full h-full flex-shrink-0 relative cursor-pointer"
              onClick={() => navigate(`/product/${product.id}`)}
            >
              <img 
                src={product.image} 
                alt={product.name} 
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-black/20 flex flex-col justify-end p-6 text-white pb-16">
                <span className="bg-white text-black text-[10px] uppercase tracking-widest font-bold px-3 py-1 w-max mb-3">精选</span>
                <h2 className="text-3xl font-bold mb-2 line-clamp-2 leading-tight tracking-wide">{product.name}</h2>
                <p className="text-lg font-medium">${product.price.toFixed(2)}</p>
              </div>
            </div>
          ))}
        </div>
        
        {/* Carousel Indicators */}
        <div className="absolute bottom-6 w-full flex justify-center gap-2 z-10">
          {carouselProducts.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setCurrentSlide(idx)}
              className={`h-1 transition-all ${
                currentSlide === idx ? 'w-8 bg-white' : 'w-4 bg-white/50'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Full Width Search Bar */}
      <div className="px-4 py-6 bg-white">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} strokeWidth={1.5} />
          <input 
            type="text" 
            placeholder="搜索装备、服饰..." 
            className="w-full bg-gray-50 pl-12 pr-4 py-3 text-xs uppercase tracking-widest focus:outline-none focus:ring-1 focus:ring-black transition-shadow border border-gray-200"
          />
        </div>
      </div>

      {/* Product Sections */}
      <ProductGrid items={newProducts} title="新品上市" />
      <ProductGrid items={hotProducts} title="热门推荐" />
      <ProductGrid items={featuredProducts} title="精选商品" />
    </div>
  );
}
