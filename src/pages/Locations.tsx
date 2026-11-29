import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { ScanLocation } from '../types';
import { formatBytes } from '../services/formatters';
import { useApp } from '../context/AppContext';
import {
  HardDrive,
  FolderPlus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  FolderOpen,
  Info
} from 'lucide-react';

export const Locations: React.FC = () => {
  const { showToast, refreshStats } = useApp();
  const [locations, setLocations] = useState<ScanLocation[]>([]);
  const [loading, setLoading] = useState(false);
  const [manualPath, setManualPath] = useState('');
  const [showManualInput, setShowManualInput] = useState(false);

  const fetchLocations = async () => {
    setLoading(true);
    try {
      const data = await api.getLocations();
      setLocations(data);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLocations();
  }, []);

  const handleBrowseFolder = async () => {
    try {
      showToast('Membuka jendela pemilih folder Windows...', 'info');
      const res = await api.browseFolder();
      if (res.selectedPath) {
        await api.addLocation(res.selectedPath, res.name);
        showToast(`Folder "${res.name}" berhasil ditambahkan!`, 'success');
        fetchLocations();
        refreshStats();
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualPath.trim()) return;

    try {
      await api.addLocation(manualPath.trim());
      showToast('Lokasi folder berhasil ditambahkan!', 'success');
      setManualPath('');
      setShowManualInput(false);
      fetchLocations();
      refreshStats();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleToggle = async (loc: ScanLocation) => {
    try {
      const newActive = loc.is_active === 1 ? false : true;
      await api.toggleLocation(loc.id, newActive);
      setLocations(prev =>
        prev.map(l => (l.id === loc.id ? { ...l, is_active: newActive ? 1 : 0 } : l))
      );
      refreshStats();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async (loc: ScanLocation) => {
    if (!confirm(`Hapus folder "${loc.name}" dari daftar pemindaian RapiFile?\n\n(Catatan: Folder dan file asli Anda di komputer TIDAK AKAN terhapus).`)) {
      return;
    }

    try {
      await api.deleteLocation(loc.id);
      showToast(`Lokasi "${loc.name}" dihapus dari daftar pemantauan.`, 'info');
      fetchLocations();
      refreshStats();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Lokasi Pemindaian (Location Manager)</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pilih folder dan drive yang ingin dipindai dan dikelola oleh RapiFile (PRD §5.2)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowManualInput(!showManualInput)}
            className="px-3 py-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 transition-all"
          >
            {showManualInput ? 'Tutup Input Manual' : 'Input Path Manual'}
          </button>
          <button
            onClick={handleBrowseFolder}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all"
          >
            <FolderPlus className="w-4 h-4" />
            <span>Pilih Folder Windows...</span>
          </button>
        </div>
      </div>

      {/* Manual Path Input form */}
      {showManualInput && (
        <form onSubmit={handleAddManual} className="p-4 bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-900/50 rounded-xl shadow-xs space-y-3">
          <h3 className="text-xs font-bold text-slate-900 dark:text-white">Tambah Folder / Drive secara Manual</h3>
          <div className="flex gap-2">
            <input
              type="text"
              value={manualPath}
              onChange={(e) => setManualPath(e.target.value)}
              placeholder="Contoh: D:\Kuliah atau C:\Users\Username\Documents"
              className="flex-1 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-xs"
            >
              Simpan Lokasi
            </button>
          </div>
        </form>
      )}

      {/* Safety Notice Banner */}
      <div className="p-3.5 bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-900/60 rounded-xl flex items-start gap-3 text-xs text-blue-800 dark:text-blue-300">
        <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold">Prinsip Keamanan RapiFile (PRD §4.3):</span> Menghapus folder dari daftar ini hanya menghapusnya dari database pemantauan aplikasi. RapiFile tidak pernah menghapus folder sumber Anda. Folder sistem Windows yang sensitif (`C:\Windows`, `Program Files`, dll.) secara otomatis dilindungi dan dikecualikan.
        </div>
      </div>

      {/* Locations List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-900 dark:text-white">
            Daftar Folder Terdaftar ({locations.length})
          </span>
          <span className="text-[11px] text-slate-400">
            {locations.filter(l => l.is_active === 1).length} lokasi aktif untuk pemindaian
          </span>
        </div>

        {loading ? (
          <div className="py-16 text-center text-xs text-slate-400">Memuat lokasi...</div>
        ) : locations.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-400">Belum ada lokasi terdaftar.</div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {locations.map((loc) => (
              <div
                key={loc.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="flex items-start gap-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    loc.existsOnDisk
                      ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
                      : 'bg-red-50 dark:bg-red-950/60 text-red-500'
                  }`}>
                    {loc.is_system === 1 ? <HardDrive className="w-5 h-5" /> : <FolderOpen className="w-5 h-5" />}
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">{loc.name}</span>
                      {loc.is_system === 1 && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 font-medium">
                          Standar Windows
                        </span>
                      )}
                      {loc.existsOnDisk ? (
                        <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Tersedia</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] text-red-500 font-medium">
                          <AlertCircle className="w-3 h-3" />
                          <span>Drive/Folder Tidak Ditemukan</span>
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 font-mono mt-0.5 break-all">{loc.path}</p>
                    <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-2">
                      <span>File terindeks: <strong className="text-slate-700 dark:text-slate-300">{loc.file_count.toLocaleString('id-ID')}</strong></span>
                      <span>•</span>
                      <span>Total: <strong className="text-slate-700 dark:text-slate-300">{formatBytes(loc.total_bytes)}</strong></span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                  {/* Active Toggle Switch */}
                  <label className="flex items-center gap-2 cursor-pointer text-xs select-none">
                    <span className="text-slate-500 dark:text-slate-400 text-[11px]">
                      {loc.is_active === 1 ? 'Aktif Dipindai' : 'Dinonaktifkan'}
                    </span>
                    <input
                      type="checkbox"
                      checked={loc.is_active === 1}
                      onChange={() => handleToggle(loc)}
                      className="sr-only"
                    />
                    <div className={`w-9 h-5 rounded-full transition-colors relative ${
                      loc.is_active === 1 ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}>
                      <div className={`w-3.5 h-3.5 rounded-full bg-white absolute top-0.5 transition-transform ${
                        loc.is_active === 1 ? 'left-4.5' : 'left-0.5'
                      }`} />
                    </div>
                  </label>

                  {/* Delete Button */}
                  <button
                    onClick={() => handleDelete(loc)}
                    title="Hapus dari Pemantauan RapiFile"
                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-slate-800 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
