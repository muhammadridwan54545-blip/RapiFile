import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { FileItem } from '../types';
import { useApp } from '../context/AppContext';
import {
  Edit3,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  RefreshCw
} from 'lucide-react';

export const SmartRename: React.FC = () => {
  const { showToast, refreshStats } = useApp();

  const [mode, setMode] = useState<'prefix' | 'suffix' | 'replace' | 'numbering' | 'date'>('prefix');
  const [prefix, setPrefix] = useState('Dokumen_');
  const [suffix, setSuffix] = useState('_final');
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [numberStart, setNumberStart] = useState(1);

  const [availableFiles, setAvailableFiles] = useState<FileItem[]>([]);
  const [selectedFileIds, setSelectedFileIds] = useState<number[]>([]);
  const [previewList, setPreviewList] = useState<any[]>([]);
  const [isExecuting, setIsExecuting] = useState(false);

  useEffect(() => {
    api.getFiles({ limit: 100, sortBy: 'modified_at', sortOrder: 'desc' }).then((res) => {
      setAvailableFiles(res.files);
      setSelectedFileIds(res.files.slice(0, 10).map(f => f.id));
    });
  }, []);

  const handleUpdatePreview = async () => {
    if (selectedFileIds.length === 0) {
      setPreviewList([]);
      return;
    }

    try {
      const items = await api.previewRename({
        fileIds: selectedFileIds,
        mode,
        prefix,
        suffix,
        findText,
        replaceText,
        numberStart
      });
      setPreviewList(items);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  useEffect(() => {
    handleUpdatePreview();
  }, [mode, prefix, suffix, findText, replaceText, numberStart, selectedFileIds]);

  const handleExecute = async () => {
    if (previewList.length === 0) return;
    setIsExecuting(true);
    try {
      const res = await api.executeRename(previewList);
      showToast(`Ganti nama berhasil: ${res.successCount} file diperbarui!`, 'success');
      refreshStats();
      // Muat ulang daftar file
      const updated = await api.getFiles({ limit: 100 });
      setAvailableFiles(updated.files);
      setPreviewList([]);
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
          <Edit3 className="w-5 h-5 text-amber-500" />
          <span>Smart Rename (P1 §5.10)</span>
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Ubah nama file massal secara teratur dengan prefix, suffix, replace, numbering, dan pencegahan konflik
        </p>
      </div>

      {/* Rename Control Form */}
      <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs space-y-4">
        {/* Mode Selector */}
        <div className="flex flex-wrap gap-2 text-xs">
          {[
            { id: 'prefix', label: 'Tambah Awalan (Prefix)' },
            { id: 'suffix', label: 'Tambah Akhiran (Suffix)' },
            { id: 'replace', label: 'Cari & Ganti Teks' },
            { id: 'numbering', label: 'Penomoran Urut (1, 2, 3..)' },
            { id: 'date', label: 'Format Tanggal Hari Ini' }
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id as any)}
              className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
                mode === m.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Inputs based on mode */}
        <div className="text-xs space-y-3">
          {mode === 'prefix' && (
            <div>
              <label className="text-slate-600 dark:text-slate-300 font-medium">Teks Awalan (Prefix):</label>
              <input
                type="text"
                value={prefix}
                onChange={(e) => setPrefix(e.target.value)}
                placeholder="Contoh: Dokumen_"
                className="mt-1 w-full max-w-sm px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              />
            </div>
          )}

          {mode === 'suffix' && (
            <div>
              <label className="text-slate-600 dark:text-slate-300 font-medium">Teks Akhiran (Suffix):</label>
              <input
                type="text"
                value={suffix}
                onChange={(e) => setSuffix(e.target.value)}
                placeholder="Contoh: _final"
                className="mt-1 w-full max-w-sm px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              />
            </div>
          )}

          {mode === 'replace' && (
            <div className="grid grid-cols-2 gap-3 max-w-md">
              <div>
                <label className="text-slate-600 dark:text-slate-300 font-medium">Cari Kata:</label>
                <input
                  type="text"
                  value={findText}
                  onChange={(e) => setFindText(e.target.value)}
                  placeholder="Kata lama..."
                  className="mt-1 w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="text-slate-600 dark:text-slate-300 font-medium">Ganti Dengan:</label>
                <input
                  type="text"
                  value={replaceText}
                  onChange={(e) => setReplaceText(e.target.value)}
                  placeholder="Kata baru..."
                  className="mt-1 w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>
            </div>
          )}

          {mode === 'numbering' && (
            <div>
              <label className="text-slate-600 dark:text-slate-300 font-medium">Mulai Nomor:</label>
              <input
                type="number"
                value={numberStart}
                onChange={(e) => setNumberStart(Number(e.target.value))}
                className="mt-1 w-24 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              />
            </div>
          )}
        </div>
      </div>

      {/* Preview Table */}
      {previewList.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
          <div className="p-4 bg-slate-50/70 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 dark:text-white">
              Pratinjau Perubahan Nama ({previewList.length} File)
            </span>
            <button
              onClick={handleExecute}
              disabled={isExecuting}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-xs transition-all flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Terapkan Ganti Nama</span>
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {previewList.map((item) => (
              <div key={item.fileId} className="p-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 font-mono text-xs">
                  <span className="text-slate-500 line-through truncate max-w-xs">{item.currentName}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                  <span className="font-bold text-slate-900 dark:text-white truncate max-w-xs">{item.newName}</span>
                </div>

                <div>
                  {item.hasConflict ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-100 text-red-700">
                      Nama Sudah Ada!
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-700">
                      Siap
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
