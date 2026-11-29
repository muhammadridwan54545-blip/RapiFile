import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { formatBytes } from '../services/formatters';
import { useApp } from '../context/AppContext';
import {
  PieChart,
  HardDrive,
  Folder,
  FileText,
  ExternalLink
} from 'lucide-react';

export const Analyzer: React.FC = () => {
  const { showToast } = useApp();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<{
    byCategory: { category: string; count: number; totalBytes: number }[];
    largestFiles: any[];
    largestFolders: any[];
    extensionDist: any[];
  }>({
    byCategory: [],
    largestFiles: [],
    largestFolders: [],
    extensionDist: []
  });

  useEffect(() => {
    setLoading(true);
    api.getAnalyzerData().then((res) => {
      setData(res);
      setLoading(false);
    }).catch((err) => {
      showToast(err.message, 'error');
      setLoading(false);
    });
  }, []);

  const handleReveal = async (filePath: string) => {
    try {
      await api.revealFile(filePath);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <PieChart className="w-5 h-5 text-purple-500" />
          <span>File Analyzer & Storage Insight (P1 §5.9)</span>
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Analisis mendalam konsumsi ruang penyimpanan, file terbesar, dan direktori terpadat di komputer Anda
        </p>
      </div>

      {loading ? (
        <div className="py-20 text-center text-xs text-slate-400">Memuat analitik file...</div>
      ) : (
        <>
          {/* Top 15 Largest Files */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-500" />
                <span>15 File Terbesar di Penyimpanan</span>
              </span>
              <span className="text-[11px] text-slate-400">Kandidat utama pembersihan ruang disk</span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {data.largestFiles.map((file, idx) => (
                <div
                  key={file.id}
                  className="p-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-5 h-5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 flex items-center justify-center text-[10px] font-bold">
                      {idx + 1}
                    </span>
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white truncate max-w-md" title={file.name}>
                        {file.name}
                      </div>
                      <p className="text-[10px] text-slate-400 font-mono truncate max-w-md" title={file.path}>
                        {file.path}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-bold text-slate-900 dark:text-white text-xs">
                      {formatBytes(file.size_bytes)}
                    </span>
                    <button
                      onClick={() => handleReveal(file.path)}
                      title="Buka di Windows File Explorer"
                      className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 rounded-lg transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 2 Columns: Largest Folders + Top Extensions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Folder Terpadat */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-3">
                <Folder className="w-4 h-4 text-amber-500" />
                <span>Direktori dengan Ukuran Terbesar</span>
              </h3>

              <div className="space-y-2.5 text-xs">
                {data.largestFolders.map((f, i) => (
                  <div
                    key={i}
                    className="p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 flex items-center justify-between"
                  >
                    <div className="truncate max-w-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-200 block truncate" title={f.directory}>
                        {f.directory}
                      </span>
                      <span className="text-[10px] text-slate-400">{f.count} file di dalam folder</span>
                    </div>
                    <span className="font-bold text-slate-900 dark:text-white shrink-0">
                      {formatBytes(f.totalBytes)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Distribusi Ekstensi */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-3">
                <HardDrive className="w-4 h-4 text-cyan-500" />
                <span>Top Ekstensi Format File</span>
              </h3>

              <div className="space-y-2 text-xs">
                {data.extensionDist.map((ext, i) => (
                  <div key={i} className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                    <span className="font-mono uppercase font-bold text-slate-700 dark:text-slate-300">
                      {ext.extension}
                    </span>
                    <div className="text-right">
                      <span className="font-semibold text-slate-900 dark:text-white block">
                        {formatBytes(ext.totalBytes)}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {ext.count.toLocaleString('id-ID')} file
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
