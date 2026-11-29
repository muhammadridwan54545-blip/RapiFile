import React from 'react';
import { useApp } from '../context/AppContext';
import { Sun, Moon, Radar, Shield } from 'lucide-react';

export const Navbar: React.FC = () => {
  const { theme, toggleTheme, setActivePage, scanProgress } = useApp();

  return (
    <header className="h-14 bg-white/80 dark:bg-slate-900/80 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-6 flex items-center justify-between z-10">
      <div className="flex items-center gap-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Windows Local Storage
        </span>
        <span className="text-slate-300 dark:text-slate-700">|</span>
        <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
          <Shield className="w-3.5 h-3.5 text-blue-500" />
          <span>Privasi Terjaga • Rekomendasi Terbimbing</span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {scanProgress.isRunning ? (
          <button
            onClick={() => setActivePage('scan')}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 text-xs font-medium hover:bg-blue-500/20 transition-all border border-blue-500/20 animate-pulse"
          >
            <Radar className="w-3.5 h-3.5 animate-spin" />
            <span>Lihat Progres Scan ({scanProgress.filesCount})</span>
          </button>
        ) : (
          <button
            onClick={() => setActivePage('scan')}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-all shadow-sm"
          >
            <Radar className="w-3.5 h-3.5" />
            <span>Pindai File Baru</span>
          </button>
        )}

        {/* Theme Toggle */}
        <button
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
          className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
};
