import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import {
  Settings as SettingsIcon,
  Sun,
  Moon,
  FolderX,
  Trash2,
  Save,
  CheckCircle2,
  Folder
} from 'lucide-react';

export const Settings: React.FC = () => {
  const { theme, toggleTheme, showToast, refreshStats } = useApp();

  const [defaultTargetDir, setDefaultTargetDir] = useState('');
  const [excludedList, setExcludedList] = useState<string[]>([]);
  const [newExcluded, setNewExcluded] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.getSettings().then((s) => {
      if (s.default_target_dir) setDefaultTargetDir(s.default_target_dir);
      if (s.excluded_folders && Array.isArray(s.excluded_folders)) {
        setExcludedList(s.excluded_folders);
      }
    });
  }, []);

  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      await api.saveSettings({
        default_target_dir: defaultTargetDir,
        excluded_folders: excludedList
      });
      showToast('Pengaturan berhasil disimpan!', 'success');
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddExcluded = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExcluded.trim()) return;
    if (excludedList.includes(newExcluded.trim())) return;

    setExcludedList(prev => [...prev, newExcluded.trim()]);
    setNewExcluded('');
  };

  const handleRemoveExcluded = (folderName: string) => {
    setExcludedList(prev => prev.filter(f => f !== folderName));
  };

  const handleClearIndex = async () => {
    if (!confirm('Kosongkan indeks database lokal RapiFile?\n\n(PENTING: File asli di komputer Anda TIDAK AKAN terhapus sama sekali, hanya database pencarian RapiFile yang direset).')) {
      return;
    }

    try {
      const res = await api.clearIndex();
      showToast(res.message, 'success');
      refreshStats();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleBrowseTarget = async () => {
    try {
      const res = await api.browseFolder();
      if (res.selectedPath) {
        setDefaultTargetDir(res.selectedPath);
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <SettingsIcon className="w-5 h-5 text-slate-600 dark:text-slate-400" />
          <span>Pengaturan Sistem (Settings - P0 §5.13)</span>
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Konfigurasi tampilan tema, direktori target default, folder pengecualian, dan pemeliharaan indeks lokal
        </p>
      </div>

      {/* 1. Tampilan & Tema */}
      <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs space-y-3">
        <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
          Tema & Antarmuka
        </h3>

        <div className="flex items-center justify-between text-xs">
          <div>
            <span className="font-semibold text-slate-800 dark:text-slate-200">Mode Gelap / Terang</span>
            <p className="text-[11px] text-slate-400">Pilih tema antarmuka visual yang nyaman bagi mata Anda</p>
          </div>
          <button
            onClick={toggleTheme}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold text-slate-700 dark:text-slate-200"
          >
            {theme === 'dark' ? <Moon className="w-4 h-4 text-indigo-400" /> : <Sun className="w-4 h-4 text-amber-500" />}
            <span>{theme === 'dark' ? 'Mode Gelap Aktif' : 'Mode Terang Aktif'}</span>
          </button>
        </div>
      </div>

      {/* 2. Target Folder Default */}
      <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs space-y-3">
        <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
          Direktori Target Standar Smart Sort
        </h3>

        <div className="space-y-1.5 text-xs">
          <label className="text-slate-600 dark:text-slate-300 font-medium">Lokasi Folder Induk Terorganisir:</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={defaultTargetDir}
              onChange={(e) => setDefaultTargetDir(e.target.value)}
              className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
            />
            <button
              onClick={handleBrowseTarget}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg font-semibold flex items-center gap-1.5"
            >
              <Folder className="w-4 h-4 text-amber-500" />
              <span>Pilih Folder...</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. Folder Pengecualian (Excluded Folders) */}
      <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs space-y-3">
        <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
          <FolderX className="w-4 h-4 text-red-500" />
          <span>Folder Pengecualian Pemindaian (Excluded Folders - PRD §4.3)</span>
        </h3>
        <p className="text-[11px] text-slate-400">
          Folder dengan nama-nama berikut akan otomatis dilewati saat pemindaian berlangsung demi keamanan dan kecepatan.
        </p>

        <form onSubmit={handleAddExcluded} className="flex gap-2 text-xs">
          <input
            type="text"
            value={newExcluded}
            onChange={(e) => setNewExcluded(e.target.value)}
            placeholder="Tambah nama folder yang ingin dikecualikan (misal: .venv atau Temp)..."
            className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 text-white rounded-lg font-semibold"
          >
            Tambah Pengecualian
          </button>
        </form>

        <div className="flex flex-wrap gap-2 pt-2">
          {excludedList.map((folder) => (
            <span
              key={folder}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-mono"
            >
              <span>{folder}</span>
              <button
                type="button"
                onClick={() => handleRemoveExcluded(folder)}
                className="text-slate-400 hover:text-red-500"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      </div>

      {/* Save Button */}
      <div className="flex justify-end">
        <button
          onClick={handleSaveSettings}
          disabled={saving}
          className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 transition-all"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Menyimpan...' : 'Simpan Semua Pengaturan'}</span>
        </button>
      </div>

      {/* 4. Pemeliharaan Indeks (Maintenance) */}
      <div className="p-5 bg-red-50/50 dark:bg-red-950/20 border border-red-200/80 dark:border-red-900/40 rounded-xl space-y-3">
        <h3 className="text-xs font-bold text-red-700 dark:text-red-400 uppercase tracking-wider">
          Zona Pemeliharaan Database Indeks
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Jika Anda ingin menyetel ulang semua data file yang terindeks dan memulai pemindaian dari nol, Anda dapat mengosongkan tabel indeks.
        </p>

        <button
          onClick={handleClearIndex}
          className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold shadow-xs flex items-center gap-1.5"
        >
          <Trash2 className="w-4 h-4" />
          <span>Kosongkan Indeks Lokal (File Asli Aman)</span>
        </button>
      </div>
    </div>
  );
};
