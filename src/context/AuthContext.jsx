import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // Keep auth strictly in memory so CBC Manager always asks to log in on reload
  const [user, setUser] = useState(null);
  const [token, setToken] = useState('');

  useEffect(() => {
    localStorage.removeItem('cbc_token');
    localStorage.removeItem('cbc_user');
    sessionStorage.removeItem('cbc_token');
    sessionStorage.removeItem('cbc_user');
  }, []);

  const login = (userData, jwtToken = '') => {
    localStorage.removeItem('cbc_token');
    localStorage.removeItem('cbc_user');
    setUser(userData);
    setToken(jwtToken);
  };

  const logout = () => {
    localStorage.removeItem('cbc_token');
    localStorage.removeItem('cbc_user');
    setUser(null);
    setToken('');
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);