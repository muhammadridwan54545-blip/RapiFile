import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { OperationHistory } from '../types';
import { formatDate } from '../services/formatters';
import { useApp } from '../context/AppContext';
import {
  History as HistoryIcon,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  FolderSync
} from 'lucide-react';

export const History: React.FC = () => {
  const { showToast, refreshStats } = useApp();
  const [historyList, setHistoryList] = useState<OperationHistory[]>([]);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [undoingId, setUndoingId] = useState<number | null>(null);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const data = await api.getHistory();
      setHistoryList(data);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const handleUndo = async (op: OperationHistory) => {
    if (!confirm(`Batalkan operasi "${op.operation_type}" (#${op.id})?\n\nFile yang sebelumnya dipindahkan akan dikembalikan ke lokasi semula secara aman.`)) {
      return;
    }

    setUndoingId(op.id);
    try {
      const res = await api.undoOperation(op.id);
      showToast(`Berhasil memulihkan ${res.restoredCount} file ke lokasi aslinya!`, 'success');
      fetchHistory();
      refreshStats();
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setUndoingId(null);
    }
  };

  const toggleExpand = (id: number) => {
    setExpandedId(prev => (prev === id ? null : id));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <HistoryIcon className="w-5 h-5 text-blue-500" />
          <span>Activity History & Safe Undo (P0 §5.12)</span>
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Catatan lengkap setiap aksi pemindahan atau penggantian nama file, dengan fungsi pemulihan aman ke lokasi asal
        </p>
      </div>

      {/* Safety info */}
      <div className="p-4 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
        <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0" />
        <div>
          <span className="font-semibold text-slate-900 dark:text-white">Jaminan Pemulihan Aman:</span> Sebelum mengembalikan file, RapiFile memverifikasi apakah file masih ada di lokasi target dan memastikan lokasi asal tidak terblokir oleh file baru.
        </div>
      </div>

      {/* History List */}
      {loading ? (
        <div className="py-20 text-center text-xs text-slate-400">Memuat riwayat operasi...</div>
      ) : historyList.length === 0 ? (
        <div className="py-16 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
          <FolderSync className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">Belum ada riwayat operasi</h3>
          <p className="text-xs text-slate-400 mt-1">Setiap operasi pemindahan atau penataan file akan tercatat otomatis di sini.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {historyList.map((op) => {
            const isExpanded = expandedId === op.id;
            const canUndo = op.operation_type !== 'undo' && op.success_count > 0;

            return (
              <div
                key={op.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs"
              >
                <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                        op.operation_type === 'undo'
                          ? 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300'
                          : op.operation_type === 'rename'
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                      }`}>
                        {op.operation_type}
                      </span>
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        Operasi #{op.id}
                      </span>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        op.status === 'completed'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                      }`}>
                        {op.status}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-400">
                      Waktu eksekusi: {formatDate(op.started_at)} • Berhasil: <strong>{op.success_count}</strong> / {op.total_items} file
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {canUndo && (
                      <button
                        onClick={() => handleUndo(op)}
                        disabled={undoingId === op.id}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white text-xs font-semibold shadow-xs transition-colors"
                      >
                        <RotateCcw className={`w-3.5 h-3.5 ${undoingId === op.id ? 'animate-spin' : ''}`} />
                        <span>Undo / Pulihkan</span>
                      </button>
                    )}

                    <button
                      onClick={() => toggleExpand(op.id)}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Expanded Items */}
                {isExpanded && (
                  <div className="p-4 bg-slate-50/70 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                    <h5 className="font-bold text-[11px] uppercase tracking-wider text-slate-500">
                      Rincian File Diproses:
                    </h5>
                    <div className="divide-y divide-slate-200/60 dark:divide-slate-700/60 max-h-60 overflow-y-auto pr-2">
                      {op.items.map((item) => (
                        <div key={item.id} className="py-2 flex items-center justify-between gap-3 text-[11px]">
                          <div className="font-mono truncate max-w-lg">
                            <span className="text-slate-400">Dari: {item.source_path}</span>
                            <br />
                            <span className="text-blue-600 dark:text-blue-400 font-semibold">Ke  : {item.target_path}</span>
                          </div>

                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                            item.status === 'success'
                              ? 'bg-emerald-100 text-emerald-700'
                              : item.status === 'undone'
                              ? 'bg-purple-100 text-purple-700'
                              : 'bg-red-100 text-red-700'
                          }`}>
                            {item.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
