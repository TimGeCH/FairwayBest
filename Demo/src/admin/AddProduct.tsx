import React, { useState } from 'react';
import { Plus, Trash2, ArrowLeft } from 'lucide-react';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import { categories, specialCategories } from '../data/mockData';
import { useNavigate } from 'react-router-dom';

interface Variant {
  name: string;
  price: number;
}

export default function AddProduct() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState(categories[0].name);
  const [image, setImage] = useState('');
  const [description, setDescription] = useState('');
  const [variants, setVariants] = useState<Variant[]>([]);
  
  // Special status checkboxes
  const [isNew, setIsNew] = useState(false);
  const [isHot, setIsHot] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);

  const handleAddVariant = () => {
    setVariants([...variants, { name: '', price: 0 }]);
  };

  const handleRemoveVariant = (index: number) => {
    setVariants(variants.filter((_, i) => i !== index));
  };

  const handleVariantChange = (index: number, field: keyof Variant, value: string | number) => {
    const newVariants = [...variants];
    newVariants[index] = { ...newVariants[index], [field]: value };
    setVariants(newVariants);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // In a real app, this would save to the backend
    console.log({ name, price, category, image, description, variants, isNew, isHot, isFeatured });
    navigate('/admin/products');
  };

  const modules = {
    toolbar: [
      [{ 'header': [1, 2, false] }],
      ['bold', 'italic', 'underline', 'strike', 'blockquote'],
      [{'list': 'ordered'}, {'list': 'bullet'}, {'indent': '-1'}, {'indent': '+1'}],
      ['link', 'image'],
      ['clean']
    ],
  };

  return (
    <div className="space-y-8 font-sans pb-12">
      <div className="flex items-center gap-4">
        <button onClick={() => navigate('/admin/products')} className="p-2 hover:bg-gray-100 transition-colors border border-gray-200 bg-white">
          <ArrowLeft size={20} strokeWidth={1.5} />
        </button>
        <h1 className="text-xl font-bold text-black uppercase tracking-widest">上架商品</h1>
      </div>

      <div className="bg-white border border-gray-200">
        <form onSubmit={handleSubmit} className="p-8 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-black">商品名称</label>
              <input 
                type="text" 
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full p-3 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-black">默认价格 ($)</label>
              <input 
                type="number" 
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full p-3 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-black">主分类</label>
              <select 
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full p-3 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors"
              >
                {categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-black">图片链接</label>
              <input 
                type="url" 
                required
                value={image}
                onChange={(e) => setImage(e.target.value)}
                className="w-full p-3 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors"
                placeholder="https://..."
              />
            </div>
          </div>

          <div className="space-y-4">
            <label className="text-xs font-bold uppercase tracking-widest text-black">商品状态 (多选)</label>
            <div className="flex flex-wrap gap-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={isNew} onChange={(e) => setIsNew(e.target.checked)} className="w-4 h-4 accent-black" />
                <span className="text-sm text-gray-700">新品上市</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={isHot} onChange={(e) => setIsHot(e.target.checked)} className="w-4 h-4 accent-black" />
                <span className="text-sm text-gray-700">热门推荐</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} className="w-4 h-4 accent-black" />
                <span className="text-sm text-gray-700">精选商品</span>
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-black">商品描述</label>
            <div className="border border-gray-200">
              <ReactQuill 
                theme="snow" 
                value={description} 
                onChange={setDescription} 
                modules={modules}
                className="h-64 mb-12"
              />
            </div>
          </div>

          <div className="space-y-4 pt-4 border-t border-gray-200">
            <div className="flex justify-between items-center">
              <label className="text-xs font-bold uppercase tracking-widest text-black">商品规格 (可选)</label>
              <button 
                type="button"
                onClick={handleAddVariant}
                className="text-xs font-bold uppercase tracking-widest text-black flex items-center gap-1 hover:underline underline-offset-4"
              >
                <Plus size={14} strokeWidth={2} />
                添加规格
              </button>
            </div>
            
            {variants.map((variant, index) => (
              <div key={index} className="flex gap-4 items-end bg-gray-50 p-4 border border-gray-200">
                <div className="flex-1 space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500">规格名称 (如: XL, 红色, 42码)</label>
                  <input 
                    type="text" 
                    required
                    value={variant.name}
                    onChange={(e) => handleVariantChange(index, 'name', e.target.value)}
                    className="w-full p-2 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors"
                  />
                </div>
                <div className="flex-1 space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500">价格 ($)</label>
                  <input 
                    type="number" 
                    required
                    value={variant.price}
                    onChange={(e) => handleVariantChange(index, 'price', parseFloat(e.target.value))}
                    className="w-full p-2 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors"
                  />
                </div>
                <button 
                  type="button"
                  onClick={() => handleRemoveVariant(index)}
                  className="p-2 text-gray-400 hover:text-red-600 transition-colors mb-1"
                >
                  <Trash2 size={20} strokeWidth={1.5} />
                </button>
              </div>
            ))}
          </div>

          <div className="pt-8 border-t border-gray-200 flex justify-end gap-4">
            <button 
              type="button"
              onClick={() => navigate('/admin/products')}
              className="px-8 py-3 border border-black text-black text-xs font-bold uppercase tracking-widest hover:bg-gray-50 transition-colors"
            >
              取消
            </button>
            <button 
              type="submit"
              className="px-8 py-3 bg-black text-white text-xs font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors"
            >
              保存商品
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
