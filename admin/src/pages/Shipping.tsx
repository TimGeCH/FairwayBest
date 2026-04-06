import { useState, type FormEvent } from 'react';
import { Plus, Edit2, Trash2, Check, X, Zap, Trash } from 'lucide-react';
import {
  createShippingRule,
  updateShippingRule,
  deleteShippingRule,
  batchAddShippingRules,
  deleteAllShippingRules,
  type ShippingRule,
} from '../api';
import { useShippingRules } from '../hooks/useSharedData';
import { showToast } from '../utils/toast';

const AU_STATES = ['NSW', 'VIC', 'QLD', 'SA', 'WA', 'TAS', 'NT', 'ACT'];

const STATE_CITIES: Record<string, string[]> = {
  NSW: [
    'Sydney', 'Newcastle', 'Wollongong', 'Central Coast', 'Coffs Harbour',
    'Wagga Wagga', 'Albury', 'Port Macquarie', 'Tamworth', 'Orange',
    'Dubbo', 'Bathurst', 'Lismore', 'Maitland', 'Armidale',
    'Broken Hill', 'Griffith', 'Queanbeyan', 'Campbelltown', 'Penrith',
    'Parramatta', 'Blacktown', 'Liverpool', 'Hurstville', 'Bankstown',
    'Chatswood', 'Hornsby', 'Manly', 'Bondi', 'Randwick',
  ],
  VIC: [
    'Melbourne', 'Geelong', 'Ballarat', 'Bendigo', 'Shepparton',
    'Mildura', 'Warrnambool', 'Wodonga', 'Traralgon', 'Wangaratta',
    'Horsham', 'Sale', 'Bairnsdale', 'Swan Hill', 'Echuca',
    'Melton', 'Sunbury', 'Frankston', 'Dandenong', 'Box Hill',
    'Ringwood', 'Werribee', 'Cranbourne', 'Pakenham', 'Caroline Springs',
  ],
  QLD: [
    'Brisbane', 'Gold Coast', 'Sunshine Coast', 'Townsville', 'Cairns',
    'Toowoomba', 'Mackay', 'Rockhampton', 'Bundaberg', 'Hervey Bay',
    'Gladstone', 'Mount Isa', 'Redland City', 'Logan City', 'Ipswich',
    'Caloundra', 'Noosa', 'Maroochydore', 'Palm Beach', 'Surfers Paradise',
  ],
  SA: [
    'Adelaide', 'Mount Gambier', 'Whyalla', 'Murray Bridge', 'Port Augusta',
    'Port Lincoln', 'Port Pirie', 'Victor Harbor', 'Gawler', 'Salisbury',
    'Elizabeth', 'Morphett Vale', 'Modbury', 'Marion', 'Unley',
  ],
  WA: [
    'Perth', 'Bunbury', 'Geraldton', 'Kalgoorlie', 'Albany',
    'Karratha', 'Broome', 'Mandurah', 'Rockingham', 'Armadale',
    'Joondalup', 'Fremantle', 'Midland', 'Cannington', 'Morley',
  ],
  TAS: [
    'Hobart', 'Launceston', 'Devonport', 'Burnie', 'Kingston',
    'Ulverstone', 'Wynyard', 'George Town', 'Smithton', 'Queenstown',
  ],
  NT: [
    'Darwin', 'Alice Springs', 'Palmerston', 'Katherine', 'Nhulunbuy',
    'Tennant Creek', 'Jabiru', 'Humpty Doo', 'Howard Springs',
  ],
  ACT: [
    'Canberra', 'Belconnen', 'Woden Valley', 'Tuggeranong', 'Gungahlin',
    'Weston Creek', 'Molonglo Valley', 'Queanbeyan East',
  ],
};

const ALL_CITIES: string[] = [];
AU_STATES.forEach(s => (STATE_CITIES[s] || []).forEach(c => ALL_CITIES.push(c)));

function findStateForCity(cityName: string): string {
  for (const s of AU_STATES) {
    if ((STATE_CITIES[s] || []).includes(cityName)) return s;
  }
  return '';
}

export default function Shipping() {
  const { rules, loading, softRefresh, mutate } = useShippingRules();
  const [error, setError] = useState('');

  const [showAddForm, setShowAddForm] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newState, setNewState] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newFee, setNewFee] = useState('');
  const [newIsDefault, setNewIsDefault] = useState(false);
  const [newCustomName, setNewCustomName] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFee, setEditFee] = useState<number>(0);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [batchLoading, setBatchLoading] = useState(false);
  const [showDeleteAllModal, setShowDeleteAllModal] = useState(false);
  const [deletingAll, setDeletingAll] = useState(false);

  const newCityOptions = newState ? (STATE_CITIES[newState] || []) : [];
  const existingZoneNames = new Set(rules.map(r => r.zoneName.toLowerCase()));

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    const zoneName = newIsDefault ? newCustomName.trim() : newCity;
    if (!zoneName || !newFee.trim()) return;
    if (existingZoneNames.has(zoneName.toLowerCase())) {
      setError('该城市已存在运费规则');
      return;
    }
    setAdding(true);
    setError('');
    try {
      const res = await createShippingRule({
        zoneName,
        aliases: [],
        fee: Number(newFee),
        isDefault: newIsDefault,
        sortOrder: newIsDefault ? 99 : rules.length,
      });
      if (!res.success) throw new Error(res.errMsg);
      resetAddForm();
      showToast('运费区域已添加');
      softRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : '添加失败');
    } finally {
      setAdding(false);
    }
  }

  function resetAddForm() {
    setShowAddForm(false);
    setNewState('');
    setNewCity('');
    setNewFee('');
    setNewIsDefault(false);
    setNewCustomName('');
  }

  function startEdit(rule: ShippingRule) {
    setEditingId(rule._id);
    setEditFee(rule.fee);
    setError('');
  }

  async function handleUpdate(id: string) {
    const prev = [...rules];
    mutate(rules.map(r => r._id === id ? { ...r, fee: editFee } : r));
    setEditingId(null);
    try {
      const res = await updateShippingRule(id, { fee: editFee });
      if (!res.success) throw new Error(res.errMsg);
      showToast('已更新');
      softRefresh();
    } catch (err) {
      mutate(prev);
      setError(err instanceof Error ? err.message : '更新失败');
    }
  }

  async function handleDelete(id: string) {
    const prev = [...rules];
    mutate(rules.filter(r => r._id !== id));
    setDeletingId(null);
    try {
      const res = await deleteShippingRule(id);
      if (!res.success) throw new Error(res.errMsg);
      showToast('已删除');
      softRefresh();
    } catch (err) {
      mutate(prev);
      showToast(err instanceof Error ? err.message : '删除失败', 'error');
    }
  }

  async function handleBatchCreate() {
    setBatchLoading(true);
    setError('');
    try {
      const res = await batchAddShippingRules(ALL_CITIES, 30);
      if (!res.success) throw new Error(res.errMsg);
      showToast(`已添加 ${res.data.added} 个城市${res.data.skipped ? `，跳过 ${res.data.skipped} 个已存在` : ''}`);
      softRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : '批量添加失败');
    } finally {
      setBatchLoading(false);
    }
  }

  async function handleDeleteAll() {
    setDeletingAll(true);
    try {
      const res = await deleteAllShippingRules();
      if (!res.success) throw new Error(res.errMsg);
      mutate([]);
      showToast(`已删除全部 ${res.data.deleted} 条规则`);
      setShowDeleteAllModal(false);
      softRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '删除失败', 'error');
    } finally {
      setDeletingAll(false);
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
          <p className="text-xs text-gray-400 mt-1 uppercase tracking-wider">
            Shipping Fee Management · {rules.length} 条规则
          </p>
        </div>
        <div className="flex gap-3 flex-wrap justify-end">
          <button
            onClick={handleBatchCreate}
            disabled={batchLoading}
            className="flex items-center gap-2 px-4 py-2.5 border border-gray-300 text-xs font-bold uppercase tracking-widest text-gray-600 hover:bg-gray-100 transition-colors disabled:opacity-50"
          >
            <Zap size={14} strokeWidth={2} />
            {batchLoading ? '生成中...' : '一键生成全部城市 ($30)'}
          </button>
          {rules.length > 0 && (
            <button
              onClick={() => setShowDeleteAllModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 border border-red-300 text-xs font-bold uppercase tracking-widest text-red-600 hover:bg-red-50 transition-colors"
            >
              <Trash size={14} strokeWidth={2} />
              一键删除全部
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

      {/* Delete All Confirmation Modal */}
      {showDeleteAllModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white border border-gray-200 w-full max-w-md mx-4 p-8 shadow-2xl">
            <h3 className="text-sm font-bold uppercase tracking-widest text-black mb-4">确认删除全部运费规则</h3>
            <p className="text-xs text-gray-500 mb-6 leading-relaxed">
              此操作将删除所有 {rules.length} 条运费规则（包括默认偏远地区规则），删除后小程序端运费将无法计算。确定要继续吗？
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowDeleteAllModal(false)}
                disabled={deletingAll}
                className="px-4 py-2.5 border border-gray-200 text-xs font-bold uppercase tracking-widest text-gray-500 hover:bg-gray-100"
              >
                取消
              </button>
              <button
                onClick={handleDeleteAll}
                disabled={deletingAll}
                className="px-4 py-2.5 bg-red-600 text-white text-xs font-bold uppercase tracking-widest hover:bg-red-700 disabled:opacity-50"
              >
                {deletingAll ? '删除中...' : '确认删除全部'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Form */}
      {showAddForm && (
        <form onSubmit={handleAdd} className="mb-8 border border-gray-200 bg-white p-6">
          <div className="mb-4 flex items-center gap-3">
            <input
              type="checkbox"
              checked={newIsDefault}
              onChange={e => setNewIsDefault(e.target.checked)}
              id="newIsDefault"
              className="accent-black"
            />
            <label htmlFor="newIsDefault" className="text-xs font-bold text-gray-600 uppercase tracking-widest">
              设为默认（偏远地区兜底规则）
            </label>
          </div>

          {newIsDefault ? (
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-2">区域名称</label>
                <input
                  value={newCustomName}
                  onChange={e => setNewCustomName(e.target.value)}
                  placeholder="e.g. 偏远地区 / Remote Area"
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
                  placeholder="e.g. 30"
                  className="w-full px-3 py-2.5 border border-gray-200 text-sm focus:outline-none focus:border-black"
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-2">州 / STATE</label>
                <select
                  value={newState}
                  onChange={e => { setNewState(e.target.value); setNewCity(''); }}
                  className="w-full px-3 py-2.5 border border-gray-200 text-sm focus:outline-none focus:border-black bg-white"
                >
                  <option value="">Select state</option>
                  {AU_STATES.map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-2">城市 / CITY</label>
                <select
                  value={newCity}
                  onChange={e => setNewCity(e.target.value)}
                  disabled={!newState}
                  className="w-full px-3 py-2.5 border border-gray-200 text-sm focus:outline-none focus:border-black bg-white disabled:opacity-50"
                >
                  <option value="">{newState ? 'Select city' : 'Select state first'}</option>
                  {newCityOptions.map(c => (
                    <option key={c} value={c} disabled={existingZoneNames.has(c.toLowerCase())}>
                      {c}{existingZoneNames.has(c.toLowerCase()) ? ' (已添加)' : ''}
                    </option>
                  ))}
                </select>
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
          )}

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
              <th className="text-left px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-gray-400">城市</th>
              <th className="text-left px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-gray-400">所属州</th>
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
                    <td className="px-4 py-3 text-sm font-bold text-black">{rule.zoneName}</td>
                    <td className="px-4 py-3 text-xs text-gray-500">{rule.isDefault ? '—' : findStateForCity(rule.zoneName) || '—'}</td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={editFee}
                        onChange={e => setEditFee(Number(e.target.value))}
                        className="w-24 px-2 py-1.5 border border-gray-200 text-sm focus:outline-none focus:border-black"
                      />
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      {rule.isDefault ? '默认（偏远地区）' : '普通'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => handleUpdate(rule._id)} className="p-1.5 text-black hover:bg-gray-100" title="Save">
                          <Check size={14} strokeWidth={2} />
                        </button>
                        <button onClick={() => setEditingId(null)} className="p-1.5 text-gray-400 hover:bg-gray-100" title="Cancel">
                          <X size={14} strokeWidth={2} />
                        </button>
                      </div>
                    </td>
                  </>
                ) : (
                  <>
                    <td className="px-4 py-3 text-sm font-bold text-black">{rule.zoneName}</td>
                    <td className="px-4 py-3 text-xs text-gray-500">{rule.isDefault ? '—' : findStateForCity(rule.zoneName) || '—'}</td>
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
                          <button onClick={() => handleDelete(rule._id)} className="p-1.5 text-black hover:bg-gray-100">
                            <Check size={14} strokeWidth={2} />
                          </button>
                          <button onClick={() => setDeletingId(null)} className="p-1.5 text-gray-400 hover:bg-gray-100">
                            <X size={14} strokeWidth={2} />
                          </button>
                        </div>
                      ) : (
                        <div className="flex justify-end gap-2">
                          <button onClick={() => startEdit(rule)} className="p-1.5 text-gray-400 hover:text-black hover:bg-gray-100" title="Edit">
                            <Edit2 size={14} strokeWidth={2} />
                          </button>
                          {!rule.isDefault && (
                            <button onClick={() => setDeletingId(rule._id)} className="p-1.5 text-gray-400 hover:text-black hover:bg-gray-100" title="Delete">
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
                  暂无运费规则，点击「一键生成全部城市」快速创建
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
