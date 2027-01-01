/**
 * SIAKAD MANDIRI — Portal Orang Tua / Wali Murid Views
 * - Desain diselaraskan dengan mockup Buku Induk, Presensi Kalender, Matriks SPP, & Jadwal Angsuran DSP/Daftar Ulang
 * - Catering TK HANYA dirender jika student.jenjang === 'TK' (hilang total untuk SD)
 * - Beranda bersifat Read-Only Rekap
 */
window.ParentViews = (function () {
  const { esc, formatRp, formatDate, SPP_MONTHS, waLink, MONTHS_ID, getTodayStr, isHoliday, getEventsOnDate, countEffectiveWorkDays, getDayShort } = window.Utils;
  const { statusBadge, componentBadge, avatar, kpiCard, emptyState, receiptCard } = window.UI;

  const VALID_STATUS = ['Lunas', 'Lunas DSP', 'Cicilan Lunas', 'Terverifikasi', 'Sebagian'];
  const DAY_LABELS = [
    { key: 'Sen', full: 'Senin' },
    { key: 'Sel', full: 'Selasa' },
    { key: 'Rab', full: 'Rabu' },
    { key: 'Kam', full: 'Kamis' },
    { key: 'Jum', full: 'Jumat' }
  ];

  // Portrait avatar ilustrasi SVG (fallback jika foto_url kosong)
  const PORTRAIT_FALLBACK_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
      <rect width="160" height="160" rx="20" fill="#E0F2FE"/>
      <circle cx="80" cy="145" r="52" fill="#2563EB"/>
      <path d="M56 112 h48 v30 H56z" fill="#1E3A8A"/>
      <circle cx="80" cy="68" r="32" fill="#FDE68A"/>
      <path d="M48 64 c0-22 14-36 32-36 c18 0 32 14 32 36 c-6-10-16-14-32-14 c-16 0-26 4-32 14z" fill="#334155"/>
      <circle cx="69" cy="68" r="3.5" fill="#1E293B"/>
      <circle cx="91" cy="68" r="3.5" fill="#1E293B"/>
      <path d="M72 81 q8 6 16 0" stroke="#9A3412" stroke-width="3" fill="none" stroke-linecap="round"/>
    </svg>
  `);

  function getStudentMetrics(student, state) {
    const isTK = student.jenjang === 'TK';
    const eff = student.effective_tariff || {
      SPP: { tarif_dasar: isTK ? 250000 : 300000, potongan_diskon: 0, tagihan_efektif: isTK ? 250000 : 300000, source: 'Tarif Standar' },
      DSP: { tarif_dasar: isTK ? 2000000 : 3500000, potongan_diskon: 0, tagihan_efektif: isTK ? 2000000 : 3500000, source: 'Tarif Standar' },
      DAFTAR_ULANG: { tarif_dasar: isTK ? 650000 : 750000, potongan_diskon: 0, tagihan_efektif: isTK ? 650000 : 750000, source: 'Tarif Standar' }
    };

    const curMo = getTodayStr().slice(0, 7);
    const myAtt = state.data.attendance.filter(a => a.student_id === student.student_id);
    const decAtt = myAtt.filter(a => String(a.tanggal).startsWith(curMo) && !isHoliday(a.tanggal, student.jenjang, state.data.settings));
    const hadir = decAtt.filter(a => a.status_hadir === 'Hadir').length;
    const sakit = decAtt.filter(a => a.status_hadir === 'Sakit').length;
    const izin = decAtt.filter(a => a.status_hadir === 'Izin').length;
    const alpa = decAtt.filter(a => a.status_hadir === 'Alpa').length;
    const attPct = decAtt.length ? Math.round((hadir / decAtt.length) * 100) : 0;

    const myPay = state.data.payments.filter(p => p.student_id === student.student_id);
    const sppDec = myPay.find(p => p.jenis === 'SPP' && p.periode === '2026-12');
    const sppPaidMonths = new Set(myPay.filter(p => p.jenis === 'SPP' && p.status === 'Lunas').map(p => p.periode));
    const dspPaid = myPay.filter(p => p.jenis === 'DSP' && VALID_STATUS.includes(p.status)).reduce((s, p) => s + Number(p.nominal_bayar || 0), 0);
    const dspSisa = Math.max(0, eff.DSP.tagihan_efektif - dspPaid);
    const duPaid = myPay.filter(p => p.jenis === 'DAFTAR_ULANG' && VALID_STATUS.includes(p.status)).reduce((s, p) => s + Number(p.nominal_bayar || 0), 0);
    const duSisa = Math.max(0, eff.DAFTAR_ULANG.tagihan_efektif - duPaid);
    const totalPaid = myPay.filter(p => VALID_STATUS.includes(p.status)).reduce((s, p) => s + Number(p.nominal_bayar || 0), 0);
    const pendingCount = myPay.filter(p => p.status === 'Menunggu Verifikasi').length;

    const myCat = isTK ? state.data.cateringTx.filter(c => c.student_id === student.student_id) : [];
    const catVerified = myCat.filter(c => c.status === 'Terverifikasi');
    const catBalance = catVerified.reduce((s, c) => s + Number(c.nominal || 0), 0);
    const catTopup = catVerified.filter(c => c.tipe === 'TOPUP').reduce((s, c) => s + Number(c.nominal || 0), 0);
    const catUsedOnly = Math.abs(catVerified.filter(c => c.tipe === 'POTONG_HARIAN').reduce((s, c) => s + Number(c.nominal || 0), 0));

    return { isTK, eff, myAtt, decAtt, hadir, sakit, izin, alpa, attPct, myPay, sppDec, sppPaidMonths, dspPaid, dspSisa, duPaid, duSisa, totalPaid, pendingCount, myCat, catBalance, catTopup, catUsedOnly };
  }

  // ==================== 1. BERANDA (READ-ONLY REKAP) ====================
  function renderBeranda(student, state) {
    const m = getStudentMetrics(student, state);
    const recentAtt = [...m.decAtt].sort((a, b) => b.tanggal.localeCompare(a.tanggal)).slice(0, 6);
    const rate = Number(state.data.settings.catering_rate || 10000);

    return `
      <div class="space-y-5 animate-fade-in">
        <div class="card p-5 sm:p-6 bg-gradient-to-r from-brand-900 via-brand-800 to-brand-600 text-white border-0 overflow-hidden relative">
          <div class="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div class="flex items-center gap-4">
              ${avatar(student.nama_lengkap, student.foto_url, 'lg', 'teal')}
              <div>
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-white/15 text-blue-100">NISN: ${esc(student.nisn)}</span>
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${m.isTK ? 'bg-teal-400/25 text-teal-100' : 'bg-indigo-300/25 text-indigo-100'}">${esc(student.kelas)}</span>
                </div>
                <h2 class="text-xl sm:text-2xl font-extrabold mt-1">${esc(student.nama_lengkap)}</h2>
                <p class="text-xs sm:text-sm text-blue-100/90 mt-0.5">Wali: ${esc(student.nama_ibu_wali)} • Wali Kelas: ${esc(student.wali_kelas || '-')}</p>
              </div>
            </div>
            <div class="flex flex-wrap gap-2">
              <button onclick="App.navigate('pembayaran-spp')" class="px-3.5 py-2 rounded-xl bg-white text-brand-900 text-xs font-bold hover:bg-blue-50 transition flex items-center gap-1.5 shadow-sm">
                <i data-lucide="wallet" class="w-4 h-4"></i> Bayar SPP
              </button>
              ${m.isTK ? `
              <button onclick="App.navigate('catering')" class="px-3.5 py-2 rounded-xl bg-white/15 text-white border border-white/25 text-xs font-bold hover:bg-white/25 transition flex items-center gap-1.5">
                <i data-lucide="utensils" class="w-4 h-4"></i> Catering TK
              </button>` : ''}
            </div>
          </div>
          <div class="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-white/5 pointer-events-none"></div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          ${kpiCard({
            title: 'Kehadiran Bulan Ini',
            value: `${m.attPct}%`,
            sub: `${m.hadir} Hadir • ${m.sakit} Sakit • ${m.izin} Izin`,
            icon: 'calendar-check-2',
            tone: 'teal',
            onClick: "App.navigate('presensi')"
          })}
          ${kpiCard({
            title: 'Status SPP Des 2026',
            value: m.sppDec ? m.sppDec.status : 'Belum Bayar',
            sub: `Tarif Efektif: ${formatRp(m.eff.SPP.tagihan_efektif)}/bln`,
            icon: 'receipt',
            tone: m.sppDec && m.sppDec.status === 'Lunas' ? 'teal' : 'amber',
            onClick: "App.navigate('pembayaran-spp')"
          })}
          ${kpiCard({
            title: 'Sisa DSP & Daftar Ulang',
            value: formatRp(m.dspSisa + m.duSisa),
            sub: `DSP: ${formatRp(m.dspSisa)} • DU: ${formatRp(m.duSisa)}`,
            icon: 'landmark',
            tone: 'navy',
            onClick: "App.navigate('pembayaran-dsp')"
          })}
          ${m.isTK ? kpiCard({
            title: 'Saldo Catering TK',
            value: formatRp(m.catBalance),
            sub: m.catBalance < 0 ? 'Saldo minus! Mohon segera top-up' : `Tipe: ${student.catering_tipe} • ${formatRp(rate)}/hadir`,
            icon: m.catBalance < 0 ? 'alert-triangle' : 'utensils',
            tone: m.catBalance < 0 ? 'red' : 'teal',
            alert: m.catBalance < 0,
            onClick: "App.navigate('catering')"
          }) : kpiCard({
            title: 'Total Terbayar TA 2026/2027',
            value: formatRp(m.totalPaid),
            sub: m.pendingCount ? `${m.pendingCount} transaksi menunggu verifikasi` : 'Seluruh pembayaran tercatat rapi',
            icon: 'badge-check',
            tone: 'blue',
            onClick: "App.navigate('riwayat')"
          })}
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div class="card overflow-hidden">
            <div class="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between gap-2">
              <div>
                <h3 class="text-sm font-bold text-slate-900">${m.isTK ? 'Rekap Presensi & Potongan Catering TK' : 'Rekap Presensi Terbaru'}</h3>
                <p class="text-xs text-slate-500 mt-0.5">${m.isTK ? `Otomatis terpotong ${formatRp(rate)} hanya saat Hadir` : 'Desember 2026 • Ringkasan baca saja'}</p>
              </div>
              <button onclick="App.navigate('presensi')" class="text-xs font-semibold text-brand-600 hover:underline whitespace-nowrap">Detail Presensi →</button>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr><th>Tanggal</th><th>Status</th>${m.isTK ? '<th class="text-right">Potongan Catering</th>' : '<th>Keterangan</th>'}</tr>
                </thead>
                <tbody>
                  ${recentAtt.map(a => {
                    const cat = m.myCat.find(c => c.tanggal === a.tanggal && c.tipe === 'POTONG_HARIAN');
                    return `
                      <tr>
                        <td class="font-medium text-slate-800 whitespace-nowrap">${esc(formatDate(a.tanggal, 'day'))}</td>
                        <td>${statusBadge(a.status_hadir)}</td>
                        ${m.isTK
                          ? `<td class="text-right font-semibold ${cat ? 'text-red-600' : 'text-slate-400'}">${cat ? formatRp(cat.nominal) : 'Rp 0'}</td>`
                          : `<td class="text-slate-500 text-xs">${esc(a.keterangan || '-')}</td>`}
                      </tr>`;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="card overflow-hidden flex flex-col">
            <div class="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between gap-2">
              <div>
                <h3 class="text-sm font-bold text-slate-900">Rekap Pembayaran & Status Tagihan</h3>
                <p class="text-xs text-slate-500 mt-0.5">Ringkasan read-only • Gunakan menu Pembayaran untuk upload bukti</p>
              </div>
              <button onclick="App.navigate('riwayat')" class="text-xs font-semibold text-brand-600 hover:underline whitespace-nowrap">Semua Riwayat →</button>
            </div>
            <div class="p-4 sm:p-5 space-y-3 flex-1">
              <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <p class="text-xs font-bold text-slate-800">SPP Bulanan (Desember 2026)</p>
                  <p class="text-[11px] text-slate-500">Tagihan efektif: ${formatRp(m.eff.SPP.tagihan_efektif)} • ${m.eff.SPP.source}</p>
                </div>
                ${statusBadge(m.sppDec ? m.sppDec.status : 'Belum Bayar')}
              </div>
              <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <p class="text-xs font-bold text-slate-800">DSP / Uang Gedung</p>
                  <p class="text-[11px] text-slate-500">Terbayar ${formatRp(m.dspPaid)} dari ${formatRp(m.eff.DSP.tagihan_efektif)}</p>
                </div>
                <span class="text-xs font-bold ${m.dspSisa > 0 ? 'text-amber-700' : 'text-emerald-700'}">${m.dspSisa > 0 ? `Sisa ${formatRp(m.dspSisa)}` : 'Lunas DSP'}</span>
              </div>
              <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <p class="text-xs font-bold text-slate-800">Daftar Ulang (TA 2026/2027)</p>
                  <p class="text-[11px] text-slate-500">Terbayar ${formatRp(m.duPaid)} dari ${formatRp(m.eff.DAFTAR_ULANG.tagihan_efektif)}</p>
                </div>
                <span class="text-xs font-bold ${m.duSisa > 0 ? 'text-indigo-700' : 'text-emerald-700'}">${m.duSisa > 0 ? `Sisa ${formatRp(m.duSisa)}` : 'Lunas'}</span>
              </div>
              ${m.isTK ? `
              <div class="p-3.5 rounded-xl border flex items-center justify-between gap-3 ${m.catBalance < 0 ? 'bg-red-50 border-red-200' : 'bg-teal-50/70 border-teal-200'}">
                <div>
                  <p class="text-xs font-bold ${m.catBalance < 0 ? 'text-red-800' : 'text-teal-900'}">Deposit Catering TK (${student.catering_tipe})</p>
                  <p class="text-[11px] ${m.catBalance < 0 ? 'text-red-600' : 'text-teal-700'}">Terpakai bulan ini: ${formatRp(m.catUsedOnly)}</p>
                </div>
                <span class="text-xs font-extrabold ${m.catBalance < 0 ? 'text-red-700' : 'text-teal-700'}">${formatRp(m.catBalance)}</span>
              </div>` : ''}
            </div>
            <div class="px-4 sm:px-5 py-3 bg-slate-50 border-t border-slate-100 flex flex-wrap gap-2">
              <button onclick="App.navigate('pembayaran-spp')" class="px-3 py-1.5 rounded-lg bg-brand-800 text-white text-xs font-semibold hover:bg-brand-900 transition">Buka Menu Pembayaran</button>
              ${m.isTK ? `<button onclick="App.navigate('catering')" class="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-100 transition">Top-Up Catering</button>` : ''}
              <button onclick="App.navigate('bantuan')" class="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-100 transition">Hubungi Sekolah</button>
            </div>
          </div>
        </div>
      </div>`;
  }

  // ==================== 2. PROFIL & DATA BUKU INDUK SISWA (GAMBAR 1) ====================
  function renderProfil(student, state) {
    const tab = state.ui.profilTab || 'pribadi';
    const isTK = student.jenjang === 'TK';
    const s = state.data.settings;
    const photoSrc = student.foto_url || PORTRAIT_FALLBACK_SVG;

    const fieldRow = (lbl1, val1, lbl2, val2) => `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2 py-2 border-b border-slate-100 last:border-0 text-xs">
        <div class="grid grid-cols-12 gap-2">
          <span class="col-span-5 text-slate-500">${esc(lbl1)}</span>
          <span class="col-span-7 font-semibold text-slate-800">${esc(val1 || '-')}</span>
        </div>
        ${lbl2 ? `
        <div class="grid grid-cols-12 gap-2">
          <span class="col-span-5 text-slate-500">${esc(lbl2)}</span>
          <span class="col-span-7 font-semibold text-slate-800">${esc(val2 || '-')}</span>
        </div>` : '<div></div>'}
      </div>`;

    return `
      <div class="space-y-5 animate-fade-in">
        <!-- Header -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-xl font-extrabold text-slate-900">Profil & Data Buku Induk Siswa</h2>
            <p class="text-xs text-slate-500 mt-0.5">Data resmi siswa yang terdaftar di sistem SIAKAD MANDIRI</p>
          </div>
          <button onclick="Modals.openDataChangeModal('${esc(student.student_id)}')"
            class="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50 transition flex items-center gap-1.5 shadow-sm self-start sm:self-auto">
            <i data-lucide="edit-3" class="w-4 h-4"></i> Ajukan Perubahan Data (Form &amp; WA TU)
          </button>
        </div>

        ${(() => {
          const myReqs = (state.data.dataChangeRequests || []).filter(r => r.student_id === student.student_id);
          if (!myReqs.length) return '';
          return `
          <div class="card p-4 border-blue-200 bg-blue-50/50 space-y-3">
            <h4 class="text-xs font-extrabold text-brand-900 uppercase tracking-wide">Progres Ajuan Perubahan Data Anda (${myReqs.length})</h4>
            <div class="space-y-2.5">
              ${myReqs.map(r => {
                const isDone = r.status === 'Selesai';
                const changeText = (r.changes || []).map(ch => `${ch.label}: ${ch.oldVal || '-'} -> ${ch.newVal}`).join('\n');
                const waMsg = `Assalamu'alaikum Tata Usaha, saya orang tua dari ${student.nama_lengkap} (${student.kelas}) mengajukan perubahan data Buku Induk:\n${changeText || r.catatan}`;
                return `
                <div class="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2.5 text-xs">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="font-bold text-slate-800">Diajukan ${esc(formatDate(r.tanggal_pengajuan, 'short'))}</span>
                    <div class="flex items-center gap-1.5">
                      <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${isDone ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${esc(r.status)}</span>
                      <a href="${waLink(s.wa_tu, waMsg)}" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold hover:bg-emerald-700">Kirim WA TU</a>
                      <button onclick="ParentViews.deleteDataChangeReq('${esc(r.req_id)}')" class="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 text-[10px] font-bold hover:bg-red-100">Hapus Ajuan</button>
                    </div>
                  </div>
                  <div class="flex items-center gap-2 text-[10px] font-bold">
                    <span class="inline-flex items-center gap-1 text-amber-700"><span class="w-4 h-4 rounded-full bg-amber-500 text-white flex items-center justify-center">1</span>Dalam Proses</span>
                    <div class="flex-1 h-1 rounded-full ${isDone ? 'bg-emerald-500' : 'bg-slate-200'}"></div>
                    <span class="inline-flex items-center gap-1 ${isDone ? 'text-emerald-700' : 'text-slate-400'}"><span class="w-4 h-4 rounded-full ${isDone ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-500'} flex items-center justify-center">2</span>Selesai</span>
                  </div>
                  <p class="text-[11px] text-slate-600">${(r.changes || []).map(ch => `<b>${esc(ch.label)}</b>: ${esc(ch.oldVal || '-')} → <span class="text-brand-800 font-semibold">${esc(ch.newVal)}</span>`).join(' • ') || esc(r.catatan || '-')}</p>
                </div>`;
              }).join('')}
            </div>
          </div>`;
        })()}

        <!-- 2-Column Layout matching Gambar 1 -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <!-- Left Identity Card -->
          <div class="card p-5 lg:col-span-4 space-y-4">
            <div class="flex flex-col items-center text-center">
              <div class="w-32 h-32 rounded-2xl overflow-hidden border border-slate-200 bg-sky-50 shadow-inner">
                <img src="${esc(photoSrc)}" alt="${esc(student.nama_lengkap)}" class="w-full h-full object-cover" />
              </div>
              <label class="mt-3 cursor-pointer inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-brand-800 transition">
                <i data-lucide="edit" class="w-3.5 h-3.5"></i> Ubah Foto Profil
                <input type="file" accept="image/*" class="hidden" onchange="Modals.handleProfilePhoto(this, '${esc(student.student_id)}')" />
              </label>
              <p class="text-[10px] text-slate-400 mt-0.5">Maks 300KB, kompresi otomatis</p>

              <h3 class="mt-3 text-lg font-extrabold text-slate-900 uppercase tracking-tight">${esc(student.nama_lengkap)}</h3>
              <p class="text-xs text-slate-500 font-medium mt-0.5">NISN: ${esc(student.nisn)} • NIS: ${esc(student.nis)}</p>
            </div>

            <div class="space-y-2 pt-1">
              <div class="px-3.5 py-2 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                <span class="text-slate-500">Jenjang</span>
                <span class="font-bold text-slate-800">${isTK ? 'TK (Taman Kanak-Kanak)' : 'SD (Sekolah Dasar)'}</span>
              </div>
              <div class="px-3.5 py-2 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                <span class="text-slate-500">Kelas</span>
                <span class="font-bold text-slate-800">${esc(student.kelas)}</span>
              </div>
              <div class="px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50/40 flex items-center justify-between text-xs">
                <span class="text-slate-500">Status Siswa</span>
                <span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-bold text-[11px]">${esc(student.status || 'Aktif')}</span>
              </div>
              ${isTK ? `
              <div class="px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50/40 flex items-center justify-between text-xs gap-2">
                <span class="text-slate-500 shrink-0">Catering TK</span>
                <span class="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-bold text-[10px] truncate">${student.catering_tipe === 'PILIHAN' ? `Pilihan (${esc(student.catering_hari)})` : (student.catering_tipe === 'TIDAK' ? 'Tidak Mengikuti' : 'Wajib (Kamis)')}</span>
              </div>` : ''}
            </div>

            <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div class="flex justify-between gap-2"><span class="text-slate-500">Tanggal Masuk</span><span class="font-bold text-slate-800">${esc(formatDate(student.tanggal_masuk))}</span></div>
              <div class="flex justify-between gap-2"><span class="text-slate-500">Tahun Ajaran</span><span class="font-bold text-slate-800">${esc(student.tahun_ajaran)}</span></div>
              <div class="flex justify-between gap-2"><span class="text-slate-500">Wali Kelas</span><span class="font-bold text-slate-800 text-right">${esc(student.wali_kelas || '-')}</span></div>
              <div class="flex justify-between gap-2"><span class="text-slate-500">Kontak Sekolah</span><span class="font-bold text-slate-800">+${esc(s.wa_tu || '6281234567890')}</span></div>
            </div>
          </div>

          <!-- Right Detail Tabs Card -->
          <div class="card p-5 sm:p-6 lg:col-span-8">
            <div class="flex items-center gap-6 border-b border-slate-200 mb-5 overflow-x-auto">
              <button onclick="App.setUi('profilTab','pribadi')" class="tab-underline ${tab === 'pribadi' ? 'active' : ''}">1. Data Pribadi</button>
              <button onclick="App.setUi('profilTab','ortu')" class="tab-underline ${tab === 'ortu' ? 'active' : ''}">2. Data Orang Tua / Wali</button>
              <button onclick="App.setUi('profilTab','kesehatan')" class="tab-underline ${tab === 'kesehatan' ? 'active' : ''}">3. Riwayat Pendidikan & Kesehatan</button>
            </div>

            ${tab === 'pribadi' ? `
              <div class="space-y-5">
                <div>
                  <h4 class="text-sm font-extrabold text-slate-900 mb-2">Data Pribadi Siswa</h4>
                  ${fieldRow('Nama Lengkap', student.nama_lengkap, 'Nama Panggilan', student.nama_panggilan)}
                  ${fieldRow('Jenis Kelamin', student.jenis_kelamin === 'L' ? 'Laki-laki' : 'Perempuan', 'Tempat, Tanggal Lahir', student.ttl)}
                  ${fieldRow('Agama', student.agama, 'Anak Ke', student.anak_ke)}
                  ${fieldRow('Alamat Rumah', student.alamat, 'Golongan Darah', student.golongan_darah)}
                  ${fieldRow('Status dalam Keluarga', student.status_keluarga, '', '')}
                </div>

                <div>
                  <h4 class="text-sm font-extrabold text-slate-900">Data Orang Tua / Wali</h4>
                  <p class="text-[11px] text-slate-400 mb-2">Data Ayah & Ibu Kandung</p>
                  ${fieldRow('Nama Ayah', student.nama_ayah, 'Pekerjaan Ayah', student.pekerjaan_ayah)}
                  ${fieldRow('Nama Ibu (Wali)', student.nama_ibu_wali, 'Pekerjaan Ibu', student.pekerjaan_ibu || 'Ibu Rumah Tangga')}
                  ${fieldRow('Telepon / WhatsApp', `${student.no_wa} (Terverifikasi)`, 'Alamat Wali', student.alamat_wali || 'Sama dengan alamat siswa')}
                </div>

                <div>
                  <h4 class="text-sm font-extrabold text-slate-900">Informasi Tambahan (Buku Induk)</h4>
                  <p class="text-[11px] text-slate-400 mb-2">Administrasi & Status Pendidikan</p>
                  ${fieldRow('Nomor Akta Kelahiran', student.no_akta_kelahiran, 'Nomor Kartu Keluarga (KK)', student.no_kk)}
                  ${fieldRow('Asal Sekolah Sebelumnya', student.asal_sekolah || '-', 'Catatan Khusus / Alergi', student.catatan_alergi)}
                  <div class="pt-3 flex flex-wrap gap-2 text-xs">
                    ${student.dok_kk_url
                      ? `<button onclick="Modals.openImageModal('${esc(student.dok_kk_url)}','Dokumen Kartu Keluarga (KK)')" class="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold hover:bg-emerald-100">Lihat Dokumen KK</button>`
                      : `<span class="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-400 font-semibold">KK belum diunggah TU</span>`}
                    ${student.dok_akta_url
                      ? `<button onclick="Modals.openImageModal('${esc(student.dok_akta_url)}','Dokumen Akta Kelahiran')" class="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold hover:bg-emerald-100">Lihat Akta Kelahiran</button>`
                      : `<span class="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-400 font-semibold">Akta belum diunggah TU</span>`}
                  </div>
                </div>

                <div class="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 flex items-start gap-2.5 text-xs text-slate-600">
                  <i data-lucide="info" class="w-4 h-4 text-brand-600 shrink-0 mt-0.5"></i>
                  <span>Data di atas merupakan rekaman resmi Buku Induk Siswa. Jika terdapat kesalahan penulisan nama, tanggal lahir, atau alamat, silakan klik tombol <b>"Ajukan Perubahan Data"</b> untuk verifikasi pihak Tata Usaha.</span>
                </div>
              </div>
            ` : tab === 'ortu' ? `
              <div class="space-y-2">
                <h4 class="text-sm font-extrabold text-slate-900 mb-2">Detail Data Orang Tua / Wali</h4>
                ${fieldRow('Nama Ayah', student.nama_ayah, 'Pekerjaan Ayah', student.pekerjaan_ayah)}
                ${fieldRow('Nama Ibu / Wali', student.nama_ibu_wali, 'Pekerjaan Ibu', student.pekerjaan_ibu || 'Ibu Rumah Tangga')}
                ${fieldRow('Telepon / WhatsApp', student.no_wa, 'Alamat Wali', student.alamat_wali)}
                ${fieldRow('Nomor Kartu Keluarga (KK)', student.no_kk, '', '')}
              </div>
            ` : `
              <div class="space-y-2">
                <h4 class="text-sm font-extrabold text-slate-900 mb-2">Riwayat Pendidikan & Kesehatan</h4>
                ${fieldRow('Tanggal Masuk Sekolah', formatDate(student.tanggal_masuk), 'Asal Sekolah Sebelumnya', student.asal_sekolah || '-')}
                ${fieldRow('Nomor Akta Kelahiran', student.no_akta_kelahiran, 'Golongan Darah', student.golongan_darah)}
                ${fieldRow('Catatan Alergi / Kesehatan', student.catatan_alergi, 'Kelengkapan Berkas', student.berkas_lengkap || 'Lengkap')}
                ${isTK ? fieldRow('Kepesertaan Catering TK', student.catering_tipe === 'PILIHAN' ? `Pilihan (${student.catering_hari})` : (student.catering_tipe === 'TIDAK' ? 'Tidak Mengikuti' : 'Wajib (Kamis)'), '', '') : ''}
              </div>
            `}
          </div>
        </div>
      </div>`;
  }

  // ==================== 3. PRESENSI & KEHADIRAN SISWA (GAMBAR 2) ====================
  function renderPresensi(student, state) {
    const m = getStudentMetrics(student, state);
    const curMo = getTodayStr().slice(0, 7);
    const selMonth = state.ui.attMonth || curMo;
    const filter = state.ui.attFilter || 'ALL';
    const rate = Number(state.data.settings.catering_rate || 10000);
    const monthKeys = [...new Set([curMo, '2026-12', '2026-11', ...m.myAtt.map(a => String(a.tanggal).slice(0, 7))])].sort().reverse();

    const monthAtt = m.myAtt.filter(a => String(a.tanggal).startsWith(selMonth) && !isHoliday(a.tanggal, student.jenjang, state.data.settings));
    const mHadir = monthAtt.filter(a => a.status_hadir === 'Hadir').length;
    const mIzin = monthAtt.filter(a => a.status_hadir === 'Izin').length;
    const mSakit = monthAtt.filter(a => a.status_hadir === 'Sakit').length;
    const mAlpa = monthAtt.filter(a => a.status_hadir === 'Alpa').length;
    const mPct = monthAtt.length ? ((mHadir / monthAtt.length) * 100).toFixed(1) : '0.0';

    const filteredLog = monthAtt
      .filter(a => filter === 'ALL' || a.status_hadir === filter)
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));

    const myIzin = state.data.izinRequests.filter(i => i.student_id === student.student_id);

    // Build calendar cells for selected month (termasuk tanggal libur dari Admin)
    const [yrStr, moStr] = selMonth.split('-');
    const yr = Number(yrStr), mo = Number(moStr) - 1;
    const firstDay = new Date(yr, mo, 1).getDay();
    const mondayOffset = (firstDay + 6) % 7;
    const daysInMonth = new Date(yr, mo + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < mondayOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const ds = `${selMonth}-${String(d).padStart(2, '0')}`;
      const dow = new Date(yr, mo, d).getDay();
      const hol = isHoliday(ds, student.jenjang, state.data.settings);
      const evs = getEventsOnDate(ds, student.jenjang, state.data.settings);
      const rec = monthAtt.find(a => a.tanggal === ds);
      const izinReq = myIzin.find(iz => ds >= String(iz.tanggal_mulai || '').slice(0, 10) && ds <= String(iz.tanggal_selesai || iz.tanggal_mulai || '').slice(0, 10));
      cells.push({
        day: d,
        dateStr: ds,
        isWeekend: dow === 0 || dow === 6,
        holiday: hol,
        events: evs,
        izinReq,
        status: hol ? 'Libur' : (rec ? rec.status_hadir : (dow === 0 || dow === 6 ? 'Libur' : (izinReq ? izinReq.tipe : ''))),
        ket: hol ? hol.keterangan : (rec ? rec.keterangan : (izinReq ? `${izinReq.status}: ${izinReq.alasan}` : ''))
      });
    }
    const monthTitle = `${MONTHS_ID[mo]} ${yr}`;

    return `
      <div class="space-y-5 animate-fade-in">
        <!-- Header -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-xl font-extrabold text-slate-900">Presensi & Kehadiran Siswa</h2>
            <p class="text-xs text-slate-500 mt-0.5">Riwayat kehadiran harian dan pengajuan izin/sakit siswa</p>
          </div>
          <button onclick="Modals.openIzinModal('${esc(student.student_id)}')" class="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 text-xs font-bold hover:bg-slate-50 transition flex items-center gap-1.5 shadow-sm self-start sm:self-auto">
            <i data-lucide="calendar-plus" class="w-4 h-4"></i> Ajukan Izin / Sakit
          </button>
        </div>

        <!-- 2-Column Layout matching Gambar 2 -->
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <!-- Left: Calendar + Log Table -->
          <div class="card p-5 xl:col-span-8 space-y-5">
            <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div class="flex items-center gap-2">
                <select onchange="App.setUi('attMonth', this.value)" class="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 bg-white">
                  ${monthKeys.map(mk => {
                    const [y, mNum] = mk.split('-');
                    return `<option value="${mk}" ${selMonth === mk ? 'selected' : ''}>Bulan: ${MONTHS_ID[Number(mNum) - 1]} ${y}</option>`;
                  }).join('')}
                </select>
              </div>
              <div class="flex flex-wrap gap-1.5">
                ${[
                  ['ALL', `Semua Hari (${monthAtt.length})`, 'bg-blue-50 text-brand-800 border-blue-200'],
                  ['Hadir', `Hadir (${mHadir})`, 'bg-emerald-50 text-emerald-700 border-emerald-200'],
                  ['Izin', `Izin (${mIzin})`, 'bg-amber-50 text-amber-700 border-amber-200'],
                  ['Sakit', `Sakit (${mSakit})`, 'bg-orange-50 text-orange-700 border-orange-200'],
                  ['Alpa', `Alpa (${mAlpa})`, 'bg-red-50 text-red-700 border-red-200']
                ].map(([k, lbl, activeCls]) => `
                  <button onclick="App.setUi('attFilter','${k}')" class="px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${filter === k ? activeCls + ' ring-2 ring-offset-1 ring-brand-600/20' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}">${lbl}</button>
                `).join('')}
              </div>
            </div>

            <div>
              <h3 class="text-sm font-extrabold text-slate-900 mb-1">Kalender Presensi ${esc(monthTitle)}</h3>
              <p class="text-[11px] text-slate-500 mb-3">Klik tanggal pada kalender untuk langsung mengajukan <b>Izin / Sakit</b> pada tanggal tersebut.</p>
              <div class="border border-slate-200 rounded-xl overflow-hidden">
                <div class="grid grid-cols-7 bg-slate-50 border-b border-slate-200 text-center text-[11px] font-bold text-slate-600 py-2">
                  <div>Senin</div><div>Selasa</div><div>Rabu</div><div>Kamis</div><div>Jumat</div><div class="text-red-500">Sabtu</div><div class="text-red-500">Minggu</div>
                </div>
                <div class="grid grid-cols-7 bg-slate-200 gap-px">
                  ${cells.map(c => {
                    if (!c) return `<div class="bg-slate-50/70 min-h-[72px]"></div>`;
                    if (c.holiday) {
                      return `<div class="bg-red-50/80 min-h-[72px] p-2 flex flex-col justify-between">
                        <div class="flex items-center justify-between">
                          <span class="text-xs font-extrabold text-red-700">${c.day}</span>
                          <span class="px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[9px] font-bold">Libur</span>
                        </div>
                        <p class="text-[9px] font-semibold text-red-700 leading-tight truncate" title="${esc(c.ket)}">${esc(c.ket || 'Hari Libur')}</p>
                      </div>`;
                    }
                    if (c.isWeekend || c.status === 'Libur') {
                      return `<div class="bg-red-50/35 min-h-[72px] p-2 flex flex-col justify-between">
                        <span class="text-xs font-bold text-red-400">${c.day}</span>
                        <span class="text-[10px] text-red-400 font-medium">Libur</span>
                      </div>`;
                    }
                    const clickAttr = `onclick="Modals.openIzinModal('${esc(student.student_id)}', '${c.dateStr}')" title="Klik untuk ajukan Izin/Sakit ${c.dateStr}"`;
                    const evTag = c.events && c.events.length ? `<span class="block text-[9px] font-bold text-brand-700 bg-blue-100/80 px-1 rounded truncate mt-0.5" title="${esc(c.events[0].nama)}">★ ${esc(c.events[0].nama)}</span>` : '';
                    const izBadge = c.izinReq ? `<span class="px-1 py-0.5 rounded bg-amber-200/80 text-amber-900 text-[8px] font-bold">Ajuan ${esc(c.izinReq.tipe)}</span>` : '';
                    const styleMap = {
                      Hadir: { bg: 'bg-emerald-50/70', badge: 'bg-emerald-600 text-white', icon: 'check', txt: 'text-emerald-700' },
                      Izin: { bg: 'bg-amber-50/90', badge: 'bg-amber-500 text-white', icon: 'alert-circle', txt: 'text-amber-800' },
                      Sakit: { bg: 'bg-orange-50/90', badge: 'bg-orange-500 text-white', icon: 'x', txt: 'text-orange-800' },
                      Alpa: { bg: 'bg-red-50', badge: 'bg-red-600 text-white', icon: 'x', txt: 'text-red-700' }
                    }[c.status];
                    if (!styleMap) {
                      return `<button type="button" ${clickAttr} class="bg-white hover:bg-blue-50/70 transition min-h-[72px] p-2 text-left flex flex-col justify-between">
                        <div class="flex items-center justify-between w-full"><span class="text-xs font-bold text-slate-700">${c.day}</span>${izBadge}</div>
                        <div>${evTag}</div>
                      </button>`;
                    }
                    return `
                      <button type="button" ${clickAttr} class="${styleMap.bg} hover:ring-2 hover:ring-inset hover:ring-brand-500/40 transition min-h-[72px] p-2 flex flex-col justify-between text-left w-full">
                        <div class="flex items-center justify-between w-full">
                          <span class="text-xs font-extrabold text-slate-800">${c.day}</span>
                          <span class="w-4 h-4 rounded-full ${styleMap.badge} flex items-center justify-center"><i data-lucide="${styleMap.icon}" class="w-2.5 h-2.5"></i></span>
                        </div>
                        <div class="leading-tight mt-1 w-full">
                          <p class="text-[11px] font-bold ${styleMap.txt}">${esc(c.status)}${c.izinReq && c.izinReq.status !== 'Disetujui' ? ' (Ajuan)' : ''}</p>
                          ${izBadge && c.status === 'Hadir' ? izBadge : ''}
                          ${(c.status === 'Izin' || c.status === 'Sakit') && c.ket ? `<p class="text-[9px] text-slate-500 truncate">${esc(c.ket)}</p>` : ''}
                          ${evTag}
                        </div>
                      </button>`;
                  }).join('')}
                </div>
              </div>
            </div>

            <!-- Log Riwayat Kehadiran Terbaru -->
            <div>
              <h3 class="text-sm font-extrabold text-slate-900 mb-2.5">Log Riwayat Kehadiran Terbaru</h3>
              <div class="border border-slate-200 rounded-xl overflow-hidden">
                <div class="table-wrap">
                  <table class="data-table">
                    <thead>
                      <tr><th>Tanggal</th><th>Hari</th><th>Status Presensi</th><th>Keterangan</th><th>Catatan Guru / Wali Kelas</th></tr>
                    </thead>
                    <tbody>
                      ${filteredLog.slice(0, 12).map(a => {
                        const dParts = a.tanggal.split('-');
                        const dtObj = new Date(Number(dParts[0]), Number(dParts[1]) - 1, Number(dParts[2]));
                        const dayFull = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][dtObj.getDay()];
                        return `
                          <tr>
                            <td class="text-xs font-semibold text-slate-800 whitespace-nowrap">${esc(formatDate(a.tanggal, 'short'))}</td>
                            <td class="text-xs text-slate-600">${dayFull}</td>
                            <td>${statusBadge(a.status_hadir)}</td>
                            <td class="text-xs text-slate-700">${esc(a.keterangan || 'Masuk jam 07:45')}</td>
                            <td class="text-xs text-slate-500">${a.status_hadir === 'Hadir' ? 'Tepat Waktu' : `Diizinkan ${esc(a.dicatat_oleh || 'Wali Kelas')}`}</td>
                          </tr>`;
                      }).join('') || `<tr><td colspan="5">${emptyState('Tidak ada catatan presensi', '', 'calendar')}</td></tr>`}
                    </tbody>
                  </table>
                </div>
              </div>
              <p class="text-[11px] text-slate-400 mt-2">Menampilkan data kehadiran ${esc(monthTitle)}. Data tersinkronisasi dengan Google Sheets.</p>
            </div>
          </div>

          <!-- Right Summary & Izin Requests -->
          <div class="xl:col-span-4 space-y-5">
            <div class="card p-5 space-y-4">
              <h3 class="text-sm font-extrabold text-slate-900">Ringkasan Kehadiran (${esc(monthTitle)})</h3>
              <div class="flex items-center gap-4">
                <div class="w-24 h-24 rounded-full flex items-center justify-center shrink-0"
                  style="background: conic-gradient(#0D9488 ${(mHadir / (monthAtt.length || 1)) * 360}deg, #F59E0B ${(mHadir / (monthAtt.length || 1)) * 360}deg ${((mHadir + mIzin) / (monthAtt.length || 1)) * 360}deg, #EA580C ${((mHadir + mIzin) / (monthAtt.length || 1)) * 360}deg ${((mHadir + mIzin + mSakit) / (monthAtt.length || 1)) * 360}deg, #E2E8F0 0deg);">
                  <div class="w-[70px] h-[70px] bg-white rounded-full flex flex-col items-center justify-center text-center leading-tight">
                    <span class="text-base font-extrabold text-slate-900">${mPct}%</span>
                    <span class="text-[9px] text-slate-500">Kehadiran</span>
                  </div>
                </div>
                <div class="space-y-1.5 text-xs flex-1">
                  <div class="flex items-center justify-between"><span class="flex items-center gap-1.5 text-slate-600"><span class="w-2 h-2 rounded-full bg-teal-600"></span>Hadir</span><b>${mHadir} Hari</b></div>
                  <div class="flex items-center justify-between"><span class="flex items-center gap-1.5 text-slate-600"><span class="w-2 h-2 rounded-full bg-amber-500"></span>Izin</span><b>${mIzin} Hari</b></div>
                  <div class="flex items-center justify-between"><span class="flex items-center gap-1.5 text-slate-600"><span class="w-2 h-2 rounded-full bg-orange-600"></span>Sakit</span><b>${mSakit} Hari</b></div>
                  <div class="flex items-center justify-between"><span class="flex items-center gap-1.5 text-slate-600"><span class="w-2 h-2 rounded-full bg-red-600"></span>Alpa</span><b>${mAlpa} Hari</b></div>
                </div>
              </div>
              <p class="text-[11px] text-slate-500 -mt-1">${mHadir} dari ${monthAtt.length} Hari Efektif (di luar tanggal libur)</p>

              ${m.isTK ? `
              <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <p class="font-bold text-slate-800">Hubungan Catering TK</p>
                <p class="text-slate-600">Potongan bulan ini: <b>${formatRp(m.catUsedOnly)}</b> (${Math.round(m.catUsedOnly / rate)} hari catering hadir)</p>
                <p class="text-slate-500">Hari Sakit / Izin / Libur = <b>Rp 0 (Tidak Potong)</b></p>
              </div>` : ''}
            </div>

            <div class="card p-5 space-y-3">
              <h3 class="text-sm font-extrabold text-slate-900">Status Pengajuan Izin / Sakit Terakhir</h3>
              ${myIzin.length ? `
                <div class="space-y-2.5">
                  ${myIzin.slice(0, 2).map(iz => `
                    <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1 text-xs">
                      <div class="flex justify-between gap-2"><span class="text-slate-400">Tanggal Pengajuan</span><span class="font-bold text-slate-800">${esc(formatDate(iz.tanggal_pengajuan))}</span></div>
                      <div class="flex justify-between gap-2"><span class="text-slate-400">Alasan</span><span class="font-medium text-slate-700 text-right">${esc(iz.alasan)}</span></div>
                      <div class="flex justify-between items-center gap-2"><span class="text-slate-400">Status</span><span>${statusBadge(iz.status)}</span></div>
                      ${iz.lampiran_url ? `<div class="flex justify-between gap-2"><span class="text-slate-400">Lampiran</span><button onclick="Modals.openImageModal('${esc(iz.lampiran_url)}','Lampiran Surat Izin')" class="text-brand-600 font-semibold hover:underline truncate max-w-[160px]">${esc(iz.lampiran_nama || 'surat_lampiran.jpg')}</button></div>` : ''}
                    </div>`).join('')}
                </div>
                <button onclick="Modals.openIzinArchiveModal('${esc(student.student_id)}')" class="w-full py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition">Lihat Semua Arsip Pengajuan →</button>
              ` : emptyState('Belum ada pengajuan izin', 'Klik Ajukan Izin / Sakit di kanan atas bila berhalangan hadir.', 'file-text')}
            </div>
          </div>
        </div>
      </div>`;
  }

  // ==================== 4A. PEMBAYARAN: SPP BULANAN (GAMBAR 3) ====================
  function renderSpp(student, state) {
    const m = getStudentMetrics(student, state);
    const banks = state.data.settings.bank_accounts || [];
    const dueDay = state.data.settings.spp_due_day || 10;
    const unpaidFirst = SPP_MONTHS.find(mo => !m.myPay.some(p => p.jenis === 'SPP' && p.periode === mo.key && ['Lunas', 'Menunggu Verifikasi'].includes(p.status)));
    const sppHistory = m.myPay.filter(p => p.jenis === 'SPP').sort((a, b) => (b.periode || '').localeCompare(a.periode || ''));
    const paidMonthsCount = m.sppPaidMonths.size;
    const latestPaidLabel = sppHistory.find(p => p.status === 'Lunas')?.periode;
    const latestPaidMo = SPP_MONTHS.find(mo => mo.key === latestPaidLabel);

    return `
      <div class="space-y-5 animate-fade-in">
        <!-- Header matching Gambar 3 -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div class="flex items-center gap-2.5 flex-wrap">
              <h2 class="text-xl font-extrabold text-slate-900">SPP Bulanan (Iuran Rutin)</h2>
              <span class="px-3 py-0.5 rounded-full bg-slate-200/80 text-slate-700 text-xs font-semibold">${esc(student.nama_lengkap)} • ${esc(student.kelas)} • Jenjang ${esc(student.jenjang)}</span>
            </div>
            <p class="text-xs text-slate-500 mt-1">Status pembayaran iuran SPP bulanan untuk Tahun Ajaran ${esc(state.data.settings.academic_year)}</p>
          </div>
          <button onclick="Modals.openPaymentModal('SPP', '${esc(student.student_id)}', '${unpaidFirst ? unpaidFirst.key : '2027-01'}')"
            class="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 text-xs font-bold hover:bg-slate-50 transition flex items-center gap-1.5 shadow-sm self-start sm:self-auto">
            <i data-lucide="plus" class="w-4 h-4"></i> Bayar SPP / Upload Bukti
          </button>
        </div>

        <!-- 3 Clean KPI Cards -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="card p-5">
            <p class="text-xs font-semibold text-slate-600 flex items-center gap-1">Tarif SPP Bulanan <span class="text-slate-400">→</span></p>
            <p class="text-2xl font-extrabold text-slate-900 mt-2">${formatRp(m.eff.SPP.tagihan_efektif)} <span class="text-sm font-bold text-slate-500">/ Bulan</span></p>
            <p class="text-xs text-slate-500 mt-1">${m.eff.SPP.potongan_diskon > 0 ? `Hemat ${formatRp(m.eff.SPP.potongan_diskon)} (${esc(m.eff.SPP.source)})` : `Ketentuan TA ${esc(state.data.settings.academic_year)} (Tetap)`}</p>
          </div>
          <div class="card p-5">
            <div class="flex items-center justify-between">
              <p class="text-xs font-semibold text-slate-600 flex items-center gap-1">Status Pembayaran <span class="text-slate-400">→</span></p>
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">${paidMonthsCount > 0 ? 'Lancar' : 'Menunggu'}</span>
            </div>
            <p class="text-xl font-extrabold text-slate-900 mt-2">${latestPaidMo ? `Lunas s/d ${latestPaidMo.label}` : 'Belum Ada Setoran'}</p>
            <p class="text-xs text-slate-500 mt-1">${paidMonthsCount} Bulan Terbayar • Sisa ${12 - paidMonthsCount} Bulan</p>
          </div>
          <div class="card p-5">
            <div class="flex items-center justify-between">
              <p class="text-xs font-semibold text-slate-600 flex items-center gap-1">Tagihan Berikutnya <span class="text-slate-400">→</span></p>
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">${unpaidFirst ? 'Mendatang' : 'Lunas'}</span>
            </div>
            <p class="text-xl font-extrabold text-slate-900 mt-2">${unpaidFirst ? unpaidFirst.label : 'Semua Bulan Lunas'}</p>
            <p class="text-xs text-slate-500 mt-1">${unpaidFirst ? `${formatRp(m.eff.SPP.tagihan_efektif)} • Jatuh Tempo ${dueDay} ${unpaidFirst.short} ${unpaidFirst.key.slice(0, 4)}` : 'Terima kasih atas pembayarannya'}</p>
          </div>
        </div>

        <!-- 6x2 Matrix Grid matching Gambar 3 -->
        <div class="card p-5">
          <h3 class="text-sm font-extrabold text-slate-900 mb-3.5">Matriks Pembayaran SPP • Tahun Ajaran ${esc(state.data.settings.academic_year)}</h3>
          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            ${SPP_MONTHS.map(mo => {
              const tx = m.myPay.find(p => p.jenis === 'SPP' && p.periode === mo.key);
              const st = tx ? tx.status : 'Belum Bayar';
              const isNextDue = unpaidFirst && unpaidFirst.key === mo.key;
              const boxCls = st === 'Lunas'
                ? 'bg-emerald-50/70 border-emerald-200'
                : (st === 'Menunggu Verifikasi'
                  ? 'bg-amber-50/70 border-amber-200'
                  : (isNextDue ? 'bg-red-50/25 border-red-300' : 'bg-slate-50/80 border-slate-200'));
              return `
                <div class="rounded-xl border p-3.5 flex flex-col justify-between min-h-[112px] ${boxCls}">
                  <div>
                    <div class="flex items-start justify-between gap-1">
                      <span class="text-xs font-bold text-slate-900">${mo.label}</span>
                      ${st === 'Lunas'
                        ? `<span class="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold flex items-center gap-0.5 shrink-0">✓ Lunas</span>`
                        : (st === 'Menunggu Verifikasi'
                          ? `<span class="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[10px] font-bold shrink-0">Pending</span>`
                          : `<span class="px-1.5 py-0.5 rounded-full bg-red-50 text-red-600 text-[10px] font-semibold shrink-0">Belum Bayar</span>`)}
                    </div>
                    <p class="text-xs font-semibold text-slate-800 mt-1.5">${formatRp(m.eff.SPP.tagihan_efektif)}</p>
                    <p class="text-[11px] text-slate-500 mt-0.5">${st === 'Lunas' ? `Terbayar ${formatDate(tx.tanggal_verifikasi || tx.tanggal_upload, 'short').slice(0, 6)}` : (isNextDue ? `Jatuh Tempo ${dueDay} ${mo.short}` : (st === 'Menunggu Verifikasi' ? 'Verifikasi TU' : 'Mendatang'))}</p>
                  </div>
                  ${isNextDue ? `<button onclick="Modals.openPaymentModal('SPP', '${esc(student.student_id)}', '${mo.key}')" class="mt-2.5 w-full py-1.5 rounded-lg bg-white border border-slate-300 text-slate-800 text-[11px] font-bold hover:bg-brand-800 hover:text-white hover:border-brand-800 transition shadow-sm">Bayar Sekarang</button>` : ''}
                </div>`;
            }).join('')}
          </div>
        </div>

        <!-- Verified SPP History Table -->
        <div class="card overflow-hidden">
          <div class="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
            <h3 class="text-sm font-extrabold text-slate-900">Riwayat Pembayaran SPP Terverifikasi</h3>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr><th>Periode Bulan</th><th>Tanggal Bayar</th><th>Jumlah Dibayar</th><th>Metode Pembayaran</th><th>Nomor Transaksi</th><th>Status</th><th>Kwitansi</th></tr>
              </thead>
              <tbody>
                ${sppHistory.length ? sppHistory.map(p => {
                  const moObj = SPP_MONTHS.find(x => x.key === p.periode);
                  return `<tr>
                    <td class="font-semibold text-slate-800">${esc(moObj ? moObj.label : p.periode)}</td>
                    <td class="text-xs text-slate-600 whitespace-nowrap">${esc(formatDate(p.tanggal_verifikasi || p.tanggal_upload, 'short'))}</td>
                    <td class="font-bold text-slate-900">${formatRp(p.nominal_bayar)}</td>
                    <td class="text-xs text-slate-600">Transfer Bank ${esc(p.metode_bank)}</td>
                    <td class="font-mono text-xs text-slate-600">${esc(p.no_kwitansi || p.tx_id)}</td>
                    <td>${statusBadge(p.status)}</td>
                    <td>
                      <button onclick="Modals.openReceiptModal('${esc(p.tx_id)}')" class="inline-flex items-center gap-1 text-xs font-bold text-brand-800 hover:underline">
                        <i data-lucide="download" class="w-3.5 h-3.5"></i> Unduh Kwitansi
                      </button>
                    </td>
                  </tr>`;
                }).join('') : `<tr><td colspan="7">${emptyState('Belum ada riwayat SPP', '', 'receipt')}</td></tr>`}
              </tbody>
            </table>
          </div>
          <div class="px-5 py-3 bg-slate-50 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
            <span>Total SPP Terbayar: <b>${formatRp(paidMonthsCount * m.eff.SPP.tagihan_efektif)}</b> (${paidMonthsCount} dari 12 Bulan) • Sinkronisasi otomatis dengan Google Sheets</span>
          </div>
        </div>

        <!-- Compact Bank Transfer Accounts -->
        <div class="card p-4 sm:p-5">
          <p class="text-xs font-bold text-slate-700 mb-3 flex items-center gap-1.5"><i data-lucide="building-2" class="w-4 h-4 text-brand-800"></i> Rekening Transfer Resmi Yayasan (Klik Salin)</p>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            ${banks.map(b => `
              <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                <div>
                  <p class="text-[11px] font-bold text-brand-800 uppercase">${esc(b.bank)}</p>
                  <p class="text-xs font-mono font-extrabold text-slate-900">${esc(b.number)}</p>
                  <p class="text-[10px] text-slate-500">a.n. ${esc(b.holder)}</p>
                </div>
                <button onclick="Utils.copyText('${esc(b.number)}', 'Rekening ${esc(b.bank)}')" class="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-brand-800 transition" title="Salin">
                  <i data-lucide="copy" class="w-3.5 h-3.5"></i>
                </button>
              </div>`).join('')}
          </div>
        </div>
      </div>`;
  }

  // ==================== 4B & 4C. DSP & DAFTAR ULANG (PROGRES TUNGGAL FLEKSIBEL) ====================
  function renderInstallmentPage(jenis, student, state) {
    const m = getStudentMetrics(student, state);
    const isDsp = jenis === 'DSP';
    const title = isDsp ? 'DSP / Uang Gedung (Uang Pangkal)' : 'Daftar Ulang Tahunan';
    const subtitle = isDsp
      ? `Status pembayaran Dana Sumbangan Pendidikan (DSP) Tahun Ajaran ${state.data.settings.academic_year}`
      : `Status pembayaran & kelengkapan berkas Daftar Ulang Tahun Ajaran ${state.data.settings.academic_year}`;

    const total = isDsp ? m.eff.DSP.tagihan_efektif : m.eff.DAFTAR_ULANG.tagihan_efektif;
    const paid = isDsp ? m.dspPaid : m.duPaid;
    const sisa = isDsp ? m.dspSisa : m.duSisa;
    const pct = total > 0 ? Math.min(100, ((paid / total) * 100)).toFixed(1) : '100.0';
    const history = m.myPay
      .filter(p => p.jenis === jenis)
      .sort((a, b) => String(a.tanggal_verifikasi || a.tanggal_upload || '').localeCompare(String(b.tanggal_verifikasi || b.tanggal_upload || '')));
    const pendingTotal = history.filter(h => h.status === 'Menunggu Verifikasi').reduce((acc, h) => acc + Number(h.nominal_bayar || 0), 0);

    return `
      <div class="space-y-5 animate-fade-in">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div class="flex items-center gap-2.5 flex-wrap">
              <h2 class="text-xl font-extrabold text-slate-900">${title}</h2>
              <span class="px-3 py-0.5 rounded-full bg-slate-200/80 text-slate-700 text-xs font-semibold">${esc(student.nama_lengkap)} • ${esc(student.kelas)} • Jenjang ${esc(student.jenjang)}</span>
            </div>
            <p class="text-xs text-slate-500 mt-1">${esc(subtitle)}</p>
          </div>
          <button onclick="Modals.openPaymentModal('${jenis}', '${esc(student.student_id)}', 'TA ${esc(state.data.settings.academic_year)}')"
            class="px-4 py-2 rounded-xl bg-brand-800 text-white text-xs font-bold hover:bg-brand-900 transition flex items-center gap-1.5 shadow-sm self-start sm:self-auto" ${sisa <= 0 ? 'disabled style="opacity:.5;cursor:not-allowed"' : ''}>
            <i data-lucide="plus" class="w-4 h-4"></i> Bayar ${isDsp ? 'DSP' : 'Daftar Ulang'} / Upload Bukti
          </button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="card p-5">
            <p class="text-xs font-semibold text-slate-600">Total Kewajiban ${isDsp ? 'DSP' : 'Daftar Ulang'}</p>
            <p class="text-2xl font-extrabold text-slate-900 mt-2">${formatRp(total)}</p>
            <p class="text-xs text-slate-500 mt-1">${esc(isDsp ? m.eff.DSP.source : m.eff.DAFTAR_ULANG.source)} • Jenjang ${esc(student.jenjang)}</p>
          </div>
          <div class="card p-5">
            <div class="flex items-center justify-between">
              <p class="text-xs font-semibold text-slate-600">Total Uang Masuk</p>
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">${paid > 0 ? `${Math.round(Number(pct))}%` : '0%'}</span>
            </div>
            <p class="text-2xl font-extrabold text-emerald-700 mt-2">${formatRp(paid)}</p>
            <p class="text-xs text-slate-500 mt-1">${history.filter(h => VALID_STATUS.includes(h.status)).length} pembayaran terverifikasi${pendingTotal > 0 ? ` • Pending ${formatRp(pendingTotal)}` : ''}</p>
          </div>
          <div class="card p-5">
            <div class="flex items-center justify-between">
              <p class="text-xs font-semibold text-slate-600">Sisa Tagihan</p>
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${sisa <= 0 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'} border">
                ${sisa <= 0 ? 'Lunas' : 'Belum Lunas'}
              </span>
            </div>
            <p class="text-2xl font-extrabold text-slate-900 mt-2">${formatRp(sisa)}</p>
            <p class="text-xs text-slate-500 mt-1">${sisa <= 0 ? 'Seluruh kewajiban telah lunas' : 'Dapat dibayar lunas atau sebagian sesuai kemampuan'}</p>
          </div>
        </div>

        <!-- Progres Pembayaran Tunggal -->
        <div class="card p-5 space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="text-sm font-extrabold text-slate-900">Progres Pelunasan ${isDsp ? 'DSP' : 'Daftar Ulang'}</h3>
            <span class="text-sm font-extrabold ${sisa <= 0 ? 'text-emerald-700' : 'text-brand-800'}">${pct}% Terbayar</span>
          </div>
          <div class="h-4 rounded-full bg-slate-100 overflow-hidden border border-slate-200">
            <div class="h-full rounded-full transition-all duration-500 ${sisa <= 0 ? 'bg-emerald-600' : 'bg-teal-600'}" style="width:${pct}%"></div>
          </div>
          <div class="flex flex-wrap justify-between gap-2 text-xs text-slate-600">
            <span>Sudah Masuk: <b class="text-emerald-700">${formatRp(paid)}</b></span>
            <span>Sisa: <b class="text-amber-700">${formatRp(sisa)}</b></span>
            <span>Total Kewajiban: <b class="text-slate-900">${formatRp(total)}</b></span>
          </div>
        </div>

        <!-- Riwayat Pembayaran Masuk (Otomatis menyesuaikan jika bayar sebagian/dicicil) -->
        <div class="card overflow-hidden">
          <div class="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
            <h3 class="text-sm font-extrabold text-slate-900">Riwayat Pembayaran ${isDsp ? 'DSP' : 'Daftar Ulang'} (${history.length} Transaksi)</h3>
            ${!isDsp ? statusBadge(student.berkas_lengkap || 'Lengkap') : ''}
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr><th>Pembayaran</th><th>Tanggal Bayar</th><th>Nominal Masuk</th><th>Metode</th><th>No. Kwitansi / TX</th><th>Status</th><th>Kwitansi</th></tr>
              </thead>
              <tbody>
                ${history.length ? history.map((tx, idx) => `
                  <tr>
                    <td class="font-semibold text-slate-800 text-xs">${esc(tx.tahap || (history.length > 1 ? `Pembayaran Ke-${idx + 1}` : 'Pembayaran'))}</td>
                    <td class="text-xs text-slate-600 whitespace-nowrap">${esc(formatDate(tx.tanggal_verifikasi || tx.tanggal_upload, 'short'))}</td>
                    <td class="font-bold text-slate-900">${formatRp(tx.nominal_bayar)}</td>
                    <td class="text-xs text-slate-600">${esc(tx.metode_bank)}</td>
                    <td class="font-mono text-xs text-slate-600">${esc(tx.no_kwitansi || tx.tx_id)}</td>
                    <td>${statusBadge(tx.status)}</td>
                    <td>
                      <button onclick="Modals.openReceiptModal('${esc(tx.tx_id)}')" class="inline-flex items-center gap-1 text-xs font-bold text-brand-800 hover:underline">
                        <i data-lucide="download" class="w-3.5 h-3.5"></i> Kwitansi
                      </button>
                    </td>
                  </tr>`).join('') : `<tr><td colspan="7">${emptyState('Belum ada pembayaran masuk', 'Klik tombol Bayar di kanan atas untuk mengunggah bukti pembayaran (bisa lunas maupun dicicil).', 'wallet')}</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;
  }

  // ==================== 5. CATERING TK (KHUSUS TK — PILIHAN ORANG TUA + KALENDER + KUOTA ADMIN) ====================
  function computeCateringPlan(tipe, daysArr, weeks, rate, settings) {
    const activeDays = tipe === 'WAJIB'
      ? ['Kam']
      : (tipe === 'FULL' ? ['Sen', 'Sel', 'Rab', 'Kam', 'Jum'] : (tipe === 'PILIHAN' ? daysArr : []));
    if (!activeDays.length) return { scheduledDates: [], count: 0, totalCost: 0 };

    const totalCalDays = weeks * 7;
    const baseParts = getTodayStr().split('-').map(Number);
    const start = new Date(baseParts[0], baseParts[1] - 1, baseParts[2] + 1);
    const scheduledDates = [];
    for (let i = 0; i < totalCalDays; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (isHoliday(ds, 'TK', settings)) continue;
      const dShort = getDayShort(ds);
      if (activeDays.includes(dShort)) scheduledDates.push(ds);
    }
    return { scheduledDates, count: scheduledDates.length, totalCost: scheduledDates.length * rate };
  }

  function renderCatering(student, state) {
    if (student.jenjang !== 'TK') {
      return `<div class="card p-8">${emptyState('Menu Catering Khusus Jenjang TK', 'Layanan Catering TK tidak tersedia untuk siswa jenjang SD.', 'utensils-crossed')}</div>`;
    }
    const m = getStudentMetrics(student, state);
    const rate = Number(state.data.settings.catering_rate || 10000);
    const isDeficit = m.catBalance < 0;
    const usedPct = m.catTopup > 0 ? Math.min(100, Math.round((m.catUsedOnly / m.catTopup) * 100)) : 100;
    const log = [...m.myCat].sort((a, b) => b.tanggal.localeCompare(a.tanggal));
    const posterUrl = state.data.settings.catering_poster_url || window.MockSeed.DEFAULT_POSTER_SVG;
    const posterMonth = state.data.settings.catering_poster_month || 'Desember 2026';

    const curTipe = state.ui.catDraftTipe || student.catering_tipe || 'WAJIB';
    const submittedDates = new Set([
      ...(Array.isArray(student.catering_selected_dates) ? student.catering_selected_dates : []),
      ...m.myCat.filter(c => c.tipe === 'POTONG_HARIAN').map(c => String(c.tanggal).slice(0, 10))
    ]);
    const draftDates = new Set(Array.isArray(state.ui.catDraftDates) ? state.ui.catDraftDates : []);

    // Kalender bulan catering
    const curMo = getTodayStr().slice(0, 7);
    const catMonth = state.ui.catCalMonth || curMo;
    const [cyStr, cmStr] = catMonth.split('-');
    const cy = Number(cyStr), cm = Number(cmStr) - 1;
    const cFirstDay = new Date(cy, cm, 1).getDay();
    const cOffset = (cFirstDay + 6) % 7;
    const cDaysInMonth = new Date(cy, cm + 1, 0).getDate();
    const cMonthTitle = `${MONTHS_ID[cm]} ${cy}`;
    const cMonthKeys = [...new Set([curMo, '2026-12', '2027-01', '2027-02', '2026-11'])].sort().reverse();
    const effMonthDays = countEffectiveWorkDays(catMonth, 'TK', state.data.settings);

    const calCells = [];
    let monthCateringCount = 0;
    let draftCustomCount = 0;
    for (let i = 0; i < cOffset; i++) calCells.push(null);
    for (let d = 1; d <= cDaysInMonth; d++) {
      const ds = `${catMonth}-${String(d).padStart(2, '0')}`;
      const dow = new Date(cy, cm, d).getDay();
      const isThursday = dow === 4;
      const isWeekend = dow === 0 || dow === 6;
      const hol = isHoliday(ds, 'TK', state.data.settings);
      const evs = getEventsOnDate(ds, 'TK', state.data.settings);
      const isAlreadySubmitted = submittedDates.has(ds);
      const isDraftSelected = draftDates.has(ds);
      const isCatDay = !isWeekend && !hol && (
        curTipe === 'FULL'
          ? true
          : (curTipe === 'WAJIB'
            ? isThursday
            : (curTipe === 'PILIHAN' ? (isThursday || isAlreadySubmitted || isDraftSelected) : false))
      );
      if (isCatDay) monthCateringCount++;
      if (curTipe === 'PILIHAN' && !isWeekend && !hol && !isAlreadySubmitted && (isDraftSelected || isThursday)) draftCustomCount++;
      calCells.push({ day: d, ds, isWeekend, isThursday, hol, evs, isAlreadySubmitted, isDraftSelected, isCatDay });
    }

    const tipeLabel = (t) => t === 'FULL' ? 'Catering Full' : (t === 'PILIHAN' ? 'Custom (Pilih di Kalender)' : (t === 'TIDAK' ? 'Tidak Ikut' : 'Catering Wajib'));
    const depositCount = curTipe === 'PILIHAN' ? monthCateringCount : monthCateringCount;
    const totalCalCost = depositCount * rate;
    const mustDeposit = Math.max(0, totalCalCost - m.catBalance);
    const isModified = (curTipe !== (student.catering_tipe || 'WAJIB')) || draftDates.size > 0;

    return `
      <div class="space-y-5 animate-fade-in">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div class="flex items-center gap-2">
              <h2 class="text-xl font-extrabold text-slate-900">Catering Sehat Khusus TK</h2>
              <span class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200">KHUSUS TK</span>
            </div>
            <p class="text-xs text-slate-500 mt-0.5">Pilihan: <b>Wajib (Kamis)</b>, <b>Full (Sen–Jum)</b>, <b>Custom</b>, atau <b>Tidak Ikut</b> • ${formatRp(rate)}/hari hadir</p>
          </div>
          <button onclick="Modals.openCateringTopupModal('${esc(student.student_id)}', ${mustDeposit > 0 ? mustDeposit : 100000})"
            class="px-4 py-2.5 rounded-xl ${isDeficit ? 'bg-red-600 hover:bg-red-700' : 'bg-teal-600 hover:bg-teal-700'} text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm self-start sm:self-auto">
            <i data-lucide="plus-circle" class="w-4 h-4"></i> Top-Up Saldo Deposit
          </button>
        </div>

        ${isDeficit ? `
          <div class="p-4 rounded-xl bg-red-50 border border-red-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-red-800">
            <div class="flex items-start gap-3">
              <i data-lucide="alert-triangle" class="w-5 h-5 text-red-600 shrink-0 mt-0.5"></i>
              <div>
                <p class="text-sm font-extrabold">Perhatian: Saldo Catering Defisit (${formatRp(m.catBalance)})</p>
                <p class="text-xs text-red-700 mt-0.5">Pemakaian bulan ini telah melebihi deposit masuk (${formatRp(m.catUsedOnly)} vs ${formatRp(m.catTopup)}). Mohon segera lakukan top-up minimal <b>${formatRp(Math.abs(m.catBalance))}</b>.</p>
              </div>
            </div>
            <button onclick="Modals.openCateringTopupModal('${esc(student.student_id)}', ${Math.max(Math.abs(m.catBalance), mustDeposit)})" class="px-3.5 py-2 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700 whitespace-nowrap">Top-Up Sekarang</button>
          </div>` : ''}

        <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
          ${kpiCard({ title: 'Kepesertaan Aktif', value: tipeLabel(student.catering_tipe || 'WAJIB'), sub: student.catering_tipe === 'PILIHAN' ? `Kamis Wajib + Custom` : (student.catering_tipe === 'FULL' ? 'Senin – Jumat' : (student.catering_tipe === 'TIDAK' ? 'Nonaktif' : 'Setiap Hari Kamis')), icon: 'utensils', tone: 'teal' })}
          ${kpiCard({ title: 'Hari Catering Aktif', value: `${monthCateringCount} Hari`, sub: `Hari efektif bln ini: ${effMonthDays} hari`, icon: 'calendar-check', tone: 'navy' })}
          ${kpiCard({ title: 'Pemakaian Bulan Ini', value: formatRp(m.catUsedOnly), sub: `${Math.round(m.catUsedOnly / rate)} hari hadir × ${formatRp(rate)}`, icon: 'calculator', tone: 'blue' })}
          ${kpiCard({ title: 'Sisa Deposit Catering', value: formatRp(m.catBalance), sub: isDeficit ? 'Saldo Minus / Perlu Top-Up' : `Total Top-Up: ${formatRp(m.catTopup)}`, icon: isDeficit ? 'alert-octagon' : 'wallet', tone: isDeficit ? 'red' : 'teal', alert: isDeficit })}
        </div>

        <!-- Pengaturan Kepesertaan oleh Orang Tua & Total dari Kalender -->
        <div class="card p-5 border-teal-200 bg-gradient-to-br from-teal-50/40 via-white to-white space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-extrabold text-slate-900">Atur Kepesertaan Catering TK</h3>
              <p class="text-xs text-slate-500">Total yang harus dideposit otomatis dihitung dari <b>hari aktif di Kalender Catering</b> bulan ${esc(cMonthTitle)}.</p>
            </div>
            ${isModified ? `<span class="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">Pilihan belum disimpan</span>` : ''}
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div class="lg:col-span-7 space-y-3">
              <p class="text-[11px] font-bold text-slate-600 uppercase">Pilih Tipe Kepesertaan</p>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button type="button" onclick="ParentViews.setCatTipe('WAJIB')" class="p-3 rounded-xl border text-left transition ${curTipe === 'WAJIB' ? 'bg-teal-600 text-white border-teal-600 shadow-sm' : 'bg-white border-slate-200 hover:border-teal-400'}">
                  <p class="text-xs font-extrabold">Wajib</p>
                  <p class="text-[10px] mt-0.5 ${curTipe === 'WAJIB' ? 'text-teal-100' : 'text-slate-500'}">Kamis saja</p>
                </button>
                <button type="button" onclick="ParentViews.setCatTipe('FULL')" class="p-3 rounded-xl border text-left transition ${curTipe === 'FULL' ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' : 'bg-white border-slate-200 hover:border-emerald-400'}">
                  <p class="text-xs font-extrabold">Full</p>
                  <p class="text-[10px] mt-0.5 ${curTipe === 'FULL' ? 'text-emerald-100' : 'text-slate-500'}">Senin – Jumat</p>
                </button>
                <button type="button" onclick="ParentViews.setCatTipe('PILIHAN')" class="p-3 rounded-xl border text-left transition ${curTipe === 'PILIHAN' ? 'bg-brand-800 text-white border-brand-800 shadow-sm' : 'bg-white border-slate-200 hover:border-brand-600'}">
                  <p class="text-xs font-extrabold">Custom</p>
                  <p class="text-[10px] mt-0.5 ${curTipe === 'PILIHAN' ? 'text-blue-100' : 'text-slate-500'}">Pilih di kalender</p>
                </button>
                <button type="button" onclick="ParentViews.setCatTipe('TIDAK')" class="p-3 rounded-xl border text-left transition ${curTipe === 'TIDAK' ? 'bg-slate-800 text-white border-slate-800 shadow-sm' : 'bg-white border-slate-200 hover:border-slate-400'}">
                  <p class="text-xs font-extrabold">Tidak Ikut</p>
                  <p class="text-[10px] mt-0.5 ${curTipe === 'TIDAK' ? 'text-slate-300' : 'text-slate-500'}">Bawa bekal</p>
                </button>
              </div>
              ${curTipe === 'PILIHAN' ? `
                <div class="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-brand-900">
                  <b>Mode Custom Aktif:</b> Silakan <b>klik langsung tanggal di Kalender Jadwal Catering</b> di bawah. Hari <b>Kamis</b> otomatis menyala &amp; tidak bisa dimatikan. Tanggal yang sudah pernah diajukan sebelumnya akan terkunci (tidak bisa dipilih dua kali).
                </div>` : ''}
            </div>

            <!-- Box Total Tagihan / Deposit (Otomatis dari Kalender Aktif) -->
            <div class="lg:col-span-5 p-4 rounded-2xl bg-slate-900 text-white space-y-3">
              <div class="flex items-center justify-between text-xs text-slate-300">
                <span>Total dari Kalender (${esc(cMonthTitle)})</span>
                <span class="px-2 py-0.5 rounded bg-white/10 font-bold text-teal-300">${depositCount} Hari Aktif</span>
              </div>
              <div class="text-xs space-y-1.5 border-y border-white/10 py-3">
                <div class="flex justify-between"><span class="text-slate-400">Tipe Kepesertaan</span><b>${tipeLabel(curTipe)}</b></div>
                <div class="flex justify-between"><span class="text-slate-400">Total Biaya (${depositCount} × ${formatRp(rate)})</span><b>${formatRp(totalCalCost)}</b></div>
                <div class="flex justify-between"><span class="text-slate-400">Saldo Deposit Saat Ini</span><b class="${m.catBalance < 0 ? 'text-red-400' : 'text-emerald-400'}">${formatRp(m.catBalance)}</b></div>
              </div>
              <div class="flex items-center justify-between">
                <div>
                  <p class="text-[11px] text-slate-300">Total Harus Di-Deposit</p>
                  <p class="text-2xl font-extrabold text-teal-300">${formatRp(mustDeposit)}</p>
                </div>
              </div>
              <div class="flex flex-col sm:flex-row gap-2 pt-1">
                <button type="button" onclick="ParentViews.saveCateringPref('${esc(student.student_id)}')" class="flex-1 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition">Simpan Pilihan</button>
                <button type="button" onclick="ParentViews.saveAndTopupCatering('${esc(student.student_id)}', ${mustDeposit > 0 ? mustDeposit : Math.max(totalCalCost, rate)})" class="flex-1 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-extrabold transition">Simpan &amp; Deposit</button>
              </div>
            </div>
          </div>
        </div>

        <!-- Kalender Catering TK Bulanan (Interaktif di Mode Custom) -->
        <div class="card p-5 space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 class="text-sm font-extrabold text-slate-900">Kalender Jadwal Catering — ${esc(cMonthTitle)}</h3>
              <p class="text-xs text-slate-500">${curTipe === 'PILIHAN' ? 'Klik tanggal untuk memilih/membatalkan catering. Kamis &amp; tanggal yang sudah diajukan terkunci otomatis.' : `Tanggal bertanda Catering mengikuti pilihan aktif (${monthCateringCount} hari dari ${effMonthDays} hari efektif).`}</p>
            </div>
            <select onchange="App.setUi('catCalMonth', this.value)" class="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold bg-white text-slate-800 self-start sm:self-auto">
              ${cMonthKeys.map(mk => {
                const [yy, mm] = mk.split('-');
                return `<option value="${mk}" ${catMonth === mk ? 'selected' : ''}>${MONTHS_ID[Number(mm) - 1]} ${yy}</option>`;
              }).join('')}
            </select>
          </div>

          <div class="border border-slate-200 rounded-xl overflow-hidden">
            <div class="grid grid-cols-7 bg-slate-50 border-b border-slate-200 text-center text-[11px] font-bold text-slate-600 py-2">
              <div>Senin</div><div>Selasa</div><div>Rabu</div><div>Kamis</div><div>Jumat</div><div class="text-red-500">Sabtu</div><div class="text-red-500">Minggu</div>
            </div>
            <div class="grid grid-cols-7 bg-slate-200 gap-px">
              ${calCells.map(c => {
                if (!c) return `<div class="bg-slate-50/70 min-h-[68px]"></div>`;
                if (c.hol) {
                  return `<div class="bg-red-50/80 min-h-[68px] p-2 flex flex-col justify-between">
                    <div class="flex items-center justify-between"><span class="text-xs font-extrabold text-red-700">${c.day}</span><span class="px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[9px] font-bold">Libur</span></div>
                    <p class="text-[9px] font-semibold text-red-700 truncate" title="${esc(c.hol.keterangan)}">${esc(c.hol.keterangan)}</p>
                  </div>`;
                }
                if (c.isWeekend) {
                  return `<div class="bg-red-50/35 min-h-[68px] p-2 flex flex-col justify-between">
                    <span class="text-xs font-bold text-red-400">${c.day}</span>
                    <span class="text-[10px] text-red-400 font-medium">Libur</span>
                  </div>`;
                }
                const evTag = c.evs && c.evs.length ? `<span class="block text-[8px] font-bold text-brand-700 truncate" title="${esc(c.evs[0].nama)}">★ ${esc(c.evs[0].nama)}</span>` : '';
                if (curTipe === 'PILIHAN') {
                  if (c.isThursday) {
                    return `<div class="bg-teal-100/90 min-h-[68px] p-2 flex flex-col justify-between cursor-not-allowed" title="Kamis wajib otomatis aktif">
                      <div class="flex items-center justify-between"><span class="text-xs font-extrabold text-teal-900">${c.day}</span><span class="px-1 py-0.5 rounded bg-teal-700 text-white text-[8px] font-bold">Wajib</span></div>
                      <span class="text-[9px] font-bold text-teal-800">Kamis (Terkunci)</span>
                    </div>`;
                  }
                  if (c.isAlreadySubmitted) {
                    return `<div class="bg-slate-100 min-h-[68px] p-2 flex flex-col justify-between cursor-not-allowed opacity-80" title="Sudah diajukan sebelumnya">
                      <div class="flex items-center justify-between"><span class="text-xs font-bold text-slate-500">${c.day}</span><span class="px-1 py-0.5 rounded bg-slate-300 text-slate-700 text-[8px] font-bold">Terkunci</span></div>
                      <span class="text-[9px] font-semibold text-slate-500">Sudah Diajukan</span>
                    </div>`;
                  }
                  return `<button type="button" onclick="ParentViews.toggleCatDate('${c.ds}')" class="${c.isDraftSelected ? 'bg-teal-50 ring-2 ring-inset ring-teal-500' : 'bg-white hover:bg-teal-50/40'} transition min-h-[68px] p-2 flex flex-col justify-between text-left w-full">
                    <div class="flex items-center justify-between w-full">
                      <span class="text-xs font-extrabold ${c.isDraftSelected ? 'text-teal-900' : 'text-slate-700'}">${c.day}</span>
                      ${c.isDraftSelected ? `<span class="w-4 h-4 rounded-full bg-teal-600 text-white flex items-center justify-center"><i data-lucide="check" class="w-2.5 h-2.5"></i></span>` : `<span class="w-4 h-4 rounded-full border border-slate-300"></span>`}
                    </div>
                    <div><span class="text-[9px] font-bold ${c.isDraftSelected ? 'text-teal-700' : 'text-slate-400'}">${c.isDraftSelected ? 'Dipilih' : 'Klik pilih'}</span>${evTag}</div>
                  </button>`;
                }
                if (c.isCatDay) {
                  return `<div class="bg-teal-50/90 min-h-[68px] p-2 flex flex-col justify-between">
                    <div class="flex items-center justify-between"><span class="text-xs font-extrabold text-teal-900">${c.day}</span><span class="w-4 h-4 rounded-full bg-teal-600 text-white flex items-center justify-center"><i data-lucide="utensils" class="w-2.5 h-2.5"></i></span></div>
                    <div><span class="text-[10px] font-bold text-teal-700">Catering</span>${evTag}</div>
                  </div>`;
                }
                return `<div class="bg-white min-h-[68px] p-2 flex flex-col justify-between"><span class="text-xs font-semibold text-slate-500">${c.day}</span>${evTag}</div>`;
              }).join('')}
            </div>
          </div>

          <div class="flex flex-wrap gap-4 text-[11px] text-slate-600">
            <span class="inline-flex items-center gap-1.5"><span class="w-3 h-3 rounded bg-teal-100 border border-teal-400"></span> Hari Catering (${monthCateringCount} hari)</span>
            <span class="inline-flex items-center gap-1.5"><span class="w-3 h-3 rounded bg-slate-200 border border-slate-400"></span> Sudah Diajukan / Terkunci</span>
            <span class="inline-flex items-center gap-1.5"><span class="w-3 h-3 rounded bg-red-100 border border-red-300"></span> Tanggal Merah / Hari Libur</span>
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div class="lg:col-span-2 space-y-5">
            <div class="card p-5 ${isDeficit ? 'deficit-card' : ''}">
              <div class="flex items-center justify-between mb-2">
                <h3 class="text-sm font-bold ${isDeficit ? 'text-red-800' : 'text-slate-900'}">Pemakaian vs Deposit Bulan Ini</h3>
                <span class="text-sm font-extrabold ${isDeficit ? 'text-red-700' : 'text-teal-700'}">${isDeficit ? 'OVER-BUDGET' : `${usedPct}% Terpakai`}</span>
              </div>
              <div class="h-3.5 bg-slate-200/80 rounded-full overflow-hidden">
                <div class="h-full rounded-full transition-all duration-500 ${isDeficit ? 'bg-red-600' : 'bg-teal-600'}" style="width:${usedPct}%"></div>
              </div>
              <div class="flex justify-between text-xs mt-2 ${isDeficit ? 'text-red-700 font-semibold' : 'text-slate-500'}">
                <span>Deposit Masuk: ${formatRp(m.catTopup)}</span>
                <span>Terpakai: ${formatRp(m.catUsedOnly)}</span>
              </div>
            </div>

            <div class="card overflow-hidden">
              <div class="p-4 border-b border-slate-100"><h3 class="text-sm font-bold text-slate-900">Mutasi Deposit & Potongan Harian Catering TK</h3></div>
              <div class="table-wrap">
                <table class="data-table">
                  <thead><tr><th>Tanggal</th><th>Jenis</th><th>Keterangan</th><th class="text-right">Nominal</th><th class="text-right">Saldo Akhir</th><th>Status</th></tr></thead>
                  <tbody>
                    ${log.map(c => `
                      <tr>
                        <td class="text-xs whitespace-nowrap">${esc(formatDate(c.tanggal, 'short'))}</td>
                        <td><span class="text-[11px] font-bold px-2 py-0.5 rounded-md ${c.tipe === 'TOPUP' ? 'bg-teal-50 text-teal-700' : (c.tipe === 'KOREKSI' ? 'bg-blue-50 text-blue-700' : 'bg-red-50 text-red-700')}">${esc(c.tipe)}</span></td>
                        <td class="text-xs text-slate-600">${esc(c.catatan || '-')}</td>
                        <td class="text-right font-bold ${c.nominal >= 0 ? 'text-emerald-700' : 'text-red-600'}">${formatRp(c.nominal, true)}</td>
                        <td class="text-right text-xs font-semibold ${Number(c.saldo_akhir) < 0 ? 'text-red-600' : 'text-slate-700'}">${c.saldo_akhir !== '' ? formatRp(c.saldo_akhir) : '-'}</td>
                        <td>${statusBadge(c.status)}</td>
                      </tr>`).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div class="card p-4 sm:p-5 flex flex-col gap-3 h-fit">
            <div class="flex items-center justify-between">
              <div>
                <h3 class="text-sm font-bold text-slate-900">Poster Menu Catering</h3>
                <p class="text-[11px] text-slate-500">Periode ${esc(posterMonth)}</p>
              </div>
              <span class="px-2 py-0.5 rounded bg-teal-50 text-teal-700 text-[10px] font-bold">MENU TK</span>
            </div>
            <button onclick="Modals.openImageModal('${esc(posterUrl)}', 'Poster Menu Catering TK — ${esc(posterMonth)}')" class="group relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50 block">
              <img src="${esc(posterUrl)}" alt="Poster Menu Catering TK" class="w-full h-auto object-cover group-hover:scale-[1.02] transition duration-200" />
              <div class="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-slate-900/75 to-transparent text-white text-[11px] font-semibold opacity-95 flex items-center justify-center gap-1">
                <i data-lucide="maximize-2" class="w-3.5 h-3.5"></i> Lihat Poster Penuh
              </div>
            </button>
            <a href="${esc(posterUrl)}" download="menu-catering-tk.svg" class="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold text-center transition flex items-center justify-center gap-1.5">
              <i data-lucide="download" class="w-4 h-4"></i> Unduh Menu Bulan Ini
            </a>
          </div>
        </div>
      </div>`;
  }

  function setCatTipe(tipe) {
    App.setUi('catDraftTipe', tipe, true);
    if (tipe !== 'PILIHAN') App.setUi('catDraftDates', [], true);
    App.navigate(App.state.route);
  }

  function toggleCatDate(dateStr) {
    const cur = new Set(Array.isArray(App.state.ui.catDraftDates) ? App.state.ui.catDraftDates : []);
    if (cur.has(dateStr)) cur.delete(dateStr);
    else cur.add(dateStr);
    App.setUi('catDraftDates', [...cur].sort());
  }

  async function deleteDataChangeReq(reqId) {
    if (!confirm('Hapus ajuan perubahan data ini?')) return;
    try {
      await API.deleteDataChangeRequest(reqId, App.state.session);
      await App.sync(true);
      Utils.toast('Ajuan perubahan data dihapus.', 'info');
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  async function saveCateringPref(studentId, silent = false) {
    const st = App.state.data.students.find(x => x.student_id === studentId);
    const tipe = App.state.ui.catDraftTipe || (st ? st.catering_tipe : 'WAJIB') || 'WAJIB';
    const selectedDates = Array.isArray(App.state.ui.catDraftDates) ? App.state.ui.catDraftDates : [];
    const hari = tipe === 'WAJIB'
      ? 'Kam'
      : (tipe === 'FULL' ? 'Sen,Sel,Rab,Kam,Jum' : (tipe === 'TIDAK' ? '' : 'Kam'));
    try {
      await API.saveCateringPreference({
        student_id: studentId,
        catering_tipe: tipe,
        catering_hari: hari,
        catering_selected_dates: tipe === 'PILIHAN' ? selectedDates : []
      }, App.state.session);
      App.setUi('catDraftDates', [], true);
      await App.sync(true);
      if (!silent) Utils.toast('Pilihan Catering TK berhasil disimpan!', 'success');
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  async function saveAndTopupCatering(studentId, amount) {
    await saveCateringPref(studentId, true);
    Modals.openCateringTopupModal(studentId, amount);
  }

  // ==================== 6. RIWAYAT & KWITANSI ====================
  function renderRiwayat(student, state) {
    const m = getStudentMetrics(student, state);
    const filterKomp = state.ui.riwayatKomp || 'ALL';
    const allTx = [
      ...m.myPay.map(p => ({ ...p, _source: 'PAY' })),
      ...m.myCat.filter(c => c.tipe === 'TOPUP').map(c => ({ ...c, jenis: 'CATERING_TK', nominal_bayar: c.nominal, tanggal_upload: c.tanggal, _source: 'CAT' }))
    ].sort((a, b) => (b.tanggal_upload || '').localeCompare(a.tanggal_upload || ''));

    const filtered = allTx.filter(t => filterKomp === 'ALL' || t.jenis === filterKomp);
    const selectedId = state.ui.selectedReceiptId || (filtered.find(t => t.no_kwitansi) || filtered[0] || {}).tx_id;
    const selectedTx = allTx.find(t => t.tx_id === selectedId);
    const verifiedCount = allTx.filter(t => VALID_STATUS.includes(t.status)).length;

    return `
      <div class="space-y-5 animate-fade-in">
        <div>
          <h2 class="text-xl font-extrabold text-slate-900">Riwayat Pembayaran & Kwitansi Resmi</h2>
          <p class="text-xs text-slate-500">Pilih transaksi untuk melihat pratinjau kwitansi digital & cetak PDF.</p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          ${kpiCard({ title: 'Total Dana Terverifikasi', value: formatRp(m.totalPaid + (m.isTK ? m.catTopup : 0)), sub: `Tahun Ajaran ${state.data.settings.academic_year}`, icon: 'badge-check', tone: 'teal' })}
          ${kpiCard({ title: 'Transaksi Terverifikasi', value: `${verifiedCount}`, sub: 'Kwitansi digital resmi tersedia', icon: 'file-check-2', tone: 'blue' })}
          ${kpiCard({ title: 'Menunggu Verifikasi TU', value: `${allTx.filter(t => t.status === 'Menunggu Verifikasi').length}`, sub: 'Estimasi verifikasi 1×24 jam kerja', icon: 'clock', tone: 'amber' })}
        </div>

        <div class="flex flex-wrap gap-2">
          ${[
            ['ALL', 'Semua Komponen'],
            ['SPP', 'SPP Bulanan'],
            ['DSP', 'DSP / Uang Gedung'],
            ['DAFTAR_ULANG', 'Daftar Ulang'],
            ...(m.isTK ? [['CATERING_TK', 'Catering TK']] : [])
          ].map(([k, lbl]) => `
            <button onclick="App.setUi('riwayatKomp','${k}')" class="px-3 py-1.5 rounded-full text-xs font-semibold border transition ${filterKomp === k ? 'bg-brand-800 text-white border-brand-800' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}">${lbl}</button>
          `).join('')}
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-5 gap-5">
          <div class="card overflow-hidden xl:col-span-3">
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>No. Kwitansi</th><th>Tanggal</th><th>Komponen</th><th class="text-right">Nominal</th><th>Status</th><th>Aksi</th></tr></thead>
                <tbody>
                  ${filtered.length ? filtered.map(t => `
                    <tr class="cursor-pointer ${selectedTx && selectedTx.tx_id === t.tx_id ? 'bg-blue-50/70' : ''}" onclick="App.setUi('selectedReceiptId','${esc(t.tx_id)}')">
                      <td class="font-mono text-[11px] font-semibold">${esc(t.no_kwitansi || '-')}</td>
                      <td class="text-xs whitespace-nowrap">${esc(formatDate(t.tanggal_upload, 'short'))}</td>
                      <td>${componentBadge(t.jenis)}</td>
                      <td class="text-right font-bold">${formatRp(t.nominal_bayar)}</td>
                      <td>${statusBadge(t.status)}</td>
                      <td>
                        ${t.bukti_url ? `<button onclick="event.stopPropagation(); Modals.openImageModal('${esc(t.bukti_url)}','Bukti Pembayaran')" class="text-xs font-semibold text-slate-600 hover:text-brand-800">Bukti</button>` : '-'}
                      </td>
                    </tr>`).join('') : `<tr><td colspan="6">${emptyState('Tidak ada transaksi', '', 'receipt')}</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>

          <div class="xl:col-span-2 space-y-3">
            ${receiptCard(selectedTx, student, state.data.settings)}
            ${selectedTx ? `
              <div class="flex gap-2">
                <button onclick="Modals.printReceipt('${esc(selectedTx.tx_id)}')" class="flex-1 py-2.5 rounded-xl bg-brand-800 text-white text-xs font-bold hover:bg-brand-900 transition flex items-center justify-center gap-1.5">
                  <i data-lucide="printer" class="w-4 h-4"></i> Cetak / Simpan PDF
                </button>
                <a href="${waLink(student.no_wa, `Kwitansi Resmi ${state.data.settings.school_name}\nNo: ${selectedTx.no_kwitansi || '-'}\nSiswa: ${student.nama_lengkap}\nNominal: ${formatRp(selectedTx.nominal_bayar)}\nStatus: ${selectedTx.status}`)}" target="_blank" rel="noopener"
                  class="flex-1 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition flex items-center justify-center gap-1.5">
                  <i data-lucide="message-circle" class="w-4 h-4"></i> Kirim ke WA
                </a>
              </div>` : ''}
          </div>
        </div>
      </div>`;
  }

  // ==================== 7. BANTUAN & KONTAK SEKOLAH (DINAMIS DARI ADMIN) ====================
  function renderBantuan(student, state) {
    const s = state.data.settings;
    const cfg = s.help_config || {};
    const tuTitle = cfg.tu_title || 'Tata Usaha & Keuangan';
    const tuDesc = cfg.tu_desc || 'Konfirmasi SPP, DSP, Daftar Ulang & Buku Induk';
    const showExtra = Boolean(cfg.extra_enabled && cfg.extra_wa);
    const defaultFaqs = [
      { q: 'Kapan batas waktu pembayaran SPP bulanan?', a: `Jatuh tempo SPP setiap tanggal ${s.spp_due_day || 10} bulan berjalan. Upload bukti transfer dapat dilakukan kapan saja melalui menu Pembayaran → SPP Bulanan.` },
      { q: 'Bagaimana cara kerja verifikasi pembayaran?', a: 'Setelah Anda mengunggah bukti transfer (otomatis dikompresi agar cepat), tim Tata Usaha memverifikasi dalam 1×24 jam kerja dan menerbitkan kwitansi resmi digital (KW-YYYYMMDD-XXX).' },
      { q: 'Bagaimana cara memperbarui data Buku Induk / foto siswa?', a: 'Foto profil dapat diperbarui langsung dari menu Profil Siswa. Untuk perubahan nama, alamat, atau nomor WA wali, gunakan tombol Ajukan Perubahan Data ke Tata Usaha.' }
    ];
    const faqs = (Array.isArray(cfg.faqs) && cfg.faqs.length ? cfg.faqs : defaultFaqs)
      .filter(f => student.jenjang === 'TK' || !String(f.q || '').toLowerCase().includes('catering'));

    return `
      <div class="space-y-5 animate-fade-in">
        <div>
          <h2 class="text-xl font-extrabold text-slate-900">Bantuan & Kontak Sekolah</h2>
          <p class="text-xs text-slate-500">Hubungi kami langsung melalui WhatsApp resmi sekolah.</p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-${showExtra ? '3' : '2'} gap-4">
          <a href="${waLink(s.wa_tu, `Assalamu'alaikum ${tuTitle}, saya wali dari ${student.nama_lengkap} (${student.kelas}).`)}" target="_blank" rel="noopener" class="card card-hover p-5 flex items-start gap-3">
            <div class="w-11 h-11 rounded-xl bg-brand-50 text-brand-800 flex items-center justify-center shrink-0"><i data-lucide="headset" class="w-5 h-5"></i></div>
            <div>
              <p class="text-sm font-bold text-slate-900">${esc(tuTitle)}</p>
              <p class="text-xs text-slate-500 mt-0.5">${esc(tuDesc)}</p>
              <span class="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 mt-2"><i data-lucide="message-circle" class="w-3.5 h-3.5"></i> Chat WhatsApp →</span>
            </div>
          </a>

          <a href="${waLink(student.wa_wali || s.wa_tu, `Assalamu'alaikum ${student.wali_kelas}, saya wali dari ${student.nama_lengkap} (${student.kelas}).`)}" target="_blank" rel="noopener" class="card card-hover p-5 flex items-start gap-3">
            <div class="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0"><i data-lucide="user-check" class="w-5 h-5"></i></div>
            <div>
              <p class="text-sm font-bold text-slate-900">Wali Kelas (${esc(student.kelas)})</p>
              <p class="text-xs text-slate-500 mt-0.5">${esc(student.wali_kelas)} • Presensi & kegiatan kelas</p>
              <span class="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 mt-2"><i data-lucide="message-circle" class="w-3.5 h-3.5"></i> Chat WhatsApp →</span>
            </div>
          </a>

          ${showExtra ? `
          <a href="${waLink(cfg.extra_wa, `Assalamu'alaikum ${cfg.extra_title || 'Admin'}, saya wali dari ${student.nama_lengkap} (${student.kelas}).`)}" target="_blank" rel="noopener" class="card card-hover p-5 flex items-start gap-3">
            <div class="w-11 h-11 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0"><i data-lucide="phone-call" class="w-5 h-5"></i></div>
            <div>
              <p class="text-sm font-bold text-slate-900">${esc(cfg.extra_title || 'Layanan Sekolah')}</p>
              <p class="text-xs text-slate-500 mt-0.5">${esc(cfg.extra_desc || '')}</p>
              <span class="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 mt-2"><i data-lucide="message-circle" class="w-3.5 h-3.5"></i> Chat WhatsApp →</span>
            </div>
          </a>` : ''}
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div class="card p-5 lg:col-span-2 space-y-2">
            <h3 class="text-sm font-bold text-slate-900 mb-3">Pertanyaan yang Sering Diajukan (FAQ)</h3>
            ${faqs.map(f => `
              <details class="group border border-slate-200 rounded-xl overflow-hidden">
                <summary class="px-4 py-3 text-xs font-bold text-slate-800 bg-slate-50 cursor-pointer flex items-center justify-between list-none">
                  <span>${esc(f.q)}</span>
                  <i data-lucide="chevron-down" class="w-4 h-4 text-slate-400 group-open:rotate-180 transition"></i>
                </summary>
                <div class="px-4 py-3 text-xs text-slate-600 leading-relaxed bg-white border-t border-slate-100">${esc(f.a)}</div>
              </details>`).join('')}
          </div>

          <div class="card p-5 h-fit space-y-3">
            <h3 class="text-sm font-bold text-slate-900">Informasi Sekolah</h3>
            <p class="text-xs font-bold text-brand-900">${esc(s.school_name)}</p>
            <p class="text-xs text-slate-600">${esc(s.school_address)}</p>
            <div class="text-xs text-slate-600 space-y-1 pt-2 border-t border-slate-100">
              <p><b>NPSN:</b> ${esc(s.npsn)}</p>
              <p><b>Telepon:</b> ${esc(s.school_phone)}</p>
              <p><b>Jam Layanan TU:</b> ${esc(s.operating_hours || 'Sen–Jum, 07.30–14.30 WIB')}</p>
            </div>
          </div>
        </div>
      </div>`;
  }

  return {
    renderBeranda, renderProfil, renderPresensi, renderSpp, renderInstallmentPage,
    renderCatering, setCatTipe, toggleCatDate, saveCateringPref, saveAndTopupCatering,
    deleteDataChangeReq,
    renderRiwayat, renderBantuan
  };
})();
