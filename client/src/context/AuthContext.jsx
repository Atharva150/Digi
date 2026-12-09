import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [demoVerificationToken, setDemoVerificationToken] = useState(null);

  const loadUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest('/auth/me');
      setUser(data.user);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  async function login(credentials) {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials)
    });
    setStoredToken(data.token);
    setUser(data.user);
    return data;
  }

  async function register(payload) {
    const data = await apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    setStoredToken(data.token);
    setUser(data.user);
    if (data.verificationDemoToken) {
      setDemoVerificationToken(data.verificationDemoToken);
    }
    return data;
  }

  async function logout() {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // ignore if token already expired
    } finally {
      setStoredToken(null);
      setUser(null);
      setDemoVerificationToken(null);
    }
  }

  async function verifyEmail(token) {
    const data = await apiRequest('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token })
    });
    setUser(data.user);
    setDemoVerificationToken(null);
    return data;
  }

  async function resendVerification() {
    const data = await apiRequest('/auth/resend-verification', { method: 'POST' });
    if (data.verificationDemoToken) {
      setDemoVerificationToken(data.verificationDemoToken);
    }
    return data;
  }

  async function updateAccount(payload) {
    const data = await apiRequest('/auth/account', {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
    setUser(data.user);
    return data;
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        demoVerificationToken,
        login,
        register,
        logout,
        verifyEmail,
        resendVerification,
        updateAccount,
        refreshUser: loadUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
