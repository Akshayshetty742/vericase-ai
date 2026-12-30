import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  fetchMe,
  loginUser,
  registerUser,
  getStoredToken,
  setStoredToken,
} from './api';

const AuthContext = createContext(null);

export const DEMO_CREDENTIALS = {
  email: 'reviewer@vericase.ai',
  password: 'demo-password-123',
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));

  useEffect(() => {
    let cancelled = false;
    const existing = getStoredToken();
    if (!existing) {
      setLoading(false);
      return;
    }

    fetchMe()
      .then((profile) => {
        if (!cancelled) {
          setUser(profile);
          setToken(existing);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStoredToken('');
          setToken('');
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const persistSession = useCallback((res) => {
    setStoredToken(res.token);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const login = useCallback(
    async (email, password) => {
      const res = await loginUser({ email, password });
      return persistSession(res);
    },
    [persistSession]
  );

  const register = useCallback(
    async ({ name, email, password, role }) => {
      const res = await registerUser({ name, email, password, role });
      return persistSession(res);
    },
    [persistSession]
  );

  const loginAsDemo = useCallback(async () => {
    const res = await loginUser(DEMO_CREDENTIALS);
    return persistSession(res);
  }, [persistSession]);

  const logout = useCallback(() => {
    setStoredToken('');
    setToken('');
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        login,
        register,
        loginAsDemo,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}
