import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';

export default function AddressForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const editingAddress = location.state?.address;

  const [formData, setFormData] = useState({
    name: editingAddress?.name || '',
    phone: editingAddress?.phone || '',
    province: editingAddress?.province || '',
    city: editingAddress?.city || '',
    district: editingAddress?.district || '',
    detail: editingAddress?.detail || '',
    isDefault: editingAddress?.isDefault || false,
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSave = () => {
    // In a real app, save to backend or context here
    navigate('/addresses');
  };

  return (
    <div className="min-h-[100dvh] bg-gray-50 font-sans flex flex-col max-w-md mx-auto relative shadow-xl">
      {/* Header */}
      <header className="bg-white text-black p-4 sticky top-0 z-20 flex items-center border-b border-gray-200">
        <button onClick={() => navigate(-1)} className="p-2 -ml-2 hover:bg-gray-100 transition-colors">
          <ArrowLeft size={20} strokeWidth={1.5} />
        </button>
        <div className="flex-1 flex justify-center pr-8">
          <h1 className="text-sm font-bold uppercase tracking-widest">
            {editingAddress ? '编辑收货地址' : '新建收货地址'}
          </h1>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4">
        <div className="bg-white border border-gray-200 p-4 space-y-4">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2">收货人</label>
            <input 
              type="text" 
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="名字" 
              className="w-full border-b border-gray-200 py-2 text-sm focus:outline-none focus:border-black transition-colors"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2">手机号码</label>
            <input 
              type="tel" 
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              placeholder="手机号" 
              className="w-full border-b border-gray-200 py-2 text-sm focus:outline-none focus:border-black transition-colors"
            />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2">省份</label>
              <input 
                type="text" 
                name="province"
                value={formData.province}
                onChange={handleChange}
                placeholder="省份" 
                className="w-full border-b border-gray-200 py-2 text-sm focus:outline-none focus:border-black transition-colors"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2">城市</label>
              <input 
                type="text" 
                name="city"
                value={formData.city}
                onChange={handleChange}
                placeholder="城市" 
                className="w-full border-b border-gray-200 py-2 text-sm focus:outline-none focus:border-black transition-colors"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2">区县</label>
              <input 
                type="text" 
                name="district"
                value={formData.district}
                onChange={handleChange}
                placeholder="区县" 
                className="w-full border-b border-gray-200 py-2 text-sm focus:outline-none focus:border-black transition-colors"
              />
            </div>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2">详细地址</label>
            <textarea 
              name="detail"
              value={formData.detail}
              onChange={handleChange}
              placeholder="小区楼栋/乡村名称" 
              rows={3}
              className="w-full border-b border-gray-200 py-2 text-sm focus:outline-none focus:border-black transition-colors resize-none"
            />
          </div>
          <div className="flex items-center justify-between pt-4">
            <span className="text-sm font-bold text-black">设为默认收货地址</span>
            <label className="relative inline-flex items-center cursor-pointer">
              <input 
                type="checkbox" 
                name="isDefault"
                checked={formData.isDefault}
                onChange={handleChange}
                className="sr-only peer" 
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-black"></div>
            </label>
          </div>
        </div>
      </div>

      {/* Save Button */}
      <div className="p-4 border-t border-gray-200 bg-white">
        <button 
          onClick={handleSave}
          className="w-full bg-black text-white py-4 text-xs font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors"
        >
          保存地址
        </button>
      </div>
    </div>
  );
}
