import { useState, useEffect, useRef, useCallback, type FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { createScanLogin, checkScanLogin, getScanLoginQRCode } from '../api';
import { Loader2, RefreshCw, Smartphone } from 'lucide-react';

type LoginTab = 'password' | 'wechat';

export default function Login() {
  const { login, loginWithToken } = useAuth();
  const [tab, setTab] = useState<LoginTab>('password');

  return (
    <div className="min-h-screen bg-white flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-10">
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

        {/* Tab switcher */}
        <div className="flex border border-gray-200 mb-8">
          <button
            onClick={() => setTab('password')}
            className={`flex-1 py-2.5 text-[10px] font-bold uppercase tracking-widest transition-colors ${
              tab === 'password'
                ? 'bg-black text-white'
                : 'bg-white text-gray-400 hover:text-gray-600'
            }`}
          >
            账号密码
          </button>
          <button
            onClick={() => setTab('wechat')}
            className={`flex-1 py-2.5 text-[10px] font-bold uppercase tracking-widest transition-colors ${
              tab === 'wechat'
                ? 'bg-black text-white'
                : 'bg-white text-gray-400 hover:text-gray-600'
            }`}
          >
            微信扫码
          </button>
        </div>

        {tab === 'password' ? (
          <PasswordLogin login={login} />
        ) : (
          <WeChatScanLogin loginWithToken={loginWithToken} />
        )}

        <p className="text-center text-[10px] text-gray-300 uppercase tracking-widest mt-12">
          Fairway Beast Admin v1.0
        </p>
      </div>
    </div>
  );
}

function PasswordLogin({ login }: { login: (u: string, p: string) => Promise<void> }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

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
        <input
          type="password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          className="w-full px-4 py-3 border border-gray-200 text-sm font-medium text-black placeholder-gray-300 outline-none focus:border-black transition-colors"
          placeholder="Enter password"
          autoComplete="current-password"
          required
        />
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
  );
}

function WeChatScanLogin({ loginWithToken }: { loginWithToken: (token: string, username: string) => void }) {
  const [qrcode, setQrcode] = useState('');
  const [scanToken, setScanToken] = useState('');
  const [status, setStatus] = useState<'loading' | 'ready' | 'scanned' | 'expired' | 'error'>('loading');
  const [error, setError] = useState('');
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mountedRef = useRef(true);

  const stopPolling = useCallback(() => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  }, []);

  const startSession = useCallback(async () => {
    stopPolling();
    setStatus('loading');
    setError('');
    setQrcode('');

    try {
      const createRes = await createScanLogin();
      if (!createRes.success || !createRes.data) {
        throw new Error(createRes.errMsg || 'Failed to create login session');
      }

      const token = createRes.data.token;
      setScanToken(token);

      const qrRes = await getScanLoginQRCode(token);
      if (!qrRes.success || !qrRes.data) {
        throw new Error(qrRes.errMsg || 'Failed to generate QR code');
      }

      if (!mountedRef.current) return;
      setQrcode(qrRes.data.qrcode);
      setStatus('ready');

      pollingRef.current = setInterval(async () => {
        try {
          const checkRes = await checkScanLogin(token);
          if (!mountedRef.current) return;

          if (checkRes.success && checkRes.data) {
            if (checkRes.data.status === 'confirmed' && checkRes.data.jwtToken) {
              stopPolling();
              setStatus('scanned');
              loginWithToken(checkRes.data.jwtToken, checkRes.data.nickname || 'Admin');
            } else if (checkRes.data.status === 'expired' || checkRes.data.status === 'not_found') {
              stopPolling();
              setStatus('expired');
            }
          }
        } catch {
          // polling error, ignore and retry
        }
      }, 2000);
    } catch (err: any) {
      if (!mountedRef.current) return;
      setStatus('error');
      setError(err.message || 'Unknown error');
    }
  }, [stopPolling, loginWithToken]);

  useEffect(() => {
    mountedRef.current = true;
    startSession();
    return () => {
      mountedRef.current = false;
      stopPolling();
    };
  }, [startSession, stopPolling]);

  return (
    <div className="flex flex-col items-center space-y-6">
      <div className="w-[240px] h-[240px] border border-gray-200 flex items-center justify-center bg-gray-50 relative">
        {status === 'loading' && (
          <Loader2 size={24} className="animate-spin text-gray-300" />
        )}

        {status === 'ready' && qrcode && (
          <img src={qrcode} alt="Scan QR Code" className="w-full h-full object-contain" />
        )}

        {status === 'scanned' && (
          <div className="flex flex-col items-center gap-2">
            <div className="w-10 h-10 bg-black rounded-full flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <span className="text-xs font-bold text-black uppercase tracking-widest">登录成功</span>
          </div>
        )}

        {status === 'expired' && (
          <div className="flex flex-col items-center gap-3">
            <span className="text-xs text-gray-400">二维码已过期</span>
            <button
              onClick={startSession}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest border border-gray-200 hover:bg-black hover:text-white hover:border-black transition-colors"
            >
              <RefreshCw size={10} />
              刷新
            </button>
          </div>
        )}

        {status === 'error' && (
          <div className="flex flex-col items-center gap-3 px-4">
            <span className="text-xs text-red-500 text-center">{error}</span>
            <button
              onClick={startSession}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest border border-gray-200 hover:bg-black hover:text-white hover:border-black transition-colors"
            >
              <RefreshCw size={10} />
              重试
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-col items-center gap-2">
        <div className="flex items-center gap-2 text-gray-400">
          <Smartphone size={14} />
          <span className="text-xs font-bold uppercase tracking-widest">
            使用微信扫码登录
          </span>
        </div>
        <p className="text-[10px] text-gray-300 text-center leading-relaxed max-w-[260px]">
          打开微信扫一扫，扫描上方二维码确认登录。仅已授权的管理员账号可登录。
        </p>
      </div>
    </div>
  );
}
