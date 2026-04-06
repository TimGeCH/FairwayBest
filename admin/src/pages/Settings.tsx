import { useState } from 'react';
import { UserCog, Plus, Trash2, Loader2, Copy, Check, AlertTriangle, ShieldAlert, Search, Zap, ChevronLeft, ChevronRight } from 'lucide-react';
import { fetchAdminAccounts, createAdminAccount, deleteAdminAccount, fetchAllPointsLog, type AdminAccount, type PointsLogEntry } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useSWR } from '../utils/cache';
import { showToast } from '../utils/toast';

const th = 'px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-gray-400';
const td = 'px-4 py-3 text-xs text-gray-600';

const ROLE_LABELS: Record<string, string> = { owner: '老板', admin: '管理员' };

export default function Settings() {
  const { isOwner } = useAuth();

  const { data: accounts = [], loading, mutate, softRefresh } = useSWR<AdminAccount[]>(
    'admin-accounts',
    async () => {
      const res = await fetchAdminAccounts();
      if (!res.success) throw new Error('Failed');
      return res.data;
    },
  );

  const [newUsername, setNewUsername] = useState('');
  const [newRole, setNewRole] = useState<'owner' | 'admin'>('admin');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [generatedCreds, setGeneratedCreds] = useState<{ username: string; password: string } | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  async function handleCreate() {
    if (!newUsername.trim() || newUsername.trim().length < 3) {
      setCreateError('用户名至少 3 个字符');
      return;
    }
    setCreating(true);
    setCreateError('');
    try {
      const res = await createAdminAccount(newUsername.trim(), newRole);
      if (res.success) {
        setGeneratedCreds({
          username: res.data.username,
          password: res.data.generatedPassword!,
        });
        setNewUsername('');
        setNewRole('admin');
        showToast('管理员已创建');
        softRefresh();
      } else {
        setCreateError(res.errMsg || 'Create failed');
      }
    } catch (err: any) {
      setCreateError(err.message || 'Create failed');
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('确定删除此管理员账号？')) return;
    const deleted = accounts.find(a => a._id === id);
    setDeleting(id);
    mutate(prev => (prev ?? []).filter(a => a._id !== id));
    try {
      const res = await deleteAdminAccount(id);
      if (res.success) {
        showToast('管理员已删除');
        softRefresh();
      } else {
        if (deleted) mutate(prev => [...(prev ?? []), deleted]);
        showToast('删除失败', 'error');
      }
    } catch (err) {
      if (deleted) mutate(prev => [...(prev ?? []), deleted]);
      showToast('删除失败', 'error');
    } finally {
      setDeleting(null);
    }
  }

  function copyToClipboard(text: string, field: string) {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  }

  return (
    <div className="space-y-8 font-sans">
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-bold text-black uppercase tracking-widest">设置</h1>
      </div>

      {!isOwner && (
        <div className="bg-gray-50 border border-gray-200 p-6 flex items-center gap-3">
          <ShieldAlert size={16} className="text-gray-400 flex-shrink-0" />
          <p className="text-xs text-gray-500">
            您当前的角色为<span className="font-bold text-black">管理员</span>，账号管理功能仅对老板角色开放。
          </p>
        </div>
      )}

      {/* Generated credentials modal */}
      {isOwner && generatedCreds && (
        <div className="bg-yellow-50 border-2 border-yellow-200 p-6 space-y-4">
          <div className="flex items-start gap-3">
            <AlertTriangle size={18} className="text-yellow-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-xs font-bold uppercase tracking-widest text-black mb-1">
                管理员账号创建成功
              </h3>
              <p className="text-[10px] text-gray-500 leading-relaxed">
                请立即复制以下凭据并安全发送给该管理员。密码仅显示一次，关闭后无法再次查看。
                首次登录后系统将强制修改密码。
              </p>
            </div>
          </div>

          <div className="bg-white border border-gray-200 divide-y divide-gray-100">
            <div className="flex items-center justify-between px-4 py-3">
              <div>
                <div className="text-[10px] text-gray-400 uppercase tracking-widest mb-1">Username</div>
                <div className="text-sm font-bold text-black font-mono">{generatedCreds.username}</div>
              </div>
              <button
                onClick={() => copyToClipboard(generatedCreds.username, 'username')}
                className="p-2 text-gray-400 hover:text-black transition-colors"
              >
                {copiedField === 'username' ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
              </button>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <div>
                <div className="text-[10px] text-gray-400 uppercase tracking-widest mb-1">Password</div>
                <div className="text-sm font-bold text-black font-mono break-all">{generatedCreds.password}</div>
              </div>
              <button
                onClick={() => copyToClipboard(generatedCreds.password, 'password')}
                className="p-2 text-gray-400 hover:text-black transition-colors"
              >
                {copiedField === 'password' ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
              </button>
            </div>
          </div>

          <button
            onClick={() => setGeneratedCreds(null)}
            className="w-full py-2.5 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-gray-900 transition-colors"
          >
            我已保存，关闭
          </button>
        </div>
      )}

      {/* Create admin — owner only */}
      {isOwner && <div className="bg-white border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
          <Plus size={14} strokeWidth={1.5} />
          <h2 className="text-xs font-bold uppercase tracking-widest text-black">
            创建管理员账号
          </h2>
        </div>
        <div className="p-6">
          <div className="flex gap-3">
            <input
              type="text"
              placeholder="输入用户名（至少 3 个字符）"
              value={newUsername}
              onChange={e => { setNewUsername(e.target.value); setCreateError(''); }}
              onKeyDown={e => e.key === 'Enter' && handleCreate()}
              className="flex-1 px-4 py-2.5 border border-gray-200 text-xs placeholder-gray-300 focus:outline-none focus:border-black transition-colors"
            />
            <select
              value={newRole}
              onChange={e => setNewRole(e.target.value as 'owner' | 'admin')}
              className="px-3 py-2.5 border border-gray-200 text-xs bg-white focus:outline-none focus:border-black transition-colors"
            >
              <option value="admin">管理员</option>
              <option value="owner">老板</option>
            </select>
            <button
              onClick={handleCreate}
              disabled={creating || !newUsername.trim()}
              className="px-6 py-2.5 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-gray-900 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
            >
              {creating ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
              创建
            </button>
          </div>
          {createError && (
            <p className="text-[10px] text-red-500 mt-2">{createError}</p>
          )}
          <p className="text-[10px] text-gray-300 mt-2">
            系统将自动生成 16 位复杂密码。首次登录后强制修改。老板角色拥有全部权限，管理员角色不可见账号管理。
          </p>
        </div>
      </div>}

      {/* Admin list — owner only */}
      {isOwner && <div className="bg-white border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
          <UserCog size={14} strokeWidth={1.5} />
          <h2 className="text-xs font-bold uppercase tracking-widest text-black">
            管理员列表
          </h2>
          <span className="ml-auto text-[10px] text-gray-400 tabular-nums">
            {accounts.length} 个账号
          </span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 size={16} className="animate-spin text-gray-300" />
          </div>
        ) : accounts.length === 0 ? (
          <div className="py-12 text-center text-xs text-gray-400 uppercase tracking-widest">
            暂无管理员账号
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50">
                <th className={th}>用户名</th>
                <th className={`${th} text-center w-24`}>角色</th>
                <th className={`${th} text-center w-28`}>状态</th>
                <th className={`${th} w-40`}>创建时间</th>
                <th className={`${th} w-40`}>最近登录</th>
                <th className={`${th} text-center w-24`}>操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {accounts.map(account => (
                <tr key={account._id} className="hover:bg-gray-50 transition-colors">
                  <td className={td}>
                    <span className="font-bold text-black">{account.username}</span>
                  </td>
                  <td className={`${td} text-center`}>
                    <span className={`inline-block text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 ${
                      account.role === 'owner'
                        ? 'text-purple-700 bg-purple-50 border border-purple-200'
                        : 'text-blue-700 bg-blue-50 border border-blue-200'
                    }`}>
                      {ROLE_LABELS[account.role] || '管理员'}
                    </span>
                  </td>
                  <td className={`${td} text-center`}>
                    {account.mustChangePassword ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-yellow-600 uppercase tracking-widest">
                        <AlertTriangle size={10} />
                        待改密
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-green-600 uppercase tracking-widest">
                        正常
                      </span>
                    )}
                  </td>
                  <td className={`${td} text-gray-400 tabular-nums`}>
                    {formatDate(account.createdAt)}
                  </td>
                  <td className={`${td} text-gray-400 tabular-nums`}>
                    {account.lastLoginAt ? formatDate(account.lastLoginAt) : '—'}
                  </td>
                  <td className={`${td} text-center`}>
                    {account.role === 'owner' ? (
                      <span className="text-[10px] text-gray-300">—</span>
                    ) : (
                      <button
                        onClick={() => handleDelete(account._id)}
                        disabled={deleting === account._id}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-widest text-red-500 border border-red-200 hover:bg-red-50 transition-colors disabled:opacity-50"
                      >
                        {deleting === account._id ? (
                          <Loader2 size={10} className="animate-spin" />
                        ) : (
                          <Trash2 size={10} />
                        )}
                        删除
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>}

      {/* Points log — owner only */}
      {isOwner && <PointsLogSection />}
    </div>
  );
}

const LOG_TYPE_LABELS: Record<string, { label: string; color: string }> = {
  add: { label: '充值', color: 'text-green-600 bg-green-50 border-green-200' },
  deduct: { label: '扣除', color: 'text-red-500 bg-red-50 border-red-200' },
  set: { label: '修改', color: 'text-blue-600 bg-blue-50 border-blue-200' },
};

function PointsLogSection() {
  const [searchOpenid, setSearchOpenid] = useState('');
  const [filterOpenid, setFilterOpenid] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 30;

  const logKey = `points-log:${filterOpenid}:${page}`;
  const { data: logData, loading } = useSWR<{ list: PointsLogEntry[]; total: number }>(
    logKey,
    async () => {
      const res = await fetchAllPointsLog({
        openid: filterOpenid || undefined,
        page,
        pageSize,
      });
      if (!res.success) throw new Error('Failed');
      return res.data;
    },
  );
  const logs = logData?.list ?? [];
  const total = logData?.total ?? 0;
  const totalPages = Math.ceil(total / pageSize);

  function handleSearch() {
    setPage(1);
    setFilterOpenid(searchOpenid.trim());
  }

  function handleClear() {
    setSearchOpenid('');
    setFilterOpenid('');
    setPage(1);
  }

  return (
    <div className="bg-white border border-gray-200">
      <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
        <Zap size={14} strokeWidth={1.5} />
        <h2 className="text-xs font-bold uppercase tracking-widest text-black">
          野兽能量操作记录
        </h2>
        <span className="ml-auto text-[10px] text-gray-400 tabular-nums">
          共 {total} 条
        </span>
      </div>

      {/* Search bar */}
      <div className="p-4 border-b border-gray-100 flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={14} strokeWidth={1.5} />
          <input
            type="text"
            placeholder="输入用户 OpenID 搜索..."
            value={searchOpenid}
            onChange={e => setSearchOpenid(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSearch()}
            className="w-full pl-11 pr-4 py-2.5 border border-gray-200 text-xs focus:outline-none focus:border-black transition-colors placeholder-gray-300 font-mono"
          />
        </div>
        <button
          onClick={handleSearch}
          className="px-5 py-2.5 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors"
        >
          搜索
        </button>
        {filterOpenid && (
          <button
            onClick={handleClear}
            className="px-4 py-2.5 border border-gray-200 text-[10px] font-bold uppercase tracking-widest text-gray-500 hover:border-black hover:text-black transition-colors"
          >
            清除筛选
          </button>
        )}
      </div>

      {filterOpenid && (
        <div className="px-6 py-2 bg-amber-50 border-b border-amber-100 text-[10px] text-amber-700 font-bold tracking-wider">
          筛选中: <span className="font-mono">{filterOpenid}</span>
        </div>
      )}

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 size={16} className="animate-spin text-gray-300" />
        </div>
      ) : logs.length === 0 ? (
        <div className="py-12 text-center text-xs text-gray-400 uppercase tracking-widest">
          暂无操作记录
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 text-[10px] text-gray-400 uppercase tracking-widest">
                <th className="px-4 py-3 text-left font-bold">时间</th>
                <th className="px-4 py-3 text-left font-bold">用户 OpenID</th>
                <th className="px-4 py-3 text-center font-bold">类型</th>
                <th className="px-4 py-3 text-right font-bold">变动</th>
                <th className="px-4 py-3 text-right font-bold">变动前</th>
                <th className="px-4 py-3 text-right font-bold">变动后</th>
                <th className="px-4 py-3 text-left font-bold">备注</th>
                <th className="px-4 py-3 text-left font-bold">操作人</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {logs.map(entry => {
                const typeInfo = LOG_TYPE_LABELS[entry.type] || { label: entry.type, color: 'text-gray-500 bg-gray-50 border-gray-200' };
                return (
                  <tr key={entry._id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 text-gray-500 tabular-nums whitespace-nowrap">
                      {formatDate(entry.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-[10px] text-gray-500 tracking-wider">{entry._openid}</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-block px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest border ${typeInfo.color}`}>
                        {typeInfo.label}
                      </span>
                    </td>
                    <td className={`px-4 py-3 text-right font-bold tabular-nums ${entry.amount >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                      {entry.amount >= 0 ? '+' : ''}{entry.amount}
                    </td>
                    <td className="px-4 py-3 text-right text-gray-400 tabular-nums">{entry.oldPoints}</td>
                    <td className="px-4 py-3 text-right font-bold text-black tabular-nums">{entry.newPoints}</td>
                    <td className="px-4 py-3 text-gray-500 max-w-[200px] truncate" title={entry.reason || ''}>
                      {entry.reason || '—'}
                    </td>
                    <td className="px-4 py-3 text-gray-600 font-bold whitespace-nowrap">
                      {entry.adminUser || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="p-4 border-t border-gray-200 flex items-center justify-between">
          <span className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">
            第 {page} / {totalPages} 页
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage(p => p - 1)}
              className="p-2 border border-gray-200 disabled:opacity-30 hover:border-black transition-colors"
            ><ChevronLeft size={14} /></button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage(p => p + 1)}
              className="p-2 border border-gray-200 disabled:opacity-30 hover:border-black transition-colors"
            ><ChevronRight size={14} /></button>
          </div>
        </div>
      )}
    </div>
  );
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}
