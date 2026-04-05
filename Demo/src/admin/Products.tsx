import { useState } from 'react';
import { products as initialProducts, categories } from '../data/mockData';
import { Plus, Edit2, Trash2, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function Products() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [products, setProducts] = useState(initialProducts);

  const toggleCarousel = (id: number) => {
    setProducts(products.map(p => 
      p.id === id ? { ...p, inCarousel: !p.inCarousel } : p
    ));
  };

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8 font-sans">
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-bold text-black uppercase tracking-widest">商品管理</h1>
        <button 
          onClick={() => navigate('/admin/add-product')}
          className="bg-black text-white py-2 px-6 text-xs uppercase tracking-widest font-bold hover:bg-gray-800 transition-colors flex items-center gap-2"
        >
          <Plus size={16} strokeWidth={1.5} />
          上架商品
        </button>
      </div>

      <div className="bg-white border border-gray-200 overflow-hidden">
        <div className="p-6 border-b border-gray-200 flex justify-between items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={16} strokeWidth={1.5} />
            <input 
              type="text" 
              placeholder="搜索商品..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-3 border border-gray-200 text-xs uppercase tracking-widest focus:outline-none focus:border-black transition-colors placeholder-gray-400"
            />
          </div>
          <div className="flex gap-4">
            <select className="bg-white border border-gray-200 text-black py-3 px-4 text-xs uppercase tracking-widest font-bold focus:outline-none focus:border-black transition-colors">
              <option value="">所有分类</option>
              {categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 text-gray-500 text-[10px] uppercase tracking-widest border-b border-gray-200">
                <th className="p-4 font-bold w-20">图片</th>
                <th className="p-4 font-bold">名称</th>
                <th className="p-4 font-bold">分类</th>
                <th className="p-4 font-bold">价格</th>
                <th className="p-4 font-bold">首页轮播</th>
                <th className="p-4 font-bold text-right">操作</th>
              </tr>
            </thead>
            <tbody className="text-xs divide-y divide-gray-200">
              {filteredProducts.map((product) => (
                <tr key={product.id} className="hover:bg-gray-50 transition-colors">
                  <td className="p-4">
                    <div className="w-12 aspect-[4/5] bg-gray-100 overflow-hidden">
                      <img src={product.image} alt={product.name} className="w-full h-full object-cover" />
                    </div>
                  </td>
                  <td className="p-4 font-bold text-black uppercase tracking-widest">{product.name}</td>
                  <td className="p-4 text-gray-500">
                    <span className="border border-gray-300 px-2 py-1 text-[9px] uppercase tracking-widest">{product.category}</span>
                  </td>
                  <td className="p-4 font-bold text-black">${product.price.toFixed(2)}</td>
                  <td className="p-4">
                    <button 
                      onClick={() => toggleCarousel(product.id)}
                      className={`relative inline-flex h-5 w-9 items-center transition-colors border ${product.inCarousel ? 'bg-black border-black' : 'bg-white border-gray-300'}`}
                    >
                      <span className={`inline-block h-3 w-3 transform bg-white border border-gray-300 transition-transform ${product.inCarousel ? 'translate-x-5 border-black' : 'translate-x-1'}`} />
                    </button>
                  </td>
                  <td className="p-4 text-right">
                    <div className="flex justify-end gap-4">
                      <button 
                        onClick={() => navigate('/admin/add-product')}
                        className="text-gray-500 hover:text-black transition-colors"
                      >
                        <Edit2 size={16} strokeWidth={1.5} />
                      </button>
                      <button className="text-gray-500 hover:text-red-600 transition-colors">
                        <Trash2 size={16} strokeWidth={1.5} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredProducts.length === 0 && (
            <div className="p-8 text-center text-gray-500 text-xs uppercase tracking-widest">
              未找到商品。
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
