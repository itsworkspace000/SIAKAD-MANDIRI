/**
 * SIAKAD MANDIRI — Utility Functions
 */
window.Utils = (function () {
  const MONTHS_ID = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const DAYS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  // Hari Libur Nasional Indonesia (2026 & 2027) — otomatis menjadi tanggal merah kalender
  const ID_NATIONAL_HOLIDAYS = [
    { id: 'NAT-2026-01-01', tanggal: '2026-01-01', keterangan: 'Tahun Baru Masehi', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2026-01-16', tanggal: '2026-01-16', keterangan: 'Isra Mikraj Nabi Muhammad SAW', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2026-02-17', tanggal: '2026-02-17', keterangan: 'Tahun Baru Imlek 2577', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2026-03-19', tanggal: '2026-03-19', keterangan: 'Hari Suci Nyepi', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2026-03-20', tanggal: '2026-03-20', keterangan: 'Idul Fitri 1447 H', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2026-03-21', tanggal: '2026-03-21', keterangan: 'Idul Fitri 1447 H', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2026-04-03', tanggal: '2026-04-03', keterangan: 'Wafat Yesus Kristus', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2026-05-01', tanggal: '2026-05-01', keterangan: 'Hari Buruh Internasional', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2026-05-14', tanggal: '2026-05-14', keterangan: 'Kenaikan Yesus Kristus', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2026-05-27', tanggal: '2026-05-27', keterangan: 'Idul Adha 1447 H', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2026-05-31', tanggal: '2026-05-31', keterangan: 'Hari Raya Waisak', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2026-06-01', tanggal: '2026-06-01', keterangan: 'Hari Lahir Pancasila', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2026-06-16', tanggal: '2026-06-16', keterangan: 'Tahun Baru Islam 1448 H', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2026-08-17', tanggal: '2026-08-17', keterangan: 'HUT Kemerdekaan RI', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2026-08-25', tanggal: '2026-08-25', keterangan: 'Maulid Nabi Muhammad SAW', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2026-12-25', tanggal: '2026-12-25', keterangan: 'Hari Raya Natal', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2027-01-01', tanggal: '2027-01-01', keterangan: 'Tahun Baru Masehi', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2027-01-05', tanggal: '2027-01-05', keterangan: 'Isra Mikraj Nabi Muhammad SAW', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2027-02-06', tanggal: '2027-02-06', keterangan: 'Tahun Baru Imlek 2578', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2027-03-09', tanggal: '2027-03-09', keterangan: 'Hari Suci Nyepi', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2027-03-10', tanggal: '2027-03-10', keterangan: 'Idul Fitri 1448 H', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2027-03-11', tanggal: '2027-03-11', keterangan: 'Idul Fitri 1448 H', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2027-03-26', tanggal: '2027-03-26', keterangan: 'Wafat Yesus Kristus', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2027-05-01', tanggal: '2027-05-01', keterangan: 'Hari Buruh Internasional', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2027-05-06', tanggal: '2027-05-06', keterangan: 'Kenaikan Yesus Kristus', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2027-05-17', tanggal: '2027-05-17', keterangan: 'Idul Adha 1448 H', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2027-05-20', tanggal: '2027-05-20', keterangan: 'Hari Raya Waisak', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2027-06-01', tanggal: '2027-06-01', keterangan: 'Hari Lahir Pancasila', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2027-06-06', tanggal: '2027-06-06', keterangan: 'Tahun Baru Islam 1449 H', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2027-08-15', tanggal: '2027-08-15', keterangan: 'Maulid Nabi Muhammad SAW', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2027-08-17', tanggal: '2027-08-17', keterangan: 'HUT Kemerdekaan RI', jenjang: 'SEMUA', isNational: true },
    { id: 'NAT-2027-12-25', tanggal: '2027-12-25', keterangan: 'Hari Raya Natal', jenjang: 'SEMUA', isNational: true }
  ];
  const SPP_MONTHS = [
    { key: '2026-07', label: 'Juli 2026', short: 'Jul' },
    { key: '2026-08', label: 'Agustus 2026', short: 'Agu' },
    { key: '2026-09', label: 'September 2026', short: 'Sep' },
    { key: '2026-10', label: 'Oktober 2026', short: 'Okt' },
    { key: '2026-11', label: 'November 2026', short: 'Nov' },
    { key: '2026-12', label: 'Desember 2026', short: 'Des' },
    { key: '2027-01', label: 'Januari 2027', short: 'Jan' },
    { key: '2027-02', label: 'Februari 2027', short: 'Feb' },
    { key: '2027-03', label: 'Maret 2027', short: 'Mar' },
    { key: '2027-04', label: 'April 2027', short: 'Apr' },
    { key: '2027-05', label: 'Mei 2027', short: 'Mei' },
    { key: '2027-06', label: 'Juni 2027', short: 'Jun' }
  ];

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRp(num, withSign = false) {
    const n = Number(num || 0);
    const abs = Math.abs(Math.round(n)).toLocaleString('id-ID');
    if (n < 0) return '-Rp ' + abs;
    if (withSign && n > 0) return '+Rp ' + abs;
    return 'Rp ' + abs;
  }

  function formatDate(dateStr, style = 'medium') {
    if (!dateStr) return '-';
    const clean = String(dateStr).slice(0, 10);
    const parts = clean.split('-');
    if (parts.length !== 3) return dateStr;
    const y = Number(parts[0]);
    const m = Number(parts[1]) - 1;
    const d = Number(parts[2]);
    if (style === 'short') return `${d} ${MONTHS_SHORT[m]} ${y}`;
    if (style === 'day') {
      const dt = new Date(y, m, d);
      return `${DAYS_SHORT[dt.getDay()]}, ${d} ${MONTHS_SHORT[m]}`;
    }
    return `${d} ${MONTHS_ID[m]} ${y}`;
  }

  function getDayShort(dateStr) {
    const parts = String(dateStr).slice(0, 10).split('-');
    if (parts.length !== 3) return 'Sen';
    const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return DAYS_SHORT[dt.getDay()];
  }

  function getTodayStr() {
    if (window.SIAKAD_CONFIG && window.SIAKAD_CONFIG.isLiveMode()) {
      try {
        return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
      } catch (_) {
        return new Date().toISOString().slice(0, 10);
      }
    }
    return '2026-12-31';
  }

  function isHoliday(dateStr, jenjang, settings) {
    const custom = (settings && settings.holidays) || [];
    const foundCustom = custom.find(h => String(h.tanggal) === String(dateStr) && (!h.jenjang || h.jenjang === 'SEMUA' || h.jenjang === jenjang));
    if (foundCustom) return foundCustom;
    return ID_NATIONAL_HOLIDAYS.find(h => String(h.tanggal) === String(dateStr)) || null;
  }

  function getEventsOnDate(dateStr, jenjang, settings) {
    const events = (settings && settings.school_events) || [];
    return events.filter(ev => String(ev.tanggal) === String(dateStr) && (!ev.jenjang || ev.jenjang === 'SEMUA' || ev.jenjang === jenjang));
  }

  function countEffectiveWorkDays(monthKey, jenjang, settings) {
    if (!/^\d{4}-\d{2}$/.test(String(monthKey || ''))) return 0;
    const [yrStr, moStr] = String(monthKey).split('-');
    const yr = Number(yrStr), mo = Number(moStr) - 1;
    const daysInMonth = new Date(yr, mo + 1, 0).getDate();
    let count = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const ds = `${monthKey}-${String(d).padStart(2, '0')}`;
      const dow = new Date(yr, mo, d).getDay();
      if (dow === 0 || dow === 6) continue;
      if (isHoliday(ds, jenjang || 'TK', settings)) continue;
      count++;
    }
    return count;
  }

  function getAgeYearMonth(dobStr) {
    if (!dobStr) return '';
    return '';
  }

  function formatBytes(bytes) {
    if (!bytes) return '0 B';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function terbilang(n) {
    n = Math.floor(Math.abs(Number(n || 0)));
    if (n === 0) return 'Nol Rupiah';
    const satuan = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];
    function rec(x) {
      if (x < 12) return satuan[x];
      if (x < 20) return rec(x - 10) + ' Belas';
      if (x < 100) return rec(Math.floor(x / 10)) + ' Puluh' + (x % 10 ? ' ' + rec(x % 10) : '');
      if (x < 200) return 'Seratus' + (x - 100 ? ' ' + rec(x - 100) : '');
      if (x < 1000) return rec(Math.floor(x / 100)) + ' Ratus' + (x % 100 ? ' ' + rec(x % 100) : '');
      if (x < 2000) return 'Seribu' + (x - 1000 ? ' ' + rec(x - 1000) : '');
      if (x < 1000000) return rec(Math.floor(x / 1000)) + ' Ribu' + (x % 1000 ? ' ' + rec(x % 1000) : '');
      if (x < 1000000000) return rec(Math.floor(x / 1000000)) + ' Juta' + (x % 1000000 ? ' ' + rec(x % 1000000) : '');
      return rec(Math.floor(x / 1000000000)) + ' Miliar' + (x % 1000000000 ? ' ' + rec(x % 1000000000) : '');
    }
    return rec(n).trim() + ' Rupiah';
  }

  function normalizeWa(phone) {
    let digits = String(phone || '').replace(/\D/g, '');
    if (digits.startsWith('0')) digits = '62' + digits.slice(1);
    if (!digits.startsWith('62') && digits.length >= 9) digits = '62' + digits;
    return digits;
  }

  function waLink(phone, message) {
    const clean = normalizeWa(phone);
    return `https://wa.me/${clean}?text=${encodeURIComponent(message || '')}`;
  }

  function initials(name) {
    return String(name || 'S')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(w => w[0] ? w[0].toUpperCase() : '')
      .join('');
  }

  function copyText(text, label = 'Teks') {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(String(text)).then(() => {
        toast(`${label} berhasil disalin!`, 'success');
      }).catch(() => fallbackCopy(text, label));
    } else {
      fallbackCopy(text, label);
    }
  }

  function fallbackCopy(text, label) {
    const ta = document.createElement('textarea');
    ta.value = String(text);
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast(`${label} berhasil disalin!`, 'success'); } catch (_) {}
    document.body.removeChild(ta);
  }

  function toast(message, type = 'info') {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const styles = {
      success: 'bg-emerald-700 text-white border-emerald-600',
      error: 'bg-red-700 text-white border-red-600',
      warning: 'bg-amber-600 text-white border-amber-500',
      info: 'bg-slate-900 text-white border-slate-700'
    };
    const iconName = {
      success: 'check-circle-2',
      error: 'alert-circle',
      warning: 'alert-triangle',
      info: 'info'
    }[type] || 'info';

    const el = document.createElement('div');
    el.className = `pointer-events-auto flex items-start gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-sm font-medium animate-fade-in ${styles[type] || styles.info}`;
    el.innerHTML = `<i data-lucide="${iconName}" class="w-4 h-4 shrink-0 mt-0.5"></i><span class="leading-snug">${esc(message)}</span>`;
    root.appendChild(el);
    if (window.lucide) lucide.createIcons({ nodes: [el] });
    setTimeout(() => {
      el.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
      setTimeout(() => el.remove(), 260);
    }, 3400);
  }

  /**
   * Kompresi gambar sisi klien dengan HTML5 <canvas> sebelum dikirim ke Apps Script / Drive
   * Target: lebar maks 1280px, kualitas JPEG 0.72, ukuran < 300KB.
   */
  function compressImage(file, options = {}) {
    const maxWidth = options.maxWidth || window.SIAKAD_CONFIG.IMAGE_COMPRESS.MAX_WIDTH;
    const quality = options.quality || window.SIAKAD_CONFIG.IMAGE_COMPRESS.QUALITY;

    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error('File tidak valid'));
      if (!file.type.startsWith('image/')) {
        // Non-image (misal PDF), baca langsung sebagai data URL
        const reader = new FileReader();
        reader.onload = () => resolve({
          dataUrl: reader.result,
          originalBytes: file.size,
          compressedBytes: file.size,
          mimeType: file.type || 'application/octet-stream',
          fileName: file.name,
          wasCompressed: false
        });
        reader.onerror = reject;
        reader.readAsDataURL(file);
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > maxWidth) {
            h = Math.round((h * maxWidth) / w);
            w = maxWidth;
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);

          let q = quality;
          let dataUrl = canvas.toDataURL('image/jpeg', q);
          let estBytes = Math.round((dataUrl.length - 22) * 0.75);
          // Turunkan kualitas jika masih > 300KB
          while (estBytes > 300 * 1024 && q > 0.45) {
            q -= 0.08;
            dataUrl = canvas.toDataURL('image/jpeg', q);
            estBytes = Math.round((dataUrl.length - 22) * 0.75);
          }

          resolve({
            dataUrl,
            originalBytes: file.size,
            compressedBytes: estBytes,
            width: w,
            height: h,
            mimeType: 'image/jpeg',
            fileName: file.name.replace(/\.[^.]+$/, '') + '.jpg',
            wasCompressed: true
          });
        };
        img.onerror = () => reject(new Error('Gagal membaca gambar'));
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  /**
   * Export array objek ke file Excel (.xlsx) menggunakan SheetJS secara client-side.
   * Fallback otomatis ke CSV jika CDN SheetJS tidak tersedia.
   */
  function exportToExcel(rows, fileName = 'laporan-siakad.xlsx', sheetName = 'Data') {
    if (!rows || !rows.length) {
      toast('Tidak ada data untuk diekspor.', 'warning');
      return;
    }
    if (window.XLSX) {
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 30));
      XLSX.writeFile(wb, fileName.endsWith('.xlsx') ? fileName : fileName + '.xlsx');
      toast(`File ${fileName} berhasil diunduh.`, 'success');
    } else {
      const headers = Object.keys(rows[0]);
      const csv = [headers.join(',')].concat(
        rows.map(r => headers.map(h => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(','))
      ).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName.replace(/\.xlsx$/, '.csv');
      a.click();
      URL.revokeObjectURL(url);
      toast('Export CSV berhasil diunduh.', 'success');
    }
  }

  /**
   * Deterministic inline SVG QR code placeholder for official receipt preview
   */
  function qrSvg(seedStr, size = 76) {
    let h = 2166136261;
    for (let i = 0; i < String(seedStr).length; i++) {
      h ^= String(seedStr).charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const cells = 11;
    const cell = size / cells;
    let rects = '';
    const isCorner = (r, c) =>
      (r < 3 && c < 3) || (r < 3 && c >= cells - 3) || (r >= cells - 3 && c < 3);

    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        if (isCorner(r, c)) {
          const border = r === 0 || r === 2 || r === cells - 1 || r === cells - 3 || c === 0 || c === 2 || c === cells - 1 || c === cells - 3;
          const center = (r === 1 && c === 1) || (r === 1 && c === cells - 2) || (r === cells - 2 && c === 1);
          if (border || center) rects += `<rect x="${(c * cell).toFixed(1)}" y="${(r * cell).toFixed(1)}" width="${cell.toFixed(1)}" height="${cell.toFixed(1)}" fill="#0F3460"/>`;
        } else {
          h = Math.imul(h ^ (r * 31 + c * 17), 16777619);
          if ((h >>> 0) % 2 === 0) {
            rects += `<rect x="${(c * cell).toFixed(1)}" y="${(r * cell).toFixed(1)}" width="${cell.toFixed(1)}" height="${cell.toFixed(1)}" fill="#1E293B"/>`;
          }
        }
      }
    }
    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg" class="bg-white p-1 border border-slate-200 rounded-lg">${rects}</svg>`;
  }

  return {
    MONTHS_ID, MONTHS_SHORT, DAYS_SHORT, SPP_MONTHS, ID_NATIONAL_HOLIDAYS,
    esc, formatRp, formatDate, getDayShort, getTodayStr, isHoliday, getEventsOnDate, countEffectiveWorkDays,
    formatBytes, terbilang, normalizeWa, waLink, initials,
    copyText, toast, compressImage, exportToExcel, qrSvg
  };
})();
