import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { exec, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { db, initDatabase } from './db.js';
import { runScan, getScanStatus, cancelScan } from './scanner.js';
import { generateSortPreview, executeSortOperation } from './sorter.js';
import { getDuplicateJob, getDuplicateResults, startDuplicateScan, deleteDuplicateFile } from './duplicate.js';
import { previewSmartRename, executeSmartRename } from './rename.js';
import { getOperationsHistory, undoOperation } from './undo.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

// Inisialisasi Database SQLite lokal
initDatabase();

// Buat indeks tambahan untuk pencarian super cepat
try {
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_files_name ON files(name);
    CREATE INDEX IF NOT EXISTS idx_files_dir ON files(directory);
  `);
} catch {}

const app = express();
const PORT = process.env.PORT || 3721;

app.use(cors());
app.use(express.json());

// Server-Sent Events (SSE) Client list untuk live progress scan
let sseClients = [];

function broadcastScanProgress(data) {
  const payload = `data: ${JSON.stringify(data)}\n\n`;
  for (let i = sseClients.length - 1; i >= 0; i--) {
    try {
      sseClients[i].write(payload);
    } catch {
      sseClients.splice(i, 1);
    }
  }
}

// ==========================================
// 1. DASHBOARD & STATS (P0)
// ==========================================
app.get('/api/dashboard/stats', (req, res) => {
  try {
    const totalFiles = db.prepare('SELECT COUNT(*) as count, COALESCE(SUM(size_bytes), 0) as totalBytes FROM files').get();
    const totalFolders = db.prepare('SELECT COUNT(DISTINCT directory) as count FROM files').get();
    const activeLocations = db.prepare('SELECT COUNT(*) as count FROM scan_locations WHERE is_active = 1').get();

    const categoryStats = db.prepare(`
      SELECT c.id, c.name, c.label, c.icon,
             COUNT(f.id) as fileCount,
             COALESCE(SUM(f.size_bytes), 0) as totalBytes
      FROM categories c
      LEFT JOIN files f ON f.category = c.id
      GROUP BY c.id
      ORDER BY totalBytes DESC
    `).all();

    const lastSession = db.prepare(`
      SELECT * FROM scan_sessions
      ORDER BY id DESC LIMIT 1
    `).get();

    const recentActivities = db.prepare(`
      SELECT id, operation_type, started_at, completed_at, status, total_items, success_count
      FROM file_operations
      ORDER BY id DESC LIMIT 5
    `).all();

    const scanStatus = getScanStatus();

    res.json({
      totalFiles: totalFiles?.count || 0,
      totalBytes: totalFiles?.totalBytes || 0,
      totalFolders: totalFolders?.count || 0,
      activeLocations: activeLocations?.count || 0,
      categories: categoryStats || [],
      lastSession: lastSession || null,
      recentActivities: recentActivities || [],
      scanStatus
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 2. LOCATION MANAGER (P0)
// ==========================================
app.get('/api/locations', (req, res) => {
  try {
    const locations = db.prepare('SELECT * FROM scan_locations ORDER BY is_system DESC, name ASC').all();
    const enriched = locations.map(loc => ({
      ...loc,
      existsOnDisk: fs.existsSync(loc.path)
    }));
    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/locations', (req, res) => {
  try {
    const { path: locPath, name } = req.body;
    if (!locPath) {
      return res.status(400).json({ error: 'Path lokasi wajib diisi.' });
    }

    const cleanPath = path.resolve(locPath);
    if (!fs.existsSync(cleanPath)) {
      return res.status(400).json({ error: 'Folder tidak ditemukan di komputer.' });
    }

    const folderName = name || path.basename(cleanPath) || cleanPath;
    const stmt = db.prepare(`
      INSERT INTO scan_locations (path, name, is_system, is_active)
      VALUES (?, ?, 0, 1)
    `);
    const result = stmt.run(cleanPath, folderName);
    res.json({ id: Number(result.lastInsertRowid), path: cleanPath, name: folderName });
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      return res.status(400).json({ error: 'Lokasi folder ini sudah ada dalam daftar.' });
    }
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/locations/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    db.prepare('DELETE FROM scan_locations WHERE id = ?').run(id);
    res.json({ success: true, message: 'Lokasi dihapus dari daftar pemindaian (file asli aman).' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/locations/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    const { is_active } = req.body;
    db.prepare('UPDATE scan_locations SET is_active = ? WHERE id = ?').run(is_active ? 1 : 0, id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Buka dialog pemilih folder Windows bawaan (dengan TopMost agar muncul paling depan)
app.post('/api/locations/browse', (req, res) => {
  const psScript = `
    Add-Type -AssemblyName System.Windows.Forms
    $form = New-Object System.Windows.Forms.Form
    $form.TopMost = $true
    $dialog = New-Object System.Windows.Forms.FolderBrowserDialog
    $dialog.Description = "Pilih folder yang ingin ditambahkan ke RapiFile"
    $dialog.ShowNewFolderButton = $true
    if ($dialog.ShowDialog($form) -eq [System.Windows.Forms.DialogResult]::OK) {
      Write-Output $dialog.SelectedPath
    }
    $form.Dispose()
  `;

  exec(`powershell.exe -NoProfile -Sta -Command "${psScript.replace(/\n/g, ';')}"`, (error, stdout) => {
    if (error) {
      return res.status(500).json({ error: 'Gagal membuka dialog Windows.' });
    }
    const chosen = stdout.trim();
    if (!chosen) {
      return res.json({ selectedPath: null, cancelled: true });
    }
    res.json({ selectedPath: chosen, name: path.basename(chosen) });
  });
});

// ==========================================
// 3. SMART SCAN (P0)
// ==========================================
app.post('/api/scan/start', async (req, res) => {
  const { locationIds } = req.body || {};
  try {
    runScan(locationIds, (progress) => {
      broadcastScanProgress(progress);
    }).then((result) => {
      broadcastScanProgress({ ...result, isFinished: true });
    }).catch((err) => {
      broadcastScanProgress({ status: 'failed', error: err.message, isFinished: true });
    });

    res.json({ success: true, message: 'Pemindaian dimulai di latar belakang.' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/scan/cancel', (req, res) => {
  const cancelled = cancelScan();
  res.json({ success: cancelled });
});

app.get('/api/scan/status', (req, res) => {
  res.json(getScanStatus());
});

app.get('/api/scan/progress', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  res.write(`data: ${JSON.stringify(getScanStatus())}\n\n`);
  sseClients.push(res);

  req.on('close', () => {
    sseClients = sseClients.filter(c => c !== res);
  });
});

// ==========================================
// 4. FILE EXPLORER TERPADU (P0) & SEARCH (P0)
// ==========================================
app.get('/api/files', (req, res) => {
  try {
    const {
      page = 1,
      limit = 40,
      search = '',
      category = '',
      extension = '',
      sortBy = 'size_bytes',
      sortOrder = 'desc',
      directory = ''
    } = req.query;

    const offset = (Number(page) - 1) * Number(limit);
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (search) {
      whereClause += ' AND (name LIKE ? OR path LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    if (category) {
      whereClause += ' AND category = ?';
      params.push(category);
    }

    if (extension) {
      const ext = extension.startsWith('.') ? extension : `.${extension}`;
      whereClause += ' AND extension = ?';
      params.push(ext.toLowerCase());
    }

    if (directory) {
      whereClause += ' AND directory LIKE ?';
      params.push(`%${directory}%`);
    }

    const validSortCols = ['name', 'size_bytes', 'modified_at', 'category', 'extension'];
    const sortCol = validSortCols.includes(sortBy) ? sortBy : 'size_bytes';
    const order = sortOrder.toLowerCase() === 'asc' ? 'ASC' : 'DESC';

    const countStmt = db.prepare(`SELECT COUNT(*) as total FROM files ${whereClause}`);
    const total = countStmt.get(...params).total;

    const dataStmt = db.prepare(`
      SELECT * FROM files
      ${whereClause}
      ORDER BY ${sortCol} ${order}
      LIMIT ? OFFSET ?
    `);
    const files = dataStmt.all(...params, Number(limit), offset);

    res.json({
      files,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit))
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Buka file di aplikasi bawaan Windows secara aman
app.post('/api/files/open', (req, res) => {
  const { path: filePath } = req.body;
  if (!filePath || !fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'File tidak ditemukan di disk.' });
  }

  // Gunakan PowerShell Start-Process agar aman dari spasi dan karakter khusus
  exec(`powershell.exe -NoProfile -Command "Start-Process -FilePath '${filePath.replace(/'/g, "''")}'"`, { windowsHide: true });
  res.json({ success: true });
});

// Sorot file di Windows File Explorer
app.post('/api/files/reveal', (req, res) => {
  const { path: filePath } = req.body;
  if (!filePath || !fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'File tidak ditemukan di disk.' });
  }

  exec(`explorer.exe /select,"${filePath}"`, { windowsHide: false });
  res.json({ success: true });
});

// ==========================================
// 5. SMART SORT & PREVIEW (P0)
// ==========================================
app.get('/api/sort/preview', (req, res) => {
  try {
    const { targetBaseDir, groupBySubfolder, categories, fileIds, sourceDirectory, limit } = req.query;
    const catList = categories ? categories.split(',') : null;
    const idList = fileIds ? fileIds.split(',').map(Number) : null;

    const preview = generateSortPreview({
      targetBaseDir: targetBaseDir || undefined,
      groupBySubfolder: groupBySubfolder || 'category_ext',
      category: req.query.category || undefined,
      categories: catList,
      selectedFileIds: idList,
      sourceDirectory: sourceDirectory || undefined,
      limit: limit ? Number(limit) : 200
    });

    res.json(preview);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/sort/execute', (req, res) => {
  try {
    const { items, conflictStrategy = 'auto_rename' } = req.body;
    const result = executeSortOperation(items, conflictStrategy);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 6. DUPLICATE FINDER (P1)
// ==========================================
// Pemindaian duplikat berjalan di LATAR BELAKANG (bisa belasan menit di HDD
// pada scan penuh pertama). GET ini tidak pernah menunggu scan selesai:
// - kalau hasil sudah ada -> kembalikan hasil (cepat)
// - kalau scan sedang jalan -> kembalikan hasil parsial + progres (scanning: true)
// - kalau belum pernah scan / limit berubah -> mulai scan, kembalikan progres awal
// Frontend melakukan polling tiap 2 detik selama scanning: true.
app.get('/api/duplicates', (req, res) => {
  try {
    const limit = req.query.limit ? Number(req.query.limit) : 50;
    const cached = getDuplicateResults(limit);
    if (cached) {
      return res.json(cached);
    }
    const job = getDuplicateJob();
    if (job.status === 'running') {
      return res.json({
        scanning: true,
        scannedGroups: job.scannedGroups,
        totalSizeGroups: job.totalGroups,
        totalGroups: job.groupsFound,
        totalDuplicates: job.totalDuplicates,
        totalWastedBytes: job.totalWastedBytes,
        groups: job.groups.slice(0, limit),
      });
    }
    const started = startDuplicateScan(limit);
    return res.json({
      scanning: true,
      scannedGroups: started.scannedGroups,
      totalSizeGroups: started.totalGroups,
      totalGroups: 0,
      totalDuplicates: 0,
      totalWastedBytes: 0,
      groups: [],
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Paksa scan ulang dari awal (tombol "Pindai Duplikat Ulang").
app.post('/api/duplicates/scan', (req, res) => {
  try {
    const limit = req.body && req.body.limit ? Number(req.body.limit) : 50;
    const job = startDuplicateScan(limit);
    res.json({
      scanning: job.status === 'running',
      scannedGroups: job.scannedGroups,
      totalGroups: job.totalGroups,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/duplicates/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const result = await deleteDuplicateFile(id);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 7. FILE ANALYZER (P1)
// ==========================================
app.get('/api/analyzer', (req, res) => {
  try {
    const byCategory = db.prepare(`
      SELECT category, COUNT(*) as count, SUM(size_bytes) as totalBytes
      FROM files
      GROUP BY category
      ORDER BY totalBytes DESC
    `).all();

    const largestFiles = db.prepare(`
      SELECT id, name, path, extension, size_bytes, category, modified_at
      FROM files
      ORDER BY size_bytes DESC
      LIMIT 15
    `).all();

    const largestFolders = db.prepare(`
      SELECT directory, COUNT(*) as count, SUM(size_bytes) as totalBytes
      FROM files
      GROUP BY directory
      ORDER BY totalBytes DESC
      LIMIT 15
    `).all();

    const extensionDist = db.prepare(`
      SELECT extension, COUNT(*) as count, SUM(size_bytes) as totalBytes
      FROM files
      WHERE extension IS NOT NULL AND extension != ''
      GROUP BY extension
      ORDER BY totalBytes DESC
      LIMIT 15
    `).all();

    res.json({
      byCategory,
      largestFiles,
      largestFolders,
      extensionDist
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 8. SMART RENAME (P1)
// ==========================================
app.post('/api/rename/preview', (req, res) => {
  try {
    const preview = previewSmartRename(req.body);
    res.json(preview);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/rename/execute', (req, res) => {
  try {
    const result = executeSmartRename(req.body.items);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 9. ACTIVITY HISTORY & UNDO (P0)
// ==========================================
app.get('/api/history', (req, res) => {
  try {
    const history = getOperationsHistory(50);
    res.json(history);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/history/:id/undo', (req, res) => {
  try {
    const id = Number(req.params.id);
    const result = undoOperation(id);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 10. SETTINGS (P0)
// ==========================================
app.get('/api/settings', (req, res) => {
  try {
    const rows = db.prepare('SELECT * FROM app_settings').all();
    const settings = {};
    for (const r of rows) {
      try {
        settings[r.key] = JSON.parse(r.value);
      } catch {
        settings[r.key] = r.value;
      }
    }
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/settings', (req, res) => {
  try {
    const stmt = db.prepare('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)');
    for (const [key, value] of Object.entries(req.body)) {
      const valStr = typeof value === 'object' ? JSON.stringify(value) : String(value);
      stmt.run(key, valStr);
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/settings/clear-index', (req, res) => {
  try {
    db.exec('DELETE FROM files;');
    db.prepare('UPDATE scan_locations SET file_count = 0, total_bytes = 0').run();
    res.json({ success: true, message: 'Indeks file lokal berhasil dikosongkan. File fisik Anda tidak terhapus.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// STATIC FRONTEND SERVING
// ==========================================
const distPath = path.join(rootDir, 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

// Start Server
app.listen(PORT, () => {
  console.log(`===============================================`);
  console.log(`   RapiFile Backend Server Aktif`);
  console.log(`   Port    : http://localhost:${PORT}`);
  console.log(`   Database: SQLite (node:sqlite)`);
  console.log(`===============================================`);

  if (process.argv.includes('--open')) {
    const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
    const appUrl = `http://localhost:${PORT}`;

    if (fs.existsSync(edgePath)) {
      spawn(edgePath, [`--app=${appUrl}`, '--window-size=1280,820'], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('cmd.exe', ['/c', 'start', appUrl], { detached: true, stdio: 'ignore' }).unref();
    }
  }
});
