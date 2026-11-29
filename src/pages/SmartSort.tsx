import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { SortPreviewItem, ScanLocation } from '../types';
import { formatBytes, getCategoryBadgeClass } from '../services/formatters';
import { useApp } from '../context/AppContext';
import {
  Sparkles,
  FolderCheck,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Folder,
  History,
  ShieldAlert,
  Filter
} from 'lucide-react';

export const SmartSort: React.FC = () => {
  const { showToast, refreshStats, setActivePage } = useApp();

  // Settings & Filters
  const [targetBaseDir, setTargetBaseDir] = useState('');
  const [groupBySubfolder, setGroupBySubfolder] = useState('category_ext');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedSourceDir, setSelectedSourceDir] = useState('');
  const [limitCount, setLimitCount] = useState(100);

  const [locations, setLocations] = useState<ScanLocation[]>([]);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [previewItems, setPreviewItems] = useState<SortPreviewItem[]>([]);
  const [conflictsCount, setConflictsCount] = useState(0);

  // Execution
  const [conflictStrategy, setConflictStrategy] = useState<'auto_rename' | 'skip'>('auto_rename');
  const [isExecuting, setIsExecuting] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [executionResult, setExecutionResult] = useState<any>(null);

  useEffect(() => {
    api.getSettings().then((s) => {
      if (s.default_target_dir) {
        setTargetBaseDir(s.default_target_dir);
      }
    });

    api.getLocations().then((locs) => {
      setLocations(locs);
    });
  }, []);

  const handleGeneratePreview = async () => {
    setLoadingPreview(true);
    setExecutionResult(null);
    try {
      const data = await api.getSortPreview({
        targetBaseDir: targetBaseDir || undefined,
        groupBySubfolder,
        category: selectedCategory !== 'all' ? selectedCategory : undefined,
        sourceDirectory: selectedSourceDir || undefined,
        limit: limitCount
      });
      setPreviewItems(data.items);
      setConflictsCount(data.conflictsCount);
      if (data.items.length === 0) {
        showToast('Tidak ada file baru yang perlu disortir sesuai filter saat ini.', 'info');
      } else {
        showToast(`Preview siap: ${data.items.length} rekomendasi pemindahan ditemukan.`, 'success');
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleBrowseTarget = async () => {
    try {
      showToast('Pilih folder tujuan penataan...', 'info');
      const res = await api.browseFolder();
      if (res.selectedPath) {
        setTargetBaseDir(res.selectedPath);
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const toggleItemSelect = (fileId: number) => {
    setPreviewItems(prev =>
      prev.map(item => (item.fileId === fileId ? { ...item, selected: !item.selected } : item))
    );
  };

  const toggleSelectAll = (select: boolean) => {
    setPreviewItems(prev =>
      prev.map(item => ({ ...item, selected: !item.isSameLocation ? select : false }))
    );
  };

  const selectedCount = previewItems.filter(p => p.selected).length;
  const selectedBytes = previewItems.filter(p => p.selected).reduce((acc, curr) => acc + curr.sizeBytes, 0);

  const handleExecuteMove = async () => {
    setShowConfirmModal(false);
    setIsExecuting(true);
    try {
      const itemsToMove = previewItems.filter(p => p.selected);
      const res = await api.executeSort(itemsToMove, conflictStrategy);
      setExecutionResult(res);
      showToast(`Penyortiran selesai: ${res.successCount} file berhasil dipindahkan!`, 'success');
      refreshStats();
      setPreviewItems([]);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-amber-500" />
          <span>Smart Sort & Preview Changes (PRD §5.5, §5.6, §5.7)</span>
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Rekomendasi penataan file otomatis ke dalam struktur folder terorganisir dengan simulasi dan persetujuan pengguna
        </p>
      </div>

      {/* Control Panel / Configuration */}
      <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs space-y-4">
        <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-blue-500" />
          <span>Filter & Konfigurasi Penataan Target</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {/* Target Base Directory */}
          <div className="space-y-1.5">
            <label className="text-slate-600 dark:text-slate-300 font-medium">Folder Induk Tujuan:</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={targetBaseDir}
                onChange={(e) => setTargetBaseDir(e.target.value)}
                placeholder="Folder tujuan penataan (contoh: D:\RapiFile_Organized)"
                className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden"
              />
              <button
                type="button"
                onClick={handleBrowseTarget}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg font-semibold transition-colors flex items-center gap-1.5"
              >
                <Folder className="w-4 h-4 text-amber-500" />
                <span>Pilih...</span>
              </button>
            </div>
            <p className="text-[10px] text-slate-400">
              Folder terorganisir baru akan dibuat di lokasi ini tanpa mengubah folder sistem.
            </p>
          </div>

          {/* Grouping Strategy */}
          <div className="space-y-1.5">
            <label className="text-slate-600 dark:text-slate-300 font-medium">Format Struktur Subfolder:</label>
            <select
              value={groupBySubfolder}
              onChange={(e) => setGroupBySubfolder(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden"
            >
              <option value="category_ext">Kategori + Ekstensi (Contoh: Documents/PDF, Images/JPG)</option>
              <option value="category">Kategori Utama Saja (Contoh: Documents, Images, Videos)</option>
              <option value="category_date">Kategori + Tahun-Bulan (Contoh: Documents/2026-11)</option>
            </select>
          </div>

          {/* Filter Sumber Lokasi */}
          <div className="space-y-1.5">
            <label className="text-slate-600 dark:text-slate-300 font-medium">Filter Folder Sumber File:</label>
            <select
              value={selectedSourceDir}
              onChange={(e) => setSelectedSourceDir(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden"
            >
              <option value="">Semua Lokasi Pemindaian</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.path}>
                  {loc.name} ({loc.path})
                </option>
              ))}
            </select>
          </div>

          {/* Filter Kategori & Limit */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-slate-600 dark:text-slate-300 font-medium">Filter Kategori:</label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden"
              >
                <option value="all">Semua Kategori</option>
                <option value="documents">Hanya Dokumen</option>
                <option value="images">Hanya Gambar / Foto</option>
                <option value="videos">Hanya Video</option>
                <option value="audio">Hanya Audio</option>
                <option value="archives">Hanya Arsip (ZIP/RAR)</option>
                <option value="applications">Hanya Aplikasi</option>
                <option value="code">Hanya Code</option>
                <option value="other">Hanya Lainnya</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-600 dark:text-slate-300 font-medium">Jumlah Pratinjau:</label>
              <select
                value={limitCount}
                onChange={(e) => setLimitCount(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden"
              >
                <option value="50">50 File Terbesar</option>
                <option value="100">100 File Terbesar</option>
                <option value="200">200 File Terbesar</option>
                <option value="500">500 File Terbesar</option>
              </select>
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="text-[11px] text-slate-500">
            File hanya dipindahkan setelah Anda menyetujui pratinjau di bawah.
          </div>
          <button
            onClick={handleGeneratePreview}
            disabled={loadingPreview || isExecuting}
            className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 transition-all"
          >
            {loadingPreview ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Menganalisis Rekomendasi...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>Buat Rekomendasi Sortir</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Execution Results Banner */}
      {executionResult && (
        <div className="p-5 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-sm">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <span>Operasi Penyortiran Berhasil Diselesaikan!</span>
            </div>
            <button
              onClick={() => setActivePage('history')}
              className="flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 hover:underline font-semibold"
            >
              <History className="w-4 h-4" />
              <span>Buka Riwayat / Undo</span>
            </button>
          </div>
          <p className="text-xs text-emerald-700 dark:text-emerald-400">
            Berhasil memindahkan <strong>{executionResult.successCount}</strong> dari {executionResult.total} file.
            Jika ada yang keliru, Anda dapat membatalkannya kapan saja melalui menu <strong>Riwayat & Undo</strong>.
          </p>
        </div>
      )}

      {/* Preview Changes Table (P0 §5.6) */}
      {previewItems.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs space-y-0">
          {/* Action Bar */}
          <div className="p-4 bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-4">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Pratinjau Perubahan ({previewItems.length} File)
              </span>
              <span className="text-xs text-slate-500">
                Terpilih: <strong className="text-blue-600 dark:text-blue-400">{selectedCount}</strong> ({formatBytes(selectedBytes)})
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => toggleSelectAll(true)}
                className="text-xs text-blue-600 hover:underline font-medium"
              >
                Pilih Semua
              </button>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={() => toggleSelectAll(false)}
                className="text-xs text-slate-500 hover:underline font-medium"
              >
                Batal Pilihan
              </button>

              <button
                onClick={() => setShowConfirmModal(true)}
                disabled={selectedCount === 0 || isExecuting}
                className="ml-2 flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white rounded-lg text-xs font-bold shadow-xs transition-all"
              >
                <FolderCheck className="w-4 h-4" />
                <span>Setujui & Pindahkan ({selectedCount} File)</span>
              </button>
            </div>
          </div>

          {/* Conflict Policy Selector */}
          {conflictsCount > 0 && (
            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900/50 flex items-center justify-between text-xs text-amber-800 dark:text-amber-300">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  Ditemukan <strong>{conflictsCount}</strong> file dengan nama yang sudah ada di folder tujuan.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium">Kebijakan Konflik:</span>
                <select
                  value={conflictStrategy}
                  onChange={(e: any) => setConflictStrategy(e.target.value)}
                  className="px-2 py-1 bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 rounded text-xs dark:text-white"
                >
                  <option value="auto_rename">Otomatis Tambah Nomor (contoh: nama (1).ext)</option>
                  <option value="skip">Lewati File yang Konflik</option>
                </select>
              </div>
            </div>
          )}

          {/* Table List */}
          <div className="overflow-x-auto max-h-[500px]">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold uppercase text-[10px] tracking-wider sticky top-0">
                <tr>
                  <th className="py-2.5 px-3 w-10">Pilih</th>
                  <th className="py-2.5 px-3">Nama File</th>
                  <th className="py-2.5 px-3">Kategori & Alasan</th>
                  <th className="py-2.5 px-3">Ukuran</th>
                  <th className="py-2.5 px-3">Lokasi Asal → Tujuan Baru</th>
                  <th className="py-2.5 px-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {previewItems.map((item) => (
                  <tr
                    key={item.fileId}
                    className={`hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors ${
                      item.isSameLocation ? 'opacity-40 bg-slate-50/30' : ''
                    }`}
                  >
                    <td className="py-2.5 px-3">
                      <input
                        type="checkbox"
                        checked={item.selected}
                        disabled={item.isSameLocation}
                        onChange={() => toggleItemSelect(item.fileId)}
                        className="w-4 h-4 text-blue-600 rounded border-slate-300"
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900 dark:text-white truncate max-w-xs" title={item.name}>
                        {item.name}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getCategoryBadgeClass(item.category)}`}>
                        {item.categoryLabel}
                      </span>
                      <p className="text-[10px] text-slate-400 mt-1">{item.reason}</p>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap font-medium">
                      {formatBytes(item.sizeBytes)}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="space-y-0.5 font-mono text-[10px] max-w-sm">
                        <div className="text-slate-400 truncate" title={item.sourcePath}>
                          Dari: {item.sourcePath}
                        </div>
                        <div className="text-blue-600 dark:text-blue-400 truncate font-semibold" title={item.targetPath}>
                          Ke  : {item.targetPath}
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      {item.isSameLocation ? (
                        <span className="text-[10px] text-slate-400">Sudah Sesuai</span>
                      ) : item.hasConflict ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                          Nama Ada ({conflictStrategy === 'auto_rename' ? 'auto rename' : 'skip'})
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                          Siap Dipindah
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400 flex items-center justify-center">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Konfirmasi Pemindahan File</h3>
                <p className="text-xs text-slate-500">Prinsip Keamanan RapiFile (PRD §5.7)</p>
              </div>
            </div>

            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
              <p>Anda akan memindahkan <strong>{selectedCount} file</strong> ({formatBytes(selectedBytes)}).</p>
              <ul className="list-disc list-inside space-y-1 text-[11px] text-slate-500">
                <li>Operasi ini bersifat non-destruktif (tidak menghapus file).</li>
                <li>Operasi lintas drive diverifikasi terlebih dahulu sebelum sumber dihapus.</li>
                <li>Tersedia fungsi <strong>Undo</strong> untuk mengembalikan file jika dibutuhkan.</li>
              </ul>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleExecuteMove}
                className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-500/20"
              >
                Ya, Eksekusi Sekarang
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
