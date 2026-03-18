import { useState, useEffect, type FormEvent } from 'react';
import { Plus, Edit2, Trash2, Check, X, ChevronRight } from 'lucide-react';
import {
  fetchCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  PRODUCT_TYPES,
  CLUB_TYPES,
  type Category,
} from '../api';

export default function Categories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Add form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newNameEn, setNewNameEn] = useState('');
  const [newParentId, setNewParentId] = useState<string | null>(null);
  const [newProductType, setNewProductType] = useState('');
  const [newClubType, setNewClubType] = useState('');

  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState<Partial<Category>>({});
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => { loadCategories(); }, []);

  async function loadCategories() {
    setLoading(true);
    try {
      const res = await fetchCategories();
      if (res.success) setCategories(res.data);
    } catch (err) {
      console.error('Failed to load categories:', err);
    } finally {
      setLoading(false);
    }
  }

  const topLevelCategories = categories.filter(c => !c.parentId);
  function getChildren(parentId: string) {
    return categories.filter(c => c.parentId === parentId);
  }

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;

    setAdding(true);
    setError('');
    try {
      const res = await createCategory({
        name,
        nameEn: newNameEn.trim(),
        parentId: newParentId,
        level: newParentId ? 2 : 1,
        productType: newProductType,
        clubType: newClubType,
        sortOrder: categories.length + 1,
        isActive: true,
      });
      if (!res.success) throw new Error(res.errMsg);
      resetAddForm();
      await loadCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : '添加失败');
    } finally {
      setAdding(false);
    }
  }

  function resetAddForm() {
    setShowAddForm(false);
    setNewName('');
    setNewNameEn('');
    setNewParentId(null);
    setNewProductType('');
    setNewClubType('');
  }

  function startEdit(cat: Category) {
    const id = String(cat._id ?? cat.id);
    setEditingId(id);
    setEditData({
      name: cat.name,
      nameEn: cat.nameEn || '',
      productType: cat.productType || '',
      clubType: cat.clubType || '',
    });
    setError('');
  }

  async function handleUpdate(id: string) {
    setError('');
    try {
      const res = await updateCategory(id, editData);
      if (!res.success) throw new Error(res.errMsg);
      setEditingId(null);
      await loadCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : '更新失败');
    }
  }

  async function handleDelete(cat: Category) {
    const id = String(cat._id ?? cat.id);
    const children = getChildren(id);
    if (children.length > 0) {
      setError(`无法删除「${cat.name}」：还有 ${children.length} 个子分类`);
      return;
    }
    if (!window.confirm(`确定删除分类「${cat.name}」吗？`)) return;

    setDeletingId(id);
    setError('');
    try {
      const res = await deleteCategory(id);
      if (!res.success) throw new Error(res.errMsg);
      await loadCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除失败');
    } finally {
      setDeletingId(null);
    }
  }

  const inputClass = 'px-3 py-2 border border-gray-200 text-xs focus:outline-none focus:border-black transition-colors';

  function renderCategoryRow(cat: Category, depth: number = 0) {
    const id = String(cat._id ?? cat.id);
    const isEditing = editingId === id;
    const children = getChildren(id);

    return (
      <div key={id}>
        <div className={`flex items-center gap-3 px-4 py-3 border-b border-gray-100 hover:bg-gray-50 transition-colors ${depth > 0 ? 'pl-12 bg-gray-50/50' : ''}`}>
          {/* Indent indicator */}
          {depth > 0 && <ChevronRight size={12} className="text-gray-300 -ml-6" />}

          <div className="flex-1 min-w-0">
            {isEditing ? (
              <div className="flex flex-wrap gap-2">
                <input autoFocus type="text" value={editData.name || ''} onChange={e => setEditData(d => ({ ...d, name: e.target.value }))} className={`${inputClass} w-32`} placeholder="名称" />
                <input type="text" value={editData.nameEn || ''} onChange={e => setEditData(d => ({ ...d, nameEn: e.target.value }))} className={`${inputClass} w-32`} placeholder="English" />
                <select value={editData.productType || ''} onChange={e => setEditData(d => ({ ...d, productType: e.target.value }))} className={`${inputClass} w-32`}>
                  <option value="">类型</option>
                  {PRODUCT_TYPES.map(pt => <option key={pt.value} value={pt.value}>{pt.label}</option>)}
                </select>
                <select value={editData.clubType || ''} onChange={e => setEditData(d => ({ ...d, clubType: e.target.value }))} className={`${inputClass} w-28`}>
                  <option value="">球杆</option>
                  {CLUB_TYPES.map(ct => <option key={ct.value} value={ct.value}>{ct.label}</option>)}
                </select>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <span className="text-sm font-bold text-black">{cat.name}</span>
                {cat.nameEn && <span className="text-[10px] text-gray-400">{cat.nameEn}</span>}
                {cat.productType && (
                  <span className="text-[9px] px-1.5 py-0.5 bg-gray-100 text-gray-500 uppercase font-bold">{cat.productType}</span>
                )}
                {cat.clubType && cat.clubType !== 'universal' && (
                  <span className="text-[9px] px-1.5 py-0.5 bg-blue-50 text-blue-500 uppercase font-bold">{cat.clubType}</span>
                )}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {isEditing ? (
              <>
                <button onClick={() => handleUpdate(id)} className="px-3 py-1.5 bg-black text-white text-[10px] font-bold uppercase hover:bg-gray-800 transition-colors flex items-center gap-1">
                  <Check size={12} /> 保存
                </button>
                <button onClick={() => { setEditingId(null); setError(''); }} className="px-3 py-1.5 border border-gray-300 text-gray-500 text-[10px] font-bold uppercase hover:border-black transition-colors">
                  取消
                </button>
              </>
            ) : (
              <>
                {depth === 0 && (
                  <button onClick={() => { setShowAddForm(true); setNewParentId(id); setNewProductType(cat.productType || ''); }} className="text-gray-400 hover:text-black transition-colors" title="添加子分类">
                    <Plus size={14} strokeWidth={1.5} />
                  </button>
                )}
                <button onClick={() => startEdit(cat)} className="text-gray-400 hover:text-black transition-colors" title="编辑">
                  <Edit2 size={14} strokeWidth={1.5} />
                </button>
                <button onClick={() => handleDelete(cat)} disabled={deletingId === id} className="text-gray-400 hover:text-red-600 transition-colors disabled:opacity-50" title="删除">
                  <Trash2 size={14} strokeWidth={1.5} />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Children */}
        {children.map(child => renderCategoryRow(child, depth + 1))}
      </div>
    );
  }

  return (
    <div className="space-y-8 font-sans">
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-bold text-black uppercase tracking-widest">分类管理</h1>
        <button onClick={() => { setShowAddForm(true); setNewParentId(null); setError(''); }} className="bg-black text-white py-2 px-6 text-xs uppercase tracking-widest font-bold hover:bg-gray-800 transition-colors flex items-center gap-2">
          <Plus size={16} strokeWidth={1.5} /> 新增分类
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700 font-bold uppercase tracking-widest">{error}</div>
      )}

      {/* Add form */}
      {showAddForm && (
        <form onSubmit={handleAdd} className="bg-gray-50 border border-gray-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-widest text-black">
              {newParentId ? '添加子分类' : '添加一级分类'}
              {newParentId && (
                <span className="ml-2 text-gray-400 normal-case">
                  (父级: {categories.find(c => String(c._id ?? c.id) === newParentId)?.name})
                </span>
              )}
            </h3>
            <button type="button" onClick={resetAddForm}><X size={16} className="text-gray-400 hover:text-black" /></button>
          </div>
          <div className="flex flex-wrap gap-3">
            <input autoFocus type="text" placeholder="分类名称 *" value={newName} onChange={e => setNewName(e.target.value)} className={`${inputClass} flex-1 min-w-[120px]`} />
            <input type="text" placeholder="English Name" value={newNameEn} onChange={e => setNewNameEn(e.target.value)} className={`${inputClass} flex-1 min-w-[120px]`} />
            <select value={newProductType} onChange={e => setNewProductType(e.target.value)} className={`${inputClass} w-36`}>
              <option value="">产品类型</option>
              {PRODUCT_TYPES.map(pt => <option key={pt.value} value={pt.value}>{pt.label}</option>)}
            </select>
            <select value={newClubType} onChange={e => setNewClubType(e.target.value)} className={`${inputClass} w-32`}>
              <option value="">球杆类型</option>
              {CLUB_TYPES.map(ct => <option key={ct.value} value={ct.value}>{ct.label}</option>)}
            </select>
            <button type="submit" disabled={adding || !newName.trim()} className="px-6 py-2 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors disabled:opacity-50 flex items-center gap-1">
              <Check size={14} /> {adding ? '保存中...' : '保存'}
            </button>
          </div>
        </form>
      )}

      {/* Category tree */}
      <div className="bg-white border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500 text-xs uppercase tracking-widest">加载中...</div>
        ) : topLevelCategories.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-xs uppercase tracking-widest">
            暂无分类，点击右上角「新增分类」开始添加。
          </div>
        ) : (
          topLevelCategories.map(cat => renderCategoryRow(cat))
        )}
      </div>

      <div className="bg-gray-50 border border-gray-200 px-6 py-4">
        <p className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">
          提示：一级分类支持添加子分类（点击 + 号）· 每个分类可绑定产品类型和球杆类型用于筛选
        </p>
      </div>
    </div>
  );
}
