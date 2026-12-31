/**
 * SIAKAD MANDIRI — One-Click Setup & Seed Database
 *
 * Cara pakai:
 * 1. Buka Google Spreadsheet baru (atau yang sudah ada) -> Ekstensi -> Apps Script.
 * 2. Salin isi gas/Code.gs dan gas/Setup.gs ke project Apps Script.
 * 3. Jalankan fungsi setupDatabase() SEKALI dari editor Apps Script.
 * 4. (Opsional) Jalankan seedDemoData() jika ingin data awal TK & SD siap uji.
 * 5. Deploy -> New deployment -> Web app (Execute as: Me, Who has access: Anyone).
 */

var SHEET_SCHEMAS = {
  Master_Siswa: [
    'student_id', 'nisn', 'nis', 'nama_lengkap', 'nama_panggilan',
    'jenis_kelamin', 'ttl', 'tanggal_lahir', 'agama', 'anak_ke', 'alamat',
    'golongan_darah', 'status_keluarga', 'jenjang', 'kelas', 'status',
    'foto_url', 'tanggal_masuk', 'tahun_ajaran', 'wali_kelas',
    'nama_ayah', 'pekerjaan_ayah', 'nama_ibu_wali', 'pekerjaan_ibu', 'no_wa', 'alamat_wali',
    'no_akta_kelahiran', 'no_kk', 'asal_sekolah', 'catatan_alergi',
    'catering_tipe', 'catering_hari', 'kode_diskon', 'custom_slot',
    'spp_custom', 'dsp_target_custom', 'du_target_custom', 'berkas_lengkap'
  ],
  Master_Kelas: [
    'class_id', 'jenjang', 'nama_kelas', 'wali_kelas', 'wa_wali', 'kapasitas', 'status'
  ],
  Presensi: [
    'presensi_id', 'tanggal', 'jenjang', 'kelas', 'student_id',
    'status_hadir', 'keterangan', 'lampiran_foto_url', 'dicatat_oleh', 'updated_at'
  ],
  Izin_Requests: [
    'request_id', 'tanggal_pengajuan', 'tanggal_mulai', 'tanggal_selesai',
    'student_id', 'tipe', 'alasan', 'lampiran_url', 'status', 'catatan_guru'
  ],
  Pembayaran: [
    'tx_id', 'no_kwitansi', 'tanggal_upload', 'tanggal_verifikasi',
    'student_id', 'jenis', 'periode', 'cicilan_ke', 'tahap',
    'tahun_ajaran', 'kelas_tujuan', 'kelengkapan_berkas',
    'metode_bank', 'tarif_dasar', 'potongan_diskon', 'tagihan_efektif',
    'nominal_bayar', 'sisa_tagihan', 'bukti_url', 'status',
    'catatan', 'verified_by'
  ],
  Transaksi_Catering: [
    'tx_id', 'no_kwitansi', 'tanggal', 'student_id', 'tipe',
    'nominal', 'status_presensi', 'metode_bank', 'bukti_url',
    'status', 'saldo_akhir', 'ref_key', 'catatan', 'created_at'
  ],
  Master_Tarif: [
    'tarif_id', 'komponen', 'jenjang', 'kelas_angkatan',
    'tahun_ajaran', 'nominal_dasar', 'keterangan'
  ],
  Master_Diskon: [
    'kode_diskon', 'nama_kategori', 'tipe_potongan', 'besar_potongan',
    'cakupan_komponen', 'status', 'keterangan'
  ],
  Custom_Tarif_Slot: [
    'slot', 'label', 'spp_custom', 'dsp_custom', 'daftar_ulang_custom', 'updated_at'
  ],
  Pengaturan: [
    'key', 'value', 'updated_at'
  ],
  Users: [
    'user_id', 'username', 'password_hash', 'role', 'nama',
    'student_id', 'kelas_ampu', 'no_wa', 'status'
  ],
  Audit_Log: [
    'log_id', 'timestamp', 'actor', 'role', 'action', 'target', 'detail'
  ]
};

function setupDatabase() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    ss = SpreadsheetApp.create('SIAKAD MANDIRI - Database TK & SD');
  }
  var props = PropertiesService.getScriptProperties();
  props.setProperty('SPREADSHEET_ID', ss.getId());

  // 1. Buat seluruh sheet + header jika belum ada
  Object.keys(SHEET_SCHEMAS).forEach(function (name) {
    var sheet = ss.getSheetByName(name);
    var headers = SHEET_SCHEMAS[name];
    if (!sheet) {
      sheet = ss.insertSheet(name);
    }
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length)
        .setFontWeight('bold')
        .setBackground('#1E3A8A')
        .setFontColor('#FFFFFF');
      sheet.setFrozenRows(1);
    } else {
      // Migrasi kolom baru otomatis jika sheet sudah ada sebelumnya
      var curHeaders = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
      var missing = headers.filter(function (h) { return curHeaders.indexOf(h) === -1; });
      if (missing.length > 0) {
        var startCol = curHeaders.length + 1;
        sheet.getRange(1, startCol, 1, missing.length).setValues([missing])
          .setFontWeight('bold').setBackground('#1E3A8A').setFontColor('#FFFFFF');
      }
    }
  });

  // 2. Buat folder Google Drive sekali saja dan simpan ID di PropertiesService
  var rootFolder = getOrCreateFolder_(DriveApp.getRootFolder(), 'SIAKAD_MANDIRI_FILES');
  props.setProperty('FOLDER_ROOT_ID', rootFolder.getId());
  props.setProperty('FOLDER_BUKTI_ID', getOrCreateFolder_(rootFolder, 'Bukti_Pembayaran').getId());
  props.setProperty('FOLDER_POSTER_ID', getOrCreateFolder_(rootFolder, 'Poster_Catering_TK').getId());
  props.setProperty('FOLDER_FOTO_ID', getOrCreateFolder_(rootFolder, 'Foto_Siswa').getId());
  props.setProperty('FOLDER_IZIN_ID', getOrCreateFolder_(rootFolder, 'Lampiran_Izin').getId());
  props.setProperty('CACHE_TTL_SEC', '900');

  // 3. Isi default Master Tarif, Diskon, Custom Slot, Pengaturan, dan Akun Admin
  seedDefaultsIfEmpty_(ss);

  Logger.log('Setup selesai! Spreadsheet ID: ' + ss.getId());
  return {
    ok: true,
    spreadsheetId: ss.getId(),
    spreadsheetUrl: ss.getUrl(),
    message: 'Database SIAKAD MANDIRI berhasil dibuat.'
  };
}

function getOrCreateFolder_(parent, name) {
  var it = parent.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return parent.createFolder(name);
}

function hashPassword_(plain) {
  var salt = 'SIAKAD_MANDIRI_2026_';
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + plain);
  return bytes.map(function (b) {
    var v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function seedDefaultsIfEmpty_(ss) {
  var now = new Date().toISOString();

  // Master_Tarif
  var tarifSheet = ss.getSheetByName('Master_Tarif');
  if (tarifSheet.getLastRow() <= 1) {
    var tarifRows = [
      ['TR-SPP-TK', 'SPP', 'TK', 'Semua Kelas TK', '2026/2027', 250000, 'SPP Bulanan Jenjang TK'],
      ['TR-SPP-SD', 'SPP', 'SD', 'Semua Kelas SD', '2026/2027', 300000, 'SPP Bulanan Jenjang SD'],
      ['TR-DSP-TK', 'DSP', 'TK', 'Angkatan 2026/2027', '2026/2027', 2000000, 'Uang Gedung / DSP TK (3–4x cicilan)'],
      ['TR-DSP-SD', 'DSP', 'SD', 'Angkatan 2026/2027', '2026/2027', 3500000, 'Uang Gedung / DSP SD (3–4x cicilan)'],
      ['TR-DU-TK', 'DAFTAR_ULANG', 'TK', 'Semua Kelas TK', '2026/2027', 650000, 'Daftar Ulang Tahunan TK (2 tahap)'],
      ['TR-DU-SD', 'DAFTAR_ULANG', 'SD', 'Semua Kelas SD', '2026/2027', 750000, 'Daftar Ulang Tahunan SD (2 tahap)']
    ];
    tarifSheet.getRange(2, 1, tarifRows.length, tarifRows[0].length).setValues(tarifRows);
  }

  // Master_Diskon
  var diskonSheet = ss.getSheetByName('Master_Diskon');
  if (diskonSheet.getLastRow() <= 1) {
    var diskonRows = [
      ['SNT_KARYA', 'Santri Karya', 'PERCENT', 50, 'SPP,DAFTAR_ULANG', 'Aktif', 'Potongan 50% SPP & Daftar Ulang'],
      ['DOMISILI', 'Domisili Sekitar', 'FIXED', 50000, 'SPP', 'Aktif', 'Potongan Rp 50.000 khusus SPP'],
      ['BEASISWA_P', 'Beasiswa Prestasi', 'PERCENT', 25, 'SPP', 'Aktif', 'Keringanan SPP sesuai SK Yayasan'],
      ['ALUMNI_SA', 'Alumni / Saudara Kandung', 'FIXED', 100000, 'DAFTAR_ULANG', 'Aktif', 'Potongan Rp 100.000 Daftar Ulang'],
      ['LAINNYA', 'Keringanan Khusus (SK)', 'FIXED', 75000, 'SPP,DAFTAR_ULANG', 'Aktif', 'Custom sesuai SK Yayasan']
    ];
    diskonSheet.getRange(2, 1, diskonRows.length, diskonRows[0].length).setValues(diskonRows);
  }

  // Custom_Tarif_Slot
  var customSheet = ss.getSheetByName('Custom_Tarif_Slot');
  if (customSheet.getLastRow() <= 1) {
    var customRows = [
      ['Custom 1', 'Anak Guru & Staf Yayasan', 125000, 1000000, 350000, now],
      ['Custom 2', 'Beasiswa Yatim / Duafa', 0, 0, 200000, now],
      ['Custom 3', 'Keringanan Khusus SK 2026', 175000, 1500000, 500000, now]
    ];
    customSheet.getRange(2, 1, customRows.length, customRows[0].length).setValues(customRows);
  }

  // Pengaturan
  var setSheet = ss.getSheetByName('Pengaturan');
  if (setSheet.getLastRow() <= 1) {
    var settings = [
      ['school_name', 'Sekolah Islam Terpadu Mandiri', now],
      ['npsn', '20264819', now],
      ['school_address', 'Jl. Pendidikan No. 48, Bandung', now],
      ['school_phone', '022-7501234', now],
      ['academic_year', '2026/2027', now],
      ['semester', 'Ganjil', now],
      ['spp_due_day', '10', now],
      ['catering_rate', '10000', now],
      ['auto_deduct_catering', 'true', now],
      ['cache_ttl_min', '15', now],
      ['batch_processing', 'true', now],
      ['wa_tu', '6281234567890', now],
      ['operating_hours', 'Sen–Jum, 07.30–14.30 WIB', now],
      ['holidays', JSON.stringify([]), now],
      ['help_config', JSON.stringify({
        tu_title: 'Tata Usaha & Keuangan',
        tu_desc: 'Konfirmasi SPP, DSP, Daftar Ulang & Buku Induk',
        extra_enabled: false,
        extra_title: 'Layanan Informasi & PPDB',
        extra_desc: 'Informasi pendaftaran & layanan umum sekolah',
        extra_wa: '6281234567890',
        faqs: [
          { q: 'Kapan batas waktu pembayaran SPP bulanan?', a: 'Jatuh tempo SPP setiap tanggal 10 bulan berjalan. Upload bukti transfer dapat dilakukan kapan saja melalui menu Pembayaran → SPP Bulanan.' },
          { q: 'Bagaimana cara kerja verifikasi pembayaran?', a: 'Setelah Anda mengunggah bukti transfer, tim Tata Usaha memverifikasi dalam 1×24 jam kerja dan menerbitkan kwitansi resmi digital (KW-YYYYMMDD-XXX).' },
          { q: 'Bagaimana aturan Catering TK?', a: 'Catering Wajib berlaku setiap hari Kamis, atau pilih Catering Pilihan untuk memilih hari tertentu sesuai kebutuhan. Sisa deposit positif otomatis berlanjut ke bulan berikutnya.' },
          { q: 'Bagaimana cara memperbarui data Buku Induk / foto siswa?', a: 'Foto profil dapat diperbarui langsung dari menu Profil Siswa. Untuk perubahan nama, alamat, atau data wali, gunakan tombol Ajukan Perubahan Data ke Tata Usaha.' }
        ]
      }), now],
      ['catering_poster_url', '', now],
      ['catering_poster_month', 'Desember 2026', now],
      ['bank_accounts', JSON.stringify([
        { bank: 'Mandiri', number: '131-00-1485921-0', holder: 'Yayasan Mandiri Edukasi' },
        { bank: 'BCA', number: '283-1485-920', holder: 'Yayasan Mandiri Edukasi' },
        { bank: 'BNI', number: '048-592-1048', holder: 'Yayasan Mandiri Edukasi' }
      ]), now]
    ];
    setSheet.getRange(2, 1, settings.length, 3).setValues(settings);
  }

  // Master_Kelas
  var kelasSheet = ss.getSheetByName('Master_Kelas');
  if (kelasSheet && kelasSheet.getLastRow() <= 1) {
    var kelasRows = [
      ['KLS-TKA', 'TK', 'TK-A (Pelangi)', 'Bu Sari Wulandari', '6281311112222', 30, 'Aktif'],
      ['KLS-TKB', 'TK', 'TK-B (Bintang)', 'Bu Rina Kartika', '6281322223333', 34, 'Aktif'],
      ['KLS-SD1', 'SD', 'SD-1', 'Bu Maya Sari', '6281333330001', 28, 'Aktif'],
      ['KLS-SD2', 'SD', 'SD-2', 'Pak Andi Wijaya', '6281333330002', 28, 'Aktif'],
      ['KLS-SD3', 'SD', 'SD-3', 'Pak Arif Hidayat', '6281333330003', 28, 'Aktif'],
      ['KLS-SD4', 'SD', 'SD-4', 'Bu Indah Permata', '6281333330004', 28, 'Aktif'],
      ['KLS-SD5', 'SD', 'SD-5', 'Pak Fajar Nugroho', '6281333330005', 28, 'Aktif'],
      ['KLS-SD6', 'SD', 'SD-6', 'Bu Nia Ramadhani', '6281333330006', 28, 'Aktif']
    ];
    kelasSheet.getRange(2, 1, kelasRows.length, kelasRows[0].length).setValues(kelasRows);
  }

  // Users (password default: 'mandiri123' -> SEGERA ganti setelah login pertama!)
  var userSheet = ss.getSheetByName('Users');
  if (userSheet.getLastRow() <= 1) {
    var defaultHash = hashPassword_('mandiri123');
    var userRows = [
      ['USR-ADMIN', 'admin', defaultHash, 'ADMIN', 'Pak Heru (Admin / TU)', '', '', '6281234567890', 'Aktif'],
      ['USR-KESISWAAN', 'kesiswaan', defaultHash, 'KESISWAAN', 'Pak Hendra (Kesiswaan)', '', '', '6281344445555', 'Aktif'],
      ['USR-GURU-TKB', 'guru_tkb', defaultHash, 'GURU', 'Bu Rina (Wali Kelas TK-B)', '', 'TK-B (Bintang)', '6281322223333', 'Aktif'],
      ['USR-ORTU-TK', 'ortu_tk', defaultHash, 'PARENT', 'Ibu Aminah', 'SIS-001', 'TK-B (Bintang)', '6281288881001', 'Aktif'],
      ['USR-ORTU-SD', 'ortu_sd', defaultHash, 'PARENT', 'Pak Budi Santoso', 'SIS-065', 'SD-3', '6281288881065', 'Aktif']
    ];
    userSheet.getRange(2, 1, userRows.length, userRows[0].length).setValues(userRows);
  }
}

/**
 * Opsional: Seed beberapa data siswa contoh untuk uji cepat koneksi LIVE.
 */
function seedDemoData() {
  var ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID'));
  var sheet = ss.getSheetByName('Master_Siswa');
  if (sheet.getLastRow() > 1) {
    Logger.log('Master_Siswa sudah berisi data. Dibatalkan agar tidak duplikat.');
    return;
  }
  var samples = [
    { student_id: 'SIS-001', nisn: '3204010001', nis: '26001', nama_lengkap: 'Ahmad Fauzi', nama_panggilan: 'Fauzi', jenis_kelamin: 'L', ttl: 'Bandung, 14 Maret 2021', tanggal_lahir: '2021-03-14', agama: 'Islam', anak_ke: '1', alamat: 'Jl. Melati No. 12', golongan_darah: 'O', status_keluarga: 'Anak Kandung', jenjang: 'TK', kelas: 'TK-B (Bintang)', status: 'Aktif', foto_url: '', tanggal_masuk: '2025-07-14', tahun_ajaran: '2026/2027', wali_kelas: 'Bu Rina', nama_ayah: 'H. Ridwan', pekerjaan_ayah: 'Wiraswasta', nama_ibu_wali: 'Ibu Aminah', pekerjaan_ibu: 'Ibu Rumah Tangga', no_wa: '6281288881001', alamat_wali: 'Jl. Melati No. 12', no_akta_kelahiran: 'AK-2021-001', no_kk: 'KK-320401001', asal_sekolah: '-', catatan_alergi: 'Tidak ada', catering_tipe: 'WAJIB', catering_hari: 'Kam', kode_diskon: '', custom_slot: '', spp_custom: '', dsp_target_custom: '', du_target_custom: '', berkas_lengkap: 'Lengkap' },
    { student_id: 'SIS-002', nisn: '3204010002', nis: '26002', nama_lengkap: 'Aisyah Putri', nama_panggilan: 'Aisyah', jenis_kelamin: 'P', ttl: 'Bandung, 22 Jan 2022', tanggal_lahir: '2022-01-22', agama: 'Islam', anak_ke: '2', alamat: 'Jl. Mawar No. 5', golongan_darah: 'A', status_keluarga: 'Anak Kandung', jenjang: 'TK', kelas: 'TK-A (Pelangi)', status: 'Aktif', foto_url: '', tanggal_masuk: '2026-07-13', tahun_ajaran: '2026/2027', wali_kelas: 'Bu Sari', nama_ayah: 'Dedi Kurniawan', pekerjaan_ayah: 'Karyawan Swasta', nama_ibu_wali: 'Ibu Dewi', pekerjaan_ibu: 'Guru', no_wa: '6281288881002', alamat_wali: 'Jl. Mawar No. 5', no_akta_kelahiran: 'AK-2022-002', no_kk: 'KK-320401002', asal_sekolah: '-', catatan_alergi: 'Alergi udang', catering_tipe: 'PILIHAN', catering_hari: 'Sen,Rab,Kam', kode_diskon: 'DOMISILI', custom_slot: '', spp_custom: '', dsp_target_custom: '', du_target_custom: '', berkas_lengkap: 'Lengkap' },
    { student_id: 'SIS-065', nisn: '3204010065', nis: '23065', nama_lengkap: 'Siti Nurhaliza', nama_panggilan: 'Siti', jenis_kelamin: 'P', ttl: 'Cimahi, 09 Agu 2017', tanggal_lahir: '2017-08-09', agama: 'Islam', anak_ke: '1', alamat: 'Jl. Kenanga No. 8', golongan_darah: 'B', status_keluarga: 'Anak Kandung', jenjang: 'SD', kelas: 'SD-3', status: 'Aktif', foto_url: '', tanggal_masuk: '2023-07-17', tahun_ajaran: '2026/2027', wali_kelas: 'Pak Arif', nama_ayah: 'Budi Santoso', pekerjaan_ayah: 'PNS', nama_ibu_wali: 'Ibu Rahma', pekerjaan_ibu: 'Wiraswasta', no_wa: '6281288881065', alamat_wali: 'Jl. Kenanga No. 8', no_akta_kelahiran: 'AK-2017-065', no_kk: 'KK-320401065', asal_sekolah: 'TK Mandiri', catatan_alergi: 'Tidak ada', catering_tipe: 'TIDAK', catering_hari: '', kode_diskon: '', custom_slot: '', spp_custom: '', dsp_target_custom: '', du_target_custom: '', berkas_lengkap: 'Lengkap' }
  ];
  var headers = SHEET_SCHEMAS.Master_Siswa;
  var matrix = samples.map(function (obj) {
    return headers.map(function (h) { return obj[h] !== undefined ? obj[h] : ''; });
  });
  sheet.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
  var txSheet = ss.getSheetByName('Transaksi_Catering');
  var now = new Date().toISOString();
  txSheet.getRange(2, 1, 2, 14).setValues([
    ['CAT-001', 'KW-CAT-20261201-001', '2026-12-01', 'SIS-001', 'TOPUP', 150000, '', 'BCA', '', 'Terverifikasi', 150000, 'TOPUP|SIS-001|001', 'Top-Up awal Desember', now],
    ['CAT-002', 'KW-CAT-20261201-002', '2026-12-01', 'SIS-002', 'TOPUP', 100000, '', 'Mandiri', '', 'Terverifikasi', 100000, 'TOPUP|SIS-002|002', 'Top-Up awal Desember', now]
  ]);
  invalidateAllCache_();
  Logger.log('Data demo berhasil ditambahkan.');
}
