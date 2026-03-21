import { useState, useEffect, type FormEvent } from 'react';
import { Plus, Edit2, Trash2, Check, X } from 'lucide-react';
import {
  fetchCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  type Category,
} from '../api';

export default function Categories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);
  const [showAddRow, setShowAddRow] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    loadCategories();
  }, []);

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
      await loadCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : '添加失败');
    } finally {
      setAdding(false);
    }
  }

  function startEdit(cat: Category) {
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
    try {
      const res = await updateCategory(id, name);
      if (!res.success) throw new Error(res.errMsg);
      setEditingId(null);
      await loadCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : '更新失败');
    }
  }

  async function handleDelete(cat: Category) {
    const id = String(cat._id ?? cat.id);
    if (!window.confirm(`确定删除品类「${cat.name}」吗？若有商品使用该品类则无法删除。`)) return;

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

  return (
    <div className="space-y-8 font-sans">
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-bold text-black uppercase tracking-widest">品类管理</h1>
        <button
          onClick={() => { setShowAddRow(true); setError(''); }}
          className="bg-black text-white py-2 px-6 text-xs uppercase tracking-widest font-bold hover:bg-gray-800 transition-colors flex items-center gap-2"
        >
          <Plus size={16} strokeWidth={1.5} />
          新增品类
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700 font-bold uppercase tracking-widest">
          {error}
        </div>
      )}

      <div className="bg-white border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500 text-xs uppercase tracking-widest">加载中...</div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 text-gray-500 text-[10px] uppercase tracking-widest border-b border-gray-200">
                <th className="p-4 font-bold w-16">#</th>
                <th className="p-4 font-bold">品类名称</th>
                <th className="p-4 font-bold text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {/* Add row */}
              {showAddRow && (
                <tr className="bg-gray-50">
                  <td className="p-4 text-gray-400 text-xs">—</td>
                  <td className="p-4">
                    <form onSubmit={handleAdd} className="flex items-center gap-3">
                      <input
                        autoFocus
                        type="text"
                        placeholder="输入品类名称..."
                        value={newName}
                        onChange={e => setNewName(e.target.value)}
                        className="flex-1 px-3 py-2 border border-gray-300 text-xs uppercase tracking-widest focus:outline-none focus:border-black transition-colors"
                      />
                    </form>
                  </td>
                  <td className="p-4 text-right">
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={handleAdd as unknown as React.MouseEventHandler}
                        disabled={adding || !newName.trim()}
                        className="px-4 py-2 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors disabled:opacity-50 flex items-center gap-1"
                      >
                        <Check size={14} strokeWidth={2} />
                        {adding ? '保存中...' : '保存'}
                      </button>
                      <button
                        onClick={() => { setShowAddRow(false); setNewName(''); setError(''); }}
                        className="px-4 py-2 border border-gray-300 text-gray-500 text-[10px] font-bold uppercase tracking-widest hover:border-black hover:text-black transition-colors flex items-center gap-1"
                      >
                        <X size={14} strokeWidth={2} />
                        取消
                      </button>
                    </div>
                  </td>
                </tr>
              )}

              {/* Category rows */}
              {categories.map((cat, index) => {
                const id = String(cat._id ?? cat.id);
                const isEditing = editingId === id;

                return (
                  <tr key={id} className="hover:bg-gray-50 transition-colors">
                    <td className="p-4 text-gray-400 text-xs font-bold">{index + 1}</td>
                    <td className="p-4">
                      {isEditing ? (
                        <input
                          autoFocus
                          type="text"
                          value={editingName}
                          onChange={e => setEditingName(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') handleUpdate(id);
                            if (e.key === 'Escape') cancelEdit();
                          }}
                          className="w-full max-w-xs px-3 py-2 border border-black text-xs uppercase tracking-widest focus:outline-none"
                        />
                      ) : (
                        <span className="text-sm font-bold text-black uppercase tracking-widest">
                          {cat.name}
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      {isEditing ? (
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => handleUpdate(id)}
                            className="px-4 py-2 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors flex items-center gap-1"
                          >
                            <Check size={14} strokeWidth={2} />
                            保存
                          </button>
                          <button
                            onClick={cancelEdit}
                            className="px-4 py-2 border border-gray-300 text-gray-500 text-[10px] font-bold uppercase tracking-widest hover:border-black hover:text-black transition-colors flex items-center gap-1"
                          >
                            <X size={14} strokeWidth={2} />
                            取消
                          </button>
                        </div>
                      ) : (
                        <div className="flex justify-end gap-4">
                          <button
                            onClick={() => startEdit(cat)}
                            className="text-gray-500 hover:text-black transition-colors"
                            title="编辑"
                          >
                            <Edit2 size={16} strokeWidth={1.5} />
                          </button>
                          <button
                            onClick={() => handleDelete(cat)}
                            disabled={deletingId === id}
                            className="text-gray-500 hover:text-red-600 transition-colors disabled:opacity-50"
                            title="删除"
                          >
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
                  <td colSpan={3} className="p-8 text-center text-gray-500 text-xs uppercase tracking-widest">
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
          提示：如该品类下有商品，则无法删除，请先将商品迁移至其他品类后再删除。
        </p>
      </div>
    </div>
  );
}
