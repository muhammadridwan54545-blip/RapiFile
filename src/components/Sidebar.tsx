import React from 'react';
import { useApp, PageId } from '../context/AppContext';
import {
  LayoutDashboard,
  FolderOpen,
  HardDrive,
  Radar,
  Sparkles,
  Copy,
  PieChart,
  Edit3,
  History,
  Settings,
  ShieldCheck,
  Activity
} from 'lucide-react';

interface NavItem {
  id: PageId;
  label: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
  isP1?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'files', label: 'Semua File', icon: FolderOpen },
  { id: 'locations', label: 'Lokasi Pemindaian', icon: HardDrive },
  { id: 'scan', label: 'Smart Scan', icon: Radar },
  { id: 'sort', label: 'Smart Sort', icon: Sparkles, badge: 'Cerdas' },
  { id: 'duplicates', label: 'Duplicate Finder', icon: Copy, isP1: true },
  { id: 'analyzer', label: 'File Analyzer', icon: PieChart, isP1: true },
  { id: 'rename', label: 'Smart Rename', icon: Edit3, isP1: true },
  { id: 'history', label: 'Riwayat & Undo', icon: History },
  { id: 'settings', label: 'Pengaturan', icon: Settings }
];

export const Sidebar: React.FC = () => {
  const { activePage, setActivePage, scanProgress } = useApp();

  return (
    <aside className="w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between select-none">
      {/* Brand Header */}
      <div>
        <div className="px-5 py-5 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 text-white flex items-center justify-center shadow-md shadow-blue-500/20">
            <Sparkles className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white">RapiFile</span>
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                v1.1
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Desktop File Organizer</p>
          </div>
        </div>

        {/* Navigation Menu */}
        <nav className="p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActivePage(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 font-semibold">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer System Status */}
      <div className="p-4 border-t border-slate-200/80 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/50">
        {scanProgress.isRunning ? (
          <div className="p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200/60 dark:border-blue-900/60 mb-2">
            <div className="flex items-center gap-2 text-xs font-medium text-blue-700 dark:text-blue-300">
              <Activity className="w-3.5 h-3.5 animate-spin" />
              <span>Memindai...</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
              {scanProgress.filesCount} file terdeteksi
            </p>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-[11px] text-emerald-600 dark:text-emerald-400 mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Mode Lokal & Offline Aman</span>
          </div>
        )}
        <p className="text-[10px] text-slate-400 dark:text-slate-500 text-center">
          Tidak ada file yang diunggah ke cloud.
        </p>
      </div>
    </aside>
  );
};
