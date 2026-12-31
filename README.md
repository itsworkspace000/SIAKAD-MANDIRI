# SIAKAD MANDIRI — Sistem Informasi Sekolah (TK & SD)

Aplikasi web **Buku Induk, Presensi Harian, Pembayaran Pembiayaan (SPP, DSP, Daftar Ulang), dan Catering Khusus TK** dengan arsitektur hybrid:
- **Frontend:** Statis HTML / CSS / JS siap host di **GitHub Pages** (super cepat tanpa *cold start* GAS `doGet()`).
- **Backend & Storage:** **Google Apps Script (GAS)** + **Google Sheets** + **Google Drive**.

---

## Fitur Utama

1. **Dua Portal Terpisah (+ Peran Guru / Wali Kelas)**
   - **Portal Orang Tua / Wali Murid:**
     - **Beranda / Ringkasan (Read-Only):** 4 kartu KPI, rekap presensi (& potongan Catering TK khusus siswa TK), dan ringkasan tagihan tanpa form input pembayaran.
     - **Profil Siswa (Buku Induk):** 3 tab baca saja, upload foto profil (terkompresi otomatis di browser `<300KB`), dan tombol pengajuan koreksi ke TU via WhatsApp.
     - **Presensi & Kehadiran:** Kalender bulanan interaktif, filter status, log harian, dan form **Ajukan Izin / Sakit**.
     - **Pembayaran (Menu Terpisah):**
       - **SPP Bulanan:** Matriks 12 bulan (Jul–Jun), panduan rekening bank + tombol salin, dan upload bukti transfer.
       - **DSP / Uang Gedung:** Tracker progres cicilan & riwayat sisa tagihan.
       - **Daftar Ulang:** Tracker 2 tahap (Berkas/Kegiatan & Seragam/Buku) + status kelengkapan berkas.
     - **Catering TK *(Otomatis tersembunyi untuk siswa SD)*:** Status Wajib/Pilihan, kartu & bar merah otomatis saat **Defisit/Minus**, poster menu bulanan, mutasi harian, dan top-up deposit.
     - **Riwayat & Kwitansi:** Pratinjau kwitansi digital resmi (QR code, *terbilang*, stempel TU), cetak/simpan PDF, dan kirim WA.
     - **Bantuan & Kontak:** Kontak WhatsApp TU, Wali Kelas, dan Layanan Catering TK (disembunyikan untuk SD) + FAQ.
   - **Dashboard Admin / Tata Usaha:**
     - **Beranda Admin:** Pemasukan bulanan umum (SPP, DSP, Daftar Ulang — terpisah dari Catering TK), kartu SPP Des 2026 terpisah **TK vs SD** (klik untuk **Modal Rincian SPP per Kelas** + WA pengingat), antrean verifikasi terbaru, dan panel kanan khusus Catering TK.
     - **Data Siswa (Buku Induk Digital):** CRUD siswa, filter/cari, pagination, export Excel, dan **Import Massal Excel/CSV** dengan **SheetJS** (unduh template `.xlsx`, validasi warna hijau/kuning/merah di browser, batch `setValues`).
     - **Presensi Harian:** Tampilan presensi bersih (tanpa kolom catering di layar; auto-potong saldo TK berjalan senyap di backend dan **idempoten** via `ref_key` + auto `KOREKSI` jika status `Hadir` diubah ke `Sakit/Izin/Alpa`).
     - **Verifikasi Pembayaran (SPP / DSP / Daftar Ulang):** Inspeksi bukti transfer, rincian `Tarif Dasar`, `Diskon`, `Tagihan Efektif`, `Sisa Tagihan`, dan penerbitan nomor kwitansi sekuensial terkunci (`LockService`).
     - **Manajemen Catering TK:** 5 KPI termasuk **Sisa Saldo Keseluruhan** (rekonsiliasi kas), tab Saldo & Defisit, tab Verifikasi Top-Up, dan upload Poster Menu bulanan.
     - **Laporan & Kwitansi:** Arsip kwitansi kronologis, cetak PDF, kirim WA, dan export Excel.
     - **Pengaturan Sistem:** Profil sekolah, toggle Auto-Potong Catering, **Master Tarif & Diskon** (`SNT_KARYA`, `DOMISILI`, `BEASISWA_P`, `ALUMNI_SA`, `LAINNYA`), **Slot Custom 1, 2, 3**, Cache/Performa, Audit Log, dan konektor **Live GAS Web App URL**.

2. **Optimasi Performa**
   - Kompresi gambar sisi klien (`HTML5 <canvas>`, maks `1280px`, target `<300KB`) sebelum upload ke Google Drive.
   - Parsing & ekspor Excel/CSV sisi klien menggunakan **SheetJS (`xlsx.js`)**.
   - Single-payload `bootstrap` API + `CacheService` (TTL 15 menit) dengan invalidasi otomatis saat ada perubahan data.
   - `LockService` pada penomoran kwitansi (`KW-YYYYMMDD-XXX`) & mutasi saldo Catering TK.
   - Pengiriman `POST` ke GAS memakai `Content-Type: text/plain` agar bebas hambatan CORS preflight dari GitHub Pages.

---

## Struktur Proyek

```text
siakad-mandiri/
├── index.html                  # Halaman utama SPA (Tailwind, Lucide, SheetJS CDN)
├── css/styles.css              # Design tokens, animasi, dan style cetak kwitansi PDF
├── js/
│   ├── config.js               # Konfigurasi URL GAS, Cache TTL & batas kompresi
│   ├── utils.js                # Format Rp, terbilang, kompresi gambar, WA, SheetJS export
│   ├── mock-data.js            # Seed realistis 148 siswa TK & SD (Mode Demo)
│   ├── api.js                  # Klien API terpadu (Mode Demo localStorage & Mode Live GAS)
│   ├── components.js           # Komponen UI reusable (badge, KPI, avatar, kwitansi)
│   ├── views-parent.js         # Semua halaman Portal Orang Tua
│   ├── views-admin.js          # Semua halaman Portal Admin / TU & Guru
│   ├── modals.js               # Modal pembayaran, verifikasi, Excel import, SPP per kelas
│   └── app.js                  # Router, autentikasi, sidebar, topbar & sync
└── gas/
    ├── appsscript.json         # Manifest Google Apps Script
    ├── Setup.gs                # Inisialisasi otomatis 11 sheet + folder Drive + default data
    └── Code.gs                 # Endpoint API doGet/doPost lengkap
```

---

## 1. Mencoba Langsung (Mode Demo)

Secara default `GAS_WEB_APP_URL` di `js/config.js` kosong, sehingga aplikasi langsung berjalan dalam **Mode Demo** berisi **148 siswa (64 TK & 84 SD)** lengkap dengan contoh siswa saldo catering **defisit/minus** (`Ahmad Fauzi` di `TK-B (Bintang)`) dan siswa SD (`Siti Nurhaliza` di `SD-3`) untuk menguji penyembunyian menu Catering.

Cukup buka `index.html` di browser (atau gunakan Live Server / GitHub Pages), lalu klik salah satu tombol **Masuk Cepat Mode Demo**:
- **Admin / TU** (`admin`)
- **Guru / Wali Kelas** (`guru_tkb`)
- **Orang Tua TK** (`ortu_tk`) — menu **Catering TK** tampil
- **Orang Tua SD** (`ortu_sd`) — menu **Catering TK** tersembunyi otomatis

---

## 2. Deploy Backend Google Apps Script

1. Buka [Google Sheets](https://sheets.new) untuk membuat Spreadsheet baru (misal: `SIAKAD MANDIRI - DB`).
2. Klik menu **Ekstensi → Apps Script**.
3. Di editor Apps Script:
   - Ganti isi `Code.gs` dengan isi file `gas/Code.gs`.
   - Buat file script baru bernama `Setup.gs`, lalu salin isi `gas/Setup.gs`.
   - *(Opsional)* Aktifkan tampilan manifest di Pengaturan Proyek → sesuaikan dengan `gas/appsscript.json` (timezone `Asia/Jakarta`).
4. Pilih fungsi **`setupDatabase`** di dropdown atas, lalu klik **Run (Jalankan)** dan berikan izin akses (Google Sheets & Drive).
   - Ini otomatis membuat **12 tab sheet** (termasuk `Master_Kelas` dan `Users`) + folder `SIAKAD_MANDIRI_FILES` di Google Drive + tarif dasar, katalog diskon, slot Custom 1–3, dan akun awal.
   - *(Jika sebelumnya sudah pernah menjalankan `setupDatabase()`, jalankan lagi sekali agar sheet `Master_Kelas` terbuat, lalu buat **New deployment** di Apps Script.)*
5. *(Opsional)* Jalankan fungsi **`seedDemoData`** untuk mengisi beberapa siswa contoh TK & SD.
6. Klik **Deploy → New deployment**:
   - Type: **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Klik **Deploy**, lalu salin **Web app URL** (`https://script.google.com/macros/s/XXXX/exec`).

### Akun Awal di Sheet `Users` (Mode LIVE)
> **PENTING:** Password default semua akun awal adalah `mandiri123`. Segera ubah password masing-masing akun lewat menu **Admin → Manajemen Akun & Kelas** sebelum dipakai sekolah secara publik.

| Username | Role | Keterangan |
|---|---|---|
| `admin` | `ADMIN` | Pak Heru (Admin / TU — Akses Penuh) |
| `kesiswaan` | `KESISWAAN` | Pak Hendra (Kesiswaan — Lihat Semua Kelas) |
| `guru_tkb` | `GURU` | Bu Rina (Wali Kelas TK-B Bintang) |
| `ortu_tk` | `PARENT` | Ibu Aminah (Siswa `SIS-001` TK) |
| `ortu_sd` | `PARENT` | Pak Budi Santoso (Siswa `SIS-065` SD) |

---

## 3. Deploy Frontend ke GitHub Pages & Hubungkan ke GAS

1. Buat repository baru di GitHub (misal: `siakad-mandiri`).
2. Upload/push seluruh file proyek ini (kecuali folder lokal yang ada di `.gitignore`).
   ```bash
   git init
   git add .
   git commit -m "Initial commit: SIAKAD MANDIRI"
   git branch -M main
   git remote add origin https://github.com/USERNAME/siakad-mandiri.git
   git push -u origin main
   ```
3. Buka **Settings → Pages** di repository GitHub:
   - Source: **Deploy from a branch**
   - Branch: `main` / `/ (root)` → **Save**.
4. Setelah URL GitHub Pages aktif (`https://USERNAME.github.io/siakad-mandiri/`):
   - **Cara A (permanen di kode):** Tempel Web App URL Apps Script ke `GAS_WEB_APP_URL` di `js/config.js`, lalu commit & push.
   - **Cara B (uji cepat di browser):** Login sebagai **Admin / TU** → **Pengaturan Sistem** → tab **Performa, Cache & Koneksi GAS** → tempel URL → **Test Koneksi** → **Simpan & Aktifkan**.
