import { useState, useRef, type FormEvent } from 'react';
import { Plus, Edit2, Trash2, Check, X, ChevronUp, ChevronDown, GripVertical } from 'lucide-react';
import {
  createLabel,
  updateLabel,
  deleteLabel,
  reorderLabels,
  type Label,
} from '../api';
import { useLabels } from '../hooks/useSharedData';

export default function Labels() {
  const { labels, loading, invalidate: reloadLabels } = useLabels();
  const [error, setError] = useState('');

  const [showAddForm, setShowAddForm] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState('#000000');
  const [newTextColor, setNewTextColor] = useState('#FFFFFF');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState<Partial<Label>>({});
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const dragIndexRef = useRef<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setAdding(true);
    setError('');
    try {
      const res = await createLabel({
        name: newName.trim(),
        color: newColor,
        textColor: newTextColor,
        sortOrder: labels.length + 1,
        isActive: true,
      });
      if (!res.success) throw new Error(res.errMsg);
      resetAddForm();
      await reloadLabels();
    } catch (err) {
      setError(err instanceof Error ? err.message : '添加失败');
    } finally {
      setAdding(false);
    }
  }

  function resetAddForm() {
    setShowAddForm(false);
    setNewName('');
    setNewColor('#000000');
    setNewTextColor('#FFFFFF');
  }

  function startEdit(label: Label) {
    const id = String(label._id);
    setEditingId(id);
    setEditData({ name: label.name, color: label.color, textColor: label.textColor });
    setError('');
  }

  async function handleUpdate(id: string) {
    setError('');
    try {
      const res = await updateLabel(id, editData);
      if (!res.success) throw new Error(res.errMsg);
      setEditingId(null);
      await reloadLabels();
    } catch (err) {
      setError(err instanceof Error ? err.message : '更新失败');
    }
  }

  async function handleDelete(label: Label) {
    const id = String(label._id);
    if (!window.confirm(`确定删除标签「${label.name}」吗？`)) return;
    setDeletingId(id);
    setError('');
    try {
      const res = await deleteLabel(id);
      if (!res.success) throw new Error(res.errMsg);
      await reloadLabels();
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除失败');
    } finally {
      setDeletingId(null);
    }
  }

  async function saveOrder(newList: Label[]) {
    const items = newList.map((l, i) => ({ _id: String(l._id), sortOrder: i + 1 }));
    try {
      await reorderLabels(items);
      await reloadLabels();
    } catch {
      setError('排序保存失败');
    }
  }

  async function handleMoveUp(index: number) {
    if (index <= 0) return;
    const newList = [...labels];
    [newList[index - 1], newList[index]] = [newList[index], newList[index - 1]];
    await saveOrder(newList);
  }

  async function handleMoveDown(index: number) {
    if (index >= labels.length - 1) return;
    const newList = [...labels];
    [newList[index], newList[index + 1]] = [newList[index + 1], newList[index]];
    await saveOrder(newList);
  }

  function onDragStart(index: number) { dragIndexRef.current = index; }
  function onDragOver(e: React.DragEvent, index: number) { e.preventDefault(); setDragOverIndex(index); }
  function onDragLeave() { setDragOverIndex(null); }
  async function onDrop(index: number) {
    setDragOverIndex(null);
    const from = dragIndexRef.current;
    if (from === null || from === index) return;
    const newList = [...labels];
    const [moved] = newList.splice(from, 1);
    newList.splice(index, 0, moved);
    dragIndexRef.current = null;
    await saveOrder(newList);
  }
  function onDragEnd() { dragIndexRef.current = null; setDragOverIndex(null); }

  const inputClass = 'px-3 py-2 border border-gray-200 text-xs focus:outline-none focus:border-black transition-colors';

  return (
    <div className="space-y-8 font-sans">
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-bold text-black uppercase tracking-widest">标签管理</h1>
        <button onClick={() => { setShowAddForm(true); setError(''); }}
          className="bg-black text-white py-2 px-6 text-xs uppercase tracking-widest font-bold hover:bg-gray-800 transition-colors flex items-center gap-2">
          <Plus size={16} strokeWidth={1.5} /> 新增标签
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700 font-bold uppercase tracking-widest">{error}</div>
      )}

      {showAddForm && (
        <form onSubmit={handleAdd} className="bg-gray-50 border border-gray-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-widest text-black">添加标签</h3>
            <button type="button" onClick={resetAddForm}><X size={16} className="text-gray-400 hover:text-black" /></button>
          </div>
          <div className="flex flex-wrap gap-4 items-end">
            <div className="space-y-1 flex-1 min-w-[120px]">
              <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500">标签名称</label>
              <input autoFocus type="text" placeholder="e.g. 现货、预定、折扣" value={newName} onChange={e => setNewName(e.target.value)} className={`${inputClass} w-full`} />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500">背景色</label>
              <div className="flex items-center gap-2">
                <input type="color" value={newColor} onChange={e => setNewColor(e.target.value)} className="w-8 h-8 border border-gray-200 cursor-pointer" />
                <input type="text" value={newColor} onChange={e => setNewColor(e.target.value)} className={`${inputClass} w-24`} />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500">文字色</label>
              <div className="flex items-center gap-2">
                <input type="color" value={newTextColor} onChange={e => setNewTextColor(e.target.value)} className="w-8 h-8 border border-gray-200 cursor-pointer" />
                <input type="text" value={newTextColor} onChange={e => setNewTextColor(e.target.value)} className={`${inputClass} w-24`} />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500">预览</label>
              <div className="px-3 py-1.5 text-xs font-bold uppercase tracking-widest" style={{ backgroundColor: newColor, color: newTextColor }}>
                {newName || '标签'}
              </div>
            </div>
            <button type="submit" disabled={adding || !newName.trim()} className="px-6 py-2 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors disabled:opacity-50 flex items-center gap-1">
              <Check size={14} /> {adding ? '保存中...' : '保存'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500 text-xs uppercase tracking-widest">加载中...</div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 text-gray-500 text-[10px] uppercase tracking-widest border-b border-gray-200">
                <th className="p-4 font-bold w-24">排序</th>
                <th className="p-4 font-bold w-16">#</th>
                <th className="p-4 font-bold">标签名称</th>
                <th className="p-4 font-bold">预览</th>
                <th className="p-4 font-bold">颜色</th>
                <th className="p-4 font-bold text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {labels.map((label, index) => {
                const id = String(label._id);
                const isEditing = editingId === id;

                return (
                  <tr key={id} draggable={!isEditing} onDragStart={() => onDragStart(index)} onDragOver={e => onDragOver(e, index)}
                    onDragLeave={onDragLeave} onDrop={() => onDrop(index)} onDragEnd={onDragEnd}
                    className={`transition-colors ${dragOverIndex === index ? 'bg-gray-100 border-t-2 border-black' : 'hover:bg-gray-50'}`}>
                    <td className="p-4">
                      <div className="flex items-center gap-1">
                        <button onClick={() => handleMoveUp(index)} disabled={index === 0} className="p-1 text-gray-400 hover:text-black disabled:opacity-20 transition-colors" title="上移">
                          <ChevronUp size={16} strokeWidth={2} />
                        </button>
                        <button onClick={() => handleMoveDown(index)} disabled={index === labels.length - 1} className="p-1 text-gray-400 hover:text-black disabled:opacity-20 transition-colors" title="下移">
                          <ChevronDown size={16} strokeWidth={2} />
                        </button>
                        <GripVertical size={16} className="text-gray-300 cursor-grab active:cursor-grabbing ml-1" />
                      </div>
                    </td>
                    <td className="p-4 text-gray-400 text-xs font-bold">{index + 1}</td>
                    <td className="p-4">
                      {isEditing ? (
                        <input autoFocus type="text" value={editData.name || ''} onChange={e => setEditData(d => ({ ...d, name: e.target.value }))} className={`${inputClass} w-32`} />
                      ) : (
                        <span className="text-sm font-bold text-black">{label.name}</span>
                      )}
                    </td>
                    <td className="p-4">
                      {isEditing ? (
                        <div className="px-3 py-1 text-xs font-bold uppercase tracking-widest inline-block" style={{ backgroundColor: editData.color || label.color, color: editData.textColor || label.textColor }}>
                          {editData.name || label.name}
                        </div>
                      ) : (
                        <div className="px-3 py-1 text-xs font-bold uppercase tracking-widest inline-block" style={{ backgroundColor: label.color, color: label.textColor }}>
                          {label.name}
                        </div>
                      )}
                    </td>
                    <td className="p-4">
                      {isEditing ? (
                        <div className="flex gap-2">
                          <input type="color" value={editData.color || label.color} onChange={e => setEditData(d => ({ ...d, color: e.target.value }))} className="w-8 h-8 border border-gray-200 cursor-pointer" />
                          <input type="color" value={editData.textColor || label.textColor} onChange={e => setEditData(d => ({ ...d, textColor: e.target.value }))} className="w-8 h-8 border border-gray-200 cursor-pointer" />
                        </div>
                      ) : (
                        <div className="flex gap-2 items-center">
                          <div className="w-5 h-5 border border-gray-200" style={{ backgroundColor: label.color }} />
                          <span className="text-[10px] text-gray-400 font-mono">{label.color}</span>
                        </div>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      {isEditing ? (
                        <div className="flex justify-end gap-2">
                          <button onClick={() => handleUpdate(id)} className="px-3 py-1.5 bg-black text-white text-[10px] font-bold uppercase hover:bg-gray-800 transition-colors flex items-center gap-1">
                            <Check size={12} /> 保存
                          </button>
                          <button onClick={() => { setEditingId(null); setError(''); }} className="px-3 py-1.5 border border-gray-300 text-gray-500 text-[10px] font-bold uppercase hover:border-black transition-colors">
                            取消
                          </button>
                        </div>
                      ) : (
                        <div className="flex justify-end gap-4">
                          <button onClick={() => startEdit(label)} className="text-gray-500 hover:text-black transition-colors" title="编辑">
                            <Edit2 size={16} strokeWidth={1.5} />
                          </button>
                          <button onClick={() => handleDelete(label)} disabled={deletingId === id} className="text-gray-500 hover:text-red-600 transition-colors disabled:opacity-50" title="删除">
                            <Trash2 size={16} strokeWidth={1.5} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
              {labels.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-gray-500 text-xs uppercase tracking-widest">
                    暂无标签，点击右上角「新增标签」开始添加。
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      <div className="bg-gray-50 border border-gray-200 px-6 py-4">
        <p className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">
          提示：拖拽行或使用上下箭头可调整排序。标签会展示在商品图片左上角，建议使用简短文字如"现货"、"预定"、"折扣"。
        </p>
      </div>
    </div>
  );
}
