import { useState } from 'react';
import { ArrowLeft, Star } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';

export default function ReviewForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const order = location.state?.order;
  
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState('');

  return (
    <div className="min-h-[100dvh] bg-gray-50 font-sans flex flex-col max-w-md mx-auto relative shadow-xl">
      <header className="bg-white text-black p-4 sticky top-0 z-20 flex items-center border-b border-gray-200">
        <button onClick={() => navigate(-1)} className="p-2 -ml-2 hover:bg-gray-100 transition-colors">
          <ArrowLeft size={20} strokeWidth={1.5} />
        </button>
        <div className="flex-1 flex justify-center pr-8">
          <h1 className="text-sm font-bold uppercase tracking-widest">评价商品</h1>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div className="bg-white border border-gray-200 p-4">
          <div className="flex items-center gap-4 mb-6 pb-6 border-b border-gray-100">
            <div className="w-16 h-16 bg-gray-100 flex-shrink-0">
              <img src="https://images.unsplash.com/photo-1595341888016-a392ef81b7de?auto=format&fit=crop&q=80&w=400" alt="Product" className="w-full h-full object-cover" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-black mb-1">FootJoy Pro|SL Spikeless Shoes</h3>
              <p className="text-[10px] text-gray-500">42码</p>
            </div>
          </div>

          <div className="mb-6">
            <label className="block text-xs font-bold text-black mb-3">商品评分</label>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button 
                  key={star} 
                  onClick={() => setRating(star)}
                  className="focus:outline-none"
                >
                  <Star 
                    size={28} 
                    strokeWidth={1.5} 
                    className={star <= rating ? "fill-black text-black" : "text-gray-300"} 
                  />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-black mb-3">评价内容</label>
            <textarea 
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="商品满足您的期待吗？说说您的使用心得，分享给想买的他们吧"
              rows={5}
              className="w-full border border-gray-200 p-3 text-xs focus:outline-none focus:border-black transition-colors resize-none bg-gray-50"
            />
          </div>
        </div>
      </div>

      <div className="p-4 border-t border-gray-200 bg-white">
        <button 
          onClick={() => navigate('/orders', { state: { tab: 'all' } })}
          className="w-full bg-black text-white py-4 text-xs font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors"
        >
          提交评价
        </button>
      </div>
    </div>
  );
}
