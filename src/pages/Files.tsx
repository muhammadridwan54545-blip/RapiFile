import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { FileItem } from '../types';
import { formatBytes, formatDate, getCategoryBadgeClass } from '../services/formatters';
import { useApp } from '../context/AppContext';
import {
  Search,
  Filter,
  ExternalLink,
  Folder,
  Copy,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  FileCheck
} from 'lucide-react';

export const Files: React.FC = () => {
  const { showToast } = useApp();
  const [files, setFiles] = useState<FileItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [sortBy, setSortBy] = useState('size_bytes');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');

  const fetchFiles = async () => {
    setLoading(true);
    try {
      const data = await api.getFiles({
        page,
        limit: 40,
        search,
        category,
        sortBy,
        sortOrder
      });
      setFiles(data.files);
      setTotal(data.pagination.total);
      setTotalPages(data.pagination.totalPages);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, [page, category, sortBy, sortOrder]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchFiles();
  };

  const handleOpenFile = async (filePath: string) => {
    try {
      await api.openFile(filePath);
      showToast('Membuka file dengan aplikasi default Windows...', 'info');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleRevealFile = async (filePath: string) => {
    try {
      await api.revealFile(filePath);
      showToast('Menyorot file di Windows File Explorer...', 'info');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleCopyPath = (filePath: string) => {
    navigator.clipboard.writeText(filePath);
    showToast('Path file disalin ke clipboard!', 'success');
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Semua File Terindeks</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {total.toLocaleString('id-ID')} file ditemukan dari seluruh lokasi pemindaian aktif
          </p>
        </div>

        {/* View Switcher */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          <button
            onClick={() => setViewMode('table')}
            className={`p-1.5 rounded-md text-xs transition-colors ${
              viewMode === 'table'
                ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
            title="Tampilan Tabel"
          >
            <List className="w-4 h-4" />
          </button>
          <button
            onClick={() => setViewMode('grid')}
            className={`p-1.5 rounded-md text-xs transition-colors ${
              viewMode === 'grid'
                ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
            title="Tampilan Grid"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs space-y-3">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama file atau path lokasi..."
              className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:text-white"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-all shadow-xs"
          >
            Cari
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
            <Filter className="w-3.5 h-3.5" />
            <span>Kategori:</span>
          </div>

          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs dark:text-white"
          >
            <option value="">Semua Kategori</option>
            <option value="documents">Dokumen</option>
            <option value="images">Gambar & Foto</option>
            <option value="videos">Video</option>
            <option value="audio">Audio</option>
            <option value="archives">Arsip (ZIP/RAR)</option>
            <option value="applications">Aplikasi (EXE/MSI)</option>
            <option value="code">Source Code</option>
            <option value="other">Lainnya</option>
          </select>

          <span className="text-slate-300 dark:text-slate-700">|</span>

          <span className="text-slate-500 dark:text-slate-400">Urutkan:</span>
          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs dark:text-white"
          >
            <option value="size_bytes">Ukuran File</option>
            <option value="name">Nama File</option>
            <option value="modified_at">Tanggal Modifikasi</option>
          </select>

          <button
            type="button"
            onClick={() => setSortOrder(prev => (prev === 'desc' ? 'asc' : 'desc'))}
            className="px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
          >
            {sortOrder === 'desc' ? '↓ Terbesar / Terbaru' : '↑ Terkecil / Terlama'}
          </button>
        </div>
      </div>

      {/* File List Content */}
      {loading ? (
        <div className="py-20 text-center text-xs text-slate-400">
          <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <span>Memuat data file...</span>
        </div>
      ) : files.length === 0 ? (
        <div className="py-20 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
          <FileCheck className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">Tidak ada file yang cocok</h3>
          <p className="text-xs text-slate-400 mt-1">Coba sesuaikan kata kunci pencarian atau filter kategori.</p>
        </div>
      ) : viewMode === 'table' ? (
        /* TABLE VIEW */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Nama File</th>
                  <th className="py-3 px-3">Kategori</th>
                  <th className="py-3 px-3">Ukuran</th>
                  <th className="py-3 px-3">Modifikasi</th>
                  <th className="py-3 px-3">Lokasi Direktori</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {files.map((file) => (
                  <tr key={file.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 dark:text-white truncate max-w-xs" title={file.name}>
                        {file.name}
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono uppercase">{file.extension || 'no ext'}</span>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getCategoryBadgeClass(file.category)}`}>
                        {file.category}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-medium whitespace-nowrap">
                      {formatBytes(file.size_bytes)}
                    </td>
                    <td className="py-3 px-3 text-slate-400 text-[11px] whitespace-nowrap">
                      {formatDate(file.modified_at)}
                    </td>
                    <td className="py-3 px-3 text-slate-400 text-[11px] truncate max-w-xs" title={file.directory}>
                      {file.directory}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                      <button
                        onClick={() => handleOpenFile(file.path)}
                        title="Buka File"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleRevealFile(file.path)}
                        title="Tampilkan di Windows Explorer"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Folder className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleCopyPath(file.path)}
                        title="Salin Path Lengkap"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* GRID VIEW */
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {files.map((file) => (
            <div
              key={file.id}
              className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs flex flex-col justify-between hover:border-blue-400 dark:hover:border-blue-600 transition-all"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getCategoryBadgeClass(file.category)}`}>
                    {file.category}
                  </span>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {formatBytes(file.size_bytes)}
                  </span>
                </div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2" title={file.name}>
                  {file.name}
                </h4>
                <p className="text-[10px] text-slate-400 mt-2 truncate" title={file.directory}>
                  {file.directory}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="text-[10px] text-slate-400">{formatDate(file.modified_at).slice(0, 11)}</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => handleOpenFile(file.path)}
                    title="Buka File"
                    className="p-1 text-slate-500 hover:text-blue-600"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleRevealFile(file.path)}
                    title="Explorer"
                    className="p-1 text-slate-500 hover:text-amber-600"
                  >
                    <Folder className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleCopyPath(file.path)}
                    title="Salin Path"
                    className="p-1 text-slate-500 hover:text-slate-800"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
          <span className="text-slate-500 dark:text-slate-400">
            Halaman {page} dari {totalPages} ({total} file total)
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage(prev => Math.max(prev - 1, 1))}
              disabled={page <= 1}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-40 flex items-center gap-1 text-slate-700 dark:text-slate-300"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Sebelumnya</span>
            </button>
            <button
              onClick={() => setPage(prev => Math.min(prev + 1, totalPages))}
              disabled={page >= totalPages}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-40 flex items-center gap-1 text-slate-700 dark:text-slate-300"
            >
              <span>Berikutnya</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
