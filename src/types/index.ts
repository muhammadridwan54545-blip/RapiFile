export interface ScanLocation {
  id: number;
  path: string;
  name: string;
  is_system: number;
  is_active: number;
  created_at: string;
  last_scanned_at: string | null;
  file_count: number;
  total_bytes: number;
  status: 'ready' | 'scanning' | 'offline' | 'error';
  existsOnDisk?: boolean;
}

export interface FileItem {
  id: number;
  name: string;
  extension: string;
  path: string;
  directory: string;
  size_bytes: number;
  category: string;
  created_at: string;
  modified_at: string;
  is_hidden: number;
  is_readonly: number;
  sha256?: string;
  scan_session_id?: number;
}

export interface CategoryStat {
  id: string;
  name: string;
  label: string;
  icon: string;
  fileCount: number;
  totalBytes: number;
}

export interface DashboardStats {
  totalFiles: number;
  totalBytes: number;
  totalFolders: number;
  activeLocations: number;
  categories: CategoryStat[];
  lastSession: {
    id: number;
    started_at: string;
    completed_at: string;
    status: string;
    files_scanned: number;
    total_bytes: number;
    errors_count: number;
    summary_json?: string;
  } | null;
  recentActivities: {
    id: number;
    operation_type: string;
    started_at: string;
    completed_at: string;
    status: string;
    total_items: number;
    success_count: number;
  }[];
  scanStatus: {
    isRunning: boolean;
    currentPath: string;
    filesCount: number;
    bytesCount: number;
    errorsCount: number;
  };
}

export interface SortPreviewItem {
  fileId: number;
  name: string;
  extension: string;
  sizeBytes: number;
  sourcePath: string;
  targetDir: string;
  targetPath: string;
  category: string;
  categoryLabel: string;
  reason: string;
  hasConflict: boolean;
  conflictType: string;
  isSameLocation: boolean;
  selected: boolean;
}

export interface DuplicateGroup {
  hash: string;
  sizeBytes: number;
  wastedBytes: number;
  copiesCount: number;
  files: FileItem[];
}

export interface OperationHistoryItem {
  id: number;
  operation_id: number;
  source_path: string;
  target_path: string;
  status: string;
  error_message?: string;
  file_size?: number;
  executed_at: string;
  restored_at?: string;
}

export interface OperationHistory {
  id: number;
  operation_type: string;
  started_at: string;
  completed_at: string;
  status: string;
  total_items: number;
  success_count: number;
  error_count: number;
  items: OperationHistoryItem[];
}
