import { useState } from 'react';
import { ArrowLeft, MapPin, Plus, Edit2, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function Addresses() {
  const navigate = useNavigate();
  
  // Mock addresses
  const [addresses, setAddresses] = useState([
    {
      id: 1,
      name: '张三',
      phone: '13800138000',
      province: '广东省',
      city: '深圳市',
      district: '南山区',
      detail: '粤海街道科技园高新南四道18号创维半导体设计大厦',
      isDefault: true
    },
    {
      id: 2,
      name: '张三',
      phone: '13800138000',
      province: '北京市',
      city: '北京市',
      district: '朝阳区',
      detail: '建国路87号北京SKP购物中心',
      isDefault: false
    }
  ]);

  const removeAddress = (id: number) => {
    setAddresses(addresses.filter(a => a.id !== id));
  };

  const setDefault = (id: number) => {
    setAddresses(addresses.map(a => ({ ...a, isDefault: a.id === id })));
  };

  return (
    <div className="min-h-[100dvh] bg-gray-50 font-sans flex flex-col max-w-md mx-auto relative shadow-xl pb-24">
      {/* Header */}
      <header className="bg-white text-black p-4 sticky top-0 z-20 flex items-center border-b border-gray-200">
        <button onClick={() => navigate(-1)} className="p-2 -ml-2 hover:bg-gray-100 transition-colors">
          <ArrowLeft size={20} strokeWidth={1.5} />
        </button>
        <div className="flex-1 flex justify-center pr-8">
          <h1 className="text-sm font-bold uppercase tracking-widest">收货地址</h1>
        </div>
      </header>

      {/* Address List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {addresses.length > 0 ? (
          addresses.map(address => (
            <div key={address.id} className="bg-white border border-gray-200 p-5 relative group">
              <div className="flex justify-between items-start mb-3">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold text-black">{address.name}</span>
                  <span className="text-xs text-gray-500">{address.phone}</span>
                </div>
                {address.isDefault && (
                  <span className="bg-black text-white text-[9px] px-2 py-1 font-bold uppercase tracking-widest">默认</span>
                )}
              </div>
              
              <p className="text-xs text-gray-600 leading-relaxed mb-4">
                {address.province} {address.city} {address.district} {address.detail}
              </p>
              
              <div className="flex justify-between items-center pt-4 border-t border-gray-100">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input 
                    type="radio" 
                    name="defaultAddress" 
                    checked={address.isDefault}
                    onChange={() => setDefault(address.id)}
                    className="w-4 h-4 accent-black"
                  />
                  <span className="text-[10px] text-gray-500 uppercase tracking-widest">设为默认</span>
                </label>
                
                <div className="flex gap-4">
                  <button 
                    onClick={() => navigate('/address-form', { state: { address } })}
                    className="text-gray-400 hover:text-black transition-colors flex items-center gap-1"
                  >
                    <Edit2 size={14} strokeWidth={1.5} />
                    <span className="text-[10px] uppercase tracking-widest">编辑</span>
                  </button>
                  <button 
                    onClick={() => removeAddress(address.id)}
                    className="text-gray-400 hover:text-red-500 transition-colors flex items-center gap-1"
                  >
                    <Trash2 size={14} strokeWidth={1.5} />
                    <span className="text-[10px] uppercase tracking-widest">删除</span>
                  </button>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="flex flex-col items-center justify-center py-32 text-gray-400">
            <MapPin size={48} strokeWidth={1} className="mb-4 opacity-50" />
            <p className="text-xs uppercase tracking-widest">暂无收货地址</p>
          </div>
        )}
      </div>

      {/* Add Button */}
      <div className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white p-4 border-t border-gray-200 z-20">
        <button 
          onClick={() => navigate('/address-form')}
          className="w-full bg-black text-white py-4 text-xs font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors flex justify-center items-center gap-2"
        >
          <Plus size={16} strokeWidth={2} />
          新建收货地址
        </button>
      </div>
    </div>
  );
}
