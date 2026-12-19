/**
 * ============================================================================
 * @file src/context/AuthContext.jsx
 * @description In-memory authentication context for CBC Manager.
 *              Delegates token persistence cleanup/sync to `src/utils/api.js`
 *              (`setMemoryAuthToken` & `clearMemoryAuthToken`) so storage keys
 *              are managed in a single place.
 *
 * Updates in this revision:
 *  - Removed the mount `useEffect` that called `clearAllAuthStorage()`, which
 *    could wipe tokens/session state if the provider remounts or hydrates.
 *  - Kept `login()` and `logout()` explicit and idempotent so `api.js` and
 *    React state stay in sync.
 * ============================================================================
 */

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
} from 'react';
import { setMemoryAuthToken, clearMemoryAuthToken } from '../utils/api';

const AuthContext = createContext(null);

function clearAllAuthStorage() {
  clearMemoryAuthToken();
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.removeItem('cbc_user');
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

  const login = useCallback((userData, jwtToken = '') => {
    clearAllAuthStorage();
    const cleanToken = jwtToken ? String(jwtToken).trim() : '';
    setMemoryAuthToken(cleanToken);
    setUser(userData || null);
    setToken(cleanToken);
  }, []);

  const logout = useCallback(() => {
    clearAllAuthStorage();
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