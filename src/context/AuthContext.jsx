import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { setMemoryAuthToken } from '../utils/api';

const AuthContext = createContext(null);

function clearPersistedAuthStorage() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.removeItem('cbc_token');
    window.localStorage?.removeItem('cbc_user');
    window.localStorage?.removeItem('token');
    window.localStorage?.removeItem('authToken');
    window.localStorage?.removeItem('jwt');
    window.sessionStorage?.removeItem('cbc_token');
    window.sessionStorage?.removeItem('cbc_user');
    window.sessionStorage?.removeItem('token');
    window.sessionStorage?.removeItem('authToken');
    window.sessionStorage?.removeItem('jwt');
  } catch {
    // Ignore storage cleanup errors
  }
}

export function AuthProvider({ children }) {
  // Keep auth strictly in memory so CBC Manager always asks to log in on reload
  const [user, setUser] = useState(null);
  const [token, setToken] = useState('');

  useEffect(() => {
    clearPersistedAuthStorage();
    setMemoryAuthToken('');
  }, []);

  const login = useCallback((userData, jwtToken = '') => {
    clearPersistedAuthStorage();
    const cleanToken = jwtToken ? String(jwtToken).trim() : '';
    setMemoryAuthToken(cleanToken);
    setUser(userData || null);
    setToken(cleanToken);
  }, []);

  const logout = useCallback(() => {
    clearPersistedAuthStorage();
    setMemoryAuthToken('');
    setUser(null);
    setToken('');
  }, []);

  const hasRole = useCallback(
    (...allowedRoles) => {
      if (!user) return false;
      const role = String(
        user.role || (user.is_anonymous ? 'anonymous' : '')
      ).toLowerCase();
      return allowedRoles
        .flat()
        .filter(Boolean)
        .some((r) => String(r).toLowerCase() === role);
    },
    [user]
  );

  return (
    <AuthContext.Provider value={{ user, token, hasRole, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);