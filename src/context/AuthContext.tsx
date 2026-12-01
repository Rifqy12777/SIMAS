import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User, NotificationItem } from '../types';
import { api, setAccessToken } from '../services/api';

interface AuthContextType {
  user: User | null;
  authLoading: boolean;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  notifications: NotificationItem[];
  unreadCount: number;
  login: (u: User, token: string) => void;
  logout: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function triggerBadgeRefresh() {
  window.dispatchEvent(new CustomEvent('simas:refresh-badges'));
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const fetchNotifs = useCallback(async (activeUser?: User | null) => {
    const target = activeUser ?? user;
    if (!target) return;
    try {
      const list = await api.getNotifications(target.id);
      setNotifications(list);
    } catch {
      // Handled silently or by 401 interceptor
    }
  }, [user]);

  // Verify existing HttpOnly cookie session on initial load & purge any legacy localStorage tokens
  useEffect(() => {
    localStorage.removeItem('simas_token');
    localStorage.removeItem('simas_user');

    let mounted = true;
    api
      .getMe()
      .then(res => {
        if (mounted && res.user) {
          setUser(res.user);
        }
      })
      .catch(() => {
        if (mounted) {
          setAccessToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (mounted) {
          setAuthLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Listen for 401 unauthorized events from API client
  useEffect(() => {
    const handleUnauthorized = () => {
      setAccessToken(null);
      setUser(null);
      setNotifications([]);
      setSessionNotice('Sesi Anda telah berakhir. Silakan masuk kembali.');
    };
    window.addEventListener('simas:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('simas:unauthorized', handleUnauthorized);
  }, []);

  useEffect(() => {
    if (user) {
      fetchNotifs(user);
    } else {
      setNotifications([]);
    }
  }, [user, fetchNotifs]);

  const login = (newUser: User, token: string) => {
    setAccessToken(token);
    setSessionNotice(null);
    setUser(newUser);
  };

  const logout = async () => {
    try {
      await api.logout();
    } catch {}
    setAccessToken(null);
    localStorage.removeItem('simas_token');
    localStorage.removeItem('simas_user');
    setNotifications([]);
    setUser(null);
  };

  const markAsRead = async (id: string) => {
    try {
      await api.markNotificationRead(id);
      setNotifications(prev => prev.map(n => (n.id === id ? { ...n, is_read: true } : n)));
    } catch {}
  };

  const markAllAsRead = async () => {
    if (!user) return;
    try {
      await api.markAllNotificationsRead(user.id);
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch {}
  };

  const clearSessionNotice = () => setSessionNotice(null);
  const unreadCount = notifications.filter(n => !n.is_read).length;

  return (
    <AuthContext.Provider
      value={{
        user,
        authLoading,
        sessionNotice,
        clearSessionNotice,
        notifications,
        unreadCount,
        login,
        logout,
        refreshNotifications: () => fetchNotifs(),
        markAsRead,
        markAllAsRead
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
