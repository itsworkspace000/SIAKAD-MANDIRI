/**
 * SIAKAD MANDIRI — Reusable UI Components
 */
window.UI = (function () {
  const { esc, formatRp, formatDate, initials, qrSvg, terbilang } = window.Utils;

  function statusBadge(status) {
    const s = String(status || '').trim();
    const map = {
      'Lunas': 'bg-emerald-50 text-emerald-700 border-emerald-200',
      'Lunas DSP': 'bg-emerald-50 text-emerald-700 border-emerald-200',
      'Terverifikasi': 'bg-emerald-50 text-emerald-700 border-emerald-200',
      'Disetujui': 'bg-emerald-50 text-emerald-700 border-emerald-200',
      'Aktif': 'bg-emerald-50 text-emerald-700 border-emerald-200',
      'Lengkap': 'bg-emerald-50 text-emerald-700 border-emerald-200',
      'Hadir': 'bg-emerald-50 text-emerald-700 border-emerald-200',

      'Cicilan Lunas': 'bg-blue-50 text-blue-700 border-blue-200',
      'Sebagian': 'bg-blue-50 text-blue-700 border-blue-200',
      'Izin': 'bg-blue-50 text-blue-700 border-blue-200',

      'Menunggu Verifikasi': 'bg-amber-50 text-amber-700 border-amber-200',
      'Menunggu Konfirmasi': 'bg-amber-50 text-amber-700 border-amber-200',
      'Sakit': 'bg-amber-50 text-amber-700 border-amber-200',
      'Perlu Revisi': 'bg-amber-50 text-amber-700 border-amber-200',
      'Perlu Revisi Berkas': 'bg-amber-50 text-amber-700 border-amber-200',

      'Belum Bayar': 'bg-slate-100 text-slate-600 border-slate-200',
      'Ditolak': 'bg-red-50 text-red-700 border-red-200',
      'Alpa': 'bg-red-50 text-red-700 border-red-200',
      'Defisit': 'bg-red-50 text-red-700 border-red-300'
    };
    const cls = map[s] || 'bg-slate-100 text-slate-700 border-slate-200';
    return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${cls}">${esc(s || '-')}</span>`;
  }

  function jenjangBadge(jenjang) {
    if (jenjang === 'TK') {
      return `<span class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200">TK</span>`;
    }
    return `<span class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">SD</span>`;
  }

  function componentBadge(jenis) {
    const map = {
      SPP: { label: 'SPP Bulanan', cls: 'bg-blue-50 text-blue-700' },
      DSP: { label: 'DSP / Uang Gedung', cls: 'bg-indigo-50 text-indigo-700' },
      DAFTAR_ULANG: { label: 'Daftar Ulang', cls: 'bg-violet-50 text-violet-700' },
      CATERING_TK: { label: 'Catering TK', cls: 'bg-teal-50 text-teal-700' },
      TOPUP: { label: 'Top-Up Catering', cls: 'bg-teal-50 text-teal-700' }
    };
    const info = map[jenis] || { label: jenis, cls: 'bg-slate-100 text-slate-700' };
    return `<span class="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap ${info.cls}">${esc(info.label)}</span>`;
  }

  function avatar(name, photoUrl, size = 'md', color = 'navy') {
    const dims = { sm: 'w-8 h-8 text-xs', md: 'w-10 h-10 text-sm', lg: 'w-14 h-14 text-lg', xl: 'w-20 h-20 text-2xl' }[size] || 'w-10 h-10 text-sm';
    const bg = {
      navy: 'bg-brand-800 text-white',
      teal: 'bg-teal-600 text-white',
      indigo: 'bg-indigo-600 text-white',
      red: 'bg-red-600 text-white'
    }[color] || 'bg-brand-800 text-white';

    if (photoUrl) {
      return `<img src="${esc(photoUrl)}" alt="${esc(name)}" class="${dims} rounded-full object-cover border border-slate-200 shrink-0" />`;
    }
    return `<div class="${dims} ${bg} rounded-full flex items-center justify-center font-bold shrink-0 select-none">${esc(initials(name))}</div>`;
  }

  function kpiCard({ title, value, sub, icon, tone = 'blue', alert = false, onClick = '' }) {
    const tones = {
      blue: 'bg-blue-50 text-blue-700',
      navy: 'bg-indigo-50 text-brand-800',
      teal: 'bg-teal-50 text-teal-700',
      amber: 'bg-amber-50 text-amber-700',
      red: 'bg-red-100 text-red-700',
      slate: 'bg-slate-100 text-slate-700'
    };
    const clickAttr = onClick ? `onclick="${onClick}" role="button"` : '';
    const hoverCls = onClick ? 'card-hover cursor-pointer' : '';
    return `
      <div ${clickAttr} class="card ${alert ? 'deficit-card' : ''} ${hoverCls} p-4 sm:p-5 flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="text-xs font-semibold uppercase tracking-wide ${alert ? 'text-red-600' : 'text-slate-500'} truncate">${esc(title)}</p>
          <p class="mt-1.5 text-xl sm:text-2xl font-extrabold tracking-tight ${alert ? 'text-red-700' : 'text-slate-900'} leading-tight">${esc(value)}</p>
          ${sub ? `<p class="mt-1 text-xs ${alert ? 'text-red-600 font-medium' : 'text-slate-500'} leading-snug">${sub}</p>` : ''}
        </div>
        <div class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${alert ? 'bg-red-100 text-red-600' : (tones[tone] || tones.blue)}">
          <i data-lucide="${icon || 'bar-chart-3'}" class="w-5 h-5"></i>
        </div>
      </div>`;
  }

  function emptyState(title, desc, icon = 'inbox') {
    return `
      <div class="py-12 px-4 text-center flex flex-col items-center justify-center">
        <div class="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
          <i data-lucide="${icon}" class="w-6 h-6"></i>
        </div>
        <p class="text-sm font-semibold text-slate-700">${esc(title)}</p>
        ${desc ? `<p class="text-xs text-slate-500 mt-1 max-w-xs">${esc(desc)}</p>` : ''}
      </div>`;
  }

  function receiptCard(tx, student, settings) {
    if (!tx) {
      return `<div class="card p-6">${emptyState('Pilih Transaksi', 'Klik salah satu transaksi terverifikasi untuk melihat pratinjau kwitansi resmi.', 'file-check-2')}</div>`;
    }
    const isCat = tx.tipe === 'TOPUP' || tx.jenis === 'CATERING_TK';
    const labelKomp = isCat ? 'Top-Up Deposit Catering TK' : (
      tx.jenis === 'SPP' ? `SPP Bulanan (${tx.periode || '-'})` :
      tx.jenis === 'DSP' ? `DSP / Uang Gedung (${tx.tahap || 'Cicilan'})` :
      `Daftar Ulang (${tx.tahap || tx.tahun_ajaran || '-'})`
    );
    const nominal = Number(tx.nominal_bayar || tx.nominal || 0);
    const noKw = tx.no_kwitansi || 'BELUM DITERBITKAN';
    const tgl = tx.tanggal_verifikasi || tx.tanggal || tx.tanggal_upload;

    return `
      <div class="card p-5 sm:p-6 bg-white relative overflow-hidden">
        <div class="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-brand-800 text-white flex items-center justify-center shrink-0">
              <i data-lucide="shield-check" class="w-5 h-5"></i>
            </div>
            <div>
              <p class="text-sm font-extrabold text-brand-900 leading-tight">${esc(settings.school_name || 'SIAKAD MANDIRI')}</p>
              <p class="text-[11px] text-slate-500">${esc(settings.school_address || '')}</p>
            </div>
          </div>
          <div class="text-right shrink-0">
            <span class="inline-block px-2 py-0.5 rounded bg-brand-50 text-brand-800 text-[10px] font-bold uppercase tracking-wider">Kwitansi Resmi</span>
            <p class="text-xs font-mono font-bold text-slate-800 mt-1">${esc(noKw)}</p>
          </div>
        </div>

        <div class="mt-4 space-y-2 text-xs">
          <div class="flex justify-between gap-2"><span class="text-slate-500">Tanggal</span><span class="font-semibold text-slate-800">${esc(formatDate(tgl))}</span></div>
          <div class="flex justify-between gap-2"><span class="text-slate-500">Telah Terima Dari</span><span class="font-semibold text-slate-800">${esc(student ? student.nama_ibu_wali : 'Orang Tua / Wali')}</span></div>
          <div class="flex justify-between gap-2"><span class="text-slate-500">Nama Siswa</span><span class="font-semibold text-slate-800">${esc(student ? `${student.nama_lengkap} (${student.kelas})` : '-')}</span></div>
          <div class="flex justify-between gap-2"><span class="text-slate-500">Untuk Pembayaran</span><span class="font-semibold text-brand-800 text-right">${esc(labelKomp)}</span></div>
          <div class="flex justify-between gap-2"><span class="text-slate-500">Metode</span><span class="font-semibold text-slate-800">${esc(tx.metode_bank || '-')}</span></div>
        </div>

        <div class="mt-4 p-3.5 rounded-xl bg-brand-50 border border-blue-100">
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold text-brand-800">Total Dibayar</span>
            <span class="text-lg font-extrabold text-brand-900">${esc(formatRp(nominal))}</span>
          </div>
          <p class="mt-1 text-[11px] italic text-blue-800">Terbilang: # ${esc(terbilang(nominal))} #</p>
        </div>

        <div class="mt-5 flex items-end justify-between gap-3 pt-3 border-t border-dashed border-slate-200">
          <div class="flex items-center gap-2.5">
            ${qrSvg(noKw, 64)}
            <div class="text-[10px] text-slate-500 leading-tight">
              <p class="font-semibold text-slate-700">Verifikasi Digital</p>
              <p>Tercatat di Buku Kas</p>
              <p>${esc(tx.status || 'Menunggu')}</p>
            </div>
          </div>
          <div class="text-center">
            ${['Lunas', 'Lunas DSP', 'Cicilan Lunas', 'Terverifikasi', 'Sebagian'].includes(tx.status)
              ? `<div class="tu-stamp px-3 py-1 text-[10px] font-extrabold uppercase mb-1">Lunas • TU</div>`
              : `<div class="px-2 py-1 text-[10px] font-bold text-amber-700 bg-amber-50 rounded border border-amber-200 mb-1">Belum Sah</div>`}
            <p class="text-[10px] text-slate-500">${esc(tx.verified_by || 'Tata Usaha')}</p>
          </div>
        </div>
      </div>`;
  }

  function refreshIcons(root) {
    if (window.lucide) {
      try {
        lucide.createIcons(root ? { nodes: [root] } : undefined);
      } catch (_) {
        lucide.createIcons();
      }
    }
  }

  return { statusBadge, jenjangBadge, componentBadge, avatar, kpiCard, emptyState, receiptCard, refreshIcons };
})();
