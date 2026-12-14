/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('subtrack_user') || 'null'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('subtrack_token')));

  useEffect(() => {
    const token = localStorage.getItem('subtrack_token');
    if (!token) return;
    api.get('/auth/me')
      .then(({ data }) => { setUser(data.user); localStorage.setItem('subtrack_user', JSON.stringify(data.user)); })
      .catch(() => { localStorage.removeItem('subtrack_token'); localStorage.removeItem('subtrack_user'); setUser(null); })
      .finally(() => setLoading(false));
  }, []);

  const authenticate = (data) => {
    localStorage.setItem('subtrack_token', data.token);
    localStorage.setItem('subtrack_user', JSON.stringify(data.user));
    setUser(data.user);
  };
  const logout = () => {
    localStorage.removeItem('subtrack_token');
    localStorage.removeItem('subtrack_user');
    setUser(null);
  };
  return <AuthContext.Provider value={{ user, setUser, loading, authenticate, logout }}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
