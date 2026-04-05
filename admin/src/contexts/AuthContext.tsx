import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';

type Role = 'owner' | 'admin';

interface AuthState {
  token: string | null;
  username: string | null;
  role: Role | null;
  mustChangePassword: boolean;
  accountId: string | null;
}

interface AuthContextValue extends AuthState {
  login: (username: string, password: string) => Promise<void>;
  changePassword: (newPassword: string) => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
  isOwner: boolean;
}

const STORAGE_KEY = 'fb_admin_auth';
const EMPTY: AuthState = { token: null, username: null, role: null, mustChangePassword: false, accountId: null };

const AuthContext = createContext<AuthContextValue | null>(null);

function loadAuth(): AuthState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    return { ...EMPTY, ...JSON.parse(raw) };
  } catch {
    return EMPTY;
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

    setAuth({
      token: data.data.token,
      username: data.data.username,
      role: data.data.role || 'admin',
      mustChangePassword: !!data.data.mustChangePassword,
      accountId: data.data.accountId || null,
    });
  }, []);

  const changePassword = useCallback(async (newPassword: string) => {
    const res = await fetch('/api/auth/change-password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${auth.token}`,
      },
      body: JSON.stringify({ accountId: auth.accountId, newPassword }),
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.errMsg || 'Password change failed');
    }

    setAuth({
      token: data.data.token,
      username: data.data.username,
      role: data.data.role || auth.role,
      mustChangePassword: false,
      accountId: auth.accountId,
    });
  }, [auth.token, auth.accountId]);

  const logout = useCallback(() => {
    setAuth(EMPTY);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        ...auth,
        login,
        changePassword,
        logout,
        isAuthenticated: !!auth.token,
        isOwner: auth.role === 'owner',
      }}
    >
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
