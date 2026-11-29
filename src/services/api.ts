import {
  DashboardStats,
  ScanLocation,
  FileItem,
  SortPreviewItem,
  DuplicateGroup,
  OperationHistory
} from '../types';

const API_BASE = '/api';

export const api = {
  // Dashboard
  async getDashboardStats(): Promise<DashboardStats> {
    const res = await fetch(`${API_BASE}/dashboard/stats`);
    if (!res.ok) throw new Error('Gagal memuat statistik dashboard');
    return res.json();
  },

  // Locations
  async getLocations(): Promise<ScanLocation[]> {
    const res = await fetch(`${API_BASE}/locations`);
    if (!res.ok) throw new Error('Gagal memuat daftar lokasi');
    return res.json();
  },

  async addLocation(path: string, name?: string): Promise<{ id: number; path: string; name: string }> {
    const res = await fetch(`${API_BASE}/locations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path, name })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menambahkan lokasi');
    return data;
  },

  async deleteLocation(id: number): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${API_BASE}/locations/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Gagal menghapus lokasi');
    return res.json();
  },

  async toggleLocation(id: number, is_active: boolean): Promise<{ success: boolean }> {
    const res = await fetch(`${API_BASE}/locations/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active })
    });
    return res.json();
  },

  async browseFolder(): Promise<{ selectedPath: string | null; name?: string; cancelled?: boolean }> {
    const res = await fetch(`${API_BASE}/locations/browse`, { method: 'POST' });
    return res.json();
  },

  // Scan
  async startScan(locationIds?: number[]): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${API_BASE}/scan/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ locationIds })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal memulai scan');
    return data;
  },

  async cancelScan(): Promise<{ success: boolean }> {
    const res = await fetch(`${API_BASE}/scan/cancel`, { method: 'POST' });
    return res.json();
  },

  async getScanStatus(): Promise<any> {
    const res = await fetch(`${API_BASE}/scan/status`);
    return res.json();
  },

  // Files
  async getFiles(params: {
    page?: number;
    limit?: number;
    search?: string;
    category?: string;
    extension?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    directory?: string;
  } = {}): Promise<{
    files: FileItem[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const query = new URLSearchParams();
    if (params.page) query.append('page', String(params.page));
    if (params.limit) query.append('limit', String(params.limit));
    if (params.search) query.append('search', params.search);
    if (params.category) query.append('category', params.category);
    if (params.extension) query.append('extension', params.extension);
    if (params.sortBy) query.append('sortBy', params.sortBy);
    if (params.sortOrder) query.append('sortOrder', params.sortOrder);
    if (params.directory) query.append('directory', params.directory);

    const res = await fetch(`${API_BASE}/files?${query.toString()}`);
    if (!res.ok) throw new Error('Gagal memuat daftar file');
    return res.json();
  },

  async openFile(path: string): Promise<void> {
    await fetch(`${API_BASE}/files/open`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path })
    });
  },

  async revealFile(path: string): Promise<void> {
    await fetch(`${API_BASE}/files/reveal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path })
    });
  },

  // Smart Sort
  async getSortPreview(options: {
    targetBaseDir?: string;
    groupBySubfolder?: string;
    category?: string;
    sourceDirectory?: string;
    categories?: string[];
    fileIds?: number[];
    limit?: number;
  } = {}): Promise<{
    targetBaseDir: string;
    totalFiles: number;
    conflictsCount: number;
    items: SortPreviewItem[];
  }> {
    const query = new URLSearchParams();
    if (options.targetBaseDir) query.append('targetBaseDir', options.targetBaseDir);
    if (options.groupBySubfolder) query.append('groupBySubfolder', options.groupBySubfolder);
    if (options.category) query.append('category', options.category);
    if (options.sourceDirectory) query.append('sourceDirectory', options.sourceDirectory);
    if (options.limit) query.append('limit', String(options.limit));
    if (options.categories?.length) query.append('categories', options.categories.join(','));
    if (options.fileIds?.length) query.append('fileIds', options.fileIds.join(','));

    const res = await fetch(`${API_BASE}/sort/preview?${query.toString()}`);
    if (!res.ok) throw new Error('Gagal membuat preview sortir');
    return res.json();
  },

  async executeSort(items: SortPreviewItem[], conflictStrategy: string): Promise<any> {
    const res = await fetch(`${API_BASE}/sort/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items, conflictStrategy })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal mengeksekusi pemindahan file');
    return data;
  },

  // Duplicate Finder — pemindaian berjalan di latar belakang; respons bisa
  // membawa scanning: true + progres (scannedGroups/totalSizeGroups) dan
  // hasil parsial. Panggil berulang sampai scanning hilang.
  async getDuplicates(limit = 50): Promise<{
    scanning?: boolean;
    scannedGroups?: number;
    totalSizeGroups?: number;
    totalGroups: number;
    totalDuplicates: number;
    totalWastedBytes: number;
    groups: DuplicateGroup[];
  }> {
    const res = await fetch(`${API_BASE}/duplicates?limit=${limit}`);
    if (!res.ok) throw new Error('Gagal memuat duplikat');
    return res.json();
  },

  async rescanDuplicates(limit = 50): Promise<void> {
    const res = await fetch(`${API_BASE}/duplicates/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ limit })
    });
    if (!res.ok) throw new Error('Gagal memulai pemindaian duplikat');
  },

  async deleteDuplicate(id: number): Promise<void> {
    const res = await fetch(`${API_BASE}/duplicates/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Gagal menghapus file duplikat');
  },

  // File Analyzer
  async getAnalyzerData(): Promise<any> {
    const res = await fetch(`${API_BASE}/analyzer`);
    if (!res.ok) throw new Error('Gagal memuat analisis file');
    return res.json();
  },

  // Smart Rename
  async previewRename(options: any): Promise<any[]> {
    const res = await fetch(`${API_BASE}/rename/preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options)
    });
    return res.json();
  },

  async executeRename(items: any[]): Promise<any> {
    const res = await fetch(`${API_BASE}/rename/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items })
    });
    return res.json();
  },

  // History & Undo
  async getHistory(): Promise<OperationHistory[]> {
    const res = await fetch(`${API_BASE}/history`);
    if (!res.ok) throw new Error('Gagal memuat riwayat');
    return res.json();
  },

  async undoOperation(operationId: number): Promise<any> {
    const res = await fetch(`${API_BASE}/history/${operationId}/undo`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal melakukan Undo');
    return data;
  },

  // Settings
  async getSettings(): Promise<any> {
    const res = await fetch(`${API_BASE}/settings`);
    return res.json();
  },

  async saveSettings(settings: any): Promise<void> {
    await fetch(`${API_BASE}/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings)
    });
  },

  async clearIndex(): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${API_BASE}/settings/clear-index`, { method: 'POST' });
    return res.json();
  }
};
