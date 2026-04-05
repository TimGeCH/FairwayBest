import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';

interface AuthState {
  token: string | null;
  username: string | null;
  loginType: 'env' | 'wechat_scan' | null;
}

interface AuthContextValue extends AuthState {
  login: (username: string, password: string) => Promise<void>;
  loginWithToken: (token: string, username: string) => void;
  logout: () => void;
  isAuthenticated: boolean;
}

const STORAGE_KEY = 'fb_admin_auth';

const AuthContext = createContext<AuthContextValue | null>(null);

function loadAuth(): AuthState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { token: null, username: null, loginType: null };
    return JSON.parse(raw);
  } catch {
    return { token: null, username: null, loginType: null };
  }
}

function saveAuth(state: AuthState) {
  if (state.token) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>(loadAuth);

  useEffect(() => {
    saveAuth(auth);
  }, [auth]);

  const login = useCallback(async (username: string, password: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.errMsg || 'Login failed');
    }

    setAuth({ token: data.data.token, username: data.data.username, loginType: 'env' });
  }, []);

  const loginWithToken = useCallback((token: string, username: string) => {
    setAuth({ token, username, loginType: 'wechat_scan' });
  }, []);

  const logout = useCallback(() => {
    setAuth({ token: null, username: null, loginType: null });
  }, []);

  return (
    <AuthContext.Provider value={{ ...auth, login, loginWithToken, logout, isAuthenticated: !!auth.token }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function getAuthToken(): string | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw).token ?? null;
  } catch {
    return null;
  }
}
