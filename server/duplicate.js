import fs from 'node:fs';
import crypto from 'node:crypto';
import { db } from './db.js';

function computeFastHash(filePath, size) {
  try {
    const fd = fs.openSync(filePath, 'r');
    const hash = crypto.createHash('sha256');
    const bufSize = Math.min(64 * 1024, size);
    const buffer = Buffer.alloc(bufSize);

    // 1. Read header (first 64KB)
    const bytesReadStart = fs.readSync(fd, buffer, 0, bufSize, 0);
    hash.update(buffer.subarray(0, bytesReadStart));

    // 2. Read middle if > 256KB
    if (size > 256 * 1024) {
      const midOffset = Math.floor(size / 2);
      const bytesReadMid = fs.readSync(fd, buffer, 0, bufSize, midOffset);
      hash.update(buffer.subarray(0, bytesReadMid));
    }

    // 3. Read footer if > 128KB
    if (size > 128 * 1024) {
      const endOffset = Math.max(0, size - bufSize);
      const bytesReadEnd = fs.readSync(fd, buffer, 0, bufSize, endOffset);
      hash.update(buffer.subarray(0, bytesReadEnd));
    }

    fs.closeSync(fd);
    return hash.digest('hex');
  } catch {
    return null;
  }
}

// Hash SHA-256 isi file SECARA PENUH (streaming, hemat memori).
// Dipakai sebagai verifikasi akhir sebelum menghapus duplikat, karena
// computeFastHash hanya membaca sampel (awal/tengah/akhir) sehingga
// dua file berbeda masih mungkin lolos dengan hash sampel yang sama.
function computeFullHash(filePath) {
  return new Promise((resolve) => {
    try {
      const hash = crypto.createHash('sha256');
      const stream = fs.createReadStream(filePath);
      stream.on('data', (chunk) => hash.update(chunk));
      stream.on('end', () => resolve(hash.digest('hex')));
      stream.on('error', () => resolve(null));
    } catch {
      resolve(null);
    }
  });
}

// Beri kesempatan event loop melayani request lain di antara kelompok ukuran,
// supaya pemindaian duplikat besar tidak membekukan seluruh aplikasi.
function yieldToEventLoop() {
  return new Promise((resolve) => setImmediate(resolve));
}

// ---------------------------------------------------------------------------
// Pekerjaan pemindaian duplikat latar belakang.
//
// Scan penuh pertama di hard disk bisa makan waktu belasan menit (ribuan file
// yang belum pernah di-hash), jadi scan TIDAK boleh ditunggu lewat satu request
// HTTP: request akan timeout dan halaman tampak beku. Sebagai gantinya scan
// berjalan di latar belakang, progresnya bisa dipoll, dan hasilnya (parsial)
// langsung terlihat. Hash yang sudah dihitung tersimpan di DB, jadi scan
// berikutnya jauh lebih cepat.
// ---------------------------------------------------------------------------

let dupJob = {
  status: 'idle', // 'idle' | 'running' | 'done' | 'error'
  startedAt: null,
  finishedAt: null,
  scannedGroups: 0,
  totalGroups: 0,
  groupsFound: 0,
  totalDuplicates: 0,
  totalWastedBytes: 0,
  groups: [],
  error: null,
  limitGroups: 50,
};

export function getDuplicateJob() {
  return dupJob;
}

export function getDuplicateResults(limitGroups = 50) {
  if (dupJob.status !== 'done') return null;
  // Hasil lengkap tersimpan di memori; potong sesuai limit yang diminta —
  // ganti limit tidak perlu scan ulang.
  const limit = Number(limitGroups) || 50;
  return {
    scanning: false,
    totalGroups: dupJob.groupsFound,
    totalDuplicates: dupJob.totalDuplicates,
    totalWastedBytes: dupJob.totalWastedBytes,
    groups: dupJob.groups.slice(0, limit),
  };
}

// Inti pemindaian: periksa SEMUA ukuran yang punya >1 file — bukan hanya N
// ukuran terbesar. (Sebelumnya LIMIT diterapkan ke jumlah ukuran, sehingga
// duplikat file kecil tidak pernah terdeteksi dan limit kecil bisa mengembalikan
// 0 grup padahal duplikat ada. Limit sekarang berarti jumlah GRUP yang dikembalikan.)
async function runDuplicateScan(limitGroups, onProgress) {
  const sizeCandidates = db.prepare(`
    SELECT size_bytes, COUNT(*) as cnt
    FROM files
    WHERE size_bytes > 512
    GROUP BY size_bytes
    HAVING cnt > 1
    ORDER BY size_bytes DESC
  `).all();

  const groups = [];
  let totalWastedBytes = 0;
  let totalDuplicates = 0;

  const getFilesBySize = db.prepare('SELECT id, name, path, size_bytes, category, modified_at, sha256 FROM files WHERE size_bytes = ?');
  const updateHashStmt = db.prepare('UPDATE files SET sha256 = ? WHERE id = ?');

  for (let i = 0; i < sizeCandidates.length; i++) {
    const candidate = sizeCandidates[i];
    const candidateFiles = getFilesBySize.all(candidate.size_bytes);

    // Hitung hash sampel hanya untuk file yang belum punya hash di DB.
    // Tulis hash berkelompok dalam SATU transaksi per kelompok ukuran —
    // jauh lebih cepat daripada satu transaksi per file di hard disk.
    const unhashed = candidateFiles.filter((f) => !f.sha256 && fs.existsSync(f.path));
    if (unhashed.length > 0) {
      const computed = [];
      for (const f of unhashed) {
        const h = computeFastHash(f.path, candidate.size_bytes);
        if (h) computed.push({ id: f.id, hash: h });
      }
      if (computed.length > 0) {
        db.exec('BEGIN IMMEDIATE');
        try {
          for (const c of computed) updateHashStmt.run(c.hash, c.id);
          db.exec('COMMIT');
        } catch (err) {
          try { db.exec('ROLLBACK'); } catch {}
          throw err;
        }
      }
      // Pakai hash yang baru dihitung untuk pengelompokan di bawah
      const hashById = new Map(computed.map((c) => [c.id, c.hash]));
      for (const f of candidateFiles) {
        if (!f.sha256 && hashById.has(f.id)) f.sha256 = hashById.get(f.id);
      }
    }

    const hashMap = {};
    for (const file of candidateFiles) {
      if (!fs.existsSync(file.path)) continue;
      if (!file.sha256) continue;
      if (!hashMap[file.sha256]) hashMap[file.sha256] = [];
      hashMap[file.sha256].push(file);
    }

    for (const [hash, fileList] of Object.entries(hashMap)) {
      if (fileList.length > 1) {
        const wasted = (fileList.length - 1) * candidate.size_bytes;
        totalWastedBytes += wasted;
        totalDuplicates += (fileList.length - 1);
        groups.push({
          hash,
          sizeBytes: candidate.size_bytes,
          wastedBytes: wasted,
          copiesCount: fileList.length,
          files: fileList,
        });
      }
    }

    // Kelompok terbesar di depan (sudah terurut sebagian karena ukuran DESC,
    // tapi urutkan ulang supaya hasil parsial pun menampilkan yang terbesar).
    groups.sort((a, b) => b.wastedBytes - a.wastedBytes);

    if (onProgress) {
      onProgress({
        scannedGroups: i + 1,
        totalGroups: sizeCandidates.length,
        groupsFound: groups.length,
        totalDuplicates,
        totalWastedBytes,
        groups, // array lengkap (sudah terurut); pemotongan per limit dilakukan di route
      });
    }

    // Jangan blokir server: jeda sebentar tiap kelompok ukuran selesai diproses.
    await yieldToEventLoop();
  }

  groups.sort((a, b) => b.wastedBytes - a.wastedBytes);

  return {
    totalGroups: groups.length,
    totalDuplicates,
    totalWastedBytes,
    groups, // lengkap; route memotong sesuai limit yang diminta
  };
}

export function startDuplicateScan(limitGroups = 50) {
  if (dupJob.status === 'running') return dupJob;

  dupJob = {
    status: 'running',
    startedAt: new Date().toISOString(),
    finishedAt: null,
    scannedGroups: 0,
    totalGroups: 0,
    groupsFound: 0,
    totalDuplicates: 0,
    totalWastedBytes: 0,
    groups: [],
    error: null,
    limitGroups: Number(limitGroups) || 50,
  };

  runDuplicateScan(dupJob.limitGroups, (p) => {
    dupJob.scannedGroups = p.scannedGroups;
    dupJob.totalGroups = p.totalGroups;
    dupJob.groupsFound = p.groupsFound;
    dupJob.totalDuplicates = p.totalDuplicates;
    dupJob.totalWastedBytes = p.totalWastedBytes;
    dupJob.groups = p.groups;
  })
    .then((result) => {
      dupJob.status = 'done';
      dupJob.finishedAt = new Date().toISOString();
      dupJob.groupsFound = result.totalGroups;
      dupJob.totalDuplicates = result.totalDuplicates;
      dupJob.totalWastedBytes = result.totalWastedBytes;
      dupJob.groups = result.groups;
    })
    .catch((err) => {
      dupJob.status = 'error';
      dupJob.finishedAt = new Date().toISOString();
      dupJob.error = err.message || String(err);
      console.error('[RapiFile] Duplicate scan gagal:', err);
    });

  return dupJob;
}

export async function deleteDuplicateFile(fileId) {
  const file = db.prepare('SELECT * FROM files WHERE id = ?').get(fileId);
  if (!file) {
    throw new Error('File tidak ditemukan dalam indeks database.');
  }

  if (!fs.existsSync(file.path)) {
    throw new Error('File sudah tidak ada di disk.');
  }

  // Cari salinan lain dari grup yang sama (ukuran + hash sampel sama) yang masih ada di disk.
  // Tanpa salinan pembanding, file ini unik — menolak hapus lebih aman daripada kehilangan data.
  const siblings = db.prepare(`
    SELECT * FROM files
    WHERE size_bytes = ? AND sha256 = ? AND id != ?
  `).all(file.size_bytes, file.sha256, fileId);
  const keeper = siblings.find((s) => fs.existsSync(s.path));
  if (!keeper) {
    throw new Error('Tidak ada salinan lain yang terverifikasi — file tidak dihapus demi keamanan.');
  }

  // Verifikasi penuh sebelum hapus: hash SELURUH isi kedua file harus sama persis.
  // Ini melindungi dari false positive hash sampel (dua file berbeda yang kebetulan
  // punya awal/tengah/akhir yang sama).
  const [hashTarget, hashKeeper] = await Promise.all([
    computeFullHash(file.path),
    computeFullHash(keeper.path),
  ]);
  if (!hashTarget || !hashKeeper || hashTarget !== hashKeeper) {
    throw new Error('Verifikasi hash penuh gagal — isi file ternyata berbeda, file tidak dihapus.');
  }

  fs.unlinkSync(file.path);

  db.prepare('DELETE FROM files WHERE id = ?').run(fileId);
  return { success: true, deletedPath: file.path, keptPath: keeper.path };
}
