import fs from 'node:fs';
import path from 'node:path';
import { db } from './db.js';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Folder aplikasi RapiFile sendiri — jangan pernah diindeks (berisi database & source code).
// Kalau ikut terindeks, Smart Sort akan menawarkan database yang sedang dipakai untuk dipindah (EBUSY).
const appRoot = path.resolve(__dirname, '..');
const appRootLower = appRoot.toLowerCase();
const DB_FILE_NAMES = new Set(['rapifile.db', 'rapifile.db-shm', 'rapifile.db-wal']);

let activeScan = {
  isRunning: false,
  isCancelled: false,
  sessionId: null,
  currentPath: '',
  filesCount: 0,
  bytesCount: 0,
  errorsCount: 0,
  errors: [],
  startedAt: null
};

export function getScanStatus() {
  return activeScan;
}

export function cancelScan() {
  if (activeScan.isRunning) {
    activeScan.isCancelled = true;
    return true;
  }
  return false;
}

function getCategoryForExt(ext, categoryMap) {
  const cleanExt = (ext || '').toLowerCase().replace(/^\./, '');
  if (!cleanExt) return 'other';
  return categoryMap[cleanExt] || 'other';
}

function loadCategoryMap() {
  const cats = db.prepare('SELECT id, extensions FROM categories').all();
  const map = {};
  for (const cat of cats) {
    if (cat.extensions) {
      const exts = cat.extensions.split(',').map(e => e.trim().toLowerCase());
      for (const e of exts) {
        if (e) map[e] = cat.id;
      }
    }
  }
  return map;
}

function getExcludedFolders() {
  const row = db.prepare('SELECT value FROM app_settings WHERE key = ?').get('excluded_folders');
  const defaults = [
    'node_modules',
    '.git',
    '$recycle.bin',
    'system volume information',
    'appdata',
    'windows',
    'program files',
    'program files (x86)',
    '.gemini'
  ];
  if (!row) return defaults;
  try {
    const list = JSON.parse(row.value);
    return Array.from(new Set([...defaults, ...list.map(s => String(s).toLowerCase())]));
  } catch {
    return defaults;
  }
}

export async function runScan(selectedLocationIds = [], onProgress = null) {
  if (activeScan.isRunning) {
    throw new Error('Pemindaian sedang berjalan. Harap tunggu atau batalkan pemindaian saat ini.');
  }

  const startSession = db.prepare(`
    INSERT INTO scan_sessions (status, files_scanned, total_bytes, errors_count)
    VALUES ('in_progress', 0, 0, 0)
  `);
  const sessionRes = startSession.run();
  const sessionId = Number(sessionRes.lastInsertRowid);

  // Waktu mulai scan (format localtime, sama seperti last_seen_at di DB) — dipakai pruning baris basi.
  const scanStartedAt = db.prepare(`SELECT datetime('now', 'localtime') as t`).get().t;
  // Lokasi yang berhasil dipindai penuh — hanya baris di bawah lokasi inilah yang boleh di-pruning.
  const scannedOkLocations = [];

  activeScan = {
    isRunning: true,
    isCancelled: false,
    sessionId,
    currentPath: 'Memulai pemindaian...',
    filesCount: 0,
    bytesCount: 0,
    errorsCount: 0,
    errors: [],
    startedAt: new Date().toISOString()
  };

  const categoryMap = loadCategoryMap();
  const excludedNames = new Set(getExcludedFolders());

  let locationsQuery = 'SELECT * FROM scan_locations WHERE is_active = 1';
  let locations = [];
  if (selectedLocationIds && selectedLocationIds.length > 0) {
    const placeholders = selectedLocationIds.map(() => '?').join(',');
    locations = db.prepare(`SELECT * FROM scan_locations WHERE id IN (${placeholders})`).all(...selectedLocationIds);
  } else {
    locations = db.prepare(locationsQuery).all();
  }

  const visitedDirs = new Set();
  const fileBatch = [];
  let lastProgressEmit = Date.now();

  const insertFileStmt = db.prepare(`
    INSERT OR REPLACE INTO files 
    (name, extension, path, directory, size_bytes, category, created_at, modified_at, is_hidden, is_readonly, scan_session_id, last_seen_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', 'localtime'))
  `);

  function flushBatch() {
    if (fileBatch.length === 0) return;
    db.exec('BEGIN TRANSACTION;');
    try {
      for (const item of fileBatch) {
        insertFileStmt.run(
          item.name,
          item.extension,
          item.path,
          item.directory,
          item.size_bytes,
          item.category,
          item.created_at,
          item.modified_at,
          item.is_hidden,
          item.is_readonly,
          sessionId
        );
      }
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      console.error('Batch insert error:', err);
    }
    fileBatch.length = 0;
  }

  const updateLocationStmt = db.prepare(`
    UPDATE scan_locations 
    SET last_scanned_at = datetime('now', 'localtime'),
        file_count = ?,
        total_bytes = ?,
        status = ?
    WHERE id = ?
  `);

  for (const loc of locations) {
    if (activeScan.isCancelled) break;

    if (!fs.existsSync(loc.path)) {
      updateLocationStmt.run(0, 0, 'offline', loc.id);
      activeScan.errorsCount++;
      if (activeScan.errors.length < 100) {
        activeScan.errors.push({ path: loc.path, reason: 'Lokasi tidak ditemukan atau drive terputus' });
      }
      continue;
    }

    let locFileCount = 0;
    let locTotalBytes = 0;

    async function scanDirectory(dirPath, depth = 0) {
      if (activeScan.isCancelled) return;
      if (depth > 20) return;

      // Jangan masuk ke folder aplikasi RapiFile sendiri (database + source code)
      const dirLower = dirPath.toLowerCase();
      if (dirLower === appRootLower || dirLower.startsWith(appRootLower + path.sep)) return;

      let real = dirPath;
      try {
        real = fs.realpathSync(dirPath);
        if (visitedDirs.has(real.toLowerCase())) return;
        visitedDirs.add(real.toLowerCase());
      } catch {
        return;
      }

      activeScan.currentPath = dirPath;

      // Throttle progress event ke browser (maksimal 1x per 150ms agar hemat CPU & responsif)
      const now = Date.now();
      if (onProgress && now - lastProgressEmit >= 150) {
        lastProgressEmit = now;
        onProgress({ ...activeScan });
      }

      let entries;
      try {
        entries = fs.readdirSync(dirPath, { withFileTypes: true });
      } catch (err) {
        activeScan.errorsCount++;
        if (activeScan.errors.length < 100) {
          activeScan.errors.push({ path: dirPath, reason: err.code || err.message });
        }
        return;
      }

      for (const entry of entries) {
        if (activeScan.isCancelled) break;

        const baseName = entry.name;
        const fullPath = path.join(dirPath, baseName);
        const lowerName = baseName.toLowerCase();

        if (excludedNames.has(lowerName)) continue;
        if (lowerName.startsWith('~$') || lowerName === 'thumbs.db' || lowerName === 'desktop.ini') continue;
        if (DB_FILE_NAMES.has(lowerName)) continue;

        if (entry.isDirectory()) {
          if (entry.isSymbolicLink()) continue;
          await scanDirectory(fullPath, depth + 1);
        } else if (entry.isFile()) {
          try {
            const stats = fs.statSync(fullPath);
            const ext = path.extname(baseName).toLowerCase();
            const category = getCategoryForExt(ext, categoryMap);

            fileBatch.push({
              name: baseName,
              extension: ext,
              path: fullPath,
              directory: dirPath,
              size_bytes: stats.size,
              category,
              created_at: stats.birthtime.toISOString(),
              modified_at: stats.mtime.toISOString(),
              is_hidden: baseName.startsWith('.') ? 1 : 0,
              is_readonly: 0
            });

            activeScan.filesCount++;
            activeScan.bytesCount += stats.size;
            locFileCount++;
            locTotalBytes += stats.size;

            if (fileBatch.length >= 500) {
              flushBatch();
            }
          } catch (fileErr) {
            activeScan.errorsCount++;
            if (activeScan.errors.length < 100) {
              activeScan.errors.push({ path: fullPath, reason: fileErr.code || fileErr.message });
            }
          }
        }
      }
    }

    try {
      await scanDirectory(loc.path, 0);
      updateLocationStmt.run(locFileCount, locTotalBytes, 'ready', loc.id);
      scannedOkLocations.push(loc);
    } catch (locErr) {
      updateLocationStmt.run(locFileCount, locTotalBytes, 'error', loc.id);
      activeScan.errorsCount++;
      if (activeScan.errors.length < 100) {
        activeScan.errors.push({ path: loc.path, reason: locErr.message });
      }
    }
  }

  flushBatch();

  // Pruning: hapus baris indeks yang sudah tidak ada di disk (file dipindah/dihapus di luar RapiFile).
  // Hanya untuk lokasi yang berhasil dipindai penuh & scan tidak dibatalkan — supaya data lokasi
  // yang offline atau tidak ikut scan tidak ikut terhapus.
  if (!activeScan.isCancelled && scannedOkLocations.length > 0) {
    const pruneStmt = db.prepare(`
      DELETE FROM files
      WHERE last_seen_at < ?
        AND (directory = ? OR directory LIKE ? ESCAPE '\\')
    `);
    let prunedTotal = 0;
    for (const loc of scannedOkLocations) {
      // Hapus trailing separator dulu: tanpa ini, root drive (D:\) menghasilkan pola
      // LIKE 'D:\\\\%' yang berarti backslash ganda dan tidak cocok dengan direktori apa pun.
      const basePath = loc.path.replace(/[\\\/]+$/, '');
      const likePrefix =
        basePath.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_') + '\\\\%';
      const info = pruneStmt.run(scanStartedAt, loc.path, likePrefix);
      prunedTotal += info.changes;
    }
    if (prunedTotal > 0) {
      console.log(`[RapiFile] Pruning: ${prunedTotal} baris basi dihapus dari indeks.`);
    }
  }

  const finalStatus = activeScan.isCancelled ? 'cancelled' : 'completed';
  const finishSession = db.prepare(`
    UPDATE scan_sessions
    SET completed_at = datetime('now', 'localtime'),
        status = ?,
        files_scanned = ?,
        total_bytes = ?,
        errors_count = ?,
        summary_json = ?
    WHERE id = ?
  `);

  finishSession.run(
    finalStatus,
    activeScan.filesCount,
    activeScan.bytesCount,
    activeScan.errorsCount,
    JSON.stringify({
      errors: activeScan.errors.slice(0, 50),
      durationSeconds: (Date.now() - new Date(activeScan.startedAt).getTime()) / 1000
    }),
    sessionId
  );

  activeScan.isRunning = false;
  if (onProgress) {
    onProgress({ ...activeScan, status: finalStatus, isFinished: true });
  }

  return {
    sessionId,
    status: finalStatus,
    filesCount: activeScan.filesCount,
    bytesCount: activeScan.bytesCount,
    errorsCount: activeScan.errorsCount,
    errors: activeScan.errors
  };
}
