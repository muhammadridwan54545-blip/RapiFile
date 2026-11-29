import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { DuplicateGroup } from '../types';
import { formatBytes, formatDate } from '../services/formatters';
import { useApp } from '../context/AppContext';
import {
  Copy,
  Trash2,
  Folder,
  ExternalLink,
  ShieldCheck,
  RefreshCw
} from 'lucide-react';

export const Duplicates: React.FC = () => {
  const { showToast, refreshStats } = useApp();
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState({ scannedGroups: 0, totalSizeGroups: 0 });
  const [limit, setLimit] = useState(50);
  const [duplicateData, setDuplicateData] = useState<{
    totalGroups: number;
    totalDuplicates: number;
    totalWastedBytes: number;
    groups: DuplicateGroup[];
  }>({
    totalGroups: 0,
    totalDuplicates: 0,
    totalWastedBytes: 0,
    groups: []
  });

  const loadDuplicates = async (customLimit = limit, isPoll = false) => {
    if (!isPoll) setLoading(true);
    try {
      const data = await api.getDuplicates(customLimit);
      setDuplicateData({
        totalGroups: data.totalGroups,
        totalDuplicates: data.totalDuplicates,
        totalWastedBytes: data.totalWastedBytes,
        groups: data.groups,
      });
      setProgress({
        scannedGroups: data.scannedGroups || 0,
        totalSizeGroups: data.totalSizeGroups || 0,
      });
      if (data.scanning) {
        // Scan masih jalan di latar belakang — polling akan mengambil progresnya.
        setScanning(true);
        setLoading(false);
      } else {
        setScanning(false);
        setLoading(false);
        if (!isPoll) {
          if (data.totalDuplicates === 0) {
            showToast('Tidak ada file duplikat identik (SHA-256) yang terdeteksi.', 'info');
          } else {
            showToast(`Ditemukan ${data.totalDuplicates} file duplikat identik!`, 'success');
          }
        }
      }
    } catch (err: any) {
      setScanning(false);
      setLoading(false);
      showToast(err.message, 'error');
    }
  };

  useEffect(() => {
    loadDuplicates(limit);
  }, [limit]);

  // Selama scan berjalan, ambil progres tiap 2 detik (respons instan, tanpa timeout).
  useEffect(() => {
    if (!scanning) return;
    const t = setInterval(() => {
      loadDuplicates(limit, true);
    }, 2000);
    return () => clearInterval(t);
  }, [scanning, limit]);

  const handleRescan = async () => {
    try {
      await api.rescanDuplicates(limit);
      setScanning(true);
      loadDuplicates(limit, true);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteCopy = async (fileId: number, fileName: string) => {
    if (!confirm(`Hapus salinan duplikat "${fileName}"?\n\nTindakan ini menghapus salinan file fisik tersebut dari hard disk.`)) {
      return;
    }

    try {
      await api.deleteDuplicate(fileId);
      showToast(`Salinan "${fileName}" berhasil dihapus.`, 'success');
      // Hasil duplikat yang tersimpan jadi basi — pindai ulang (cepat, hash sudah tersimpan).
      handleRescan();
      refreshStats();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleReveal = async (filePath: string) => {
    try {
      await api.revealFile(filePath);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleOpen = async (filePath: string) => {
    try {
      await api.openFile(filePath);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Copy className="w-5 h-5 text-indigo-500" />
            <span>Duplicate Finder (P1 §5.8)</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Temukan file kembar berdasarkan ukuran dan verifikasi hash konten kriptografis SHA-256
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
            className="px-2.5 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-800 dark:text-slate-200"
          >
            <option value="25">25 Kelompok Terbesar</option>
            <option value="50">50 Kelompok Terbesar</option>
            <option value="100">100 Kelompok Terbesar</option>
          </select>

          <button
            onClick={handleRescan}
            disabled={loading || scanning}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-lg text-xs font-semibold shadow-xs transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading || scanning ? 'animate-spin' : ''}`} />
            <span>{scanning ? 'Memindai...' : 'Pindai Duplikat Ulang'}</span>
          </button>
        </div>
      </div>

      {/* Summary Card */}
      <div className="p-5 bg-gradient-to-r from-indigo-50 to-blue-50 dark:from-slate-900 dark:to-slate-800 border border-indigo-200/80 dark:border-slate-800 rounded-xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
            Potensi Penghematan Ruang
          </span>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">
            {formatBytes(duplicateData.totalWastedBytes)}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Terdiri dari <strong>{duplicateData.totalDuplicates}</strong> file salinan ekstra di {duplicateData.totalGroups} kelompok duplikat.
          </p>
        </div>

        <div className="p-3 bg-white/80 dark:bg-slate-800/80 rounded-lg border border-slate-200/60 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 max-w-sm">
          <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200 mb-1">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Perlindungan Duplikat (PRD §5.8)</span>
          </div>
          RapiFile tidak menghapus duplikat secara otomatis. Anda memilih sendiri salinan mana yang ingin disimpan atau dihapus secara aman.
        </div>
      </div>

      {/* Progress pemindaian latar belakang */}
      {scanning && (
        <div className="p-4 bg-white dark:bg-slate-900 border border-indigo-200 dark:border-slate-800 rounded-xl">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 text-indigo-500 animate-spin" />
              Memindai duplikat di latar belakang...
            </span>
            <span className="text-slate-500 font-mono">
              {progress.scannedGroups.toLocaleString('id-ID')} / {progress.totalSizeGroups.toLocaleString('id-ID')} kelompok ukuran
              {progress.totalSizeGroups > 0 && ` (${Math.round((progress.scannedGroups / progress.totalSizeGroups) * 100)}%)`}
            </span>
          </div>
          <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-500 transition-all"
              style={{ width: `${progress.totalSizeGroups > 0 ? Math.round((progress.scannedGroups / progress.totalSizeGroups) * 100) : 0}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            Pemindaian pertama bisa makan waktu beberapa menit di hard disk (ribuan file belum pernah di-hash).
            Aplikasi tetap bisa dipakai — hasil yang sudah ketemu tampil di bawah sambil menunggu.
            {duplicateData.totalGroups > 0 && ` Sejauh ini: ${duplicateData.totalGroups} grup, hemat ${formatBytes(duplicateData.totalWastedBytes)}.`}
          </p>
        </div>
      )}

      {/* Groups List */}
      {loading && duplicateData.groups.length === 0 ? (
        <div className="py-20 text-center text-xs text-slate-400">
          <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <span>Menganalisis file duplikat dengan fast-hash SHA-256...</span>
        </div>
      ) : duplicateData.groups.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <ShieldCheck className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">Tidak ada duplikat yang terdeteksi</h3>
          <p className="text-xs text-slate-400 mt-1">File Anda bersih dan tidak memiliki salinan ganda yang membuang ruang penyimpanan.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {duplicateData.groups.map((group, gIdx) => (
            <div
              key={group.hash || gIdx}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs"
            >
              {/* Group Header */}
              <div className="p-4 bg-slate-50/80 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 flex items-center justify-center font-bold text-[11px]">
                    #{gIdx + 1}
                  </span>
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {group.files[0]?.name}
                    </span>
                    <span className="text-slate-400 font-mono text-[10px] ml-2">
                      (Ukuran per file: {formatBytes(group.sizeBytes)})
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                    Membuang {formatBytes(group.wastedBytes)} ({group.copiesCount} salinan)
                  </span>
                </div>
              </div>

              {/* Duplicate items */}
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {group.files.map((file, fIdx) => (
                  <div
                    key={file.id}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                          Salinan {fIdx + 1}
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{file.name}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 font-mono mt-1 break-all" title={file.path}>
                        {file.path}
                      </p>
                      <span className="text-[10px] text-slate-400 mt-0.5 block">
                        Dimodifikasi: {formatDate(file.modified_at)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <button
                        onClick={() => handleOpen(file.path)}
                        title="Buka File"
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleReveal(file.path)}
                        title="Tampilkan di Windows Explorer"
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-amber-600 transition-colors"
                      >
                        <Folder className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteCopy(file.id, file.name)}
                        title="Hapus Salinan Duplikat Ini"
                        className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-950 dark:hover:bg-red-900 text-red-600 dark:text-red-300 font-medium transition-colors flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus Salinan</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
