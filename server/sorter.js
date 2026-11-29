import fs from 'node:fs';
import path from 'node:path';
import { db } from './db.js';

export function generateSortPreview(options = {}) {
  const {
    targetBaseDir = path.join(process.env.USERPROFILE || 'C:\\', 'RapiFile_Organized'),
    groupBySubfolder = 'category_ext', // 'category', 'category_ext', 'category_date'
    selectedFileIds = null,
    category = null,
    sourceDirectory = null,
    limit = 200
  } = options;

  let query = 'SELECT * FROM files WHERE 1=1';
  const params = [];

  // Jangan rekomendasikan file yang sudah berada di dalam folder target terorganisir
  if (targetBaseDir) {
    query += ' AND directory NOT LIKE ?';
    params.push(`${targetBaseDir}%`);
  }

  if (selectedFileIds && selectedFileIds.length > 0) {
    const placeholders = selectedFileIds.map(() => '?').join(',');
    query += ` AND id IN (${placeholders})`;
    params.push(...selectedFileIds);
  } else {
    if (category && category !== 'all') {
      query += ' AND category = ?';
      params.push(category);
    }
    if (sourceDirectory) {
      query += ' AND directory LIKE ?';
      params.push(`%${sourceDirectory}%`);
    }
  }

  query += ' ORDER BY size_bytes DESC LIMIT ?';
  params.push(Number(limit) || 200);

  const dbFiles = db.prepare(query).all(...params);

  // Jangan tawarkan file hantu: baris indeks yang sumbernya sudah tidak ada di disk.
  // (Indeks bisa basi kalau file dipindah/dihapus di luar RapiFile di antara dua scan.)
  const liveFiles = [];
  let staleCount = 0;
  for (const f of dbFiles) {
    let ok = false;
    try { ok = fs.existsSync(f.path); } catch { ok = false; }
    if (ok) liveFiles.push(f);
    else staleCount++;
  }
  const files = liveFiles;

  const catRows = db.prepare('SELECT id, target_folder_name, label FROM categories').all();
  const catFolderMap = {};
  const catLabelMap = {};
  for (const c of catRows) {
    catFolderMap[c.id] = c.target_folder_name || c.id;
    catLabelMap[c.id] = c.label || c.id;
  }

  const previewItems = [];

  for (const file of files) {
    const catFolder = catFolderMap[file.category] || 'Other_Files';
    let targetSubDir = catFolder;

    const extClean = (file.extension || '').replace(/^\./, '').toUpperCase() || 'NO_EXT';

    if (groupBySubfolder === 'category_ext') {
      targetSubDir = path.join(catFolder, extClean);
    } else if (groupBySubfolder === 'category_date') {
      const yearMonth = file.modified_at ? file.modified_at.slice(0, 7) : 'Unknown_Date';
      targetSubDir = path.join(catFolder, yearMonth);
    }

    const proposedDir = path.join(targetBaseDir, targetSubDir);
    const proposedPath = path.join(proposedDir, file.name);

    let hasConflict = false;
    let conflictType = 'none';

    if (fs.existsSync(proposedPath)) {
      hasConflict = true;
      conflictType = 'target_exists';
    }

    const isSameLocation = path.normalize(file.path).toLowerCase() === path.normalize(proposedPath).toLowerCase();

    previewItems.push({
      fileId: file.id,
      name: file.name,
      extension: file.extension,
      sizeBytes: file.size_bytes,
      sourcePath: file.path,
      targetDir: proposedDir,
      targetPath: proposedPath,
      category: file.category,
      categoryLabel: catLabelMap[file.category] || file.category,
      reason: `Dikelompokkan berdasarkan ekstensi ${file.extension || 'tanpa ekstensi'} ke folder ${catFolder}`,
      hasConflict,
      conflictType,
      isSameLocation,
      selected: !isSameLocation
    });
  }

  return {
    targetBaseDir,
    totalFiles: previewItems.length,
    skippedStale: staleCount,
    conflictsCount: previewItems.filter(p => p.hasConflict).length,
    items: previewItems
  };
}

export function executeSortOperation(itemsToMove, conflictStrategy = 'auto_rename') {
  if (!itemsToMove || itemsToMove.length === 0) {
    throw new Error('Tidak ada file yang dipilih untuk dipindahkan.');
  }

  const opStmt = db.prepare(`
    INSERT INTO file_operations (operation_type, status, total_items)
    VALUES ('move', 'in_progress', ?)
  `);
  const opRes = opStmt.run(itemsToMove.length);
  const operationId = Number(opRes.lastInsertRowid);

  const itemStmt = db.prepare(`
    INSERT INTO operation_items 
    (operation_id, source_path, target_path, status, error_message, file_size)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const updateFileStmt = db.prepare(`
    UPDATE files
    SET name = ?, path = ?, directory = ?
    WHERE path = ?
  `);

  let successCount = 0;
  let errorCount = 0;
  const executionResults = [];

  for (const item of itemsToMove) {
    const src = item.sourcePath;
    let dst = item.targetPath;
    const dstDir = path.dirname(dst);

    // 1. Verifikasi sumber ada
    if (!fs.existsSync(src)) {
      errorCount++;
      itemStmt.run(operationId, src, dst, 'error', 'File sumber tidak ditemukan di disk', item.sizeBytes || 0);
      executionResults.push({ sourcePath: src, status: 'error', error: 'File sumber tidak ditemukan' });
      continue;
    }

    // 2. Buat folder tujuan
    try {
      if (!fs.existsSync(dstDir)) {
        fs.mkdirSync(dstDir, { recursive: true });
      }
    } catch (mkdirErr) {
      errorCount++;
      itemStmt.run(operationId, src, dst, 'error', `Gagal membuat folder tujuan: ${mkdirErr.message}`, item.sizeBytes || 0);
      executionResults.push({ sourcePath: src, status: 'error', error: mkdirErr.message });
      continue;
    }

    // 3. Kebijakan konflik
    if (fs.existsSync(dst)) {
      if (path.normalize(src).toLowerCase() === path.normalize(dst).toLowerCase()) {
        itemStmt.run(operationId, src, dst, 'skipped', 'File sudah berada di lokasi tujuan', item.sizeBytes || 0);
        executionResults.push({ sourcePath: src, status: 'skipped', error: 'File sudah berada di lokasi tujuan' });
        continue;
      }

      if (conflictStrategy === 'skip') {
        itemStmt.run(operationId, src, dst, 'skipped', 'Dilewati karena file tujuan sudah ada', item.sizeBytes || 0);
        executionResults.push({ sourcePath: src, status: 'skipped', error: 'File tujuan sudah ada' });
        continue;
      } else if (conflictStrategy === 'auto_rename') {
        const parsed = path.parse(dst);
        let counter = 1;
        while (fs.existsSync(dst)) {
          dst = path.join(parsed.dir, `${parsed.name} (${counter})${parsed.ext}`);
          counter++;
        }
      }
    }

    // 4. Pindahkan file dengan perlindungan lintas drive
    try {
      const srcStats = fs.statSync(src);
      const isCrossDrive = path.parse(src).root.toLowerCase() !== path.parse(dst).root.toLowerCase();

      if (!isCrossDrive) {
        fs.renameSync(src, dst);
      } else {
        // Salin -> Verifikasi ukuran -> Hapus sumber
        fs.copyFileSync(src, dst);
        const dstStats = fs.statSync(dst);

        if (srcStats.size !== dstStats.size) {
          try { fs.unlinkSync(dst); } catch {}
          throw new Error('Verifikasi integritas file gagal setelah penyalinan lintas drive.');
        }

        fs.unlinkSync(src);
      }

      successCount++;
      itemStmt.run(operationId, src, dst, 'success', null, srcStats.size);
      const newName = path.basename(dst);
      updateFileStmt.run(newName, dst, path.dirname(dst), src);
      executionResults.push({ sourcePath: src, targetPath: dst, status: 'success' });
    } catch (moveErr) {
      errorCount++;
      itemStmt.run(operationId, src, dst, 'error', moveErr.message, item.sizeBytes || 0);
      executionResults.push({ sourcePath: src, status: 'error', error: moveErr.message });
    }
  }

  const finalStatus = errorCount === 0 ? 'completed' : (successCount > 0 ? 'partial' : 'failed');
  db.prepare(`
    UPDATE file_operations
    SET status = ?,
        completed_at = datetime('now', 'localtime'),
        success_count = ?,
        error_count = ?
    WHERE id = ?
  `).run(finalStatus, successCount, errorCount, operationId);

  return {
    operationId,
    status: finalStatus,
    total: itemsToMove.length,
    successCount,
    errorCount,
    results: executionResults
  };
}
