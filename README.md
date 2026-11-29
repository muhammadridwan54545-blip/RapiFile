# RapiFile — Smart Desktop File Organizer for Windows

**Versi:** 1.1\
**Platform:** Windows 10 & 11 (64-bit)\
**Metode Penyortiran:** Hybrid (Rekomendasi Sistem dengan Persetujuan Pengguna)\
**Bahasa:** Indonesia\
**Koneksi Internet:** 100% Offline & Lokal (Tidak ada file diunggah ke cloud)

---

## 1. Ringkasan & Prinsip Utama
RapiFile adalah aplikasi desktop Windows untuk membantu menemukan, memahami, mengelompokkan, dan merapikan file yang tersimpan di komputer Anda.

**Prinsip Utama:** RapiFile membantu pengguna mengelola file, tetapi **tidak mengambil alih kendali atas file pengguna**. Setiap pemindahan atau perubahan nama memerlukan persetujuan eksplisit dari pengguna.

---

## 2. Fitur yang Dibangun (Sesuai PRD v1.1)

### MVP (P0 — Wajib)
1. **Dashboard Komprehensif (§5.1):** Total file, total kapasitas, folder terpindai, lokasi aktif, grafik distribusi kategori file, dan aktivitas terakhir.
2. **Location Manager (§5.2):** Menampilkan folder standar Windows (Desktop, Downloads, Documents, Pictures, Videos, Music) serta folder/drive kustom yang dipilih dengan dialog folder Windows bawaan.
3. **Smart Scan (§5.3):** Pemindaian subfolder rekursif aman, proteksi dari loop junction/symlink, pencegahan scanning folder sistem Windows (`C:\Windows`, `Program Files`, dll.), pembacaan metadata ke SQLite lokal secara cepat.
4. **File Explorer Terpadu & Pencarian (§5.4 & §5.11):** Menampilkan seluruh file terindeks dalam tampilan tabel atau grid, pencarian cepat, filter kategori, ekstensi, dan ukuran, tombol buka file langsung, serta tombol sorot di Windows File Explorer.
5. **Smart Sort & Rule Recommendations (§5.5):** Pengelompokan cerdas berdasarkan ekstensi, kategori, tanggal modifikasi, atau struktur kustom.
6. **Preview Changes (§5.6):** Simulasi dan pratinjau perubahan sebelum tindakan dijalankan (menampilkan path asal, path tujuan baru, alasan rekomendasi, dan status konflik nama file).
7. **File Operation Engine (§5.7):** Eksekusi pemindahan aman, penanganan konflik cerdas (auto-rename atau skip), operasi lintas drive terverifikasi (salin -> verifikasi integritas -> hapus sumber), dan tidak pernah menimpa file secara diam-diam.
8. **Activity History & Safe Undo (§5.12):** Riwayat audit lengkap dari setiap operasi, dilengkapi tombol **Undo** yang memverifikasi ketersediaan lokasi sebelum mengembalikan file ke posisi semula.
9. **Settings (§5.13):** Pengaturan tema terang/gelap, direktori target default, pengelolaan folder pengecualian (*excluded folders*), dan pemeliharaan indeks lokal.

### Fitur P1 (Tambahan Unggulan)
10. **Duplicate Finder (§5.8):** Mendeteksi file kembar dengan pencocokan ukuran dan verifikasi hash konten kriptografis SHA-256. Pengguna dapat memilih salinan duplikat untuk dihapus secara manual.
11. **File Analyzer (§5.9):** Tinjauan penggunaan ruang penyimpanan, 15 file terbesar di disk, direktori terpadat, dan distribusi ekstensi format file.
12. **Smart Rename (§5.10):** Penggantian nama massal teratur (prefix, suffix, find & replace, penomoran urut, tanggal) dengan pratinjau langsung.

---

## 3. Cara Menjalankan

### Cara 1: Lewat Shortcut Desktop (Paling Praktis)
Klik dua kali shortcut **"Jalankan RapiFile"** di Desktop Windows Anda. Aplikasi akan membuka jendela aplikasi desktop mandiri tanpa address bar (*Standalone Desktop App*).

### Cara 2: Lewat File Batch
Jalankan file:
```
D:\RapiFile\Jalankan_RapiFile.bat
```

### Cara 3: Lewat Terminal / Command Prompt
```bash
cd D:\RapiFile
npm run app
```

---

## 4. Struktur Arsitektur Sistem

```
D:\RapiFile/
├── dist/                      Hasil build frontend produksi (HTML, JS, CSS)
├── public/                    Asset publik & logo aplikasi
├── server/
│   ├── db.js                  Inisialisasi SQLite lokal (node:sqlite) & schema PRD
│   ├── scanner.js             Engine pemindaian rekursif aman & SSE live streaming
│   ├── sorter.js              Engine Smart Sort, preview simulasi, & operasi lintas drive
│   ├── duplicate.js           Engine pendeteksi file duplikat (SHA-256)
│   ├── rename.js              Engine Smart Rename
│   ├── undo.js                Engine Activity History & Safe Undo
│   └── index.js               Server REST API Express & peluncur jendela Windows
├── src/
│   ├── components/            Komponen Sidebar, Navbar, & UI
│   ├── context/               State global aplikasi, SSE event listener, toast system
│   ├── pages/                 10 Halaman lengkap sesuai navigasi PRD
│   ├── services/              API client & formatters
│   └── types/                 TypeScript interfaces
├── Buat-Shortcut-Desktop.ps1  Skrip pembuat shortcut Desktop otomatis
├── Jalankan_RapiFile.bat      Launcher Windows satu-klik
├── Start-RapiFile.ps1         PowerShell startup & app window launcher
├── package.json
└── rapifile.ico               Ikon aplikasi resmi RapiFile
```

---

## 5. Status Pengujian

Terakhir diuji 27 November 2026 di Windows 10 (Node.js 22, tanpa GPU):

- Full scan drive D:\: 80.927 file terindeks, 0 baris sampah tersisa.
- Duplicate Finder: 3.590 grup / 4.742 duplikat / 8,51 GB terdeteksi, hapus terverifikasi.
- Smart Sort + Undo lintas drive: 12/12 berhasil, termasuk undo.
- Kategori baru: Games.

**Known issue:** endpoint `/api/scan/status` kadang timeout saat full scan drive besar — aplikasi pulih sendiri sesudahnya, scan tetap jalan.
