import React from 'react';
import { useApp } from '../context/AppContext';
import { formatBytes, formatDate } from '../services/formatters';
import {
  Files,
  HardDrive,
  FolderTree,
  Sparkles,
  FileText,
  Image,
  Video,
  Music,
  Archive,
  Cpu,
  Code,
  Gamepad2,
  HelpCircle,
  ArrowRight,
  Clock,
  CheckCircle2,
  AlertTriangle,
  FolderCheck
} from 'lucide-react';

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  documents: FileText,
  images: Image,
  videos: Video,
  audio: Music,
  archives: Archive,
  applications: Cpu,
  code: Code,
  games: Gamepad2,
  other: HelpCircle
};

export const Dashboard: React.FC = () => {
  const { stats, setActivePage } = useApp();

  const totalBytes = stats?.totalBytes || 0;

  return (
    <div className="space-y-6">
      {/* Top Banner / Welcome */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 text-white p-6 sm:p-8 shadow-lg shadow-blue-500/10">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 backdrop-blur-md text-xs font-medium mb-3 border border-white/20">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Smart Desktop File Organizer for Windows</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Kendalikan dan Rapikan File Komputer Anda
          </h1>
          <p className="mt-2 text-blue-100 text-xs sm:text-sm leading-relaxed">
            RapiFile membaca dan mengelompokkan file dari Desktop, Downloads, Documents, serta folder khusus Anda secara lokal. Rekomendasi penyortiran selalu membutuhkan persetujuan Anda sebelum dieksekusi.
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              onClick={() => setActivePage('sort')}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-blue-700 text-xs font-semibold hover:bg-blue-50 transition-all shadow-md"
            >
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>Mulai Smart Sort</span>
            </button>
            <button
              onClick={() => setActivePage('scan')}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-700/60 hover:bg-blue-700 text-white text-xs font-semibold border border-white/20 transition-all"
            >
              <span>Kelola Pemindaian</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Decorative background circle */}
        <div className="absolute -right-12 -bottom-12 w-64 h-64 rounded-full bg-white/5 blur-2xl pointer-events-none" />
      </div>

      {/* 4 Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total File Terindeks</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Files className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
              {(stats?.totalFiles || 0).toLocaleString('id-ID')}
            </h3>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">Semua file siap disortir</p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Ukuran Penyimpanan</span>
            <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <HardDrive className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
              {formatBytes(stats?.totalBytes || 0)}
            </h3>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">Dari seluruh lokasi pemindaian</p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Folder Terindeks</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <FolderTree className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
              {(stats?.totalFolders || 0).toLocaleString('id-ID')}
            </h3>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">Struktur direktori terbaca</p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Lokasi Aktif</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <FolderCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
              {stats?.activeLocations || 0} Lokasi
            </h3>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">Desktop, Downloads, & Custom</p>
          </div>
        </div>
      </div>

      {/* Category Breakdown (PRD §5.1) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 rounded-xl p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Distribusi Kategori File</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Pengelompokan otomatis berdasarkan ekstensi file</p>
          </div>
          <button
            onClick={() => setActivePage('files')}
            className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
          >
            <span>Jelajahi Semua File</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Visual Progress Bar */}
        <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex mb-6">
          {(stats?.categories || []).map((cat, idx) => {
            const pct = totalBytes > 0 ? (cat.totalBytes / totalBytes) * 100 : 0;
            if (pct <= 0) return null;
            const colors = [
              'bg-blue-500',
              'bg-emerald-500',
              'bg-purple-500',
              'bg-pink-500',
              'bg-amber-500',
              'bg-red-500',
              'bg-cyan-500',
              'bg-slate-400'
            ];
            return (
              <div
                key={cat.id}
                style={{ width: `${pct}%` }}
                className={`${colors[idx % colors.length]} h-full transition-all`}
                title={`${cat.label}: ${formatBytes(cat.totalBytes)} (${pct.toFixed(1)}%)`}
              />
            );
          })}
        </div>

        {/* Categories Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(stats?.categories || []).map((cat) => {
            const Icon = CATEGORY_ICONS[cat.id] || HelpCircle;
            const pct = totalBytes > 0 ? ((cat.totalBytes / totalBytes) * 100).toFixed(1) : '0';
            return (
              <div
                key={cat.id}
                onClick={() => setActivePage('files')}
                className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-100/60 dark:hover:bg-slate-800/70 transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 shadow-xs flex items-center justify-center text-slate-700 dark:text-slate-300 group-hover:text-blue-600 transition-colors">
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">{cat.label}</span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    {formatBytes(cat.totalBytes)}
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">{pct}%</span>
                </div>
                <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
                  {cat.fileCount.toLocaleString('id-ID')} file
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Two Column: Last Scan Session + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Sesi Pemindaian Terakhir */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 rounded-xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-500" />
                <span>Status Pemindaian Terakhir</span>
              </h3>
              {stats?.lastSession && (
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                  stats.lastSession.status === 'completed'
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                }`}>
                  {stats.lastSession.status === 'completed' ? 'Selesai Sukses' : stats.lastSession.status}
                </span>
              )}
            </div>

            {stats?.lastSession ? (
              <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-400">Waktu Scan:</span>
                  <span className="font-medium">{formatDate(stats.lastSession.completed_at || stats.lastSession.started_at)}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-400">Jumlah File Terpindai:</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{stats.lastSession.files_scanned.toLocaleString('id-ID')} file</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-400">Total Data Terindeks:</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{formatBytes(stats.lastSession.total_bytes)}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-400">Peringatan / Dilewati:</span>
                  <span className={`font-medium ${stats.lastSession.errors_count > 0 ? 'text-amber-500' : 'text-slate-400'}`}>
                    {stats.lastSession.errors_count} item (folder sistem/terkunci)
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400 py-4">Belum ada pemindaian yang dicatat. Jalankan Smart Scan untuk memulai.</p>
            )}
          </div>

          <button
            onClick={() => setActivePage('scan')}
            className="mt-4 w-full py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition-all"
          >
            Buka Kontrol Smart Scan
          </button>
        </div>

        {/* 5 Aktivitas Terakhir */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 rounded-xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                <span>Aktivitas Operasi File Terakhir</span>
              </h3>
              <button
                onClick={() => setActivePage('history')}
                className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline"
              >
                Lihat Riwayat
              </button>
            </div>

            {stats?.recentActivities && stats.recentActivities.length > 0 ? (
              <div className="space-y-2">
                {stats.recentActivities.map((act) => (
                  <div
                    key={act.id}
                    className="p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold uppercase text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                          {act.operation_type}
                        </span>
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {act.success_count} dari {act.total_items} file diproses
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5">{formatDate(act.started_at)}</p>
                    </div>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      act.status === 'completed'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                        : act.status === 'partial'
                        ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                        : 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                    }`}>
                      {act.status}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-slate-400">
                <p>Belum ada operasi pemindahan atau penataan file.</p>
                <p className="text-[11px] mt-1 text-slate-500">File Anda saat ini tetap aman di lokasi aslinya.</p>
              </div>
            )}
          </div>

          <button
            onClick={() => setActivePage('history')}
            className="mt-4 w-full py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition-all"
          >
            Lihat Riwayat & Pembatalan (Undo)
          </button>
        </div>
      </div>
    </div>
  );
};
