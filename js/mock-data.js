/**
 * SIAKAD MANDIRI — Deterministic Demo Dataset (Skala Nyata: 148 Siswa TK & SD)
 * - TK: 64 siswa (TK-A Pelangi: 30, TK-B Bintang: 34)
 * - SD: 84 siswa (SD-1 s.d. SD-6: masing-masing 14 siswa)
 * - Dilengkapi transaksi SPP, DSP, Daftar Ulang, Presensi Desember 2026,
 *   dan Saldo Catering TK termasuk beberapa siswa DEFISIT (merah).
 */
window.MockSeed = (function () {
  const FIRST_M = ['Ahmad', 'Muhammad', 'Rizky', 'Fajar', 'Rayhan', 'Zaki', 'Daffa', 'Bima', 'Arif', 'Rafi', 'Farhan', 'Hafiz', 'Ilham', 'Gibran', 'Naufal', 'Raka', 'Aditya', 'Bayu', 'Galang', 'Taufik'];
  const LAST_M = ['Fauzi', 'Pratama', 'Hidayat', 'Saputra', 'Ramadhan', 'Nugroho', 'Maulana', 'Santoso', 'Kurniawan', 'Wijaya', 'Setiawan', 'Hakim', 'Putra', 'Fadillah', 'Akbar'];
  const FIRST_F = ['Aisyah', 'Siti', 'Zahra', 'Nabila', 'Salma', 'Aulia', 'Keysha', 'Nadya', 'Rania', 'Safira', 'Lutfia', 'Kania', 'Tiara', 'Amira', 'Hana', 'Syifa', 'Dinda', 'Putri', 'Intan', 'Maya'];
  const LAST_F = ['Putri', 'Nurhaliza', 'Rahma', 'Azizah', 'Maharani', 'Salsabila', 'Lestari', 'Azzahra', 'Puspita', 'Kusuma', 'Permata', 'Anggraini', 'Fitriani', 'Utami', 'Dewi'];
  const DAD_FIRST = ['Ridwan', 'Budi', 'Dedi', 'Andi', 'Eko', 'Hendra', 'Slamet', 'Agus', 'Wawan', 'Tono', 'Ferry', 'Yusuf', 'Hadi', 'Surya', 'Rudi'];
  const MOM_FIRST = ['Aminah', 'Dewi', 'Rahma', 'Siti', 'Rina', 'Wati', 'Lina', 'Yuli', 'Fitri', 'Ningsih', 'Sri', 'Indah', 'Murni', 'Kartika', 'Desi'];
  const STREETS = ['Jl. Melati', 'Jl. Mawar', 'Jl. Kenanga', 'Jl. Anggrek', 'Jl. Dahlia', 'Jl. Cempaka', 'Jl. Flamboyan', 'Jl. Tulip'];
  const JOBS = ['Wiraswasta', 'Karyawan Swasta', 'PNS', 'Guru', 'Dokter', 'Pedagang', 'Teknisi', 'Akuntan'];

  // SVG Poster Menu Catering TK default (self-contained, instan tanpa koneksi)
  const DEFAULT_POSTER_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="600" height="720" viewBox="0 0 600 720">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0F3460"/>
          <stop offset="100%" stop-color="#0D9488"/>
        </linearGradient>
      </defs>
      <rect width="600" height="720" fill="#F8FAFC"/>
      <rect width="600" height="150" fill="url(#bg)"/>
      <text x="300" y="55" font-family="Arial,sans-serif" font-size="18" font-weight="700" fill="#BAE6FD" text-anchor="middle" letter-spacing="3">MENU CATERING SEHAT • KHUSUS TK</text>
      <text x="300" y="98" font-family="Arial,sans-serif" font-size="34" font-weight="800" fill="#FFFFFF" text-anchor="middle">Desember 2026</text>
      <text x="300" y="128" font-family="Arial,sans-serif" font-size="15" fill="#E0F2FE" text-anchor="middle">Rp 10.000 / Hari Hadir • Gizi Seimbang Anak</text>

      <rect x="36" y="180" width="528" height="84" rx="14" fill="#FFFFFF" stroke="#E2E8F0"/>
      <rect x="36" y="180" width="120" height="84" rx="14" fill="#DBEAFE"/>
      <text x="96" y="229" font-family="Arial,sans-serif" font-size="18" font-weight="800" fill="#1E3A8A" text-anchor="middle">SENIN</text>
      <text x="176" y="216" font-family="Arial,sans-serif" font-size="17" font-weight="700" fill="#0F172A">Nasi Tim Ayam Kecap + Sayur Sop</text>
      <text x="176" y="242" font-family="Arial,sans-serif" font-size="14" fill="#64748B">Buah: Pisang Cavendish • Air Mineral Hangat</text>

      <rect x="36" y="278" width="528" height="84" rx="14" fill="#FFFFFF" stroke="#E2E8F0"/>
      <rect x="36" y="278" width="120" height="84" rx="14" fill="#CCFBF1"/>
      <text x="96" y="327" font-family="Arial,sans-serif" font-size="18" font-weight="800" fill="#0F766E" text-anchor="middle">SELASA</text>
      <text x="176" y="314" font-family="Arial,sans-serif" font-size="17" font-weight="700" fill="#0F172A">Bento Nugget Tempe &amp; Telur Orak-Arik</text>
      <text x="176" y="340" font-family="Arial,sans-serif" font-size="14" fill="#64748B">Tumis Buncis Wortel • Buah: Melon Potong</text>

      <rect x="36" y="376" width="528" height="84" rx="14" fill="#FFFFFF" stroke="#E2E8F0"/>
      <rect x="36" y="376" width="120" height="84" rx="14" fill="#FEF3C7"/>
      <text x="96" y="425" font-family="Arial,sans-serif" font-size="18" font-weight="800" fill="#B45309" text-anchor="middle">RABU</text>
      <text x="176" y="412" font-family="Arial,sans-serif" font-size="17" font-weight="700" fill="#0F172A">Nasi Goreng Kampung + Ayam Suwir</text>
      <text x="176" y="438" font-family="Arial,sans-serif" font-size="14" fill="#64748B">Timun &amp; Kerupuk Udang* • Susu UHT Vanilla</text>

      <rect x="36" y="474" width="528" height="84" rx="14" fill="#FFFFFF" stroke="#E2E8F0"/>
      <rect x="36" y="474" width="120" height="84" rx="14" fill="#E0E7FF"/>
      <text x="96" y="523" font-family="Arial,sans-serif" font-size="18" font-weight="800" fill="#4338CA" text-anchor="middle">KAMIS</text>
      <text x="176" y="510" font-family="Arial,sans-serif" font-size="17" font-weight="700" fill="#0F172A">Soto Ayam Bening + Nasi Putih</text>
      <text x="176" y="536" font-family="Arial,sans-serif" font-size="14" fill="#64748B">Perkedel Kentang • Buah: Semangka Merah</text>

      <rect x="36" y="572" width="528" height="84" rx="14" fill="#FFFFFF" stroke="#E2E8F0"/>
      <rect x="36" y="572" width="120" height="84" rx="14" fill="#FCE7F3"/>
      <text x="96" y="621" font-family="Arial,sans-serif" font-size="18" font-weight="800" fill="#BE185D" text-anchor="middle">JUMAT</text>
      <text x="176" y="608" font-family="Arial,sans-serif" font-size="17" font-weight="700" fill="#0F172A">Spaghetti Bolognese Daging Sapi</text>
      <text x="176" y="634" font-family="Arial,sans-serif" font-size="14" fill="#64748B">Brokoli Kukus • Puding Cokelat Mini</text>

      <text x="300" y="692" font-family="Arial,sans-serif" font-size="12" fill="#64748B" text-anchor="middle">*Menu pengganti bebas alergi tersedia untuk siswa dengan catatan alergi di Buku Induk.</text>
    </svg>
  `);

  // SVG Sample Receipt Proof (Bukti Transfer)
  const SAMPLE_PROOF_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="420" height="560" viewBox="0 0 420 560">
      <rect width="420" height="560" fill="#F8FAFC"/>
      <rect x="20" y="20" width="380" height="520" rx="16" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
      <rect x="20" y="20" width="380" height="88" rx="16" fill="#1E3A8A"/>
      <text x="210" y="60" font-family="Arial,sans-serif" font-size="16" font-weight="800" fill="#FFFFFF" text-anchor="middle">BUKTI TRANSFER BANK</text>
      <text x="210" y="84" font-family="Arial,sans-serif" font-size="12" fill="#BFDBFE" text-anchor="middle">Contoh Bukti Pembayaran (Mode Demo)</text>
      <circle cx="210" cy="160" r="30" fill="#DCFCE7"/>
      <path d="M196 160 l10 10 l18 -20" stroke="#16A34A" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="210" y="218" font-family="Arial,sans-serif" font-size="18" font-weight="800" fill="#0F172A" text-anchor="middle">TRANSFER BERHASIL</text>
      <line x1="48" y1="246" x2="372" y2="246" stroke="#E2E8F0" stroke-dasharray="6 4"/>
      <text x="48" y="286" font-family="Arial,sans-serif" font-size="13" fill="#64748B">Tujuan</text>
      <text x="372" y="286" font-family="Arial,sans-serif" font-size="13" font-weight="700" fill="#0F172A" text-anchor="end">Yayasan Mandiri Edukasi</text>
      <text x="48" y="322" font-family="Arial,sans-serif" font-size="13" fill="#64748B">No. Rekening</text>
      <text x="372" y="322" font-family="Arial,sans-serif" font-size="13" font-weight="700" fill="#0F172A" text-anchor="end">131-00-1485921-0 (Mandiri)</text>
      <text x="48" y="358" font-family="Arial,sans-serif" font-size="13" fill="#64748B">No. Referensi</text>
      <text x="372" y="358" font-family="Arial,sans-serif" font-size="13" font-weight="700" fill="#0F172A" text-anchor="end">TRX-202612-884910</text>
      <text x="48" y="394" font-family="Arial,sans-serif" font-size="13" fill="#64748B">Tanggal</text>
      <text x="372" y="394" font-family="Arial,sans-serif" font-size="13" font-weight="700" fill="#0F172A" text-anchor="end">Desember 2026 • WIB</text>
      <rect x="48" y="426" width="324" height="58" rx="10" fill="#EFF6FF"/>
      <text x="210" y="451" font-family="Arial,sans-serif" font-size="12" fill="#1E40AF" text-anchor="middle">Status Terkompresi Client-Side</text>
      <text x="210" y="470" font-family="Arial,sans-serif" font-size="13" font-weight="700" fill="#1E3A8A" text-anchor="middle">4.2 MB → 184 KB (JPEG 0.72)</text>
    </svg>
  `);

  function generate() {
    const settings = {
      school_name: 'Sekolah Islam Terpadu Mandiri',
      npsn: '20264819',
      school_address: 'Jl. Pendidikan No. 48, Buahbatu, Kota Bandung',
      school_phone: '022-7501234',
      academic_year: '2026/2027',
      semester: 'Ganjil',
      spp_due_day: 10,
      catering_rate: 10000,
      auto_deduct_catering: true,
      cache_ttl_min: 15,
      batch_processing: true,
      spreadsheet_id: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
      wa_tu: '6281234567890',
      operating_hours: 'Sen–Jum, 07.30–14.30 WIB',
      holidays: [
        { id: 'HOL-001', tanggal: '2026-12-25', keterangan: 'Hari Raya Natal', jenjang: 'SEMUA' }
      ],
      school_events: [
        { id: 'EVT-001', tanggal: '2026-12-18', nama: 'Market Day & Pentas Seni Akhir Semester', jenjang: 'SEMUA' }
      ],
      catering_monthly_quota: {
        '2026-12': 22,
        '2027-01': 20
      },
      help_config: {
        tu_title: 'Tata Usaha & Keuangan',
        tu_desc: 'Konfirmasi SPP, DSP, Daftar Ulang & Buku Induk',
        extra_enabled: false,
        extra_title: 'Layanan Informasi & PPDB',
        extra_desc: 'Informasi pendaftaran & layanan umum sekolah',
        extra_wa: '6281234567890',
        faqs: [
          { q: 'Kapan batas waktu pembayaran SPP bulanan?', a: 'Jatuh tempo SPP setiap tanggal 10 bulan berjalan. Upload bukti transfer dapat dilakukan kapan saja melalui menu Pembayaran → SPP Bulanan.' },
          { q: 'Bagaimana cara kerja verifikasi pembayaran?', a: 'Setelah Anda mengunggah bukti transfer (otomatis dikompresi agar cepat), tim Tata Usaha memverifikasi dalam 1×24 jam kerja dan menerbitkan kwitansi resmi digital (KW-YYYYMMDD-XXX).' },
          { q: 'Bagaimana aturan Catering Wajib & Catering Pilihan?', a: 'Catering Wajib berlaku setiap hari Kamis saja (Rp 10.000/hadir). Untuk hari lainnya, orang tua dapat memilih Catering Pilihan sesuai hari yang diinginkan (misal Senin, Rabu, Kamis). Sisa deposit positif berlanjut ke bulan berikutnya.' },
          { q: 'Bagaimana cara memperbarui data Buku Induk / foto siswa?', a: 'Foto profil dapat diperbarui langsung dari menu Profil Siswa. Untuk perubahan nama, alamat, atau nomor WA wali, gunakan tombol Ajukan Perubahan Data ke Tata Usaha.' }
        ]
      },
      catering_poster_url: DEFAULT_POSTER_SVG,
      catering_poster_month: 'Desember 2026',
      bank_accounts: [
        { bank: 'Mandiri', number: '131-00-1485921-0', holder: 'Yayasan Mandiri Edukasi' },
        { bank: 'BCA', number: '283-1485-920', holder: 'Yayasan Mandiri Edukasi' },
        { bank: 'BNI', number: '048-592-1048', holder: 'Yayasan Mandiri Edukasi' }
      ]
    };

    const tarifs = [
      { tarif_id: 'TR-SPP-TK', komponen: 'SPP', jenjang: 'TK', kelas_angkatan: 'Semua Kelas TK', tahun_ajaran: '2026/2027', nominal_dasar: 250000, keterangan: 'SPP Bulanan TK' },
      { tarif_id: 'TR-SPP-SD', komponen: 'SPP', jenjang: 'SD', kelas_angkatan: 'Semua Kelas SD', tahun_ajaran: '2026/2027', nominal_dasar: 300000, keterangan: 'SPP Bulanan SD' },
      { tarif_id: 'TR-DSP-TK', komponen: 'DSP', jenjang: 'TK', kelas_angkatan: 'Angkatan 2026/2027', tahun_ajaran: '2026/2027', nominal_dasar: 2000000, keterangan: 'Uang Gedung / DSP TK' },
      { tarif_id: 'TR-DSP-SD', komponen: 'DSP', jenjang: 'SD', kelas_angkatan: 'Angkatan 2026/2027', tahun_ajaran: '2026/2027', nominal_dasar: 3500000, keterangan: 'Uang Gedung / DSP SD' },
      { tarif_id: 'TR-DU-TK', komponen: 'DAFTAR_ULANG', jenjang: 'TK', kelas_angkatan: 'Semua Kelas TK', tahun_ajaran: '2026/2027', nominal_dasar: 650000, keterangan: 'Daftar Ulang Tahunan TK' },
      { tarif_id: 'TR-DU-SD', komponen: 'DAFTAR_ULANG', jenjang: 'SD', kelas_angkatan: 'Semua Kelas SD', tahun_ajaran: '2026/2027', nominal_dasar: 750000, keterangan: 'Daftar Ulang Tahunan SD' }
    ];

    const discounts = [
      { kode_diskon: 'SNT_KARYA', nama_kategori: 'Santri Karya', tipe_potongan: 'PERCENT', besar_potongan: 50, cakupan_komponen: 'SPP,DAFTAR_ULANG', status: 'Aktif', keterangan: 'Potongan 50% khusus SPP & Daftar Ulang' },
      { kode_diskon: 'DOMISILI', nama_kategori: 'Domisili Sekitar', tipe_potongan: 'FIXED', besar_potongan: 50000, cakupan_komponen: 'SPP', status: 'Aktif', keterangan: 'Potongan Rp 50.000 khusus SPP' },
      { kode_diskon: 'BEASISWA_P', nama_kategori: 'Beasiswa Prestasi', tipe_potongan: 'PERCENT', besar_potongan: 25, cakupan_komponen: 'SPP', status: 'Aktif', keterangan: 'Keringanan SPP sesuai SK Yayasan' },
      { kode_diskon: 'ALUMNI_SA', nama_kategori: 'Alumni / Saudara', tipe_potongan: 'FIXED', besar_potongan: 100000, cakupan_komponen: 'DAFTAR_ULANG', status: 'Aktif', keterangan: 'Potongan Rp 100.000 Daftar Ulang' },
      { kode_diskon: 'LAINNYA', nama_kategori: 'Lainnya (SK Khusus)', tipe_potongan: 'FIXED', besar_potongan: 75000, cakupan_komponen: 'SPP,DAFTAR_ULANG', status: 'Aktif', keterangan: 'Keringanan khusus sesuai SK Kepala Sekolah' }
    ];

    const customSlots = [
      { slot: 'Custom 1', label: 'Anak Guru & Staf Yayasan', spp_custom: 125000, dsp_custom: 1000000, daftar_ulang_custom: 350000 },
      { slot: 'Custom 2', label: 'Beasiswa Yatim / Duafa', spp_custom: 0, dsp_custom: 0, daftar_ulang_custom: 200000 },
      { slot: 'Custom 3', label: 'Keringanan Khusus SK 2026', spp_custom: 175000, dsp_custom: 1500000, daftar_ulang_custom: 500000 }
    ];

    const classSpecs = [
      { class_id: 'KLS-TKA', jenjang: 'TK', kelas: 'TK-A (Pelangi)', count: 30, wali: 'Bu Sari Wulandari, S.Pd.', wa_wali: '6281311112222', startNum: 1 },
      { class_id: 'KLS-TKB', jenjang: 'TK', kelas: 'TK-B (Bintang)', count: 34, wali: 'Ibu Sri Wahyuni, S.Pd.', wa_wali: '6281322223333', startNum: 31 },
      { class_id: 'KLS-SD1', jenjang: 'SD', kelas: 'SD-1', count: 14, wali: 'Bu Maya Sari, S.Pd.', wa_wali: '6281333330001', startNum: 65 },
      { class_id: 'KLS-SD2', jenjang: 'SD', kelas: 'SD-2', count: 14, wali: 'Pak Andi Wijaya, S.Pd.', wa_wali: '6281333330002', startNum: 79 },
      { class_id: 'KLS-SD3', jenjang: 'SD', kelas: 'SD-3', count: 14, wali: 'Pak Arif Hidayat, S.Pd.', wa_wali: '6281333330003', startNum: 93 },
      { class_id: 'KLS-SD4', jenjang: 'SD', kelas: 'SD-4', count: 14, wali: 'Bu Indah Permata, S.Pd.', wa_wali: '6281333330004', startNum: 107 },
      { class_id: 'KLS-SD5', jenjang: 'SD', kelas: 'SD-5', count: 14, wali: 'Pak Fajar Nugroho, S.Pd.', wa_wali: '6281333330005', startNum: 121 },
      { class_id: 'KLS-SD6', jenjang: 'SD', kelas: 'SD-6', count: 14, wali: 'Bu Nia Ramadhani, S.Pd.', wa_wali: '6281333330006', startNum: 135 }
    ];

    const classes = classSpecs.map(c => ({
      class_id: c.class_id,
      jenjang: c.jenjang,
      nama_kelas: c.kelas,
      wali_kelas: c.wali,
      wa_wali: c.wa_wali,
      kapasitas: c.jenjang === 'TK' ? 35 : 28,
      status: 'Aktif'
    }));

    const students = [];
    let globalIdx = 0;

    classSpecs.forEach(spec => {
      for (let i = 0; i < spec.count; i++) {
        globalIdx++;
        const idNum = String(globalIdx).padStart(3, '0');
        const isMale = globalIdx % 2 === 1;
        const nama = isMale
          ? `${FIRST_M[(globalIdx * 3) % FIRST_M.length]} ${LAST_M[(globalIdx * 5) % LAST_M.length]}`
          : `${FIRST_F[(globalIdx * 3) % FIRST_F.length]} ${LAST_F[(globalIdx * 5) % LAST_F.length]}`;
        const firstWord = nama.split(' ')[0];
        const birthYear = spec.jenjang === 'TK' ? (spec.kelas.includes('TK-A') ? 2022 : 2021) : (2020 - Number(spec.kelas.split('-')[1]));
        const birthMonthNum = ((globalIdx % 12) + 1);
        const birthDayNum = ((globalIdx % 27) + 1);
        const dobIso = `${birthYear}-${String(birthMonthNum).padStart(2, '0')}-${String(birthDayNum).padStart(2, '0')}`;
        const isPilihan = spec.jenjang === 'TK' && (globalIdx % 5 === 0);

        let kodeDiskon = '';
        let customSlot = '';
        if (globalIdx === 7) kodeDiskon = 'SNT_KARYA';
        else if (globalIdx === 12 || globalIdx === 70) kodeDiskon = 'DOMISILI';
        else if (globalIdx === 19 || globalIdx === 95) kodeDiskon = 'BEASISWA_P';
        else if (globalIdx === 35) customSlot = 'Custom 1';
        else if (globalIdx === 82) customSlot = 'Custom 2';

        students.push({
          student_id: `SIS-${idNum}`,
          nisn: `320401${String(1000 + globalIdx)}`,
          nis: `${spec.jenjang === 'TK' ? '26' : '23'}${idNum}`,
          nama_lengkap: nama,
          nama_panggilan: firstWord,
          jenis_kelamin: isMale ? 'L' : 'P',
          tanggal_lahir: dobIso,
          ttl: `Bandung, ${String(birthDayNum).padStart(2, '0')} ${window.Utils.MONTHS_ID[birthMonthNum - 1]} ${birthYear}`,
          agama: 'Islam',
          anak_ke: String((globalIdx % 3) + 1),
          alamat: `${STREETS[globalIdx % STREETS.length]} No. ${(globalIdx % 45) + 1}, Bandung`,
          golongan_darah: ['O', 'A', 'B', 'AB'][globalIdx % 4],
          status_keluarga: 'Anak Kandung',
          jenjang: spec.jenjang,
          kelas: spec.kelas,
          status: 'Aktif',
          foto_url: '',
          tanggal_masuk: spec.jenjang === 'TK' ? '2025-07-14' : '2023-07-17',
          tahun_ajaran: '2026/2027',
          wali_kelas: spec.wali,
          wa_wali: spec.wa_wali,
          nama_ayah: `${DAD_FIRST[globalIdx % DAD_FIRST.length]} ${LAST_M[(globalIdx * 2) % LAST_M.length]}`,
          pekerjaan_ayah: JOBS[globalIdx % JOBS.length],
          nama_ibu_wali: `Ibu ${MOM_FIRST[globalIdx % MOM_FIRST.length]}`,
          pekerjaan_ibu: ['Ibu Rumah Tangga', 'Guru', 'Wiraswasta', 'Karyawan Swasta', 'PNS'][globalIdx % 5],
          no_wa: `62812888${String(1000 + globalIdx)}`,
          alamat_wali: `${STREETS[globalIdx % STREETS.length]} No. ${(globalIdx % 45) + 1}, Bandung`,
          no_akta_kelahiran: `AK-${birthYear}-${idNum}`,
          no_kk: `320401202600${idNum}`,
          dok_kk_url: '',
          dok_akta_url: '',
          asal_sekolah: spec.jenjang === 'TK' ? '-' : 'TK Mandiri',
          catatan_alergi: globalIdx % 11 === 0 ? 'Alergi udang / seafood' : 'Tidak ada alergi',
          catering_tipe: spec.jenjang === 'TK' ? (isPilihan ? 'PILIHAN' : 'WAJIB') : 'TIDAK',
          catering_hari: spec.jenjang === 'TK' ? (isPilihan ? 'Sen,Rab,Kam' : 'Kam') : '',
          kode_diskon: kodeDiskon,
          custom_slot: customSlot,
          spp_custom: '',
          dsp_target_custom: '',
          du_target_custom: '',
          berkas_lengkap: (globalIdx % 19 === 0) ? 'Perlu Revisi' : 'Lengkap'
        });
      }
    });

    // Pastikan akun demo utama sesuai dengan nama di spesifikasi & mockup
    const sTkDemo = students.find(s => s.student_id === 'SIS-031'); // TK-B (Bintang)
    if (sTkDemo) {
      sTkDemo.nama_lengkap = 'Ahmad Fauzi';
      sTkDemo.nama_panggilan = 'Fauzi';
      sTkDemo.jenis_kelamin = 'L';
      sTkDemo.tanggal_lahir = '2021-03-14';
      sTkDemo.ttl = 'Bandung, 14 Maret 2021 (Usia: 5 Tahun 9 Bulan)';
      sTkDemo.anak_ke = '2 dari 3 bersaudara';
      sTkDemo.alamat = 'Jl. Merdeka No. 45, RT 02/RW 05, Kel. Babakan, Kec. Sumur Bandung, Kota Bandung';
      sTkDemo.golongan_darah = 'O';
      sTkDemo.kelas = 'TK-B (Bintang)';
      sTkDemo.jenjang = 'TK';
      sTkDemo.tanggal_masuk = '2026-07-15';
      sTkDemo.wali_kelas = 'Ibu Sri Wahyuni, S.Pd.';
      sTkDemo.nama_ibu_wali = 'Ibu Aminah';
      sTkDemo.pekerjaan_ibu = 'Ibu Rumah Tangga';
      sTkDemo.nama_ayah = 'Rachmat Hidayat';
      sTkDemo.pekerjaan_ayah = 'Karyawan Swasta';
      sTkDemo.catering_tipe = 'PILIHAN';
      sTkDemo.catering_hari = 'Sen,Rab,Kam';
      sTkDemo.catatan_alergi = 'Tidak ada alergi (Catering: Bebas)';
      sTkDemo.berkas_lengkap = 'Lengkap';
    }

    const sSdDemo = students.find(s => s.student_id === 'SIS-093'); // SD-3
    if (sSdDemo) {
      sSdDemo.nama_lengkap = 'Siti Nurhaliza';
      sSdDemo.nama_panggilan = 'Siti';
      sSdDemo.jenis_kelamin = 'P';
      sSdDemo.tanggal_lahir = '2017-08-09';
      sSdDemo.ttl = 'Cimahi, 09 Agustus 2017';
      sSdDemo.kelas = 'SD-3';
      sSdDemo.jenjang = 'SD';
      sSdDemo.nama_ibu_wali = 'Ibu Rahma';
      sSdDemo.nama_ayah = 'Budi Santoso';
      sSdDemo.catering_tipe = 'TIDAK';
      sSdDemo.kode_diskon = 'DOMISILI';
      sSdDemo.berkas_lengkap = 'Lengkap';
    }

    // Generate Presensi November & Desember 2026 (hari kerja: Sen-Jum)
    const attendance = [];
    const schoolDaysNov = [
      '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06',
      '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13',
      '2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20',
      '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27',
      '2026-11-30'
    ];
    const schoolDaysDec = [
      '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04',
      '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11',
      '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18',
      '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24',
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31'
    ];
    const allSchoolDays = [...schoolDaysNov, ...schoolDaysDec];

    students.forEach((st, idx) => {
      allSchoolDays.forEach((dt, dIdx) => {
        let status = 'Hadir';
        let ket = 'Masuk jam 07:45';
        if ((idx + dIdx) % 37 === 0) { status = 'Sakit'; ket = 'Demam ringan (surat orang tua)'; }
        else if ((idx + dIdx) % 53 === 0) { status = 'Izin'; ket = 'Acara keluarga'; }
        else if ((idx + dIdx) % 89 === 0 && st.jenjang === 'SD') { status = 'Alpa'; ket = 'Tanpa keterangan'; }

        // Ahmad Fauzi: Des 18 Hadir, 1 Sakit, 1 Izin (sampai 23 Des + akhir bulan)
        if (st.student_id === 'SIS-031') {
          if (dt === '2026-12-16') { status = 'Sakit'; ket = 'Demam (Surat Dokter Terlampir)'; }
          else if (dt === '2026-12-15') { status = 'Izin'; ket = 'Acara Keluarga'; }
          else if (dt === '2026-11-12') { status = 'Sakit'; ket = 'Flu ringan'; }
          else { status = 'Hadir'; ket = 'Masuk jam 07:45'; }
        }

        attendance.push({
          presensi_id: `${dt}|${st.student_id}`,
          tanggal: dt,
          jenjang: st.jenjang,
          kelas: st.kelas,
          student_id: st.student_id,
          status_hadir: status,
          keterangan: ket,
          dicatat_oleh: st.wali_kelas
        });
      });
    });

    // Generate Transaksi Catering TK (64 siswa TK)
    // Ahmad Fauzi (SIS-031) dibuat saldo DEFISIT (-Rp 30.000) agar user langsung melihat indikator merah!
    const cateringTx = [];
    let catSeq = 1;
    const tkStudents = students.filter(s => s.jenjang === 'TK');
    const deficitSet = new Set(['SIS-031', 'SIS-004', 'SIS-016', 'SIS-042', 'SIS-055']);

    tkStudents.forEach((st, idx) => {
      const hadirDays = attendance.filter(a => a.student_id === st.student_id && a.tanggal.startsWith('2026-12') && a.status_hadir === 'Hadir');
      const eligibleDays = hadirDays.filter(a => {
        if (window.Utils.isHoliday(a.tanggal, 'TK', settings)) return false;
        const dShort = window.Utils.getDayShort(a.tanggal);
        if (st.catering_tipe === 'WAJIB') return dShort === 'Kam'; // Wajib khusus hari Kamis
        if (st.catering_tipe === 'PILIHAN') return String(st.catering_hari || '').split(',').map(x => x.trim()).includes(dShort);
        return false;
      });
      const totalUsed = eligibleDays.length * 10000;

      // Top-up awal
      let topupAmt = 120000;
      if (st.student_id === 'SIS-031') topupAmt = 100000; // 13 hari (Sen,Rab,Kam) = 130.000 -> DEFISIT -30.000
      else if (deficitSet.has(st.student_id)) topupAmt = Math.max(20000, totalUsed - 20000);
      else if (idx % 4 === 0) topupAmt = 200000;
      else if (idx % 3 === 0) topupAmt = 150000;

      cateringTx.push({
        tx_id: `CAT-TOP-${String(catSeq).padStart(4, '0')}`,
        no_kwitansi: `KW-CAT-20261201-${String(catSeq).padStart(3, '0')}`,
        tanggal: '2026-12-01',
        student_id: st.student_id,
        tipe: 'TOPUP',
        nominal: topupAmt,
        status_presensi: '',
        metode_bank: ['Mandiri', 'BCA', 'BNI'][idx % 3],
        bukti_url: SAMPLE_PROOF_SVG,
        status: 'Terverifikasi',
        saldo_akhir: topupAmt,
        ref_key: `TOPUP|${st.student_id}|DEC`,
        catatan: 'Top-Up Deposit Catering Desember 2026'
      });
      catSeq++;

      let running = topupAmt;
      eligibleDays.forEach(a => {
        running -= 10000;
        cateringTx.push({
          tx_id: `CAT-POT-${a.tanggal.replace(/-/g, '')}-${st.student_id}`,
          no_kwitansi: '',
          tanggal: a.tanggal,
          student_id: st.student_id,
          tipe: 'POTONG_HARIAN',
          nominal: -10000,
          status_presensi: 'Hadir',
          metode_bank: 'Auto-Presensi',
          bukti_url: '',
          status: 'Terverifikasi',
          saldo_akhir: running,
          ref_key: `${st.student_id}|${a.tanggal}|CATERING`,
          catatan: `Potong otomatis Catering TK (${window.Utils.formatDate(a.tanggal, 'short')})`
        });
      });
    });

    // Tambah 2 Top-Up Catering Pending (untuk tab Verifikasi Top-Up Admin)
    cateringTx.push({
      tx_id: 'TOP-PEND-001',
      no_kwitansi: '',
      tanggal: '2026-12-30',
      student_id: 'SIS-004',
      tipe: 'TOPUP',
      nominal: 200000,
      status_presensi: '',
      metode_bank: 'BCA',
      bukti_url: SAMPLE_PROOF_SVG,
      status: 'Menunggu Verifikasi',
      saldo_akhir: '',
      ref_key: 'TOPUP|SIS-004|PEND1',
      catatan: 'Top-Up pelunasan defisit & deposit Januari'
    });
    cateringTx.push({
      tx_id: 'TOP-PEND-002',
      no_kwitansi: '',
      tanggal: '2026-12-31',
      student_id: 'SIS-042',
      tipe: 'TOPUP',
      nominal: 150000,
      status_presensi: '',
      metode_bank: 'Mandiri',
      bukti_url: SAMPLE_PROOF_SVG,
      status: 'Menunggu Verifikasi',
      saldo_akhir: '',
      ref_key: 'TOPUP|SIS-042|PEND2',
      catatan: 'Transfer dari a.n. Ibu Dewi'
    });

    // Generate Pembayaran (SPP Jul-Des, DSP cicilan, Daftar Ulang, + 5 Pending untuk antrean Admin!)
    const payments = [];
    let kwIdx = 1;
    const prevMonths = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
    const banks = ['Mandiri', 'BCA', 'BNI'];

    students.forEach((st, idx) => {
      const sppBase = st.jenjang === 'TK' ? 250000 : 300000;
      const dspBase = st.jenjang === 'TK' ? 2000000 : 3500000;
      const duBase = st.jenjang === 'TK' ? 650000 : 750000;

      // SPP bulan Jul-Nov mayoritas Lunas untuk demo
      prevMonths.forEach((m, mIdx) => {
        if (st.student_id === 'SIS-031' || st.student_id === 'SIS-093' || idx % 9 !== 0 || mIdx < 4) {
          payments.push({
            tx_id: `PAY-SPP-${st.student_id}-${m}`,
            no_kwitansi: `KW-2026${m.slice(5)}10-${String(kwIdx++).padStart(3, '0')}`,
            tanggal_upload: `${m}-08`,
            tanggal_verifikasi: `${m}-09`,
            student_id: st.student_id,
            jenis: 'SPP',
            periode: m,
            cicilan_ke: '',
            tahap: '',
            tahun_ajaran: '2026/2027',
            kelas_tujuan: st.kelas,
            kelengkapan_berkas: 'Lengkap',
            metode_bank: banks[(idx + mIdx) % 3],
            tarif_dasar: sppBase,
            potongan_diskon: st.kode_diskon === 'DOMISILI' ? 50000 : (st.kode_diskon === 'SNT_KARYA' ? sppBase * 0.5 : 0),
            tagihan_efektif: st.kode_diskon === 'DOMISILI' ? sppBase - 50000 : (st.kode_diskon === 'SNT_KARYA' ? sppBase * 0.5 : sppBase),
            nominal_bayar: st.kode_diskon === 'DOMISILI' ? sppBase - 50000 : (st.kode_diskon === 'SNT_KARYA' ? sppBase * 0.5 : sppBase),
            sisa_tagihan: 0,
            bukti_url: SAMPLE_PROOF_SVG,
            status: 'Lunas',
            catatan: `SPP ${m}`,
            verified_by: 'Pak Heru (Admin / TU)'
          });
        }
      });

      // SPP Desember: ~75% TK lunas, ~80% SD lunas; Ahmad Fauzi Lunas; Siti Nurhaliza Belum Bayar (untuk uji demo)
      const isDecPaid = st.student_id === 'SIS-031' || (st.student_id !== 'SIS-093' && (idx % 4 !== 1));
      if (isDecPaid) {
        const effSpp = st.kode_diskon === 'DOMISILI' ? sppBase - 50000 : (st.kode_diskon === 'SNT_KARYA' ? sppBase * 0.5 : sppBase);
        payments.push({
          tx_id: `PAY-SPP-${st.student_id}-2026-12`,
          no_kwitansi: `KW-20261210-${String(kwIdx++).padStart(3, '0')}`,
          tanggal_upload: '2026-12-08',
          tanggal_verifikasi: '2026-12-09',
          student_id: st.student_id,
          jenis: 'SPP',
          periode: '2026-12',
          cicilan_ke: '',
          tahap: '',
          tahun_ajaran: '2026/2027',
          kelas_tujuan: st.kelas,
          kelengkapan_berkas: 'Lengkap',
          metode_bank: banks[idx % 3],
          tarif_dasar: sppBase,
          potongan_diskon: sppBase - effSpp,
          tagihan_efektif: effSpp,
          nominal_bayar: effSpp,
          sisa_tagihan: 0,
          bukti_url: SAMPLE_PROOF_SVG,
          status: 'Lunas',
          catatan: 'SPP Desember 2026',
          verified_by: 'Pak Heru (Admin / TU)'
        });
      }

      // DSP untuk 40% siswa + akun demo utama
      if (idx % 3 === 0 || st.student_id === 'SIS-031' || st.student_id === 'SIS-093') {
        const cicil1 = st.jenjang === 'TK' ? 750000 : 1200000;
        const cicil2 = st.jenjang === 'TK' ? 500000 : 1000000;
        payments.push({
          tx_id: `PAY-DSP-${st.student_id}-1`,
          no_kwitansi: `KW-DSP-20260718-${String(kwIdx++).padStart(3, '0')}`,
          tanggal_upload: '2026-07-17',
          tanggal_verifikasi: '2026-07-18',
          student_id: st.student_id,
          jenis: 'DSP',
          periode: 'TA 2026/2027',
          cicilan_ke: 1,
          tahap: 'Cicilan 1',
          tahun_ajaran: '2026/2027',
          kelas_tujuan: st.kelas,
          kelengkapan_berkas: 'Lengkap',
          metode_bank: banks[idx % 3],
          tarif_dasar: dspBase,
          potongan_diskon: 0,
          tagihan_efektif: dspBase,
          nominal_bayar: cicil1,
          sisa_tagihan: dspBase - cicil1,
          bukti_url: SAMPLE_PROOF_SVG,
          status: 'Cicilan Lunas',
          catatan: 'Cicilan ke-1 Uang Gedung / DSP',
          verified_by: 'Pak Heru (Admin / TU)'
        });
        if (st.student_id === 'SIS-031' || idx % 6 === 0) {
          payments.push({
            tx_id: `PAY-DSP-${st.student_id}-2`,
            no_kwitansi: `KW-DSP-20261015-${String(kwIdx++).padStart(3, '0')}`,
            tanggal_upload: '2026-10-14',
            tanggal_verifikasi: '2026-10-15',
            student_id: st.student_id,
            jenis: 'DSP',
            periode: 'TA 2026/2027',
            cicilan_ke: 2,
            tahap: 'Cicilan 2',
            tahun_ajaran: '2026/2027',
            kelas_tujuan: st.kelas,
            kelengkapan_berkas: 'Lengkap',
            metode_bank: 'BCA',
            tarif_dasar: dspBase,
            potongan_diskon: 0,
            tagihan_efektif: dspBase,
            nominal_bayar: cicil2,
            sisa_tagihan: dspBase - cicil1 - cicil2,
            bukti_url: SAMPLE_PROOF_SVG,
            status: 'Cicilan Lunas',
            catatan: 'Cicilan ke-2 Uang Gedung / DSP',
            verified_by: 'Pak Heru (Admin / TU)'
          });
        }
      }

      // Daftar Ulang untuk siswa demo + sebagian besar siswa
      if (idx % 4 === 0 || st.student_id === 'SIS-031' || st.student_id === 'SIS-093') {
        const tahap1 = st.jenjang === 'TK' ? 350000 : 400000;
        const revisi = st.berkas_lengkap === 'Perlu Revisi';
        payments.push({
          tx_id: `PAY-DU-${st.student_id}-1`,
          no_kwitansi: `DU-20260705-${String(kwIdx++).padStart(3, '0')}`,
          tanggal_upload: '2026-07-04',
          tanggal_verifikasi: '2026-07-05',
          student_id: st.student_id,
          jenis: 'DAFTAR_ULANG',
          periode: 'TA 2026/2027',
          cicilan_ke: 1,
          tahap: 'Tahap 1 - Berkas & Kegiatan',
          tahun_ajaran: '2026/2027',
          kelas_tujuan: st.kelas,
          kelengkapan_berkas: revisi ? 'Perlu Revisi' : 'Lengkap',
          metode_bank: 'Mandiri',
          tarif_dasar: duBase,
          potongan_diskon: 0,
          tagihan_efektif: duBase,
          nominal_bayar: tahap1,
          sisa_tagihan: duBase - tahap1,
          bukti_url: SAMPLE_PROOF_SVG,
          status: revisi ? 'Perlu Revisi Berkas' : 'Sebagian',
          catatan: 'Daftar Ulang Tahap 1 + BAST Seragam',
          verified_by: 'Pak Heru (Admin / TU)'
        });
      }
    });

    // 5 Transaksi Menunggu Verifikasi (badge [5 Pending] di sidebar Admin!)
    const pendingItems = [
      {
        tx_id: 'PAY-PEND-001', no_kwitansi: '', tanggal_upload: '2026-12-30', tanggal_verifikasi: '',
        student_id: 'SIS-002', jenis: 'SPP', periode: '2026-12', cicilan_ke: '', tahap: '',
        tahun_ajaran: '2026/2027', kelas_tujuan: 'TK-A (Pelangi)', kelengkapan_berkas: 'Lengkap',
        metode_bank: 'BCA', tarif_dasar: 250000, potongan_diskon: 0, tagihan_efektif: 250000,
        nominal_bayar: 250000, sisa_tagihan: 0, bukti_url: SAMPLE_PROOF_SVG,
        status: 'Menunggu Verifikasi', catatan: 'SPP Desember 2026', verified_by: ''
      },
      {
        tx_id: 'PAY-PEND-002', no_kwitansi: '', tanggal_upload: '2026-12-30', tanggal_verifikasi: '',
        student_id: 'SIS-038', jenis: 'SPP', periode: '2026-12', cicilan_ke: '', tahap: '',
        tahun_ajaran: '2026/2027', kelas_tujuan: 'TK-B (Bintang)', kelengkapan_berkas: 'Lengkap',
        metode_bank: 'Mandiri', tarif_dasar: 250000, potongan_diskon: 0, tagihan_efektif: 250000,
        nominal_bayar: 250000, sisa_tagihan: 0, bukti_url: SAMPLE_PROOF_SVG,
        status: 'Menunggu Verifikasi', catatan: 'SPP Desember 2026', verified_by: ''
      },
      {
        tx_id: 'PAY-PEND-003', no_kwitansi: '', tanggal_upload: '2026-12-30', tanggal_verifikasi: '',
        student_id: 'SIS-066', jenis: 'SPP', periode: '2026-12', cicilan_ke: '', tahap: '',
        tahun_ajaran: '2026/2027', kelas_tujuan: 'SD-1', kelengkapan_berkas: 'Lengkap',
        metode_bank: 'BNI', tarif_dasar: 300000, potongan_diskon: 0, tagihan_efektif: 300000,
        nominal_bayar: 300000, sisa_tagihan: 0, bukti_url: SAMPLE_PROOF_SVG,
        status: 'Menunggu Verifikasi', catatan: 'SPP Desember 2026', verified_by: ''
      },
      {
        tx_id: 'PAY-PEND-004', no_kwitansi: '', tanggal_upload: '2026-12-31', tanggal_verifikasi: '',
        student_id: 'SIS-070', jenis: 'DSP', periode: 'TA 2026/2027', cicilan_ke: 2, tahap: 'Cicilan 2',
        tahun_ajaran: '2026/2027', kelas_tujuan: 'SD-1', kelengkapan_berkas: 'Lengkap',
        metode_bank: 'Mandiri', tarif_dasar: 3500000, potongan_diskon: 0, tagihan_efektif: 3500000,
        nominal_bayar: 1000000, sisa_tagihan: 1300000, bukti_url: SAMPLE_PROOF_SVG,
        status: 'Menunggu Verifikasi', catatan: 'Cicilan ke-2 DSP SD', verified_by: ''
      },
      {
        tx_id: 'PAY-PEND-005', no_kwitansi: '', tanggal_upload: '2026-12-31', tanggal_verifikasi: '',
        student_id: 'SIS-019', jenis: 'DAFTAR_ULANG', periode: 'TA 2026/2027', cicilan_ke: 2, tahap: 'Tahap 2 - Seragam & Buku',
        tahun_ajaran: '2026/2027', kelas_tujuan: 'TK-A (Pelangi)', kelengkapan_berkas: 'Perlu Revisi',
        metode_bank: 'BCA', tarif_dasar: 650000, potongan_diskon: 0, tagihan_efektif: 650000,
        nominal_bayar: 300000, sisa_tagihan: 0, bukti_url: SAMPLE_PROOF_SVG,
        status: 'Menunggu Verifikasi', catatan: 'Scan KK masih buram, mohon cek', verified_by: ''
      }
    ];
    payments.push(...pendingItems);

    const izinRequests = [
      {
        request_id: 'IZN-001',
        tanggal_pengajuan: '2026-12-16',
        tanggal_mulai: '2026-12-16',
        tanggal_selesai: '2026-12-16',
        student_id: 'SIS-031',
        tipe: 'Sakit',
        alasan: 'Sakit (Demam, surat dokter)',
        lampiran_url: SAMPLE_PROOF_SVG,
        lampiran_nama: 'surat_dokter_fauzi.jpg',
        status: 'Disetujui',
        catatan_guru: 'Wali Kelas / TU'
      },
      {
        request_id: 'IZN-002',
        tanggal_pengajuan: '2026-12-15',
        tanggal_mulai: '2026-12-15',
        tanggal_selesai: '2026-12-15',
        student_id: 'SIS-031',
        tipe: 'Izin',
        alasan: 'Izin (Acara keluarga luar kota)',
        lampiran_url: '',
        lampiran_nama: '',
        status: 'Disetujui',
        catatan_guru: 'Diizinkan Wali Kelas'
      }
    ];

    const auditLogs = [
      { log_id: 'LOG-101', timestamp: '2026-12-31T08:15:00+07:00', actor: 'Pak Heru (Admin / TU)', role: 'ADMIN', action: 'VERIFY_PAYMENT', target: 'PAY-SPP-SIS-031-2026-12', detail: 'Lunas (KW-20261210-124)' },
      { log_id: 'LOG-102', timestamp: '2026-12-31T07:50:00+07:00', actor: 'Bu Rina Kartika', role: 'GURU', action: 'SAVE_ATTENDANCE', target: 'TK-B (Bintang) 2026-12-31', detail: '34 siswa disimpan • Auto-potong Catering idempoten' },
      { log_id: 'LOG-103', timestamp: '2026-12-30T14:20:00+07:00', actor: 'Pak Heru (Admin / TU)', role: 'ADMIN', action: 'SAVE_CUSTOM_SLOT', target: 'Custom 1', detail: 'Anak Guru & Staf Yayasan diperbarui' },
      { log_id: 'LOG-104', timestamp: '2026-12-29T10:05:00+07:00', actor: 'Pak Heru (Admin / TU)', role: 'ADMIN', action: 'UPDATE_POSTER', target: 'Catering TK', detail: 'Poster Menu Desember 2026 diterbitkan' }
    ];

    // Generate Users (Admin, Kesiswaan, Wali Kelas, dan Akun per Siswa otomatis dari nama + tgl lahir)
    const users = [
      { user_id: 'USR-ADMIN', username: 'admin', password_demo: 'mandiri123', role: 'ADMIN', nama: 'Pak Heru (Admin / TU)', student_id: '', kelas_ampu: '', no_wa: '6281234567890', status: 'Aktif' },
      { user_id: 'USR-KESISWAAN', username: 'kesiswaan', password_demo: 'mandiri123', role: 'KESISWAAN', nama: 'Pak Hendra (Kesiswaan)', student_id: '', kelas_ampu: '', no_wa: '6281344445555', status: 'Aktif' },
      { user_id: 'USR-GURU-TKB', username: 'guru_tkb', password_demo: 'mandiri123', role: 'GURU', nama: 'Ibu Sri Wahyuni, S.Pd.', student_id: '', kelas_ampu: 'TK-B (Bintang)', no_wa: '6281322223333', status: 'Aktif' },
      { user_id: 'USR-GURU-TKA', username: 'guru_tka', password_demo: 'mandiri123', role: 'GURU', nama: 'Bu Sari Wulandari, S.Pd.', student_id: '', kelas_ampu: 'TK-A (Pelangi)', no_wa: '6281311112222', status: 'Aktif' }
    ];
    const usedNames = new Set(users.map(u => u.username));
    students.forEach(st => {
      const baseSlug = String(st.nama_lengkap || 'siswa').toLowerCase().replace(/[^a-z0-9\s]/g, '').trim().split(/\s+/);
      const slug = (baseSlug[0] || 'siswa') + (baseSlug[1] ? '_' + baseSlug[1].slice(0, 4) : '');
      const dp = String(st.tanggal_lahir || '2021-01-01').split('-');
      const ddmmyy = (dp[2] || '01') + (dp[1] || '01');
      const pass = ddmmyy + (dp[0] || '2021');
      let uname = slug + ddmmyy;
      let n = 1;
      while (usedNames.has(uname)) uname = slug + ddmmyy + (++n);
      usedNames.add(uname);
      users.push({
        user_id: 'USR-S-' + st.student_id,
        username: uname,
        password_demo: pass,
        role: 'PARENT',
        nama: st.nama_ibu_wali || ('Wali ' + st.nama_lengkap),
        student_id: st.student_id,
        kelas_ampu: st.kelas,
        no_wa: st.no_wa,
        status: 'Aktif'
      });
    });

    return {
      settings,
      classes,
      users,
      tarifs,
      discounts,
      customSlots,
      students,
      attendance,
      cateringTx,
      payments,
      izinRequests,
      dataChangeRequests: [],
      auditLogs,
      receiptSeq: 500
    };
  }

  return { generate, DEFAULT_POSTER_SVG, SAMPLE_PROOF_SVG };
})();
