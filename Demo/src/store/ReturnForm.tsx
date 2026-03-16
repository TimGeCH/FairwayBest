import { useState } from 'react';
import { ArrowLeft, Upload } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';

export default function ReturnForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const order = location.state?.order;

  const [returnType, setReturnType] = useState('refund');
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');

  const reasons = [
    '七天无理由退换',
    '商品质量问题',
    '商品与描述不符',
    '发错货/漏发',
    '其他原因'
  ];

  return (
    <div className="min-h-[100dvh] bg-gray-50 font-sans flex flex-col max-w-md mx-auto relative shadow-xl">
      <header className="bg-white text-black p-4 sticky top-0 z-20 flex items-center border-b border-gray-200">
        <button onClick={() => navigate(-1)} className="p-2 -ml-2 hover:bg-gray-100 transition-colors">
          <ArrowLeft size={20} strokeWidth={1.5} />
        </button>
        <div className="flex-1 flex justify-center pr-8">
          <h1 className="text-sm font-bold uppercase tracking-widest">申请售后</h1>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Product Info */}
        <div className="bg-white border border-gray-200 p-4 flex gap-4">
          <div className="w-16 h-16 bg-gray-100 flex-shrink-0">
            <img src="https://images.unsplash.com/photo-1595341888016-a392ef81b7de?auto=format&fit=crop&q=80&w=400" alt="Product" className="w-full h-full object-cover" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-black mb-1 line-clamp-2">FootJoy Pro|SL Spikeless Shoes</h3>
            <p className="text-[10px] text-gray-500">42码</p>
          </div>
        </div>

        {/* Service Type */}
        <div className="bg-white border border-gray-200 p-4">
          <h3 className="text-xs font-bold text-black mb-4">售后类型</h3>
          <div className="flex gap-4">
            <button 
              onClick={() => setReturnType('refund')}
              className={`flex-1 py-3 text-xs font-bold uppercase tracking-widest border transition-colors ${returnType === 'refund' ? 'border-black bg-black text-white' : 'border-gray-200 text-gray-500 hover:border-black hover:text-black'}`}
            >
              仅退款
            </button>
            <button 
              onClick={() => setReturnType('return')}
              className={`flex-1 py-3 text-xs font-bold uppercase tracking-widest border transition-colors ${returnType === 'return' ? 'border-black bg-black text-white' : 'border-gray-200 text-gray-500 hover:border-black hover:text-black'}`}
            >
              退货退款
            </button>
            <button 
              onClick={() => setReturnType('exchange')}
              className={`flex-1 py-3 text-xs font-bold uppercase tracking-widest border transition-colors ${returnType === 'exchange' ? 'border-black bg-black text-white' : 'border-gray-200 text-gray-500 hover:border-black hover:text-black'}`}
            >
              换货
            </button>
          </div>
        </div>

        {/* Reason */}
        <div className="bg-white border border-gray-200 p-4">
          <h3 className="text-xs font-bold text-black mb-4">申请原因</h3>
          <select 
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full border border-gray-200 p-3 text-xs focus:outline-none focus:border-black bg-gray-50 mb-4"
          >
            <option value="" disabled>请选择申请原因</option>
            {reasons.map(r => <option key={r} value={r}>{r}</option>)}
          </select>

          <h3 className="text-xs font-bold text-black mb-4">问题描述</h3>
          <textarea 
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="请详细描述您遇到的问题，以便我们更好地为您处理"
            rows={4}
            className="w-full border border-gray-200 p-3 text-xs focus:outline-none focus:border-black transition-colors resize-none bg-gray-50 mb-4"
          />

          <h3 className="text-xs font-bold text-black mb-4">上传凭证 (最多3张)</h3>
          <div className="flex gap-2">
            <button className="w-20 h-20 border border-dashed border-gray-300 flex flex-col items-center justify-center text-gray-400 hover:border-black hover:text-black transition-colors bg-gray-50">
              <Upload size={20} strokeWidth={1.5} className="mb-1" />
              <span className="text-[9px]">上传图片</span>
            </button>
          </div>
        </div>
      </div>

      <div className="p-4 border-t border-gray-200 bg-white">
        <button 
          onClick={() => navigate('/orders', { state: { tab: 'returns' } })}
          className="w-full bg-black text-white py-4 text-xs font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors"
        >
          提交申请
        </button>
      </div>
    </div>
  );
}
