import { useState, useEffect, useCallback } from 'react';
import { Search, ShieldCheck, ShieldOff, UserCog, Loader2 } from 'lucide-react';
import {
  fetchUsers,
  fetchAdmins,
  setUserAdmin,
  type UserProfile,
  type AdminUser,
} from '../api';

const th = 'px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-gray-400';
const td = 'px-4 py-3 text-xs text-gray-600';

export default function Settings() {
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loadingAdmins, setLoadingAdmins] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [toggling, setToggling] = useState<string | null>(null);

  const PAGE_SIZE = 20;

  const loadAdmins = useCallback(async () => {
    setLoadingAdmins(true);
    try {
      const res = await fetchAdmins();
      if (res.success) setAdmins(res.data);
    } catch (err) {
      console.error('Failed to load admins:', err);
    } finally {
      setLoadingAdmins(false);
    }
  }, []);

  const loadUsers = useCallback(async (p: number, kw: string) => {
    setLoadingUsers(true);
    try {
      const res = await fetchUsers({ page: p, pageSize: PAGE_SIZE, keyword: kw });
      if (res.success) {
        setUsers(res.data.list);
        setTotal(res.data.total);
      }
    } catch (err) {
      console.error('Failed to load users:', err);
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  useEffect(() => {
    loadAdmins();
  }, [loadAdmins]);

  useEffect(() => {
    loadUsers(page, keyword);
  }, [page, keyword, loadUsers]);

  async function handleToggleAdmin(userId: string, currentIsAdmin: boolean) {
    setToggling(userId);
    try {
      const res = await setUserAdmin(userId, !currentIsAdmin);
      if (res.success) {
        setUsers(prev => prev.map(u =>
          u._id === userId ? { ...u, isAdmin: !currentIsAdmin } : u
        ));
        await loadAdmins();
      }
    } catch (err) {
      console.error('Failed to toggle admin:', err);
    } finally {
      setToggling(null);
    }
  }

  function handleSearch(val: string) {
    setKeyword(val);
    setPage(1);
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-8 font-sans">
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-bold text-black uppercase tracking-widest">设置</h1>
      </div>

      {/* Current Admins */}
      <div className="bg-white border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
          <UserCog size={14} strokeWidth={1.5} />
          <h2 className="text-xs font-bold uppercase tracking-widest text-black">
            当前管理员
          </h2>
          <span className="ml-auto text-[10px] text-gray-400 tabular-nums">
            {admins.length} 位管理员
          </span>
        </div>

        {loadingAdmins ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 size={16} className="animate-spin text-gray-300" />
          </div>
        ) : admins.length === 0 ? (
          <div className="py-12 text-center text-xs text-gray-400 uppercase tracking-widest">
            暂无管理员，请在下方用户列表中设置
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {admins.map(admin => (
              <div key={admin._id} className="flex items-center gap-4 px-6 py-3">
                <div className="w-8 h-8 rounded-full bg-gray-100 overflow-hidden flex-shrink-0">
                  {admin.avatarTempUrl || admin.avatarUrl ? (
                    <img
                      src={admin.avatarTempUrl || admin.avatarUrl}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[10px] font-bold text-gray-400">
                      {(admin.nickname || '?')[0]}
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-black truncate">
                    {admin.nickname || 'Unknown'}
                  </div>
                  <div className="text-[10px] text-gray-400 font-mono truncate">
                    {admin._openid}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-1 bg-black text-white text-[10px] font-bold uppercase tracking-widest">
                  <ShieldCheck size={10} />
                  Admin
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* User List for Admin Assignment */}
      <div className="bg-white border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="text-xs font-bold uppercase tracking-widest text-black mb-3">
            用户列表
          </h2>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300" />
            <input
              type="text"
              placeholder="搜索 OpenID 或昵称..."
              value={keyword}
              onChange={e => handleSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 border border-gray-200 text-xs placeholder-gray-300 focus:outline-none focus:border-black transition-colors"
            />
          </div>
        </div>

        {loadingUsers ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 size={16} className="animate-spin text-gray-300" />
          </div>
        ) : users.length === 0 ? (
          <div className="py-12 text-center text-xs text-gray-400 uppercase tracking-widest">
            未找到用户
          </div>
        ) : (
          <>
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50">
                  <th className={th}>用户</th>
                  <th className={th}>OpenID</th>
                  <th className={`${th} text-center w-24`}>状态</th>
                  <th className={`${th} text-center w-28`}>操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {users.map(user => {
                  const isAdmin = !!user.isAdmin;
                  const isToggling = toggling === user._id;
                  return (
                    <tr key={user._id} className="hover:bg-gray-50 transition-colors">
                      <td className={td}>
                        <div className="flex items-center gap-3">
                          <div className="w-7 h-7 rounded-full bg-gray-100 overflow-hidden flex-shrink-0">
                            {user.avatarTempUrl || user.avatarUrl ? (
                              <img
                                src={user.avatarTempUrl || user.avatarUrl}
                                alt=""
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[10px] font-bold text-gray-400">
                                {(user.nickname || '?')[0]}
                              </div>
                            )}
                          </div>
                          <span className="font-medium text-black truncate max-w-[160px]">
                            {user.nickname || '—'}
                          </span>
                        </div>
                      </td>
                      <td className={`${td} font-mono text-[10px] text-gray-400 max-w-[200px] truncate`}>
                        {user._openid}
                      </td>
                      <td className={`${td} text-center`}>
                        {isAdmin ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-black uppercase tracking-widest">
                            <ShieldCheck size={10} />
                            管理员
                          </span>
                        ) : (
                          <span className="text-[10px] text-gray-300 uppercase tracking-widest">
                            普通用户
                          </span>
                        )}
                      </td>
                      <td className={`${td} text-center`}>
                        <button
                          disabled={isToggling}
                          onClick={() => handleToggleAdmin(user._id, isAdmin)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest border transition-colors ${
                            isAdmin
                              ? 'border-red-200 text-red-500 hover:bg-red-50'
                              : 'border-gray-200 text-gray-600 hover:bg-black hover:text-white hover:border-black'
                          } ${isToggling ? 'opacity-50 cursor-not-allowed' : ''}`}
                        >
                          {isToggling ? (
                            <Loader2 size={10} className="animate-spin" />
                          ) : isAdmin ? (
                            <ShieldOff size={10} />
                          ) : (
                            <ShieldCheck size={10} />
                          )}
                          {isAdmin ? '移除管理员' : '设为管理员'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-6 py-3 border-t border-gray-100">
                <span className="text-[10px] text-gray-400 uppercase tracking-widest">
                  共 {total} 位用户
                </span>
                <div className="flex items-center gap-2">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage(p => p - 1)}
                    className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest border border-gray-200 hover:bg-black hover:text-white hover:border-black transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    上一页
                  </button>
                  <span className="text-[10px] tabular-nums text-gray-500">
                    {page} / {totalPages}
                  </span>
                  <button
                    disabled={page >= totalPages}
                    onClick={() => setPage(p => p + 1)}
                    className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest border border-gray-200 hover:bg-black hover:text-white hover:border-black transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    下一页
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
