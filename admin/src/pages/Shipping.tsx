import { useState, useEffect, type FormEvent } from 'react';
import { Plus, Edit2, Trash2, Check, X, Download } from 'lucide-react';
import {
  fetchShippingRules,
  createShippingRule,
  updateShippingRule,
  deleteShippingRule,
  initShippingDefaults,
  type ShippingRule,
} from '../api';
import { showToast } from '../utils/toast';

export default function Shipping() {
  const [rules, setRules] = useState<ShippingRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showAddForm, setShowAddForm] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newZoneName, setNewZoneName] = useState('');
  const [newAliases, setNewAliases] = useState('');
  const [newFee, setNewFee] = useState('');
  const [newIsDefault, setNewIsDefault] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState<Partial<ShippingRule>>({});
  const [editAliasesStr, setEditAliasesStr] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function loadRules() {
    setLoading(true);
    setError('');
    try {
      const res = await fetchShippingRules();
      if (!res.success) throw new Error(res.errMsg);
      setRules(res.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load rules');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadRules(); }, []);

  async function handleInitDefaults() {
    try {
      const res = await initShippingDefaults();
      if (!res.success) throw new Error(res.errMsg);
      showToast(res.data?.message || '初始化完成');
      loadRules();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '初始化失败', 'error');
    }
  }

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!newZoneName.trim() || !newFee.trim()) return;
    setAdding(true);
    setError('');
    try {
      const aliases = newAliases.split(',').map(a => a.trim()).filter(Boolean);
      const res = await createShippingRule({
        zoneName: newZoneName.trim(),
        aliases,
        fee: Number(newFee),
        isDefault: newIsDefault,
        sortOrder: rules.length,
      });
      if (!res.success) throw new Error(res.errMsg);
      resetAddForm();
      showToast('运费区域已添加');
      loadRules();
    } catch (err) {
      setError(err instanceof Error ? err.message : '添加失败');
    } finally {
      setAdding(false);
    }
  }

  function resetAddForm() {
    setShowAddForm(false);
    setNewZoneName('');
    setNewAliases('');
    setNewFee('');
    setNewIsDefault(false);
  }

  function startEdit(rule: ShippingRule) {
    setEditingId(rule._id);
    setEditData({ zoneName: rule.zoneName, fee: rule.fee, isDefault: rule.isDefault });
    setEditAliasesStr((rule.aliases || []).join(', '));
    setError('');
  }

  async function handleUpdate(id: string) {
    try {
      const aliases = editAliasesStr.split(',').map(a => a.trim()).filter(Boolean);
      const res = await updateShippingRule(id, {
        zoneName: editData.zoneName,
        aliases,
        fee: Number(editData.fee),
        isDefault: editData.isDefault,
      });
      if (!res.success) throw new Error(res.errMsg);
      setEditingId(null);
      showToast('已更新');
      loadRules();
    } catch (err) {
      setError(err instanceof Error ? err.message : '更新失败');
    }
  }

  async function handleDelete(id: string) {
    try {
      const res = await deleteShippingRule(id);
      if (!res.success) throw new Error(res.errMsg);
      setDeletingId(null);
      showToast('已删除');
      loadRules();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '删除失败', 'error');
      setDeletingId(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-6 h-6 border-2 border-black border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-sm font-bold uppercase tracking-widest text-black">运费管理</h1>
          <p className="text-xs text-gray-400 mt-1 uppercase tracking-wider">Shipping Fee Management</p>
        </div>
        <div className="flex gap-3">
          {rules.length === 0 && (
            <button
              onClick={handleInitDefaults}
              className="flex items-center gap-2 px-4 py-2.5 border border-gray-300 text-xs font-bold uppercase tracking-widest text-gray-600 hover:bg-gray-100 transition-colors"
            >
              <Download size={14} strokeWidth={2} />
              初始化默认区域
            </button>
          )}
          <button
            onClick={() => setShowAddForm(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-black text-white text-xs font-bold uppercase tracking-widest hover:bg-gray-900 transition-colors"
          >
            <Plus size={14} strokeWidth={2} />
            添加区域
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-6 px-4 py-3 border border-black bg-black text-white text-xs font-bold uppercase tracking-widest">
          {error}
        </div>
      )}

      {/* Add Form */}
      {showAddForm && (
        <form onSubmit={handleAdd} className="mb-8 border border-gray-200 bg-white p-6">
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-2">区域名称</label>
              <input
                value={newZoneName}
                onChange={e => setNewZoneName(e.target.value)}
                placeholder="e.g. Sydney / 悉尼"
                className="w-full px-3 py-2.5 border border-gray-200 text-sm focus:outline-none focus:border-black"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-2">运费 (AUD)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={newFee}
                onChange={e => setNewFee(e.target.value)}
                placeholder="e.g. 15"
                className="w-full px-3 py-2.5 border border-gray-200 text-sm focus:outline-none focus:border-black"
              />
            </div>
          </div>
          <div className="mb-4">
            <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-2">
              别名（逗号分隔，支持中英文）
            </label>
            <input
              value={newAliases}
              onChange={e => setNewAliases(e.target.value)}
              placeholder="Sydney, 悉尼, SYDNEY, sydney"
              className="w-full px-3 py-2.5 border border-gray-200 text-sm focus:outline-none focus:border-black"
            />
          </div>
          <div className="mb-4 flex items-center gap-3">
            <input
              type="checkbox"
              checked={newIsDefault}
              onChange={e => setNewIsDefault(e.target.checked)}
              id="newIsDefault"
              className="accent-black"
            />
            <label htmlFor="newIsDefault" className="text-xs font-bold text-gray-600 uppercase tracking-widest">
              设为默认（偏远地区兜底）
            </label>
          </div>
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={adding}
              className="flex items-center gap-2 px-4 py-2.5 bg-black text-white text-xs font-bold uppercase tracking-widest hover:bg-gray-900 disabled:opacity-50"
            >
              <Check size={14} strokeWidth={2} />
              {adding ? '添加中...' : '确认添加'}
            </button>
            <button
              type="button"
              onClick={resetAddForm}
              className="flex items-center gap-2 px-4 py-2.5 border border-gray-200 text-xs font-bold uppercase tracking-widest text-gray-500 hover:bg-gray-100"
            >
              <X size={14} strokeWidth={2} />
              取消
            </button>
          </div>
        </form>
      )}

      {/* Table */}
      <div className="border border-gray-200 bg-white">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-200">
              <th className="text-left px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-gray-400">区域名称</th>
              <th className="text-left px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-gray-400">别名</th>
              <th className="text-left px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-gray-400">运费 (AUD)</th>
              <th className="text-left px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-gray-400">类型</th>
              <th className="text-right px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-gray-400">操作</th>
            </tr>
          </thead>
          <tbody>
            {rules.map(rule => (
              <tr key={rule._id} className="border-b border-gray-100 last:border-b-0">
                {editingId === rule._id ? (
                  <>
                    <td className="px-4 py-3">
                      <input
                        value={editData.zoneName || ''}
                        onChange={e => setEditData(d => ({ ...d, zoneName: e.target.value }))}
                        className="w-full px-2 py-1.5 border border-gray-200 text-sm focus:outline-none focus:border-black"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        value={editAliasesStr}
                        onChange={e => setEditAliasesStr(e.target.value)}
                        className="w-full px-2 py-1.5 border border-gray-200 text-sm focus:outline-none focus:border-black"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={editData.fee ?? ''}
                        onChange={e => setEditData(d => ({ ...d, fee: Number(e.target.value) }))}
                        className="w-24 px-2 py-1.5 border border-gray-200 text-sm focus:outline-none focus:border-black"
                      />
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      {rule.isDefault ? '默认（偏远地区）' : '普通'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => handleUpdate(rule._id)}
                          className="p-1.5 text-black hover:bg-gray-100"
                          title="Save"
                        >
                          <Check size={14} strokeWidth={2} />
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="p-1.5 text-gray-400 hover:bg-gray-100"
                          title="Cancel"
                        >
                          <X size={14} strokeWidth={2} />
                        </button>
                      </div>
                    </td>
                  </>
                ) : (
                  <>
                    <td className="px-4 py-3 text-sm font-bold text-black">{rule.zoneName}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {(rule.aliases || []).map((alias, i) => (
                          <span key={i} className="px-2 py-0.5 bg-gray-100 text-[10px] font-bold uppercase tracking-wider text-gray-600">
                            {alias}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm font-bold text-black">${rule.fee.toFixed(2)}</td>
                    <td className="px-4 py-3">
                      {rule.isDefault ? (
                        <span className="px-2 py-0.5 bg-black text-white text-[10px] font-bold uppercase tracking-wider">默认</span>
                      ) : (
                        <span className="text-xs text-gray-400">普通</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {deletingId === rule._id ? (
                        <div className="flex justify-end items-center gap-2">
                          <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">确认删除?</span>
                          <button
                            onClick={() => handleDelete(rule._id)}
                            className="p-1.5 text-black hover:bg-gray-100"
                          >
                            <Check size={14} strokeWidth={2} />
                          </button>
                          <button
                            onClick={() => setDeletingId(null)}
                            className="p-1.5 text-gray-400 hover:bg-gray-100"
                          >
                            <X size={14} strokeWidth={2} />
                          </button>
                        </div>
                      ) : (
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => startEdit(rule)}
                            className="p-1.5 text-gray-400 hover:text-black hover:bg-gray-100"
                            title="Edit"
                          >
                            <Edit2 size={14} strokeWidth={2} />
                          </button>
                          {!rule.isDefault && (
                            <button
                              onClick={() => setDeletingId(rule._id)}
                              className="p-1.5 text-gray-400 hover:text-black hover:bg-gray-100"
                              title="Delete"
                            >
                              <Trash2 size={14} strokeWidth={2} />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </>
                )}
              </tr>
            ))}
            {rules.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-xs text-gray-400 uppercase tracking-widest">
                  暂无运费规则，点击「初始化默认区域」快速创建
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
