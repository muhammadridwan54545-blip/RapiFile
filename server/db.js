import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

const DB_PATH = path.join(process.cwd(), 'rapifile.db');
const db = new DatabaseSync(DB_PATH);

// Enable WAL mode & foreign keys for concurrency & safety
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
`);

export function initDatabase() {
  db.exec(`
    -- 1. Lokasi pemindaian yang dipilih pengguna
    CREATE TABLE IF NOT EXISTS scan_locations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      path TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      is_system INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now', 'localtime')),
      last_scanned_at TEXT,
      file_count INTEGER DEFAULT 0,
      total_bytes INTEGER DEFAULT 0,
      status TEXT DEFAULT 'ready' -- ready, scanning, offline, error
    );

    -- 2. Sesi pemindaian (audit log tiap run scan)
    CREATE TABLE IF NOT EXISTS scan_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      started_at TEXT DEFAULT (datetime('now', 'localtime')),
      completed_at TEXT,
      status TEXT DEFAULT 'in_progress', -- in_progress, completed, cancelled, failed
      files_scanned INTEGER DEFAULT 0,
      total_bytes INTEGER DEFAULT 0,
      errors_count INTEGER DEFAULT 0,
      summary_json TEXT
    );

    -- 3. Metadata file terindeks
    CREATE TABLE IF NOT EXISTS files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      extension TEXT,
      path TEXT UNIQUE NOT NULL,
      directory TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      category TEXT NOT NULL,
      created_at TEXT,
      modified_at TEXT,
      is_hidden INTEGER DEFAULT 0,
      is_readonly INTEGER DEFAULT 0,
      sha256 TEXT,
      scan_session_id INTEGER,
      last_seen_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE INDEX IF NOT EXISTS idx_files_category ON files(category);
    CREATE INDEX IF NOT EXISTS idx_files_extension ON files(extension);
    CREATE INDEX IF NOT EXISTS idx_files_size ON files(size_bytes);
    CREATE INDEX IF NOT EXISTS idx_files_directory ON files(directory);
    CREATE INDEX IF NOT EXISTS idx_files_modified ON files(modified_at);

    -- 4. Kategori file
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      label TEXT NOT NULL,
      icon TEXT NOT NULL,
      extensions TEXT NOT NULL, -- comma separated
      target_folder_name TEXT NOT NULL,
      description TEXT
    );

    -- 5. Aturan penyortiran rekomendasi
    CREATE TABLE IF NOT EXISTS sort_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category_id TEXT NOT NULL,
      pattern TEXT,
      target_subfolder TEXT,
      priority INTEGER DEFAULT 10,
      is_active INTEGER DEFAULT 1
    );

    -- 6. Log operasi file (batch operasi move, rename, dll)
    CREATE TABLE IF NOT EXISTS file_operations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      operation_type TEXT NOT NULL, -- move, rename, undo
      started_at TEXT DEFAULT (datetime('now', 'localtime')),
      completed_at TEXT,
      status TEXT DEFAULT 'in_progress', -- in_progress, completed, partial, failed
      total_items INTEGER DEFAULT 0,
      success_count INTEGER DEFAULT 0,
      error_count INTEGER DEFAULT 0,
      details_json TEXT
    );

    -- 7. Rincian item file per operasi
    CREATE TABLE IF NOT EXISTS operation_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      operation_id INTEGER NOT NULL REFERENCES file_operations(id) ON DELETE CASCADE,
      source_path TEXT NOT NULL,
      target_path TEXT NOT NULL,
      status TEXT NOT NULL, -- success, skipped, error, undone
      error_message TEXT,
      file_size INTEGER,
      executed_at TEXT DEFAULT (datetime('now', 'localtime')),
      restored_at TEXT
    );

    -- 8. Pengaturan aplikasi
    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  seedDefaultData();
  migrateCategories();
}

// Migrasi kategori v1.2 — jalan tiap startup, sekali saja (ditandai categories_version).
// Menambah kategori Games + memperluas daftar ekstensi yang selama ini jatuh ke "Lainnya",
// lalu mengkategorikan ulang baris file yang sudah terindeks supaya Dashboard/Analyzer
// langsung membaik tanpa harus scan ulang penuh.
function migrateCategories() {
  const verRow = db.prepare('SELECT value FROM app_settings WHERE key = ?').get('categories_version');
  if (verRow && verRow.value === '1.2') return;

  const upsertCat = db.prepare(`
    INSERT INTO categories (id, name, label, icon, extensions, target_folder_name, description)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      label = excluded.label,
      icon = excluded.icon,
      extensions = excluded.extensions,
      target_folder_name = excluded.target_folder_name,
      description = excluded.description
  `);

  // Kategori baru: Game & Mod (file game, mod, save data, tekstur)
  upsertCat.run('games', 'Games', 'Game & Mod', 'Gamepad2',
    'kuy,scs,pak,wad,vpk,bsa,ba2,esp,esm,save,sav,dds,tga',
    'Games', 'File game, mod, save data, dan tekstur');

  // Perluasan ekstensi kategori yang sudah ada
  upsertCat.run('documents', 'Documents', 'Dokumen', 'FileText',
    'pdf,doc,docx,txt,xls,xlsx,ppt,pptx,odt,rtf,csv,md,epub,mobi',
    'Documents', 'File teks, PDF, spreadsheet, presentasi');
  upsertCat.run('images', 'Images', 'Gambar & Foto', 'Image',
    'jpg,jpeg,png,gif,svg,webp,bmp,ico,tiff,psd,ai,heic,heif,avif',
    'Pictures', 'Foto, tangkapan layar, grafis desain');
  upsertCat.run('videos', 'Videos', 'Video', 'Video',
    'mp4,mkv,avi,mov,wmv,flv,webm,m4v,3gp,mts,m2ts',
    'Videos', 'Klip video, rekaman layar, film');
  upsertCat.run('audio', 'Audio', 'Musik & Suara', 'Music',
    'mp3,wav,flac,aac,ogg,m4a,wma,opus,m4b',
    'Music', 'Lagu, rekaman audio, efek suara');
  upsertCat.run('archives', 'Archives', 'Arsip & Terkompresi', 'Archive',
    'zip,rar,7z,tar,gz,bz2,iso,img,raw,vmdk,vdi,dmg,cue,bin',
    'Archives', 'Paket file kompresi dan disk image');
  upsertCat.run('code', 'Code', 'Source Code & Data', 'Code',
    'html,css,js,ts,jsx,tsx,php,py,java,cpp,c,cs,json,xml,sql,yaml,yml,sh,toml,lock,ini,cfg',
    'Code_Projects', 'File pemrograman, script, markup data');

  // Kategorikan ulang baris yang sudah ada (ekstensi-ekstensi ini sebelumnya jatuh ke "other")
  const recat = (catId, exts) => {
    const placeholders = exts.map(() => '?').join(',');
    db.prepare(`
      UPDATE files SET category = ?
      WHERE lower(substr(extension, 2)) IN (${placeholders})
    `).run(catId, ...exts);
  };
  recat('games', ['kuy', 'scs', 'pak', 'wad', 'vpk', 'bsa', 'ba2', 'esp', 'esm', 'save', 'sav', 'dds', 'tga']);
  recat('archives', ['img', 'raw', 'vmdk', 'vdi', 'dmg', 'cue', 'bin']);
  recat('documents', ['md', 'epub', 'mobi']);
  recat('code', ['toml', 'lock', 'ini', 'cfg']);
  recat('images', ['psd', 'ai', 'heic', 'heif', 'avif']);
  recat('audio', ['opus', 'm4b']);
  recat('videos', ['3gp', 'mts', 'm2ts']);

  db.prepare(`INSERT OR REPLACE INTO app_settings (key, value) VALUES ('categories_version', '1.2')`).run();
}

function seedDefaultData() {
  // Seed Kategori Awal sesuai PRD §5.5
  const catStmt = db.prepare('SELECT COUNT(*) as cnt FROM categories');
  const catCount = catStmt.get().cnt;

  if (catCount === 0) {
    const insertCat = db.prepare(`
      INSERT INTO categories (id, name, label, icon, extensions, target_folder_name, description)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const defaultCats = [
      ['documents', 'Documents', 'Dokumen', 'FileText', 'pdf,doc,docx,txt,xls,xlsx,ppt,pptx,odt,rtf,csv', 'Documents', 'File teks, PDF, spreadsheet, presentasi'],
      ['images', 'Images', 'Gambar & Foto', 'Image', 'jpg,jpeg,png,gif,svg,webp,bmp,ico,tiff', 'Pictures', 'Foto, tangkapan layar, grafis desain'],
      ['videos', 'Videos', 'Video', 'Video', 'mp4,mkv,avi,mov,wmv,flv,webm,m4v', 'Videos', 'Klip video, rekaman layar, film'],
      ['audio', 'Audio', 'Musik & Suara', 'Music', 'mp3,wav,flac,aac,ogg,m4a,wma', 'Music', 'Lagu, rekaman audio, efek suara'],
      ['archives', 'Archives', 'Arsip & Terkompresi', 'Archive', 'zip,rar,7z,tar,gz,bz2,iso', 'Archives', 'Paket file kompresi dan disk image'],
      ['applications', 'Applications', 'Aplikasi & Installer', 'Cpu', 'exe,msi,bat,cmd,ps1,apk', 'Installers', 'Installer perangkat lunak, skrip eksekusi'],
      ['code', 'Code', 'Source Code & Data', 'Code', 'html,css,js,ts,jsx,tsx,php,py,java,cpp,c,cs,json,xml,sql,yaml,yml,sh', 'Code_Projects', 'File pemrograman, script, markup data'],
      ['other', 'Other', 'Lainnya', 'HelpCircle', '', 'Other_Files', 'Format file lainnya yang belum terklasifikasi']
    ];

    for (const c of defaultCats) {
      insertCat.run(c[0], c[1], c[2], c[3], c[4], c[5], c[6]);
    }
  }

  // Seed Lokasi Standar Windows sesuai PRD §4.1
  const locStmt = db.prepare('SELECT COUNT(*) as cnt FROM scan_locations');
  if (locStmt.get().cnt === 0) {
    const home = os.homedir();
    const defaultLocs = [
      { name: 'Desktop', path: path.join(home, 'Desktop') },
      { name: 'Downloads', path: path.join(home, 'Downloads') },
      { name: 'Documents', path: path.join(home, 'Documents') },
      { name: 'Pictures', path: path.join(home, 'Pictures') },
      { name: 'Videos', path: path.join(home, 'Videos') },
      { name: 'Music', path: path.join(home, 'Music') }
    ];

    const insertLoc = db.prepare(`
      INSERT OR IGNORE INTO scan_locations (path, name, is_system, is_active)
      VALUES (?, ?, 1, 1)
    `);

    for (const loc of defaultLocs) {
      if (fs.existsSync(loc.path)) {
        insertLoc.run(loc.path, loc.name);
      }
    }
  }

  // Seed Pengaturan default
  const setStmt = db.prepare('SELECT COUNT(*) as cnt FROM app_settings');
  if (setStmt.get().cnt === 0) {
    const insertSet = db.prepare('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)');
    insertSet.run('theme', 'system');
    insertSet.run('language', 'id');
    insertSet.run('scan_hidden', 'false');
    insertSet.run('excluded_folders', JSON.stringify([
      'node_modules',
      '.git',
      '$Recycle.Bin',
      'System Volume Information',
      'AppData',
      'Windows',
      'Program Files',
      'Program Files (x86)'
    ]));
    insertSet.run('default_target_dir', path.join(os.homedir(), 'RapiFile_Organized'));
  }
}

export { db };
