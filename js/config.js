/**
 * SIAKAD MANDIRI — Konfigurasi Aplikasi
 *
 * Cara menghubungkan ke Google Apps Script (Live Backend):
 * 1. Deploy file gas/Code.gs + gas/Setup.gs sebagai Web App di Google Apps Script.
 * 2. Salin Web App URL (https://script.google.com/macros/s/XXXX/exec).
 * 3. Tempel URL tersebut ke GAS_WEB_APP_URL di bawah, ATAU ubah langsung lewat
 *    menu Admin -> Pengaturan Sistem -> Performa & Cache.
 */
window.SIAKAD_CONFIG = {
  APP_NAME: 'SIAKAD MANDIRI',
  APP_SUBTITLE: 'Sistem Informasi Sekolah • TK & SD',
  VERSION: '1.0.0',

  // Tempel URL Web App Google Apps Script Anda di sini untuk mode LIVE
  // Kosongkan ('') untuk menjalankan Mode Demo lokal (localStorage) secara instan
  GAS_WEB_APP_URL: 'https://script.google.com/macros/s/AKfycbwQSk93-DFvtGrgoFbAuu71y5kV_AYB8X1ftd8d86hR-aaLRayaMzUQa-xBMU8TMQIr/exec',

  // Durasi cache lokal di browser (milidetik). Default: 15 menit
  CACHE_TTL_MS: 15 * 60 * 1000,

  // Key localStorage
  STORAGE_KEYS: {
    DB_DEMO: 'siakad_mandiri_demo_db_v1',
    CACHE_SNAPSHOT: 'siakad_mandiri_snapshot_v1',
    SESSION: 'siakad_mandiri_session_v1',
    RUNTIME_API_URL: 'siakad_mandiri_gas_url_v1'
  },

  // Batas kompresi gambar sisi klien sebelum upload ke GAS / Drive
  IMAGE_COMPRESS: {
    MAX_WIDTH: 1280,
    QUALITY: 0.72,
    TARGET_KB: 300
  },

  // Konstanta bisnis default
  DEFAULT_CATERING_RATE: 10000,
  ACADEMIC_YEAR_DEFAULT: '2026/2027',
  SEMESTER_DEFAULT: 'Ganjil',

  // Helper: Ambil URL GAS aktif (runtime override > config file)
  getGasUrl: function () {
    try {
      const saved = localStorage.getItem(this.STORAGE_KEYS.RUNTIME_API_URL);
      if (saved && saved.trim().startsWith('https://script.google.com/')) {
        return saved.trim();
      }
    } catch (_) {}
    return (this.GAS_WEB_APP_URL || '').trim();
  },

  isLiveMode: function () {
    return this.getGasUrl().startsWith('https://script.google.com/');
  }
};
