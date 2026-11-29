import fs from 'node:fs';
import path from 'node:path';
import { db } from './db.js';

export function getOperationsHistory(limit = 50) {
  const ops = db.prepare(`
    SELECT * FROM file_operations
    ORDER BY id DESC
    LIMIT ?
  `).all(limit);

  const getItems = db.prepare(`
    SELECT * FROM operation_items
    WHERE operation_id = ?
    ORDER BY id ASC
  `);

  return ops.map(op => ({
    ...op,
    items: getItems.all(op.id)
  }));
}

export function undoOperation(operationId) {
  const op = db.prepare('SELECT * FROM file_operations WHERE id = ?').get(operationId);
  if (!op) {
    throw new Error('Operasi tidak ditemukan.');
  }

  if (op.operation_type === 'undo') {
    throw new Error('Operasi pembatalan (Undo) tidak dapat di-undo kembali.');
  }

  const items = db.prepare(`
    SELECT * FROM operation_items
    WHERE operation_id = ? AND status = 'success'
  `).all(operationId);

  if (items.length === 0) {
    throw new Error('Tidak ada file dalam operasi ini yang berstatus sukses untuk dipulihkan.');
  }

  // Buka sesi pembatalan baru
  const undoOpStmt = db.prepare(`
    INSERT INTO file_operations (operation_type, status, total_items)
    VALUES ('undo', 'in_progress', ?)
  `);
  const undoOpRes = undoOpStmt.run(items.length);
  const undoOpId = Number(undoOpRes.lastInsertRowid);

  const itemStmt = db.prepare(`
    INSERT INTO operation_items 
    (operation_id, source_path, target_path, status, error_message, file_size)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const markUndoneStmt = db.prepare(`
    UPDATE operation_items
    SET status = 'undone', restored_at = datetime('now', 'localtime')
    WHERE id = ?
  `);

  const updateFileStmt = db.prepare(`
    UPDATE files
    SET name = ?, path = ?, directory = ?
    WHERE path = ?
  `);

  let restoredCount = 0;
  let failedCount = 0;
  const results = [];

  for (const item of items) {
    // Balik posisi: target menjadi sumber baru, sumber asli menjadi target pengembalian
    const currentLoc = item.target_path;
    const originalLoc = item.source_path;
    const originalDir = path.dirname(originalLoc);

    if (!fs.existsSync(currentLoc)) {
      failedCount++;
      itemStmt.run(undoOpId, currentLoc, originalLoc, 'error', 'File tidak ditemukan di lokasi saat ini', item.file_size);
      results.push({ id: item.id, status: 'error', error: 'File tidak ditemukan di lokasi pemindahan' });
      continue;
    }

    if (fs.existsSync(originalLoc)) {
      failedCount++;
      itemStmt.run(undoOpId, currentLoc, originalLoc, 'error', 'Lokasi asal sudah memiliki file lain dengan nama sama', item.file_size);
      results.push({ id: item.id, status: 'error', error: 'Lokasi asal sudah terisi file lain' });
      continue;
    }

    try {
      if (!fs.existsSync(originalDir)) {
        fs.mkdirSync(originalDir, { recursive: true });
      }

      const isCrossDrive = path.parse(currentLoc).root.toLowerCase() !== path.parse(originalLoc).root.toLowerCase();

      if (!isCrossDrive) {
        fs.renameSync(currentLoc, originalLoc);
      } else {
        // Salin -> Verifikasi ukuran -> Hapus sumber (sama seperti operasi move)
        fs.copyFileSync(currentLoc, originalLoc);
        const currentStats = fs.statSync(currentLoc);
        const restoredStats = fs.statSync(originalLoc);
        if (currentStats.size !== restoredStats.size) {
          try { fs.unlinkSync(originalLoc); } catch {}
          throw new Error('Verifikasi integritas file gagal setelah penyalinan lintas drive (undo).');
        }
        fs.unlinkSync(currentLoc);
      }

      restoredCount++;
      markUndoneStmt.run(item.id);
      itemStmt.run(undoOpId, currentLoc, originalLoc, 'success', null, item.file_size);

      const restoredName = path.basename(originalLoc);
      updateFileStmt.run(restoredName, originalLoc, originalDir, currentLoc);

      results.push({ id: item.id, status: 'success', restoredTo: originalLoc });
    } catch (undoErr) {
      failedCount++;
      itemStmt.run(undoOpId, currentLoc, originalLoc, 'error', undoErr.message, item.file_size);
      results.push({ id: item.id, status: 'error', error: undoErr.message });
    }
  }

  const finalStatus = failedCount === 0 ? 'completed' : (restoredCount > 0 ? 'partial' : 'failed');
  db.prepare(`
    UPDATE file_operations
    SET status = ?,
        completed_at = datetime('now', 'localtime'),
        success_count = ?,
        error_count = ?
    WHERE id = ?
  `).run(finalStatus, restoredCount, failedCount, undoOpId);

  return {
    undoOperationId: undoOpId,
    status: finalStatus,
    restoredCount,
    failedCount,
    results
  };
}
