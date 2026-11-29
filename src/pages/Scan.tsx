import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { ScanLocation } from '../types';
import { formatBytes } from '../services/formatters';
import { useApp } from '../context/AppContext';
import {
  Radar,
  Play,
  Square,
  CheckCircle2,
  AlertTriangle,
  FolderTree,
  ArrowRight
} from 'lucide-react';

export const Scan: React.FC = () => {
  const { scanProgress, showToast, refreshStats, setActivePage } = useApp();
  const [locations, setLocations] = useState<ScanLocation[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [selectAll, setSelectAll] = useState(true);

  useEffect(() => {
    api.getLocations().then((data) => {
      setLocations(data);
      const activeIds = data.filter(l => l.is_active === 1 && l.existsOnDisk).map(l => l.id);
      setSelectedIds(activeIds);
    });
  }, []);

  const handleSelectAllToggle = () => {
    if (selectAll) {
      setSelectedIds([]);
      setSelectAll(false);
    } else {
      const activeIds = locations.filter(l => l.existsOnDisk).map(l => l.id);
      setSelectedIds(activeIds);
      setSelectAll(true);
    }
  };

  const handleItemToggle = (id: number) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(prev => prev.filter(i => i !== id));
      setSelectAll(false);
    } else {
      setSelectedIds(prev => [...prev, id]);
    }
  };

  const handleStartScan = async () => {
    if (selectedIds.length === 0) {
      showToast('Pilih minimal satu lokasi untuk dipindai.', 'error');
      return;
    }

    try {
      await api.startScan(selectedIds);
      showToast('Pemindaian dimulai di latar belakang...', 'info');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleCancelScan = async () => {
    try {
      await api.cancelScan();
      showToast('Permintaan pembatalan pemindaian dikirim.', 'info');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Smart Scan (P0 §5.3)</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Pindai subfolder secara rekursif, ekstrak metadata lokal ke SQLite, dan siapkan rekomendasi penataan
        </p>
      </div>

      {/* Active Scanning Status Banner */}
      {scanProgress.isRunning ? (
        <div className="p-6 bg-white dark:bg-slate-900 border-2 border-blue-500/40 rounded-2xl shadow-lg shadow-blue-500/5 space-y-4 animate-pulse-subtle">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md">
                <Radar className="w-5 h-5 animate-spin" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Pemindaian Sedang Berjalan...</h3>
                <p className="text-xs text-slate-400 font-mono truncate max-w-md" title={scanProgress.currentPath}>
                  {scanProgress.currentPath || 'Menganalisis direktori...'}
                </p>
              </div>
            </div>

            <button
              onClick={handleCancelScan}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-100 hover:bg-red-200 dark:bg-red-950 dark:hover:bg-red-900 text-red-700 dark:text-red-300 text-xs font-semibold transition-colors"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Hentikan Scan</span>
            </button>
          </div>

          {/* Animated Progress Bar */}
          <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-blue-600 rounded-full animate-indeterminate" />
          </div>

          {/* Live Metrics */}
          <div className="grid grid-cols-3 gap-3 pt-2 text-center text-xs border-t border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-slate-400 text-[11px]">File Ditemukan:</span>
              <p className="text-base font-bold text-slate-900 dark:text-white">
                {scanProgress.filesCount.toLocaleString('id-ID')}
              </p>
            </div>
            <div>
              <span className="text-slate-400 text-[11px]">Ukuran Terindeks:</span>
              <p className="text-base font-bold text-slate-900 dark:text-white">
                {formatBytes(scanProgress.bytesCount)}
              </p>
            </div>
            <div>
              <span className="text-slate-400 text-[11px]">Item Terkunci / Dilewati:</span>
              <p className="text-base font-bold text-amber-500">
                {scanProgress.errorsCount}
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* Ready to Scan Banner */
        <div className="p-6 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-slate-900 dark:to-slate-800/80 border border-blue-200/80 dark:border-slate-800 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Siap Melakukan Pemindaian Cerdas</h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg">
              {selectedIds.length} folder dipilih. Pemindaian hanya membaca metadata (nama, ekstensi, ukuran, tanggal modifikasi) tanpa memindahkan atau mengubah file Anda.
            </p>
          </div>

          <button
            onClick={handleStartScan}
            disabled={selectedIds.length === 0}
            className="flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 transition-all shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Mulai Pemindaian Sekarang</span>
          </button>
        </div>
      )}

      {/* Target Location Selection */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-900 dark:text-white">
            Pilih Folder Sasaran Pemindaian
          </span>
          <button
            type="button"
            onClick={handleSelectAllToggle}
            className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-medium"
          >
            {selectAll ? 'Hapus Pilihan Semua' : 'Pilih Semua Lokasi'}
          </button>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {locations.map((loc) => {
            const isSelected = selectedIds.includes(loc.id);
            return (
              <label
                key={loc.id}
                className={`p-4 flex items-center justify-between gap-4 cursor-pointer hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors ${
                  !loc.existsOnDisk ? 'opacity-40 pointer-events-none' : ''
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    disabled={!loc.existsOnDisk}
                    onChange={() => handleItemToggle(loc.id)}
                    className="w-4 h-4 text-blue-600 rounded border-slate-300 dark:border-slate-700 focus:ring-blue-500"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{loc.name}</span>
                      <span className="text-[10px] text-slate-400 font-mono truncate max-w-sm">({loc.path})</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Terakhir dipindai: {loc.last_scanned_at || 'Belum pernah'} • {loc.file_count} file ({formatBytes(loc.total_bytes)})
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {formatBytes(loc.total_bytes)}
                  </span>
                </div>
              </label>
            );
          })}
        </div>
      </div>

      {/* Post-Scan Next Step Callout */}
      <div className="p-4 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-between">
        <div>
          <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">Setelah Pemindaian Selesai:</h4>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Gunakan fitur <strong>Smart Sort</strong> untuk mendapatkan rekomendasi penataan kategori dokumen, gambar, video, dan arsip secara terstruktur.
          </p>
        </div>
        <button
          onClick={() => setActivePage('sort')}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 transition-all shrink-0"
        >
          <span>Buka Smart Sort</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
