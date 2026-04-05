import { useState, type FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { AlertTriangle, Eye, EyeOff } from 'lucide-react';

export default function Login() {
  const { login, changePassword, mustChangePassword, isAuthenticated } = useAuth();

  if (isAuthenticated && mustChangePassword) {
    return <ForceChangePassword changePassword={changePassword} />;
  }

  return <LoginForm login={login} />;
}

function LoginForm({ login }: { login: (u: string, p: string) => Promise<void> }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPwd, setShowPwd] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(username, password);
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-white flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-12">
          <div className="w-14 h-14 bg-black flex items-center justify-center text-white text-xl font-bold uppercase tracking-widest mb-6">
            FB
          </div>
          <h1 className="text-xs font-bold uppercase tracking-[0.3em] text-black">
            Fairway Beast
          </h1>
          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mt-2">
            Admin Console
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500">
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={e => setUsername(e.target.value)}
              className="w-full px-4 py-3 border border-gray-200 text-sm font-medium text-black placeholder-gray-300 outline-none focus:border-black transition-colors"
              placeholder="Enter username"
              autoComplete="username"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500">
              Password
            </label>
            <div className="relative">
              <input
                type={showPwd ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full px-4 py-3 pr-12 border border-gray-200 text-sm font-medium text-black placeholder-gray-300 outline-none focus:border-black transition-colors"
                placeholder="Enter password"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                onClick={() => setShowPwd(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-600 transition-colors"
                tabIndex={-1}
              >
                {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {error && (
            <div className="px-4 py-3 bg-black text-white text-xs font-bold uppercase tracking-widest">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 bg-black text-white text-xs font-bold uppercase tracking-widest hover:bg-gray-900 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? 'Authenticating...' : 'Sign In'}
          </button>
        </form>

        <p className="text-center text-[10px] text-gray-300 uppercase tracking-widest mt-12">
          Fairway Beast Admin v1.0
        </p>
      </div>
    </div>
  );
}

function ForceChangePassword({ changePassword }: { changePassword: (p: string) => Promise<void> }) {
  const { logout } = useAuth();
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPwd, setShowPwd] = useState(false);

  const isValid = newPwd.length >= 8 && newPwd === confirmPwd;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isValid) return;
    setError('');
    setLoading(true);
    try {
      await changePassword(newPwd);
    } catch (err: any) {
      setError(err.message || 'Password change failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-white flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <div className="w-12 h-12 bg-black flex items-center justify-center mb-4">
            <AlertTriangle size={20} className="text-white" />
          </div>
          <h1 className="text-xs font-bold uppercase tracking-[0.2em] text-black">
            修改密码
          </h1>
          <p className="text-[10px] text-gray-400 mt-2 text-center leading-relaxed max-w-[280px]">
            首次登录必须修改密码。新密码至少 8 位，且不能与系统生成的初始密码相同。
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500">
              New Password
            </label>
            <div className="relative">
              <input
                type={showPwd ? 'text' : 'password'}
                value={newPwd}
                onChange={e => setNewPwd(e.target.value)}
                className="w-full px-4 py-3 pr-12 border border-gray-200 text-sm font-medium text-black placeholder-gray-300 outline-none focus:border-black transition-colors"
                placeholder="At least 8 characters"
                autoComplete="new-password"
                required
                minLength={8}
              />
              <button
                type="button"
                onClick={() => setShowPwd(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-600 transition-colors"
                tabIndex={-1}
              >
                {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500">
              Confirm Password
            </label>
            <input
              type="password"
              value={confirmPwd}
              onChange={e => setConfirmPwd(e.target.value)}
              className={`w-full px-4 py-3 border text-sm font-medium text-black placeholder-gray-300 outline-none transition-colors ${
                confirmPwd && confirmPwd !== newPwd
                  ? 'border-red-300 focus:border-red-500'
                  : 'border-gray-200 focus:border-black'
              }`}
              placeholder="Re-enter new password"
              autoComplete="new-password"
              required
            />
            {confirmPwd && confirmPwd !== newPwd && (
              <p className="text-[10px] text-red-500">Passwords do not match</p>
            )}
          </div>

          {error && (
            <div className="px-4 py-3 bg-black text-white text-xs font-bold uppercase tracking-widest">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !isValid}
            className="w-full py-3.5 bg-black text-white text-xs font-bold uppercase tracking-widest hover:bg-gray-900 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? 'Saving...' : 'Change Password'}
          </button>

          <button
            type="button"
            onClick={logout}
            className="w-full py-2.5 text-[10px] font-bold uppercase tracking-widest text-gray-400 hover:text-black transition-colors"
          >
            Cancel &amp; Logout
          </button>
        </form>
      </div>
    </div>
  );
}
