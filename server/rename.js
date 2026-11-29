import fs from 'node:fs';
import path from 'node:path';
import { db } from './db.js';

export function previewSmartRename(options) {
  const {
    fileIds = [],
    mode = 'prefix', // prefix, suffix, replace, numbering
    prefix = '',
    suffix = '',
    findText = '',
    replaceText = '',
    numberStart = 1,
    numberDigits = 2
  } = options;

  if (!fileIds || fileIds.length === 0) {
    return [];
  }

  const placeholders = fileIds.map(() => '?').join(',');
  const files = db.prepare(`SELECT * FROM files WHERE id IN (${placeholders})`).all(...fileIds);

  const previewItems = [];
  let currentNum = numberStart;

  for (const file of files) {
    const ext = path.extname(file.name);
    const baseName = path.basename(file.name, ext);
    let newBase = baseName;

    switch (mode) {
      case 'prefix':
        newBase = `${prefix}${baseName}`;
        break;
      case 'suffix':
        newBase = `${baseName}${suffix}`;
        break;
      case 'replace':
        if (findText) {
          newBase = baseName.split(findText).join(replaceText);
        }
        break;
      case 'numbering':
        const numStr = String(currentNum).padStart(numberDigits, '0');
        newBase = `${baseName} - ${numStr}`;
        currentNum++;
        break;
      case 'date': {
        // Tanggal LOKAL (WIB), bukan UTC — toISOString() memakai UTC dan bisa mundur 1 hari.
        const now = new Date();
        const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        newBase = `${dateStr} - ${baseName}`;
        break;
      }
    }

    const newName = `${newBase}${ext}`;
    const newPath = path.join(file.directory, newName);
    const conflict = fs.existsSync(newPath) && newPath.toLowerCase() !== file.path.toLowerCase();

    previewItems.push({
      fileId: file.id,
      currentName: file.name,
      newName,
      currentPath: file.path,
      newPath,
      directory: file.directory,
      hasConflict: conflict,
      status: conflict ? 'conflict' : (newName === file.name ? 'unchanged' : 'ready')
    });
  }

  return previewItems;
}

export function executeSmartRename(items) {
  if (!items || items.length === 0) {
    throw new Error('Tidak ada item untuk di-rename.');
  }

  const opStmt = db.prepare(`
    INSERT INTO file_operations (operation_type, status, total_items)
    VALUES ('rename', 'in_progress', ?)
  `);
  const opRes = opStmt.run(items.length);
  const operationId = Number(opRes.lastInsertRowid);

  const itemStmt = db.prepare(`
    INSERT INTO operation_items 
    (operation_id, source_path, target_path, status, error_message, file_size)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const updateFileStmt = db.prepare(`
    UPDATE files
    SET name = ?, path = ?
    WHERE path = ?
  `);

  let successCount = 0;
  let errorCount = 0;
  const results = [];

  for (const item of items) {
    const src = item.currentPath;
    const dst = item.newPath;

    if (!fs.existsSync(src)) {
      errorCount++;
      itemStmt.run(operationId, src, dst, 'error', 'File tidak ditemukan di disk', 0);
      results.push({ id: item.fileId, status: 'error', error: 'File sumber hilang' });
      continue;
    }

    if (fs.existsSync(dst) && src.toLowerCase() !== dst.toLowerCase()) {
      errorCount++;
      itemStmt.run(operationId, src, dst, 'error', 'Nama file tujuan sudah digunakan', 0);
      results.push({ id: item.fileId, status: 'error', error: 'Nama tujuan sudah ada' });
      continue;
    }

    try {
      const stats = fs.statSync(src);
      fs.renameSync(src, dst);
      const newName = path.basename(dst);
      updateFileStmt.run(newName, dst, src);

      successCount++;
      itemStmt.run(operationId, src, dst, 'success', null, stats.size);
      results.push({ id: item.fileId, status: 'success', newName, newPath: dst });
    } catch (err) {
      errorCount++;
      itemStmt.run(operationId, src, dst, 'error', err.message, 0);
      results.push({ id: item.fileId, status: 'error', error: err.message });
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
    successCount,
    errorCount,
    results
  };
}
