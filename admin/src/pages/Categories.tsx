import { useState, useRef, type FormEvent } from 'react';
import { Plus, Edit2, Trash2, Check, X, GripVertical, Save, Upload } from 'lucide-react';
import {
  createCategory,
  updateCategory,
  deleteCategory,
  reorderCategories,
  uploadFile,
  generateCategoryIconPath,
} from '../api';
import { useCategories } from '../hooks/useSharedData';
import { showToast } from '../utils/toast';
import RetryImage from '../components/RetryImage';

export default function Categories() {
  const { categories, loading, mutate, softRefresh } = useCategories();
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);
  const [showAddRow, setShowAddRow] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [orderChanged, setOrderChanged] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingIconId, setUploadingIconId] = useState<string | null>(null);
  const dragIndexRef = useRef<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const iconFileRef = useRef<HTMLInputElement>(null);
  const pendingIconCatId = useRef<string | null>(null);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setAdding(true);
    setError('');
    try {
      const res = await createCategory(name);
      if (!res.success) throw new Error(res.errMsg);
      setNewName('');
      setShowAddRow(false);
      showToast('品类已添加');
      softRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : '添加失败');
    } finally {
      setAdding(false);
    }
  }

  function startEdit(cat: typeof categories[0]) {
    setEditingId(String(cat._id ?? cat.id));
    setEditingName(cat.name);
    setError('');
  }

  function cancelEdit() {
    setEditingId(null);
    setEditingName('');
    setError('');
  }

  async function handleUpdate(id: string) {
    const name = editingName.trim();
    if (!name) return;
    setError('');
    mutate(categories.map(c => (String(c._id ?? c.id)) === id ? { ...c, name } : c));
    setEditingId(null);
    try {
      const res = await updateCategory(id, { name });
      if (!res.success) throw new Error(res.errMsg);
      showToast('品类已更新');
    } catch (err) {
      setError(err instanceof Error ? err.message : '更新失败');
      softRefresh();
    }
  }

  async function handleDelete(cat: typeof categories[0]) {
    const id = String(cat._id ?? cat.id);
    if (!window.confirm(`确定删除品类「${cat.name}」吗？若有商品使用该品类则无法删除。`)) return;
    setDeletingId(id);
    setError('');
    mutate(categories.filter(c => (String(c._id ?? c.id)) !== id));
    try {
      const res = await deleteCategory(id);
      if (!res.success) throw new Error(res.errMsg);
      showToast('品类已删除');
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除失败');
      softRefresh();
    } finally {
      setDeletingId(null);
    }
  }

  async function handleSaveOrder() {
    setSaving(true);
    setError('');
    const items = categories.map((c, i) => ({ _id: String(c._id ?? c.id), sortOrder: i + 1 }));
    try {
      const res = await reorderCategories(items);
      if (!res.success) throw new Error(res.errMsg);
      setOrderChanged(false);
      showToast('排序已保存');
    } catch {
      setError('排序保存失败');
    } finally {
      setSaving(false);
    }
  }

  function triggerIconUpload(catId: string) {
    pendingIconCatId.current = catId;
    iconFileRef.current?.click();
  }

  async function handleIconFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    const catId = pendingIconCatId.current;
    if (!file || !catId) return;
    e.target.value = '';

    setUploadingIconId(catId);
    try {
      const cloudPath = generateCategoryIconPath(file.name);
      const uploadRes = await uploadFile(file, cloudPath);
      if (!uploadRes.success) throw new Error(uploadRes.errMsg);

      const icon = uploadRes.data.fileID;
      const res = await updateCategory(catId, { icon });
      if (!res.success) throw new Error(res.errMsg);

      showToast('图标已上传');
      softRefresh();
    } catch {
      showToast('图标上传失败', 'error');
    } finally {
      setUploadingIconId(null);
      pendingIconCatId.current = null;
    }
  }

  function onDragStart(index: number) { dragIndexRef.current = index; }
  function onDragOver(e: React.DragEvent, index: number) { e.preventDefault(); setDragOverIndex(index); }
  function onDragLeave() { setDragOverIndex(null); }
  function onDrop(index: number) {
    setDragOverIndex(null);
    const from = dragIndexRef.current;
    if (from === null || from === index) return;
    const newList = [...categories];
    const [moved] = newList.splice(from, 1);
    newList.splice(index, 0, moved);
    dragIndexRef.current = null;
    mutate(newList);
    setOrderChanged(true);
  }
  function onDragEnd() { dragIndexRef.current = null; setDragOverIndex(null); }

  return (
    <div className="space-y-8 font-sans">
      <input ref={iconFileRef} type="file" accept="image/*" className="hidden" onChange={handleIconFileChange} />

      <div className="flex justify-between items-center">
        <h1 className="text-xl font-bold text-black uppercase tracking-widest">品类管理</h1>
        <div className="flex items-center gap-3">
          {orderChanged && (
            <button onClick={handleSaveOrder} disabled={saving}
              className="bg-black text-white py-2 px-6 text-xs uppercase tracking-widest font-bold hover:bg-gray-800 transition-colors flex items-center gap-2 disabled:opacity-50 animate-pulse">
              <Save size={16} strokeWidth={1.5} />
              {saving ? '保存中...' : '保存排序'}
            </button>
          )}
          <button onClick={() => { setShowAddRow(true); setError(''); }}
            className="bg-black text-white py-2 px-6 text-xs uppercase tracking-widest font-bold hover:bg-gray-800 transition-colors flex items-center gap-2">
            <Plus size={16} strokeWidth={1.5} /> 新增品类
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700 font-bold uppercase tracking-widest">{error}</div>
      )}

      <div className="bg-white border border-gray-200 overflow-hidden">
        <div className="p-4 border-b border-gray-100 bg-gray-50">
          <p className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">
            品类图标推荐尺寸 56 x 56 px（PNG 透明背景）· 前端以图标+文字展示 · 每行 5 个
          </p>
        </div>

        {loading ? (
          <div className="p-8 text-center text-gray-500 text-xs uppercase tracking-widest">加载中...</div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 text-gray-500 text-[10px] uppercase tracking-widest border-b border-gray-200">
                <th className="p-4 font-bold w-12"></th>
                <th className="p-4 font-bold w-16">#</th>
                <th className="p-4 font-bold w-20">图标</th>
                <th className="p-4 font-bold">品类名称</th>
                <th className="p-4 font-bold text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {showAddRow && (
                <tr className="bg-gray-50">
                  <td className="p-4" />
                  <td className="p-4 text-gray-400 text-xs">—</td>
                  <td className="p-4 text-gray-300 text-[10px]">创建后上传</td>
                  <td className="p-4">
                    <form onSubmit={handleAdd} className="flex items-center gap-3">
                      <input autoFocus type="text" placeholder="输入品类名称..." value={newName} onChange={e => setNewName(e.target.value)}
                        className="flex-1 px-3 py-2 border border-gray-300 text-xs uppercase tracking-widest focus:outline-none focus:border-black transition-colors" />
                    </form>
                  </td>
                  <td className="p-4 text-right">
                    <div className="flex justify-end gap-2">
                      <button onClick={handleAdd as unknown as React.MouseEventHandler} disabled={adding || !newName.trim()}
                        className="px-4 py-2 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors disabled:opacity-50 flex items-center gap-1">
                        <Check size={14} strokeWidth={2} /> {adding ? '保存中...' : '保存'}
                      </button>
                      <button onClick={() => { setShowAddRow(false); setNewName(''); setError(''); }}
                        className="px-4 py-2 border border-gray-300 text-gray-500 text-[10px] font-bold uppercase tracking-widest hover:border-black hover:text-black transition-colors flex items-center gap-1">
                        <X size={14} strokeWidth={2} /> 取消
                      </button>
                    </div>
                  </td>
                </tr>
              )}

              {categories.map((cat, index) => {
                const id = String(cat._id ?? cat.id);
                const isEditing = editingId === id;
                const isUploadingIcon = uploadingIconId === id;
                const iconSrc = cat.iconUrl || cat.icon;
                return (
                  <tr key={id} draggable={!isEditing} onDragStart={() => onDragStart(index)} onDragOver={e => onDragOver(e, index)}
                    onDragLeave={onDragLeave} onDrop={() => onDrop(index)} onDragEnd={onDragEnd}
                    className={`transition-colors ${dragOverIndex === index ? 'bg-gray-100 border-t-2 border-black' : 'hover:bg-gray-50'}`}>
                    <td className="p-4">
                      <GripVertical size={16} className="text-gray-300 cursor-grab active:cursor-grabbing" />
                    </td>
                    <td className="p-4 text-gray-400 text-xs font-bold">{index + 1}</td>
                    <td className="p-4">
                      <div className="w-10 h-10 flex items-center justify-center bg-gray-50 border border-gray-200 rounded overflow-hidden">
                        {isUploadingIcon ? (
                          <span className="text-[10px] text-gray-400 animate-pulse">...</span>
                        ) : iconSrc ? (
                          <RetryImage src={iconSrc} alt={cat.name} className="w-full h-full object-contain" />
                        ) : (
                          <span className="text-gray-300 text-[10px]">—</span>
                        )}
                      </div>
                    </td>
                    <td className="p-4">
                      {isEditing ? (
                        <input autoFocus type="text" value={editingName} onChange={e => setEditingName(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter') handleUpdate(id); if (e.key === 'Escape') cancelEdit(); }}
                          className="w-full max-w-xs px-3 py-2 border border-black text-xs uppercase tracking-widest focus:outline-none" />
                      ) : (
                        <span className="text-sm font-bold text-black uppercase tracking-widest">{cat.name}</span>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      {isEditing ? (
                        <div className="flex justify-end gap-2">
                          <button onClick={() => handleUpdate(id)}
                            className="px-4 py-2 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors flex items-center gap-1">
                            <Check size={14} strokeWidth={2} /> 保存
                          </button>
                          <button onClick={cancelEdit}
                            className="px-4 py-2 border border-gray-300 text-gray-500 text-[10px] font-bold uppercase tracking-widest hover:border-black hover:text-black transition-colors flex items-center gap-1">
                            <X size={14} strokeWidth={2} /> 取消
                          </button>
                        </div>
                      ) : (
                        <div className="flex justify-end gap-4">
                          <button
                            onClick={() => triggerIconUpload(id)}
                            disabled={isUploadingIcon}
                            className="text-gray-500 hover:text-black transition-colors disabled:opacity-50"
                            title="上传图标"
                          >
                            <Upload size={16} strokeWidth={1.5} />
                          </button>
                          <button onClick={() => startEdit(cat)} className="text-gray-500 hover:text-black transition-colors" title="编辑">
                            <Edit2 size={16} strokeWidth={1.5} />
                          </button>
                          <button onClick={() => handleDelete(cat)} disabled={deletingId === id}
                            className="text-gray-500 hover:text-red-600 transition-colors disabled:opacity-50" title="删除">
                            <Trash2 size={16} strokeWidth={1.5} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}

              {categories.length === 0 && !showAddRow && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-500 text-xs uppercase tracking-widest">
                    暂无品类，点击右上角「新增品类」开始添加。
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      <div className="bg-gray-50 border border-gray-200 px-6 py-4">
        <p className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">
          提示：拖拽行可调整排序，调整后点击「保存排序」同步到小程序前端。如该品类下有商品，则无法删除。图标推荐使用 56 x 56 px 的 PNG 透明背景图片。
        </p>
      </div>
    </div>
  );
}
