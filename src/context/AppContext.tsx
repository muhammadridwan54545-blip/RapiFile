import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../services/api';
import { DashboardStats } from '../types';

export type PageId =
  | 'dashboard'
  | 'files'
  | 'locations'
  | 'scan'
  | 'sort'
  | 'duplicates'
  | 'analyzer'
  | 'rename'
  | 'history'
  | 'settings';

interface Toast {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface AppContextType {
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  stats: DashboardStats | null;
  refreshStats: () => Promise<void>;
  scanProgress: {
    isRunning: boolean;
    currentPath: string;
    filesCount: number;
    bytesCount: number;
    errorsCount: number;
    status?: string;
  };
  toasts: Toast[];
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  removeToast: (id: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('rapifile_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [scanProgress, setScanProgress] = useState({
    isRunning: false,
    currentPath: '',
    filesCount: 0,
    bytesCount: 0,
    errorsCount: 0,
    status: 'idle'
  });

  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('rapifile_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  };

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts(prev => [...prev, { id, type, message }]);
    setTimeout(() => {
      removeToast(id);
    }, 4500);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const refreshStats = async () => {
    try {
      const data = await api.getDashboardStats();
      setStats(data);
      if (data.scanStatus) {
        setScanProgress(prev => ({
          ...prev,
          isRunning: data.scanStatus.isRunning,
          currentPath: data.scanStatus.currentPath,
          filesCount: data.scanStatus.filesCount,
          bytesCount: data.scanStatus.bytesCount,
          errorsCount: data.scanStatus.errorsCount
        }));
      }
    } catch {
      // Ignore initial offline load
    }
  };

  // Dengarkan Server-Sent Events (SSE) untuk live scan updates
  useEffect(() => {
    refreshStats();

    const eventSource = new EventSource('/api/scan/progress');
    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setScanProgress({
          isRunning: data.isRunning ?? false,
          currentPath: data.currentPath || '',
          filesCount: data.filesCount || 0,
          bytesCount: data.bytesCount || 0,
          errorsCount: data.errorsCount || 0,
          status: data.status || 'running'
        });

        if (data.isFinished) {
          refreshStats();
          if (data.status === 'completed') {
            showToast(`Pemindaian selesai: ${data.filesCount} file berhasil diindeks.`, 'success');
          } else if (data.status === 'cancelled') {
            showToast('Pemindaian dibatalkan oleh pengguna.', 'info');
          }
        }
      } catch {}
    };

    return () => {
      eventSource.close();
    };
  }, []);

  return (
    <AppContext.Provider
      value={{
        activePage,
        setActivePage,
        theme,
        toggleTheme,
        stats,
        refreshStats,
        scanProgress,
        toasts,
        showToast,
        removeToast
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
};
