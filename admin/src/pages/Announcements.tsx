import { useState } from 'react';
import { Plus, Trash2, Edit2, Check, X, GripVertical, Eye, EyeOff, ArrowUpDown } from 'lucide-react';
import {
  fetchAnnouncements,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  type Announcement,
} from '../api';
import { useSWR } from '../utils/cache';
import { showToast } from '../utils/toast';

const ANN_KEY = 'announcements';

export default function Announcements() {
  const { data: announcements = [], loading, mutate, softRefresh } = useSWR<Announcement[]>(
    ANN_KEY,
    async () => {
      const res = await fetchAnnouncements();
      if (!res.success) throw new Error('Failed');
      return res.data;
    },
  );
  const setAnnouncements = (updater: Announcement[] | ((prev: Announcement[]) => Announcement[])) => {
    mutate(prev => {
      const current = prev ?? [];
      return typeof updater === 'function' ? updater(current) : updater;
    });
  };

  const [showAddRow, setShowAddRow] = useState(false);
  const [newText, setNewText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  const [reorderMode, setReorderMode] = useState(false);
  const [reordered, setReordered] = useState<Announcement[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [savingOrder, setSavingOrder] = useState(false);

  // ── Reorder ──────────────────────────────────────────────────────

  function enterReorderMode() {
    setReordered([...announcements]);
    setReorderMode(true);
    setEditingId(null);
    setShowAddRow(false);
  }

  function cancelReorder() {
    setReorderMode(false);
    setReordered([]);
    setDragIndex(null);
  }

  async function saveReorder() {
    setSavingOrder(true);
    setAnnouncements(reordered.map((ann, idx) => ({ ...ann, order: idx + 1 })));
    setReorderMode(false);
    setReordered([]);
    try {
      await Promise.all(
        reordered.map((ann, idx) =>
          ann._id ? updateAnnouncement(ann._id, { order: idx + 1 }) : Promise.resolve(),
        ),
      );
      showToast('排序已保存');
    } catch {
      showToast('排序保存失败', 'error');
      softRefresh();
    } finally {
      setSavingOrder(false);
    }
  }

  function onDragStart(index: number) { setDragIndex(index); }

  function onDragOver(e: React.DragEvent, index: number) {
    e.preventDefault();
    if (dragIndex === null || dragIndex === index) return;
    setReordered(prev => {
      const next = [...prev];
      const [moved] = next.splice(dragIndex, 1);
      next.splice(index, 0, moved);
      setDragIndex(index);
      return next;
    });
  }

  function onDragEnd() { setDragIndex(null); }

  // ── CRUD ─────────────────────────────────────────────────────────

  async function handleAdd() {
    const text = newText.trim();
    if (!text) return;
    setNewText('');
    setShowAddRow(false);
    try {
      const res = await createAnnouncement({ text, active: true, order: announcements.length + 1 });
      if (res.success) {
        showToast('公告已创建');
        softRefresh();
      }
    } catch {
      showToast('创建失败', 'error');
    }
  }

  async function handleSaveEdit(id: string) {
    const text = editingText.trim();
    if (!text) return;
    setAnnouncements(prev => prev.map(a => a._id === id ? { ...a, text } : a));
    setEditingId(null);
    try {
      await updateAnnouncement(id, { text });
      showToast('公告已更新');
      softRefresh();
    } catch {
      showToast('更新失败', 'error');
      softRefresh();
    }
  }

  async function handleToggleActive(ann: Announcement) {
    if (!ann._id) return;
    const newActive = !ann.active;
    setAnnouncements(prev => prev.map(a => a._id === ann._id ? { ...a, active: newActive } : a));
    try {
      await updateAnnouncement(ann._id, { active: newActive });
      showToast(newActive ? '公告已启用' : '公告已隐藏');
    } catch {
      setAnnouncements(prev => prev.map(a => a._id === ann._id ? { ...a, active: !newActive } : a));
      showToast('操作失败', 'error');
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm('确定要删除该公告吗？')) return;
    setAnnouncements(prev => prev.filter(a => a._id !== id));
    try {
      await deleteAnnouncement(id);
      showToast('公告已删除');
    } catch {
      showToast('删除失败', 'error');
      softRefresh();
    }
  }

  function startEdit(ann: Announcement) {
    setEditingId(ann._id || null);
    setEditingText(ann.text);
  }

  // ── Render ───────────────────────────────────────────────────────

  const displayList = reorderMode ? reordered : announcements;

  return (
    <div className="space-y-8 font-sans">
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-bold text-black uppercase tracking-widest">公告管理</h1>
        <div className="flex gap-3">
          {reorderMode ? (
            <>
              <button
                onClick={cancelReorder}
                className="py-2 px-5 border border-black text-black text-xs font-bold uppercase tracking-widest hover:bg-gray-50 transition-colors flex items-center gap-2"
              >
                <X size={14} strokeWidth={2} />
                取消
              </button>
              <button
                onClick={saveReorder}
                disabled={savingOrder}
                className="py-2 px-5 bg-black text-white text-xs font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors flex items-center gap-2 disabled:opacity-50"
              >
                <Check size={14} strokeWidth={2} />
                {savingOrder ? '保存中...' : '保存排序'}
              </button>
            </>
          ) : (
            <>
              <button
                onClick={enterReorderMode}
                className="py-2 px-5 border border-gray-300 text-gray-600 text-xs font-bold uppercase tracking-widest hover:bg-gray-50 hover:border-black hover:text-black transition-colors flex items-center gap-2"
              >
                <ArrowUpDown size={14} strokeWidth={2} />
                编辑排序
              </button>
              <button
                onClick={() => { setShowAddRow(true); setNewText(''); }}
                className="bg-black text-white py-2 px-5 text-xs uppercase tracking-widest font-bold hover:bg-gray-800 transition-colors flex items-center gap-2"
              >
                <Plus size={14} strokeWidth={2} />
                新增公告
              </button>
            </>
          )}
        </div>
      </div>

      <div className="bg-white border border-gray-200 overflow-hidden">
        <div className={`p-4 border-b border-gray-100 ${reorderMode ? 'bg-amber-50' : 'bg-gray-50'}`}>
          <p className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">
            {reorderMode
              ? '✦ 排序模式 — 拖拽行可调整顺序，完成后点击"保存排序"'
              : '公告在首页顶部滚动展示 · 点击"编辑排序"调整顺序 · 点击眼睛图标切换显示/隐藏'}
          </p>
        </div>

        {loading ? (
          <div className="p-8 text-center text-gray-500 text-xs uppercase tracking-widest">加载中...</div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 text-gray-500 text-[10px] uppercase tracking-widest border-b border-gray-200">
                <th className="p-4 font-bold w-10"></th>
                <th className="p-4 font-bold w-10">#</th>
                <th className="p-4 font-bold">公告内容</th>
                <th className="p-4 font-bold w-16 text-center">隐藏</th>
                {!reorderMode && <th className="p-4 font-bold w-24 text-right">操作</th>}
              </tr>
            </thead>
            <tbody className="text-xs divide-y divide-gray-100">
              {/* Add row — only outside reorder mode */}
              {!reorderMode && showAddRow && (
                <tr className="bg-gray-50">
                  <td className="p-4"></td>
                  <td className="p-4 text-gray-400">—</td>
                  <td className="p-4">
                    <input
                      type="text"
                      autoFocus
                      value={newText}
                      onChange={e => setNewText(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') handleAdd();
                        if (e.key === 'Escape') setShowAddRow(false);
                      }}
                      placeholder="输入公告文字..."
                      className="w-full p-2 border border-gray-300 focus:outline-none focus:border-black text-xs"
                    />
                  </td>
                  <td className="p-4"></td>
                  <td className="p-4 text-right">
                    <div className="flex justify-end gap-2">
                      <button onClick={handleAdd} className="p-1.5 bg-black text-white hover:bg-gray-700 transition-colors">
                        <Check size={14} strokeWidth={2} />
                      </button>
                      <button onClick={() => setShowAddRow(false)} className="p-1.5 border border-gray-300 hover:bg-gray-100 transition-colors">
                        <X size={14} strokeWidth={2} />
                      </button>
                    </div>
                  </td>
                </tr>
              )}

              {displayList.map((ann, index) => {
                const id = ann._id || '';
                const isEditing = !reorderMode && editingId === id;
                const isDragging = reorderMode && dragIndex === index;

                return (
                  <tr
                    key={id}
                    draggable={reorderMode}
                    onDragStart={reorderMode ? () => onDragStart(index) : undefined}
                    onDragOver={reorderMode ? e => onDragOver(e, index) : undefined}
                    onDragEnd={reorderMode ? onDragEnd : undefined}
                    className={`transition-colors
                      ${!ann.active && !reorderMode ? 'opacity-50' : ''}
                      ${reorderMode ? 'cursor-grab active:cursor-grabbing select-none' : 'hover:bg-gray-50'}
                      ${isDragging ? 'opacity-40 bg-gray-100' : ''}
                    `}
                  >
                    {/* Grip */}
                    <td className="p-4">
                      <GripVertical
                        size={16}
                        strokeWidth={1.5}
                        className={reorderMode ? 'text-gray-500' : 'text-gray-200'}
                      />
                    </td>

                    {/* Index */}
                    <td className="p-4 text-gray-400 font-bold">{index + 1}</td>

                    {/* Text */}
                    <td className="p-4">
                      {isEditing ? (
                        <input
                          type="text"
                          autoFocus
                          value={editingText}
                          onChange={e => setEditingText(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') handleSaveEdit(id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          className="w-full p-2 border border-gray-300 focus:outline-none focus:border-black text-xs"
                        />
                      ) : (
                        <span className="text-black font-bold">{ann.text}</span>
                      )}
                    </td>

                    {/* Status — icon only, no text */}
                    <td className="p-4 text-center">
                      <button
                        onClick={reorderMode ? undefined : () => handleToggleActive(ann)}
                        disabled={reorderMode}
                        title={ann.active ? '点击隐藏' : '点击显示'}
                        className={`inline-flex items-center justify-center w-8 h-8 border transition-colors disabled:pointer-events-none ${
                          ann.active
                            ? 'bg-black text-white border-black hover:bg-gray-700'
                            : 'bg-white text-gray-400 border-gray-300 hover:border-black hover:text-black'
                        }`}
                      >
                        {ann.active
                          ? <Eye size={13} strokeWidth={2} />
                          : <EyeOff size={13} strokeWidth={2} />
                        }
                      </button>
                    </td>

                    {/* Actions — hidden in reorder mode */}
                    {!reorderMode && (
                      <td className="p-4 text-right">
                        {isEditing ? (
                          <div className="flex justify-end gap-2">
                            <button onClick={() => handleSaveEdit(id)} className="p-1.5 bg-black text-white hover:bg-gray-700 transition-colors">
                              <Check size={14} strokeWidth={2} />
                            </button>
                            <button onClick={() => setEditingId(null)} className="p-1.5 border border-gray-300 hover:bg-gray-100 transition-colors">
                              <X size={14} strokeWidth={2} />
                            </button>
                          </div>
                        ) : (
                          <div className="flex justify-end gap-3">
                            <button onClick={() => startEdit(ann)} className="text-gray-400 hover:text-black transition-colors">
                              <Edit2 size={15} strokeWidth={1.5} />
                            </button>
                            <button onClick={() => handleDelete(id)} className="text-gray-400 hover:text-red-600 transition-colors">
                              <Trash2 size={15} strokeWidth={1.5} />
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}

              {displayList.length === 0 && !showAddRow && (
                <tr>
                  <td colSpan={reorderMode ? 4 : 5} className="p-8 text-center text-gray-400 text-xs uppercase tracking-widest">
                    暂无公告，点击右上角新增
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
