/**
 * SIAKAD MANDIRI — Portal Admin / Tata Usaha & Guru Views
 */
window.AdminViews = (function () {
  const { esc, formatRp, formatDate, waLink, getTodayStr, SPP_MONTHS, isHoliday, ID_NATIONAL_HOLIDAYS, countEffectiveWorkDays } = window.Utils;
  const { statusBadge, jenjangBadge, componentBadge, avatar, kpiCard, emptyState } = window.UI;

  const VALID_STATUS = ['Lunas', 'Lunas DSP', 'Cicilan Lunas', 'Terverifikasi', 'Sebagian'];
  const DASH_MONTHS = SPP_MONTHS.slice(0, 6).reverse(); // 2026-12 down to 2026-07

  function computeAdminStats(state) {
    const students = state.data.students || [];
    const active = students.filter(s => s.status === 'Aktif');
    const tk = active.filter(s => s.jenjang === 'TK');
    const sd = active.filter(s => s.jenjang === 'SD');
    const today = getTodayStr();
    const attToday = (state.data.attendance || []).filter(a => a.tanggal === today);
    const hadirToday = attToday.filter(a => a.status_hadir === 'Hadir').length;

    const payments = state.data.payments || [];
    const pendingPay = payments.filter(p => p.status === 'Menunggu Verifikasi');

    // Pemasukan Bulanan (bisa pilih bulan ini atau bulan sebelumnya!) — TANPA Catering TK
    const incMonth = state.ui.dashIncMonth || '2026-12';
    const monthVerified = payments.filter(p => VALID_STATUS.includes(p.status) && String(p.tanggal_verifikasi || p.tanggal_upload || '').startsWith(incMonth));
    const incSpp = monthVerified.filter(p => p.jenis === 'SPP').reduce((s, p) => s + Number(p.nominal_bayar || 0), 0);
    const incDsp = monthVerified.filter(p => p.jenis === 'DSP').reduce((s, p) => s + Number(p.nominal_bayar || 0), 0);
    const incDu = monthVerified.filter(p => p.jenis === 'DAFTAR_ULANG').reduce((s, p) => s + Number(p.nominal_bayar || 0), 0);

    // Hitung total bulan sebelumnya untuk perbandingan cepat
    const curIdx = DASH_MONTHS.findIndex(m => m.key === incMonth);
    const prevMoObj = (curIdx >= 0 && curIdx + 1 < DASH_MONTHS.length) ? DASH_MONTHS[curIdx + 1] : null;
    const prevTotal = prevMoObj
      ? payments.filter(p => VALID_STATUS.includes(p.status) && String(p.tanggal_verifikasi || p.tanggal_upload || '').startsWith(prevMoObj.key)).reduce((s, p) => s + Number(p.nominal_bayar || 0), 0)
      : 0;

    // SPP split TK vs SD untuk bulan terpilih
    const sppPaidIds = new Set(payments.filter(p => p.jenis === 'SPP' && p.periode === incMonth && p.status === 'Lunas').map(p => p.student_id));
    const tkPaid = tk.filter(s => sppPaidIds.has(s.student_id)).length;
    const sdPaid = sd.filter(s => sppPaidIds.has(s.student_id)).length;

    // Catering TK metrics
    const catTx = (state.data.cateringTx || []);
    const catVerified = catTx.filter(c => c.status === 'Terverifikasi');
    const catPending = catTx.filter(c => c.status === 'Menunggu Verifikasi');
    const balMap = {};
    tk.forEach(s => { balMap[s.student_id] = 0; });
    catVerified.forEach(c => {
      if (balMap[c.student_id] !== undefined) balMap[c.student_id] += Number(c.nominal || 0);
    });
    const catBalances = tk.map(s => ({ student: s, balance: balMap[s.student_id] || 0 }));
    const deficitStudents = catBalances.filter(x => x.balance < 0).sort((a, b) => a.balance - b.balance);
    const catTotalSaldo = catBalances.reduce((s, x) => s + x.balance, 0);
    const catTopupMonth = catVerified.filter(c => c.tipe === 'TOPUP' && String(c.tanggal).startsWith(incMonth)).reduce((s, c) => s + Number(c.nominal || 0), 0);
    const catDeductToday = Math.abs(catVerified.filter(c => c.tipe === 'POTONG_HARIAN' && c.tanggal === today).reduce((s, c) => s + Number(c.nominal || 0), 0));
    const tkAttToday = attToday.filter(a => a.jenjang === 'TK');
    const tkHadirToday = tkAttToday.filter(a => a.status_hadir === 'Hadir').length;
    const tkAbsentToday = tkAttToday.filter(a => a.status_hadir !== 'Hadir').map(a => ({
      ...a,
      student: tk.find(s => s.student_id === a.student_id)
    })).filter(x => x.student);

    return {
      students, active, tk, sd, today, attToday, hadirToday,
      payments, pendingPay, incMonth, prevMoObj, prevTotal, incSpp, incDsp, incDu,
      sppPaidIds, tkPaid, sdPaid,
      catTx, catVerified, catPending, catBalances, deficitStudents,
      catTotalSaldo, catTopupMonth, catDeductToday, tkHadirToday, tkAbsentToday
    };
  }

  // ==================== 1. BERANDA (DASHBOARD ADMIN) ====================
  function renderBeranda(state) {
    const st = computeAdminStats(state);
    const attPct = st.attToday.length ? Math.round((st.hadirToday / st.attToday.length) * 100) : 0;
    const tkPct = st.tk.length ? Math.round((st.tkPaid / st.tk.length) * 100) : 0;
    const sdPct = st.sd.length ? Math.round((st.sdPaid / st.sd.length) * 100) : 0;
    const rate = Number(state.data.settings.catering_rate || 10000);
    const totalUmum = st.incSpp + st.incDsp + st.incDu;
    const incMoLabel = (DASH_MONTHS.find(m => m.key === st.incMonth) || { label: st.incMonth }).label;

    return `
      <div class="space-y-5 animate-fade-in">
        <!-- 4 KPI Cards -->
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          ${kpiCard({
            title: 'Total Siswa Aktif',
            value: `${st.active.length}`,
            sub: `${st.tk.length} Siswa TK • ${st.sd.length} Siswa SD`,
            icon: 'users',
            tone: 'navy',
            onClick: "App.navigate('admin-siswa')"
          })}
          ${kpiCard({
            title: 'Kehadiran Hari Ini',
            value: `${attPct}%`,
            sub: `${st.hadirToday} dari ${st.attToday.length} siswa hadir`,
            icon: 'calendar-check-2',
            tone: 'teal',
            onClick: "App.navigate('admin-presensi')"
          })}
          ${kpiCard({
            title: 'Menunggu Verifikasi Bayar',
            value: `${st.pendingPay.length}`,
            sub: `${st.catPending.length} top-up catering menunggu`,
            icon: 'clock',
            tone: 'amber',
            onClick: "App.navigate('admin-verifikasi-spp')"
          })}
          ${kpiCard({
            title: 'Saldo Catering TK Defisit',
            value: `${st.deficitStudents.length} Siswa`,
            sub: st.deficitStudents.length ? 'Perlu pengingat top-up WA' : 'Semua saldo TK aman',
            icon: 'alert-triangle',
            tone: st.deficitStudents.length ? 'red' : 'teal',
            alert: st.deficitStudents.length > 0,
            onClick: "App.navigate('admin-catering')"
          })}
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <!-- LEFT COLUMN (2/3) -->
          <div class="xl:col-span-2 space-y-5">
            <!-- Rekap Pemasukan Bulanan (bisa pilih bulan ini atau bulan sebelumnya — TANPA Catering TK!) -->
            <div class="card p-5">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h3 class="text-sm font-bold text-slate-900">Rekap Pemasukan (${esc(incMoLabel)})</h3>
                  <p class="text-xs text-slate-500">Hanya SPP Bulanan, DSP / Uang Gedung & Daftar Ulang (Catering TK terpisah di panel kanan)</p>
                </div>
                <div class="flex items-center gap-2.5 self-start sm:self-auto">
                  <select onchange="App.setUi('dashIncMonth', this.value)" class="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold bg-white text-slate-700">
                    ${DASH_MONTHS.map(m => `<option value="${m.key}" ${m.key === st.incMonth ? 'selected' : ''}>${m.label}</option>`).join('')}
                  </select>
                  <span class="text-sm font-extrabold text-brand-900 whitespace-nowrap">${formatRp(totalUmum)}</span>
                </div>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div class="p-3.5 rounded-xl bg-blue-50/70 border border-blue-100">
                  <p class="text-[11px] font-bold text-blue-700 uppercase">SPP Bulanan</p>
                  <p class="text-lg font-extrabold text-slate-900 mt-1">${formatRp(st.incSpp)}</p>
                </div>
                <div class="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-100">
                  <p class="text-[11px] font-bold text-indigo-700 uppercase">DSP / Uang Gedung</p>
                  <p class="text-lg font-extrabold text-slate-900 mt-1">${formatRp(st.incDsp)}</p>
                </div>
                <div class="p-3.5 rounded-xl bg-violet-50/70 border border-violet-100">
                  <p class="text-[11px] font-bold text-violet-700 uppercase">Daftar Ulang</p>
                  <p class="text-lg font-extrabold text-slate-900 mt-1">${formatRp(st.incDu)}</p>
                </div>
              </div>
              ${st.prevMoObj ? `
                <div class="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>Perbandingan bulan sebelumnya (${esc(st.prevMoObj.label)}): <b class="text-slate-800">${formatRp(st.prevTotal)}</b></span>
                  <button onclick="App.setUi('dashIncMonth', '${st.prevMoObj.key}')" class="text-brand-600 font-semibold hover:underline">Lihat ${esc(st.prevMoObj.label)} →</button>
                </div>` : ''}
            </div>

            <!-- Rekap Pembayaran SPP Bulan Terpilih (Split TK & SD — Klik untuk Modal Per Kelas) -->
            <div class="card p-5">
              <div class="flex items-center justify-between mb-3">
                <div>
                  <h3 class="text-sm font-bold text-slate-900">Rekap Pembayaran SPP (${esc(incMoLabel)})</h3>
                  <p class="text-xs text-slate-500">Klik kartu jenjang untuk melihat rincian per kelas & daftar siswa belum bayar</p>
                </div>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button onclick="Modals.openSppClassModal('TK')" class="text-left p-4 rounded-xl border border-teal-200 bg-teal-50/50 hover:bg-teal-50 hover:shadow-md transition group">
                  <div class="flex items-center justify-between">
                    <span class="px-2 py-0.5 rounded-md bg-teal-600 text-white text-[11px] font-bold">SPP Jenjang TK</span>
                    <span class="text-sm font-extrabold text-teal-800">${tkPct}% Lunas</span>
                  </div>
                  <div class="h-2.5 bg-teal-100 rounded-full overflow-hidden mt-3">
                    <div class="h-full bg-teal-600 rounded-full" style="width:${tkPct}%"></div>
                  </div>
                  <div class="flex justify-between text-xs mt-2.5 text-slate-700">
                    <span>Sudah Bayar: <b>${st.tkPaid}</b></span>
                    <span>Belum Bayar: <b class="text-red-600">${st.tk.length - st.tkPaid}</b></span>
                  </div>
                  <p class="text-[11px] font-semibold text-teal-700 mt-2 group-hover:underline">Lihat rincian TK-A & TK-B →</p>
                </button>

                <button onclick="Modals.openSppClassModal('SD')" class="text-left p-4 rounded-xl border border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50 hover:shadow-md transition group">
                  <div class="flex items-center justify-between">
                    <span class="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[11px] font-bold">SPP Jenjang SD</span>
                    <span class="text-sm font-extrabold text-indigo-800">${sdPct}% Lunas</span>
                  </div>
                  <div class="h-2.5 bg-indigo-100 rounded-full overflow-hidden mt-3">
                    <div class="h-full bg-indigo-600 rounded-full" style="width:${sdPct}%"></div>
                  </div>
                  <div class="flex justify-between text-xs mt-2.5 text-slate-700">
                    <span>Sudah Bayar: <b>${st.sdPaid}</b></span>
                    <span>Belum Bayar: <b class="text-red-600">${st.sd.length - st.sdPaid}</b></span>
                  </div>
                  <p class="text-[11px] font-semibold text-indigo-700 mt-2 group-hover:underline">Lihat rincian Kelas 1–6 →</p>
                </button>
              </div>
            </div>

            <!-- Antrean Verifikasi Pembayaran Terbaru -->
            <div class="card overflow-hidden">
              <div class="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
                <h3 class="text-sm font-bold text-slate-900">Antrean Verifikasi Pembayaran Terbaru (${st.pendingPay.length})</h3>
                <button onclick="App.navigate('admin-verifikasi-spp')" class="text-xs font-semibold text-brand-600 hover:underline">Lihat Semua →</button>
              </div>
              <div class="table-wrap">
                <table class="data-table">
                  <thead><tr><th>Tanggal</th><th>Siswa</th><th>Komponen</th><th class="text-right">Nominal</th><th>Aksi</th></tr></thead>
                  <tbody>
                    ${st.pendingPay.slice(0, 5).map(p => {
                      const s = st.students.find(x => x.student_id === p.student_id);
                      return `<tr>
                        <td class="text-xs whitespace-nowrap">${esc(formatDate(p.tanggal_upload, 'short'))}</td>
                        <td>
                          <p class="text-xs font-bold text-slate-800">${esc(s ? s.nama_lengkap : p.student_id)}</p>
                          <p class="text-[11px] text-slate-500">${esc(s ? s.kelas : '-')}</p>
                        </td>
                        <td>${componentBadge(p.jenis)}</td>
                        <td class="text-right font-bold text-slate-900">${formatRp(p.nominal_bayar)}</td>
                        <td><button onclick="Modals.openVerifyModal('${esc(p.tx_id)}')" class="px-2.5 py-1 rounded-lg bg-brand-800 text-white text-xs font-semibold hover:bg-brand-900 transition whitespace-nowrap">Lihat & Verifikasi</button></td>
                      </tr>`;
                    }).join('') || `<tr><td colspan="5">${emptyState('Tidak ada antrean pending', 'Seluruh pembayaran sudah diverifikasi.', 'check-circle-2')}</td></tr>`}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <!-- RIGHT COLUMN (1/3): PRESENSI & POTONGAN CATERING TK HARI INI -->
          <div class="space-y-5">
            <div class="card p-5 space-y-4">
              <div class="flex items-center justify-between">
                <div>
                  <h3 class="text-sm font-bold text-slate-900">Catering TK Hari Ini</h3>
                  <p class="text-[11px] text-slate-500">${formatDate(st.today)}</p>
                </div>
                <span class="px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 text-[10px] font-bold">KHUSUS TK</span>
              </div>

              <!-- Pemasukan Catering TK Bulan Terpilih (dipindah ke panel ini per revisi spec!) -->
              <div class="p-3.5 rounded-xl bg-teal-50 border border-teal-200">
                <p class="text-[11px] font-bold text-teal-800 uppercase">Pemasukan Catering TK (${esc(incMoLabel)})</p>
                <p class="text-xl font-extrabold text-teal-900 mt-0.5">${formatRp(st.catTopupMonth)}</p>
                <p class="text-[11px] text-teal-700 mt-1">Sisa saldo keseluruhan: <b>${formatRp(st.catTotalSaldo)}</b></p>
              </div>

              <div class="grid grid-cols-2 gap-2.5 text-center">
                <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <p class="text-[10px] font-bold text-slate-500 uppercase">TK Hadir</p>
                  <p class="text-lg font-extrabold text-slate-900">${st.tkHadirToday}</p>
                </div>
                <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <p class="text-[10px] font-bold text-slate-500 uppercase">Potongan Hari Ini</p>
                  <p class="text-sm font-extrabold text-teal-700 mt-1">${formatRp(st.catDeductToday || st.tkHadirToday * rate)}</p>
                </div>
              </div>

              ${st.tkAbsentToday.length ? `
              <div>
                <p class="text-[11px] font-bold text-slate-600 uppercase mb-1.5">Tidak Terpotong (Sakit / Izin): ${st.tkAbsentToday.length}</p>
                <div class="space-y-1 max-h-28 overflow-y-auto pr-1">
                  ${st.tkAbsentToday.map(x => `
                    <div class="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-0">
                      <span class="text-slate-700 truncate">${esc(x.student.nama_lengkap)}</span>
                      ${statusBadge(x.status_hadir)}
                    </div>`).join('')}
                </div>
              </div>` : ''}

              <div class="pt-2 border-t border-slate-100">
                <p class="text-[11px] font-bold text-red-700 uppercase mb-2 flex items-center gap-1"><i data-lucide="alert-triangle" class="w-3.5 h-3.5"></i> Siswa Saldo Defisit (${st.deficitStudents.length})</p>
                <div class="space-y-2">
                  ${st.deficitStudents.slice(0, 5).map(({ student, balance }) => `
                    <div class="p-2.5 rounded-xl bg-red-50 border border-red-200 flex items-center justify-between gap-2">
                      <div class="min-w-0">
                        <p class="text-xs font-bold text-red-900 truncate">${esc(student.nama_lengkap)}</p>
                        <p class="text-[11px] text-red-600 font-semibold">${esc(student.kelas)} • ${formatRp(balance)}</p>
                      </div>
                      <a href="${waLink(student.no_wa, `Assalamu'alaikum ${student.nama_ibu_wali}, kami menginformasikan saldo Catering TK ananda ${student.nama_lengkap} (${student.kelas}) saat ini defisit ${formatRp(balance)}. Mohon kesediaannya untuk melakukan top-up. Terima kasih.`)}" target="_blank" rel="noopener"
                        class="px-2 py-1 rounded-lg bg-red-600 text-white text-[10px] font-bold hover:bg-red-700 shrink-0">WA</a>
                    </div>`).join('') || `<p class="text-xs text-slate-500">Tidak ada saldo minus.</p>`}
                </div>
                <button onclick="App.navigate('admin-catering')" class="w-full mt-3 py-2 rounded-xl bg-brand-800 text-white text-xs font-semibold hover:bg-brand-900 transition">Kelola Catering TK →</button>
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }

  // ==================== 2. DATA SISWA (BUKU INDUK DIGITAL) ====================
  function renderSiswa(state) {
    const q = (state.ui.siswaSearch || '').toLowerCase();
    const fJenjang = state.ui.siswaJenjang || 'ALL';
    const fKelas = state.ui.siswaKelas || 'ALL';
    const page = Number(state.ui.siswaPage || 1);
    const perPage = 15;

    const all = state.data.students || [];
    const tkCount = all.filter(s => s.jenjang === 'TK').length;
    const sdCount = all.filter(s => s.jenjang === 'SD').length;
    const maleCount = all.filter(s => s.jenis_kelamin === 'L').length;
    const femaleCount = all.filter(s => s.jenis_kelamin === 'P').length;
    // Sinkronkan KPI Berkas Belum Lengkap dengan pengumpulan dokumen (Foto, KK, Akta)
    const incomplete = all.filter(s => !(s.foto_url && s.dok_kk_url && s.dok_akta_url)).length;
    const masterClasses = (state.data.classes || []).filter(c => fJenjang === 'ALL' || c.jenjang === fJenjang).map(c => c.nama_kelas);
    const studentClasses = all.filter(s => fJenjang === 'ALL' || s.jenjang === fJenjang).map(s => s.kelas);
    const classes = [...new Set([...masterClasses, ...studentClasses])];
    const isAdmin = state.session.user.role === 'ADMIN';
    const selectedIds = Array.isArray(state.ui.selectedStudents) ? state.ui.selectedStudents : [];
    const pendingChanges = (state.data.dataChangeRequests || []).filter(r => r.status === 'Dalam Proses');

    const filtered = all.filter(s => {
      if (fJenjang !== 'ALL' && s.jenjang !== fJenjang) return false;
      if (fKelas !== 'ALL' && s.kelas !== fKelas) return false;
      if (q && !`${s.nama_lengkap} ${s.nisn} ${s.nis} ${s.nama_ibu_wali} ${s.kelas}`.toLowerCase().includes(q)) return false;
      return true;
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
    const curPage = Math.min(page, totalPages);
    const slice = filtered.slice((curPage - 1) * perPage, curPage * perPage);

    return `
      <div class="space-y-5 animate-fade-in">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-extrabold text-slate-900">Data Siswa (Buku Induk Digital)</h2>
            <p class="text-xs text-slate-500">Kelola data induk siswa TK & SD, import massal Excel/CSV, dan skema tarif/diskon.</p>
          </div>
          <div class="flex flex-wrap gap-2">
            ${isAdmin ? `
            <button onclick="Modals.openExcelImportModal()" class="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition flex items-center gap-1.5">
              <i data-lucide="file-spreadsheet" class="w-4 h-4"></i> Import Excel
            </button>` : ''}
            <button onclick="AdminViews.exportSiswaExcel()" class="px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50 transition flex items-center gap-1.5">
              <i data-lucide="download" class="w-4 h-4"></i> Export Excel
            </button>
            ${isAdmin ? `
            <button onclick="Modals.openStudentFormModal()" class="px-3.5 py-2 rounded-xl bg-brand-800 text-white text-xs font-bold hover:bg-brand-900 transition flex items-center gap-1.5">
              <i data-lucide="user-plus" class="w-4 h-4"></i> Tambah Siswa Baru
            </button>` : ''}
          </div>
        </div>

        <div class="grid grid-cols-2 xl:grid-cols-4 gap-4">
          ${kpiCard({ title: 'Total Siswa Aktif', value: `${all.length}`, sub: `TK: ${tkCount} • SD: ${sdCount}`, icon: 'users', tone: 'navy' })}
          ${kpiCard({ title: 'Laki-laki / Perempuan', value: `${maleCount} L • ${femaleCount} P`, sub: 'Klik untuk rincian kelas/jenjang/angkatan', icon: 'pie-chart', tone: 'blue', onClick: "Modals.openGenderBreakdownModal()" })}
          ${kpiCard({ title: 'Siswa TK / SD', value: `${tkCount} / ${sdCount}`, sub: 'Total rombel terdaftar', icon: 'school', tone: 'teal' })}
          ${kpiCard({ title: 'Dokumen Belum Lengkap', value: `${incomplete}`, sub: 'Foto / KK / Akta belum lengkap', icon: 'file-warning', tone: incomplete ? 'amber' : 'teal' })}
        </div>

        ${isAdmin && pendingChanges.length ? `
        <div class="card p-4 border-amber-200 bg-amber-50/70 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <p class="text-xs font-extrabold text-amber-900 flex items-center gap-1.5"><i data-lucide="bell-ring" class="w-4 h-4"></i> Ajuan Perubahan Data dari Orang Tua (${pendingChanges.length})</p>
          </div>
          <div class="space-y-2 max-h-48 overflow-y-auto">
            ${pendingChanges.map(r => {
              const stObj = all.find(x => x.student_id === r.student_id);
              return `<div class="p-2.5 rounded-xl bg-white border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <p class="font-bold text-slate-900">${esc(stObj ? stObj.nama_lengkap : r.student_id)} <span class="text-slate-400 font-normal">(${esc(stObj ? stObj.kelas : '-')})</span></p>
                  <p class="text-[11px] text-slate-600">${(r.changes || []).map(ch => `<b>${esc(ch.label)}</b>: ${esc(ch.oldVal || '-')} → <span class="text-brand-800 font-semibold">${esc(ch.newVal)}</span>`).join(' • ') || esc(r.catatan || 'Perubahan data')}</p>
                </div>
                <div class="flex gap-1.5 shrink-0">
                  <button onclick="AdminViews.approveDataChange('${esc(r.req_id)}')" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700">Terapkan & Selesai</button>
                  <button onclick="AdminViews.removeDataChange('${esc(r.req_id)}')" class="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 text-[11px] font-semibold hover:bg-red-100">Hapus</button>
                </div>
              </div>`;
            }).join('')}
          </div>
        </div>` : ''}

        <div class="card p-4 flex flex-col gap-3">
          <div class="flex flex-col md:flex-row gap-3">
            <div class="relative flex-1">
              <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"></i>
              <input type="text" data-focus-key="siswaSearch" value="${esc(state.ui.siswaSearch || '')}" oninput="App.setUi('siswaSearch', this.value, true); App.setUi('siswaPage', 1)" placeholder="Cari nama, NISN, NIS, atau orang tua..."
                class="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600" />
            </div>
            <select onchange="App.setUi('siswaJenjang', this.value, false); App.setUi('siswaKelas', 'ALL', false); App.setUi('siswaPage', 1)" class="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-white">
              <option value="ALL" ${fJenjang === 'ALL' ? 'selected' : ''}>Semua Jenjang (TK & SD)</option>
              <option value="TK" ${fJenjang === 'TK' ? 'selected' : ''}>Jenjang TK</option>
              <option value="SD" ${fJenjang === 'SD' ? 'selected' : ''}>Jenjang SD</option>
            </select>
            <select onchange="App.setUi('siswaKelas', this.value, false); App.setUi('siswaPage', 1)" class="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-white">
              <option value="ALL">Semua Kelas</option>
              ${classes.map(c => `<option value="${esc(c)}" ${fKelas === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
            </select>
          </div>
          ${isAdmin ? `
          <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
            <div class="flex items-center gap-2">
              <span class="text-slate-500">Terpilih: <b class="text-slate-800">${selectedIds.length}</b> siswa</span>
              ${selectedIds.length ? `<button onclick="AdminViews.deleteSelectedStudents()" class="px-3 py-1 rounded-lg bg-red-600 text-white font-bold hover:bg-red-700 transition">Hapus Pilihan (${selectedIds.length})</button><button onclick="App.setUi('selectedStudents', [])" class="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 font-semibold">Batal Pilih</button>` : ''}
            </div>
            <div class="flex items-center gap-2">
              <select id="del-class-select" class="px-2.5 py-1 rounded-lg border border-red-200 bg-white text-xs">
                <option value="">-- Hapus Per Kelas --</option>
                ${classes.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}
              </select>
              <button onclick="AdminViews.deleteStudentsInClass()" class="px-3 py-1 rounded-lg bg-red-50 border border-red-200 text-red-700 font-bold hover:bg-red-100">Hapus Kelas</button>
            </div>
          </div>` : ''}
        </div>

        <div class="card overflow-hidden">
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  ${isAdmin ? `<th class="w-8"><input type="checkbox" onchange="AdminViews.toggleAllStudents(this.checked, [${slice.map(x => `'${esc(x.student_id)}'`).join(',')}])" ${slice.length && slice.every(x => selectedIds.includes(x.student_id)) ? 'checked' : ''} class="w-3.5 h-3.5 accent-brand-800" /></th>` : ''}
                  <th>Data Pribadi (NISN / Nama / TTL)</th>
                  <th>Jenjang / Kelas & Status</th>
                  <th>Data Orang Tua (Ayah / Ibu / Pekerjaan / WA)</th>
                  <th>Tgl Masuk</th>
                  <th>Dokumen (Foto/KK/Akta)</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${slice.map(s => {
                  const hasFoto = Boolean(s.foto_url);
                  const hasKk = Boolean(s.dok_kk_url);
                  const hasAkta = Boolean(s.dok_akta_url);
                  const docComplete = hasFoto && hasKk && hasAkta;
                  const docBadge = (ok, label, url) => ok
                    ? `<button onclick="Modals.openImageModal('${esc(url)}','${label} — ${esc(s.nama_lengkap)}')" class="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold hover:bg-emerald-100">${label} ✓</button>`
                    : `<span class="px-1.5 py-0.5 rounded bg-red-50 text-red-500 border border-red-100 text-[10px] font-semibold">${label} ✗</span>`;
                  return `
                  <tr class="${selectedIds.includes(s.student_id) ? 'bg-blue-50/60' : ''}">
                    ${isAdmin ? `<td><input type="checkbox" onchange="AdminViews.toggleSelectStudent('${esc(s.student_id)}', this.checked)" ${selectedIds.includes(s.student_id) ? 'checked' : ''} class="w-3.5 h-3.5 accent-brand-800" /></td>` : ''}
                    <td>
                      <div class="flex items-start gap-2.5">
                        ${avatar(s.nama_lengkap, s.foto_url, 'sm', s.jenjang === 'TK' ? 'teal' : 'indigo')}
                        <div>
                          <p class="font-bold text-slate-900 text-xs">${esc(s.nama_lengkap)} <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded ${s.jenis_kelamin === 'L' ? 'bg-blue-50 text-blue-700' : 'bg-pink-50 text-pink-700'}">${s.jenis_kelamin === 'L' ? 'L' : 'P'}</span></p>
                          <p class="text-[10px] font-mono text-slate-500">NISN: ${esc(s.nisn || '-')} • NIS: ${esc(s.nis || '-')}</p>
                          <p class="text-[10px] text-slate-500">TTL: ${esc(s.ttl || (s.tanggal_lahir ? formatDate(s.tanggal_lahir, 'short') : '-'))}</p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div class="flex items-center gap-1.5">${jenjangBadge(s.jenjang)} <span class="text-xs font-semibold">${esc(s.kelas)}</span></div>
                      <div class="mt-1">${statusBadge(s.status || 'Aktif')}</div>
                    </td>
                    <td class="text-[11px] leading-snug">
                      <p><span class="text-slate-400">Ayah:</span> <b class="text-slate-800">${esc(s.nama_ayah || '-')}</b> <span class="text-slate-500">(${esc(s.pekerjaan_ayah || '-')})</span></p>
                      <p><span class="text-slate-400">Ibu:</span> <b class="text-slate-800">${esc(s.nama_ibu_wali || '-')}</b> <span class="text-slate-500">(${esc(s.pekerjaan_ibu || '-')})</span></p>
                      <p class="font-mono mt-0.5"><a href="${waLink(s.no_wa, `Assalamu'alaikum ${s.nama_ibu_wali}, info dari Tata Usaha ${state.data.settings.school_name}.`)}" target="_blank" class="text-emerald-700 font-semibold hover:underline">${esc(s.no_wa || '-')}</a></p>
                    </td>
                    <td class="text-xs whitespace-nowrap text-slate-600">${esc(s.tanggal_masuk ? formatDate(s.tanggal_masuk, 'short') : '-')}</td>
                    <td>
                      <div class="flex flex-wrap gap-1">
                        ${docBadge(hasFoto, 'Foto', s.foto_url)}
                        ${docBadge(hasKk, 'KK', s.dok_kk_url)}
                        ${docBadge(hasAkta, 'Akta', s.dok_akta_url)}
                      </div>
                      <span class="block mt-1 text-[10px] font-semibold ${docComplete ? 'text-emerald-700' : 'text-amber-700'}">${docComplete ? 'Lengkap' : 'Belum Lengkap'}</span>
                    </td>
                    <td>
                      <div class="flex items-center gap-1.5">
                        <button onclick="Modals.openStudentFormModal('${esc(s.student_id)}')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-brand-50 hover:text-brand-800 text-xs font-semibold transition">Edit</button>
                        ${isAdmin ? `<button onclick="AdminViews.deleteStudent('${esc(s.student_id)}','${esc(s.nama_lengkap)}')" class="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold transition">Hapus</button>` : ''}
                      </div>
                    </td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
          <div class="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Menampilkan <b>${slice.length}</b> dari <b>${filtered.length}</b> siswa</span>
            <div class="flex items-center gap-1.5">
              <button onclick="App.setUi('siswaPage', ${Math.max(1, curPage - 1)})" class="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50" ${curPage <= 1 ? 'disabled style="opacity:.4"' : ''}>Sebelumnya</button>
              <span class="px-2 font-bold text-slate-700">Hal ${curPage}/${totalPages}</span>
              <button onclick="App.setUi('siswaPage', ${Math.min(totalPages, curPage + 1)})" class="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50" ${curPage >= totalPages ? 'disabled style="opacity:.4"' : ''}>Berikutnya</button>
            </div>
          </div>
        </div>
      </div>`;
  }

  // ==================== 3. PRESENSI HARIAN (PURE ATTENDANCE UI — TANPA CATERING!) ====================
  function renderPresensi(state) {
    const tanggal = state.ui.attDate || getTodayStr();
    const role = state.session.user.role;
    const isGuruLocked = role === 'GURU' && state.session.user.kelas_ampu;
    const masterKelas = (state.data.classes || []).map(c => c.nama_kelas);
    const studentKelas = (state.data.students || []).map(s => s.kelas);
    const kelasList = isGuruLocked ? [state.session.user.kelas_ampu] : [...new Set([...masterKelas, ...studentKelas])];
    const defaultKelas = isGuruLocked ? state.session.user.kelas_ampu : (kelasList[0] || 'TK-B (Bintang)');
    const kelas = (isGuruLocked ? state.session.user.kelas_ampu : state.ui.attKelas) || defaultKelas;
    const roster = (state.data.students || []).filter(s => s.kelas === kelas);
    const draft = state.ui.attDraft || {};
    const curJenjang = roster[0] ? roster[0].jenjang : 'TK';
    const holToday = isHoliday(tanggal, curJenjang, state.data.settings);

    // Initialize status per student
    const rows = roster.map(s => {
      const existing = state.data.attendance.find(a => a.tanggal === tanggal && a.student_id === s.student_id);
      const d = draft[s.student_id];
      return {
        student: s,
        status: d ? d.status_hadir : (existing ? existing.status_hadir : 'Hadir'),
        ket: d ? d.keterangan : (existing ? existing.keterangan : '')
      };
    });

    const hadir = rows.filter(r => r.status === 'Hadir').length;
    const sakitIzin = rows.filter(r => r.status === 'Sakit' || r.status === 'Izin').length;
    const alpa = rows.filter(r => r.status === 'Alpa').length;
    const unsavedCount = Object.keys(draft).length;

    return `
      <div class="space-y-5 animate-fade-in pb-16">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-extrabold text-slate-900">Presensi Harian Siswa</h2>
            <p class="text-xs text-slate-500">Input kehadiran cepat per kelas dalam 1 batch request ke Google Sheets.</p>
          </div>
          <div class="flex flex-wrap gap-2 self-start sm:self-auto">
            ${role === 'ADMIN' ? `
            <button onclick="App.setUi('setTab','libur', true); App.navigate('admin-pengaturan')" class="px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50 transition flex items-center gap-1.5">
              <i data-lucide="calendar-off" class="w-4 h-4"></i> Atur Tanggal Libur
            </button>` : ''}
            <button onclick="AdminViews.markAllPresent('${esc(kelas)}')" class="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition flex items-center gap-1.5">
              <i data-lucide="check-check" class="w-4 h-4"></i> Tandai Semua Hadir
            </button>
          </div>
        </div>

        ${holToday ? `
          <div class="p-4 rounded-xl bg-violet-50 border border-violet-200 text-violet-900 flex items-center gap-3 text-xs">
            <i data-lucide="calendar-off" class="w-5 h-5 text-violet-600 shrink-0"></i>
            <div><b>Hari Libur Sekolah (${esc(formatDate(tanggal))}):</b> ${esc(holToday.keterangan)} • Auto-potong Catering TK otomatis dinonaktifkan pada tanggal ini.</div>
          </div>` : ''}

        <div class="card p-4 flex flex-wrap gap-3 items-center">
          <div>
            <label class="block text-[10px] font-bold text-slate-400 uppercase mb-1">Tanggal</label>
            <input type="date" value="${esc(tanggal)}" onchange="App.setUi('attDate', this.value, false); App.setUi('attDraft', {})" class="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold" />
          </div>
          <div>
            <label class="block text-[10px] font-bold text-slate-400 uppercase mb-1">Kelas</label>
            <select onchange="App.setUi('attKelas', this.value, false); App.setUi('attDraft', {})" class="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold bg-white">
              ${kelasList.map(k => `<option value="${esc(k)}" ${k === kelas ? 'selected' : ''}>${esc(k)}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="grid grid-cols-2 xl:grid-cols-4 gap-4">
          ${kpiCard({ title: 'Total Siswa Kelas', value: `${rows.length}`, sub: kelas, icon: 'users', tone: 'navy' })}
          ${kpiCard({ title: 'Hadir', value: `${hadir}`, sub: `${rows.length ? Math.round((hadir / rows.length) * 100) : 0}% kehadiran`, icon: 'check-circle-2', tone: 'teal' })}
          ${kpiCard({ title: 'Sakit / Izin', value: `${sakitIzin}`, sub: 'Dengan / tanpa surat', icon: 'file-text', tone: 'amber' })}
          ${kpiCard({ title: 'Alpa / Tanpa Keterangan', value: `${alpa}`, sub: 'Perlu konfirmasi wali', icon: 'x-circle', tone: alpa ? 'red' : 'slate' })}
        </div>

        <!-- Clean 5-Column Attendance Table -->
        <div class="card overflow-hidden">
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th class="w-12">No</th>
                  <th class="w-32">NISN</th>
                  <th>Nama Siswa</th>
                  <th class="w-72">Status Kehadiran</th>
                  <th>Keterangan / Catatan</th>
                </tr>
              </thead>
              <tbody>
                ${rows.map((r, i) => `
                  <tr>
                    <td class="text-xs text-slate-400 font-semibold">${i + 1}</td>
                    <td class="font-mono text-xs text-slate-600">${esc(r.student.nisn)}</td>
                    <td class="font-bold text-xs text-slate-800">${esc(r.student.nama_lengkap)}</td>
                    <td>
                      <div class="inline-flex gap-1 bg-slate-100 p-1 rounded-lg">
                        ${['Hadir', 'Sakit', 'Izin', 'Alpa'].map(st => {
                          const activeCls = {
                            Hadir: 'bg-emerald-600 text-white',
                            Sakit: 'bg-amber-500 text-white',
                            Izin: 'bg-blue-600 text-white',
                            Alpa: 'bg-red-600 text-white'
                          }[st];
                          const isAct = r.status === st;
                          return `<button type="button" onclick="AdminViews.setAttendanceDraft('${esc(r.student.student_id)}', '${st}')" class="px-2.5 py-1 rounded-md text-[11px] font-bold transition ${isAct ? activeCls + ' shadow-sm' : 'text-slate-600 hover:bg-white'}">${st}</button>`;
                        }).join('')}
                      </div>
                    </td>
                    <td>
                      <input type="text" value="${esc(r.ket)}" placeholder="Catatan opsional..." onchange="AdminViews.setAttendanceNote('${esc(r.student.student_id)}', '${r.status}', this.value)"
                        class="w-full min-w-[160px] px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-brand-600" />
                    </td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <!-- Sticky Bottom Save Bar -->
        <div class="sticky-save-bar rounded-xl px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p class="text-xs font-medium ${unsavedCount ? 'text-amber-700' : 'text-slate-500'}">
            ${unsavedCount ? `<b>${unsavedCount} perubahan belum disimpan</b> pada kelas ${esc(kelas)}.` : `Seluruh status presensi kelas ${esc(kelas)} siap disimpan.`}
          </p>
          <div class="flex gap-2">
            ${unsavedCount ? `<button onclick="App.setUi('attDraft', {})" class="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50">Batal Perubahan</button>` : ''}
            <button onclick="AdminViews.saveAttendance('${esc(tanggal)}', '${esc(kelas)}')" class="px-4 py-2 rounded-xl bg-brand-800 text-white text-xs font-bold hover:bg-brand-900 transition flex items-center gap-1.5 shadow-sm">
              <i data-lucide="save" class="w-4 h-4"></i> Simpan Presensi & Sinkronisasi Cache
            </button>
          </div>
        </div>
      </div>`;
  }

  // ==================== 4. VERIFIKASI PEMBAYARAN (SHARED SPP / DSP / DAFTAR ULANG) ====================
  function renderVerifikasi(componentType, state) {
    const tab = state.ui.verTab || 'Menunggu Verifikasi';
    const q = (state.ui.verSearch || '').toLowerCase();
    const isDsp = componentType === 'DSP';
    const isDu = componentType === 'DAFTAR_ULANG';
    const label = isDsp ? 'DSP / Uang Gedung' : (isDu ? 'Daftar Ulang Tahunan' : 'SPP Bulanan');

    const all = (state.data.payments || []).filter(p => p.jenis === componentType);
    const pendingCount = all.filter(p => p.status === 'Menunggu Verifikasi').length;
    const filtered = all.filter(p => {
      if (tab === 'Menunggu Verifikasi' && p.status !== 'Menunggu Verifikasi') return false;
      if (tab === 'Terverifikasi' && !VALID_STATUS.includes(p.status)) return false;
      if (tab === 'Ditolak' && !['Ditolak', 'Perlu Revisi Berkas'].includes(p.status)) return false;
      const s = state.data.students.find(x => x.student_id === p.student_id);
      if (q && !`${s ? s.nama_lengkap : ''} ${s ? s.kelas : ''} ${p.no_kwitansi} ${p.periode}`.toLowerCase().includes(q)) return false;
      return true;
    }).sort((a, b) => (b.tanggal_upload || '').localeCompare(a.tanggal_upload || ''));

    return `
      <div class="space-y-5 animate-fade-in">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-extrabold text-slate-900">Verifikasi Pembayaran — ${label}</h2>
            <p class="text-xs text-slate-500">Periksa bukti transfer, potongan diskon/custom slot, dan terbitkan kwitansi resmi otomatis.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button onclick="Modals.openAdminPaymentModal('${componentType}')" class="px-3.5 py-2 rounded-xl bg-brand-800 text-white text-xs font-bold hover:bg-brand-900 transition flex items-center gap-1.5 shadow-sm">
              <i data-lucide="plus" class="w-4 h-4"></i> Input Pembayaran (${componentType === 'DAFTAR_ULANG' ? 'Daftar Ulang' : componentType})
            </button>
            <div class="flex gap-1.5 bg-slate-200/70 p-1 rounded-xl flex-wrap">
              ${[
                ['admin-verifikasi-spp', 'SPP', 'SPP Bulanan'],
                ['admin-verifikasi-dsp', 'DSP', 'DSP / Gedung'],
                ['admin-verifikasi-du', 'DAFTAR_ULANG', 'Daftar Ulang']
              ].map(([route, ct, lbl]) => `
                <button onclick="App.navigate('${route}')" class="px-3 py-1.5 rounded-lg text-xs font-semibold transition ${ct === componentType ? 'bg-white text-brand-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}">${lbl}</button>
              `).join('')}
            </div>
          </div>
        </div>

        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div class="flex flex-wrap gap-2">
            ${[
              ['ALL', `Semua (${all.length})`],
              ['Menunggu Verifikasi', `Menunggu (${pendingCount})`],
              ['Terverifikasi', 'Terverifikasi / Lunas'],
              ['Ditolak', 'Ditolak / Revisi'],
              ['REKAP_TA', '📊 Rekap 1 Tahun Ajaran']
            ].map(([k, lbl]) => `
              <button onclick="App.setUi('verTab','${k}')" class="px-3 py-1.5 rounded-full text-xs font-semibold border transition ${tab === k ? 'bg-brand-800 text-white border-brand-800' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}">${lbl}</button>
            `).join('')}
          </div>
          <input type="text" data-focus-key="verSearch" value="${esc(state.ui.verSearch || '')}" oninput="App.setUi('verSearch', this.value)" placeholder="Cari siswa / kelas / kwitansi..."
            class="px-3 py-2 rounded-xl border border-slate-200 text-xs w-full md:w-64" />
        </div>

        ${tab === 'REKAP_TA' ? `
        <div class="card overflow-hidden">
          <div class="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-bold text-slate-900">Rekap Pembayaran ${label} — 1 Tahun Ajaran (${esc(state.data.settings.academic_year)})</h3>
              <p class="text-[11px] text-slate-500">Menampilkan tanggal & nominal pembayaran per siswa, total terbayar, sisa tagihan, dan status pelunasan.</p>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Nama Siswa & Kelas</th>
                  <th>Rincian Tanggal & Nominal (${componentType === 'SPP' ? 'Per Bulan' : 'Setoran Masuk'})</th>
                  <th class="text-right">Total Kewajiban</th>
                  <th class="text-right">Total Dibayar</th>
                  <th class="text-right">Sisa Pembayaran</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${(state.data.students || []).filter(s => s.status === 'Aktif' && (!q || `${s.nama_lengkap} ${s.kelas}`.toLowerCase().includes(q))).slice(0, 80).map(s => {
                  const sPays = all.filter(p => p.student_id === s.student_id && VALID_STATUS.includes(p.status)).sort((a, b) => String(a.tanggal_verifikasi || a.tanggal_upload || '').localeCompare(String(b.tanggal_verifikasi || b.tanggal_upload || '')));
                  const eff = s.effective_tariff ? s.effective_tariff[componentType] : { tagihan_efektif: componentType === 'SPP' ? 250000 : 1000000 };
                  const kewajiban = componentType === 'SPP' ? Number(eff.tagihan_efektif || 250000) * 12 : Number(eff.tagihan_efektif || 0);
                  const totalPaid = sPays.reduce((acc, p) => acc + Number(p.nominal_bayar || 0), 0);
                  const sisa = Math.max(0, kewajiban - totalPaid);
                  const lunas = sisa <= 0;
                  return `<tr>
                    <td>
                      <p class="font-bold text-xs text-slate-900">${esc(s.nama_lengkap)}</p>
                      <p class="text-[10px] text-slate-500">${esc(s.kelas)} (${esc(s.jenjang)})</p>
                    </td>
                    <td class="text-[11px]">
                      ${sPays.length
                        ? `<div class="flex flex-wrap gap-1">${sPays.map(p => `<span class="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 whitespace-nowrap"><b>${esc(formatDate(p.tanggal_verifikasi || p.tanggal_upload, 'short'))}</b>: ${formatRp(p.nominal_bayar)}${componentType === 'SPP' ? ` (${esc(String(p.periode || '').slice(5, 7))})` : ''}</span>`).join('')}</div>`
                        : `<span class="text-slate-400">Belum ada pembayaran</span>`}
                    </td>
                    <td class="text-right text-xs font-semibold text-slate-600">${formatRp(kewajiban)}</td>
                    <td class="text-right text-xs font-extrabold text-emerald-700">${formatRp(totalPaid)}</td>
                    <td class="text-right text-xs font-bold ${sisa > 0 ? 'text-amber-700' : 'text-emerald-700'}">${formatRp(sisa)}</td>
                    <td>${statusBadge(lunas ? 'Lunas' : (totalPaid > 0 ? 'Sebagian' : 'Belum Bayar'))}</td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>` : `
        <div class="card overflow-hidden">
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Siswa & Kelas</th>
                  <th>${isDsp ? 'Cicilan Ke-' : (isDu ? 'Tahun Ajaran / Berkas' : 'Periode')}</th>
                  <th class="text-right">Nominal Transfer</th>
                  ${isDsp || isDu ? '<th class="text-right">Sisa Tagihan</th>' : ''}
                  <th>Metode</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.slice(0, 40).map(p => {
                  const s = state.data.students.find(x => x.student_id === p.student_id);
                  return `
                    <tr>
                      <td class="text-xs whitespace-nowrap">${esc(formatDate(p.tanggal_upload, 'short'))}</td>
                      <td>
                        <p class="font-bold text-xs text-slate-800">${esc(s ? s.nama_lengkap : p.student_id)}</p>
                        <p class="text-[11px] text-slate-500">${esc(s ? s.kelas : '-')} ${p.no_kwitansi ? `• <span class="font-mono">${esc(p.no_kwitansi)}</span>` : ''}</p>
                      </td>
                      <td class="text-xs">
                        ${isDsp ? `Cicilan Ke-${esc(p.cicilan_ke || '-')}` : (isDu ? `<div>${esc(p.tahun_ajaran)}</div><div>${statusBadge(p.kelengkapan_berkas || 'Lengkap')}</div>` : esc(p.periode))}
                      </td>
                      <td class="text-right font-bold text-slate-900">${formatRp(p.nominal_bayar)}</td>
                      ${isDsp || isDu ? `<td class="text-right text-xs font-semibold ${Number(p.sisa_tagihan) > 0 ? 'text-amber-700' : 'text-emerald-700'}">${formatRp(p.sisa_tagihan)}</td>` : ''}
                      <td class="text-xs">${esc(p.metode_bank)}</td>
                      <td>${statusBadge(p.status)}</td>
                      <td>
                        <div class="flex items-center gap-1.5">
                          <button onclick="Modals.openVerifyModal('${esc(p.tx_id)}')" class="px-2.5 py-1 rounded-lg ${p.status === 'Menunggu Verifikasi' ? 'bg-brand-800 text-white' : 'bg-slate-100 text-slate-700'} text-xs font-semibold hover:opacity-90 whitespace-nowrap">
                            ${p.status === 'Menunggu Verifikasi' ? 'Verifikasi' : 'Detail'}
                          </button>
                          ${isDu && p.kelengkapan_berkas === 'Perlu Revisi' && s ? `
                            <a href="${waLink(s.no_wa, `Assalamu'alaikum ${s.nama_ibu_wali}, mohon melengkapi revisi berkas Daftar Ulang ananda ${s.nama_lengkap} (${s.kelas}). Terima kasih.`)}" target="_blank" class="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">WA</a>` : ''}
                          ${p.no_kwitansi ? `<button onclick="Modals.openReceiptModal('${esc(p.tx_id)}')" class="px-2 py-1 rounded-lg bg-blue-50 text-brand-800 text-xs font-semibold">PDF</button>` : ''}
                        </div>
                      </td>
                    </tr>`;
                }).join('') || `<tr><td colspan="8">${emptyState('Tidak ada data transaksi', 'Ubah filter tab atau kata kunci pencarian.', 'receipt')}</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>`}
      </div>`;
  }

  // ==================== 5. MANAJEMEN CATERING TK ====================
  function renderCatering(state) {
    const st = computeAdminStats(state);
    const tab = state.ui.catTab || 'saldo';
    const q = (state.ui.catSearch || '').toLowerCase();
    const fBal = state.ui.catFilter || 'ALL';
    const posterUrl = state.data.settings.catering_poster_url || window.MockSeed.DEFAULT_POSTER_SVG;
    const posterMonth = state.data.settings.catering_poster_month || 'Desember 2026';

    const list = st.catBalances.filter(({ student, balance }) => {
      if (fBal === 'DEFICIT' && balance >= 0) return false;
      if (fBal === 'AMAN' && balance < 0) return false;
      if (q && !`${student.nama_lengkap} ${student.kelas} ${student.nama_ibu_wali}`.toLowerCase().includes(q)) return false;
      return true;
    }).sort((a, b) => a.balance - b.balance);

    return `
      <div class="space-y-5 animate-fade-in">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div class="flex items-center gap-2">
              <h2 class="text-lg font-extrabold text-slate-900">Manajemen Catering TK</h2>
              <span class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200">KHUSUS TK</span>
            </div>
            <p class="text-xs text-slate-500">Rekonsiliasi saldo kas real, verifikasi top-up, pengingat defisit WA & poster menu bulanan.</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button onclick="App.setUi('setTab','libur', true); App.navigate('admin-pengaturan')" class="px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50 transition flex items-center gap-1.5">
              <i data-lucide="calendar-cog" class="w-4 h-4"></i> Atur Jumlah Catering Bulanan
            </button>
            <button onclick="Modals.openAdminPaymentModal('CATERING_TK')" class="px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold hover:bg-teal-700 transition flex items-center gap-1.5 shadow-sm">
              <i data-lucide="plus" class="w-4 h-4"></i> Input Pembayaran Catering
            </button>
          </div>
        </div>

        <!-- 5 KPI Cards (termasuk Sisa Saldo Keseluruhan!) -->
        <div class="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
          ${kpiCard({ title: 'Siswa TK Catering', value: `${st.tk.length}`, sub: 'Wajib & Pilihan', icon: 'utensils', tone: 'teal' })}
          ${kpiCard({ title: 'Pemasukan Bln Ini', value: formatRp(st.catTopupMonth), sub: 'Top-Up terverifikasi', icon: 'arrow-down-left', tone: 'blue' })}
          ${kpiCard({ title: 'Potongan Hari Ini', value: formatRp(st.catDeductToday), sub: `${st.tkHadirToday} hadir`, icon: 'calendar-minus', tone: 'navy' })}
          ${kpiCard({ title: 'Sisa Saldo Keseluruhan', value: formatRp(st.catTotalSaldo), sub: 'Rekonsiliasi kas/bank', icon: 'landmark', tone: 'teal' })}
          ${kpiCard({ title: 'Saldo Defisit / Minus', value: `${st.deficitStudents.length}`, sub: 'Perlu pengingat WA', icon: 'alert-triangle', tone: st.deficitStudents.length ? 'red' : 'teal', alert: st.deficitStudents.length > 0 })}
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <!-- Left 2/3 -->
          <div class="xl:col-span-2 space-y-4">
            <div class="flex gap-1 bg-slate-200/70 p-1 rounded-xl w-fit">
              <button onclick="App.setUi('catTab','saldo')" class="px-3.5 py-2 rounded-lg text-xs font-semibold transition ${tab === 'saldo' ? 'bg-white text-brand-900 shadow-sm' : 'text-slate-600'}">Daftar Saldo & Status Siswa</button>
              <button onclick="App.setUi('catTab','topup')" class="px-3.5 py-2 rounded-lg text-xs font-semibold transition ${tab === 'topup' ? 'bg-white text-brand-900 shadow-sm' : 'text-slate-600'}">Verifikasi Top-Up (${st.catPending.length})</button>
            </div>

            ${tab === 'saldo' ? `
              <div class="card p-4 flex flex-wrap gap-2.5">
                <input type="text" data-focus-key="catSearch" value="${esc(state.ui.catSearch || '')}" oninput="App.setUi('catSearch', this.value)" placeholder="Cari siswa TK..." class="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-slate-200 text-xs" />
                <select onchange="App.setUi('catFilter', this.value)" class="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white font-medium">
                  <option value="ALL" ${fBal === 'ALL' ? 'selected' : ''}>Semua Saldo</option>
                  <option value="DEFICIT" ${fBal === 'DEFICIT' ? 'selected' : ''}>Defisit / Minus saja</option>
                  <option value="AMAN" ${fBal === 'AMAN' ? 'selected' : ''}>Saldo Positif / Aman</option>
                </select>
              </div>

              <div class="card overflow-hidden">
                <div class="table-wrap">
                  <table class="data-table">
                    <thead><tr><th>Siswa</th><th>Kelas / Tipe</th><th class="text-right">Sisa Saldo</th><th>Status</th><th>Aksi</th></tr></thead>
                    <tbody>
                      ${list.map(({ student, balance }) => {
                        const isNeg = balance < 0;
                        return `<tr class="${isNeg ? 'bg-red-50/70' : ''}">
                          <td>
                            <p class="font-bold text-xs ${isNeg ? 'text-red-900' : 'text-slate-800'}">${esc(student.nama_lengkap)}</p>
                            <p class="text-[11px] text-slate-500">${esc(student.nama_ibu_wali)}</p>
                          </td>
                          <td class="text-xs">${esc(student.kelas)} <span class="text-[10px] font-bold text-teal-700 bg-teal-50 px-1.5 py-0.5 rounded">${esc(student.catering_tipe)}</span></td>
                          <td class="text-right font-extrabold ${isNeg ? 'text-red-700' : 'text-emerald-700'}">${formatRp(balance)}</td>
                          <td>${statusBadge(isNeg ? 'Defisit' : 'Aktif')}</td>
                          <td>
                            <div class="flex gap-1.5">
                              <button onclick="Modals.openAdminTopupModal('${esc(student.student_id)}')" class="px-2.5 py-1 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700">Top-Up</button>
                              <a href="${waLink(student.no_wa, `Assalamu'alaikum ${student.nama_ibu_wali}, informasi saldo Catering TK ananda ${student.nama_lengkap} (${student.kelas}): ${formatRp(balance)}. Terima kasih.`)}" target="_blank" class="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">WA</a>
                            </div>
                          </td>
                        </tr>`;
                      }).join('')}
                    </tbody>
                  </table>
                </div>
              </div>
            ` : `
              <div class="card overflow-hidden">
                <div class="table-wrap">
                  <table class="data-table">
                    <thead><tr><th>Tanggal</th><th>Siswa</th><th>Metode</th><th class="text-right">Nominal Top-Up</th><th>Bukti</th><th>Status</th><th>Aksi</th></tr></thead>
                    <tbody>
                      ${st.catTx.filter(c => c.tipe === 'TOPUP').sort((a, b) => (a.status === 'Menunggu Verifikasi' ? -1 : 1) || b.tanggal.localeCompare(a.tanggal)).slice(0, 25).map(c => {
                        const s = st.tk.find(x => x.student_id === c.student_id);
                        return `<tr>
                          <td class="text-xs whitespace-nowrap">${esc(formatDate(c.tanggal, 'short'))}</td>
                          <td><p class="font-bold text-xs">${esc(s ? s.nama_lengkap : c.student_id)}</p><p class="text-[11px] text-slate-500">${esc(s ? s.kelas : '-')}</p></td>
                          <td class="text-xs">${esc(c.metode_bank)}</td>
                          <td class="text-right font-bold">${formatRp(c.nominal)}</td>
                          <td>${c.bukti_url ? `<button onclick="Modals.openImageModal('${esc(c.bukti_url)}','Bukti Top-Up Catering')" class="text-xs text-brand-600 font-semibold hover:underline">Lihat</button>` : '-'}</td>
                          <td>${statusBadge(c.status)}</td>
                          <td>
                            ${c.status === 'Menunggu Verifikasi' ? `
                              <div class="flex gap-1">
                                <button onclick="AdminViews.verifyTopup('${esc(c.tx_id)}','APPROVE')" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">Setujui</button>
                                <button onclick="AdminViews.verifyTopup('${esc(c.tx_id)}','REJECT')" class="px-2 py-1 rounded-lg bg-red-100 text-red-700 text-[11px] font-bold">Tolak</button>
                              </div>` : `<button onclick="Modals.openReceiptModal('${esc(c.tx_id)}')" class="text-xs text-brand-600 font-semibold hover:underline">Kwitansi</button>`}
                          </td>
                        </tr>`;
                      }).join('')}
                    </tbody>
                  </table>
                </div>
              </div>
            `}
          </div>

          <!-- Right Panel: Poster Menu Catering -->
          <div class="card p-5 space-y-3 h-fit">
            <div class="flex items-center justify-between">
              <div>
                <h3 class="text-sm font-bold text-slate-900">Poster Menu Catering</h3>
                <p class="text-[11px] text-slate-500">Tampil di Portal Orang Tua TK</p>
              </div>
              <span class="text-[11px] font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded">${esc(posterMonth)}</span>
            </div>
            <img src="${esc(posterUrl)}" alt="Poster Menu" class="w-full rounded-xl border border-slate-200 cursor-pointer" onclick="Modals.openImageModal('${esc(posterUrl)}','Poster Menu ${esc(posterMonth)}')" />
            <label class="w-full cursor-pointer py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition">
              <i data-lucide="image-plus" class="w-4 h-4"></i> Upload / Ganti Poster Menu
              <input type="file" accept="image/*" class="hidden" onchange="Modals.handlePosterUpload(this)" />
            </label>
            <p class="text-[11px] text-slate-500 leading-relaxed">Aturan aktif: <b>${formatRp(state.data.settings.catering_rate || 10000)}/hari hadir</b>. Gambar otomatis dikompresi di browser (&lt;300KB) sebelum dikirim ke Google Drive.</p>
          </div>
        </div>
      </div>`;
  }

  // ==================== 6. LAPORAN & KWITANSI RESMI (DIPISAH SPP/DSP/DU vs CATERING TK) ====================
  function renderLaporan(state) {
    const tab = state.ui.lapTab || 'umum'; // 'umum' | 'catering'
    const fKomp = state.ui.lapKomp || 'ALL';
    const q = (state.ui.lapSearch || '').toLowerCase();

    const umumPaid = state.data.payments
      .filter(p => VALID_STATUS.includes(p.status))
      .map(p => ({ ...p, _tgl: p.tanggal_verifikasi || p.tanggal_upload, _nom: Number(p.nominal_bayar || 0) }))
      .sort((a, b) => (b._tgl || '').localeCompare(a._tgl || ''));

    const catPaid = state.data.cateringTx
      .filter(c => c.tipe === 'TOPUP' && c.status === 'Terverifikasi')
      .map(c => ({ ...c, jenis: 'CATERING_TK', _tgl: c.tanggal, _nom: Number(c.nominal || 0) }))
      .sort((a, b) => (b._tgl || '').localeCompare(a._tgl || ''));

    const activeList = tab === 'catering' ? catPaid : umumPaid;
    const totalCash = activeList.reduce((s, p) => s + p._nom, 0);
    const todayCash = activeList.filter(p => p._tgl === getTodayStr()).reduce((s, p) => s + p._nom, 0);
    const filtered = activeList.filter(p => {
      if (tab === 'umum' && fKomp !== 'ALL' && p.jenis !== fKomp) return false;
      const s = state.data.students.find(x => x.student_id === p.student_id);
      if (q && !`${p.no_kwitansi} ${s ? s.nama_lengkap : ''} ${s ? s.kelas : ''}`.toLowerCase().includes(q)) return false;
      return true;
    });

    return `
      <div class="space-y-5 animate-fade-in">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-extrabold text-slate-900">Laporan & Kwitansi Resmi</h2>
            <p class="text-xs text-slate-500">Arsip kwitansi dipisah antara <b>SPP / DSP / Daftar Ulang</b> dengan <b>Catering TK</b> agar pembukuan rapi.</p>
          </div>
          <button onclick="AdminViews.exportLaporanExcel('${tab}')" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition flex items-center gap-1.5 self-start sm:self-auto">
            <i data-lucide="file-spreadsheet" class="w-4 h-4"></i> Export ${tab === 'catering' ? 'Catering TK' : 'SPP/DSP/DU'} (Excel)
          </button>
        </div>

        <div class="flex gap-1 bg-slate-200/70 p-1 rounded-xl w-fit">
          <button onclick="App.setUi('lapTab','umum')" class="px-4 py-2 rounded-lg text-xs font-bold transition ${tab === 'umum' ? 'bg-white text-brand-900 shadow-sm' : 'text-slate-600'}">SPP, DSP & Daftar Ulang (${umumPaid.length})</button>
          <button onclick="App.setUi('lapTab','catering')" class="px-4 py-2 rounded-lg text-xs font-bold transition ${tab === 'catering' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600'}">Khusus Catering TK (${catPaid.length})</button>
        </div>

        <div class="grid grid-cols-2 xl:grid-cols-4 gap-4">
          ${kpiCard({ title: 'Transaksi Terverifikasi', value: `${activeList.length}`, sub: tab === 'catering' ? 'Top-Up Catering TK' : 'SPP + DSP + Daftar Ulang', icon: 'check-circle-2', tone: tab === 'catering' ? 'teal' : 'blue' })}
          ${kpiCard({ title: tab === 'catering' ? 'Total Dana Catering TK' : 'Total Kas SPP/DSP/DU', value: formatRp(totalCash), sub: tab === 'catering' ? 'Terpisah dari kas umum' : 'Tanpa Catering TK', icon: 'wallet', tone: tab === 'catering' ? 'teal' : 'navy' })}
          ${kpiCard({ title: 'Kwitansi Diterbitkan', value: `${activeList.filter(x => x.no_kwitansi).length}`, sub: 'Penomoran LockService', icon: 'file-check', tone: 'blue' })}
          ${kpiCard({ title: 'Masuk Hari Ini', value: formatRp(todayCash), sub: formatDate(getTodayStr(), 'short'), icon: 'trending-up', tone: 'teal' })}
        </div>

        <div class="card p-4 flex flex-wrap gap-2.5">
          <input type="text" data-focus-key="lapSearch" value="${esc(state.ui.lapSearch || '')}" oninput="App.setUi('lapSearch', this.value)" placeholder="Cari no. kwitansi atau siswa..." class="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          ${tab === 'umum' ? `
          <select onchange="App.setUi('lapKomp', this.value)" class="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white font-medium">
            <option value="ALL">Semua (SPP / DSP / DU)</option>
            <option value="SPP" ${fKomp === 'SPP' ? 'selected' : ''}>SPP Bulanan</option>
            <option value="DSP" ${fKomp === 'DSP' ? 'selected' : ''}>DSP / Uang Gedung</option>
            <option value="DAFTAR_ULANG" ${fKomp === 'DAFTAR_ULANG' ? 'selected' : ''}>Daftar Ulang</option>
          </select>` : ''}
        </div>

        <div class="card overflow-hidden">
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>No. Kwitansi</th><th>Tanggal</th><th>Siswa</th><th>Komponen</th><th class="text-right">Nominal</th><th>Metode</th><th>Aksi</th></tr></thead>
              <tbody>
                ${filtered.slice(0, 60).map(p => {
                  const s = state.data.students.find(x => x.student_id === p.student_id);
                  return `<tr>
                    <td class="font-mono text-xs font-semibold">${esc(p.no_kwitansi || '-')}</td>
                    <td class="text-xs whitespace-nowrap">${esc(formatDate(p._tgl, 'short'))}</td>
                    <td><p class="font-bold text-xs">${esc(s ? s.nama_lengkap : p.student_id)}</p><p class="text-[11px] text-slate-500">${esc(s ? s.kelas : '-')}</p></td>
                    <td>${componentBadge(p.jenis)}</td>
                    <td class="text-right font-bold">${formatRp(p._nom)}</td>
                    <td class="text-xs">${esc(p.metode_bank)}</td>
                    <td>
                      <div class="flex gap-1.5">
                        <button onclick="Modals.openReceiptModal('${esc(p.tx_id)}')" class="px-2.5 py-1 rounded-lg bg-brand-50 text-brand-800 text-xs font-semibold">PDF</button>
                        ${s ? `<a href="${waLink(s.no_wa, `Kwitansi Resmi ${state.data.settings.school_name}\nNo: ${p.no_kwitansi || '-'}\nSiswa: ${s.nama_lengkap}\nNominal: ${formatRp(p._nom)}`)}" target="_blank" class="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">WA</a>` : ''}
                      </div>
                    </td>
                  </tr>`;
                }).join('') || `<tr><td colspan="7">${emptyState('Belum ada transaksi pada kategori ini', '', 'receipt')}</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;
  }

  // ==================== 7. MANAJEMEN AKUN (SISWA & GURU/KESISWAAN) & KELAS ====================
  function renderAkunKelas(state) {
    const tab = state.ui.akunTab || 'siswa';
    const q = (state.ui.akunSearch || '').toLowerCase();
    const users = state.data.users || [];
    const students = state.data.students || [];
    const classes = state.data.classes || [];

    const parentUsers = users.filter(u => u.role === 'PARENT');
    const staffUsers = users.filter(u => u.role !== 'PARENT');
    const studentsWithoutAcc = students.filter(s => !parentUsers.some(u => u.student_id === s.student_id));

    const filteredParents = parentUsers.filter(u => {
      const s = students.find(x => x.student_id === u.student_id);
      return !q || `${u.username} ${u.nama} ${s ? s.nama_lengkap : ''} ${s ? s.kelas : u.kelas_ampu}`.toLowerCase().includes(q);
    });
    const filteredStaff = staffUsers.filter(u =>
      !q || `${u.username} ${u.nama} ${u.role} ${u.kelas_ampu}`.toLowerCase().includes(q)
    );

    const selectedAccs = Array.isArray(state.ui.selectedAccounts) ? state.ui.selectedAccounts : [];
    return `
      <div class="space-y-5 animate-fade-in">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-extrabold text-slate-900">Manajemen Akun & Kelas</h2>
            <p class="text-xs text-slate-500">Kelola akun per siswa, akun Guru/Wali Kelas/Kesiswaan (min. password 3 karakter), serta daftar kelas TK & SD.</p>
          </div>
          <div class="flex flex-wrap gap-2">
            ${tab === 'siswa' ? `
              ${selectedAccs.length ? `<button onclick="AdminViews.deleteSelectedAccounts()" class="px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 transition">Hapus Pilihan (${selectedAccs.length})</button>` : ''}
              ${studentsWithoutAcc.length ? `<button onclick="AdminViews.generateMissingStudentAccounts()" class="px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold hover:bg-teal-700 transition">Buat ${studentsWithoutAcc.length} Akun Siswa Otomatis</button>` : ''}
              <button onclick="Modals.openAccountModal('PARENT')" class="px-3.5 py-2 rounded-xl bg-brand-800 text-white text-xs font-bold hover:bg-brand-900 transition flex items-center gap-1.5"><i data-lucide="user-plus" class="w-4 h-4"></i> Tambah Akun Siswa</button>
            ` : tab === 'guru' ? `
              ${selectedAccs.length ? `<button onclick="AdminViews.deleteSelectedAccounts()" class="px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 transition">Hapus Pilihan (${selectedAccs.length})</button>` : ''}
              <button onclick="Modals.openAccountModal('GURU')" class="px-3.5 py-2 rounded-xl bg-brand-800 text-white text-xs font-bold hover:bg-brand-900 transition flex items-center gap-1.5"><i data-lucide="user-plus" class="w-4 h-4"></i> Tambah Akun Guru / Kesiswaan</button>
            ` : `
              <button onclick="Modals.openClassModal()" class="px-3.5 py-2 rounded-xl bg-brand-800 text-white text-xs font-bold hover:bg-brand-900 transition flex items-center gap-1.5"><i data-lucide="plus" class="w-4 h-4"></i> Tambah Kelas Baru</button>
            `}
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          ${kpiCard({ title: 'Akun Siswa / Orang Tua', value: `${parentUsers.length}`, sub: `${studentsWithoutAcc.length} siswa belum punya akun`, icon: 'users', tone: 'teal' })}
          ${kpiCard({ title: 'Akun Guru, Kesiswaan & Admin', value: `${staffUsers.length}`, sub: `${staffUsers.filter(u => u.role === 'GURU').length} Wali Kelas • ${staffUsers.filter(u => u.role === 'KESISWAAN').length} Kesiswaan`, icon: 'shield-check', tone: 'navy' })}
          ${kpiCard({ title: 'Total Kelas Aktif', value: `${classes.length}`, sub: `${classes.filter(c => c.jenjang === 'TK').length} Kelas TK • ${classes.filter(c => c.jenjang === 'SD').length} Kelas SD`, icon: 'school', tone: 'blue' })}
        </div>

        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div class="flex gap-1 bg-slate-200/70 p-1 rounded-xl w-fit flex-wrap">
            <button onclick="App.setUi('akunTab','siswa')" class="px-3.5 py-2 rounded-lg text-xs font-semibold transition ${tab === 'siswa' ? 'bg-white text-brand-900 shadow-sm' : 'text-slate-600'}">Akun Siswa (${parentUsers.length})</button>
            <button onclick="App.setUi('akunTab','guru')" class="px-3.5 py-2 rounded-lg text-xs font-semibold transition ${tab === 'guru' ? 'bg-white text-brand-900 shadow-sm' : 'text-slate-600'}">Akun Guru & Kesiswaan (${staffUsers.length})</button>
            <button onclick="App.setUi('akunTab','kelas')" class="px-3.5 py-2 rounded-lg text-xs font-semibold transition ${tab === 'kelas' ? 'bg-white text-brand-900 shadow-sm' : 'text-slate-600'}">Manajemen Kelas (${classes.length})</button>
          </div>
          ${tab !== 'kelas' ? `
          <input type="text" data-focus-key="akunSearch" value="${esc(state.ui.akunSearch || '')}" oninput="App.setUi('akunSearch', this.value)" placeholder="Cari username, nama, atau kelas..."
            class="px-3.5 py-2 rounded-xl border border-slate-200 text-xs w-full md:w-72 bg-white" />` : ''}
        </div>

        ${tab === 'siswa' ? `
          <div class="card overflow-hidden">
            <div class="p-4 bg-blue-50/70 border-b border-blue-100 text-xs text-blue-900">
              <b>Akun Otomatis Siswa:</b> Setiap menambah siswa baru, akun dibuat otomatis dari <b>Nama + Tanggal Lahir</b> (password default: <code>DDMMYYYY</code> tanggal lahir).
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr>
                  <th class="w-8"><input type="checkbox" onchange="AdminViews.toggleAllAccounts(this.checked, [${filteredParents.slice(0, 50).map(x => `'${esc(x.user_id)}'`).join(',')}])" ${filteredParents.slice(0, 50).length && filteredParents.slice(0, 50).every(x => selectedAccs.includes(x.user_id)) ? 'checked' : ''} class="w-3.5 h-3.5 accent-brand-800" /></th>
                  <th>Username</th><th>Password</th><th>Nama Siswa</th><th>Kelas</th><th>Nama Lengkap Akun</th><th>Aksi</th>
                </tr></thead>
                <tbody>
                  ${filteredParents.slice(0, 50).map(u => {
                    const s = students.find(x => x.student_id === u.student_id);
                    return `<tr class="${selectedAccs.includes(u.user_id) ? 'bg-blue-50/60' : ''}">
                      <td><input type="checkbox" onchange="AdminViews.toggleSelectAccount('${esc(u.user_id)}', this.checked)" ${selectedAccs.includes(u.user_id) ? 'checked' : ''} class="w-3.5 h-3.5 accent-brand-800" /></td>
                      <td class="font-mono text-xs font-bold text-brand-900">${esc(u.username)}</td>
                      <td class="font-mono text-xs text-slate-500">${esc(u.password_demo || '••••••••')}</td>
                      <td class="text-xs font-bold text-slate-800">${esc(s ? s.nama_lengkap : '-')}</td>
                      <td class="text-xs">${esc(s ? s.kelas : u.kelas_ampu)}</td>
                      <td class="text-xs text-slate-600">${esc(u.nama)}</td>
                      <td>
                        <div class="flex flex-wrap gap-1.5">
                          <button onclick="AdminViews.resetPasswordDefault('${esc(u.user_id)}','${esc(u.username)}')" class="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold" title="Ubah password ke 123">Reset 123</button>
                          <button onclick="Modals.openAccountModal('PARENT','${esc(u.user_id)}')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-brand-50 text-xs font-semibold">Edit</button>
                          <button onclick="AdminViews.deleteAccount('${esc(u.user_id)}','${esc(u.username)}')" class="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold">Hapus</button>
                        </div>
                      </td>
                    </tr>`;
                  }).join('') || `<tr><td colspan="7">${emptyState('Tidak ada akun siswa', '', 'users')}</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        ` : tab === 'guru' ? `
          <div class="card overflow-hidden">
            <div class="p-4 bg-slate-50 border-b border-slate-100 text-xs text-slate-600">
              Role <b>Wali Kelas (GURU)</b> terikat pada kelas yang dipilih, sedangkan role <b>Kesiswaan</b> dapat melihat dan memantau presensi & data siswa untuk <b>semua kelas</b>.
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr>
                  <th class="w-8"><input type="checkbox" onchange="AdminViews.toggleAllAccounts(this.checked, [${filteredStaff.filter(x => x.user_id !== state.session.user.user_id).map(x => `'${esc(x.user_id)}'`).join(',')}])" class="w-3.5 h-3.5 accent-brand-800" /></th>
                  <th>Username</th><th>Nama Lengkap</th><th>Role</th><th>Akses Kelas</th><th>No. WhatsApp</th><th>Status</th><th>Aksi</th>
                </tr></thead>
                <tbody>
                  ${filteredStaff.map(u => {
                    const rolePill = u.role === 'ADMIN'
                      ? '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-brand-800 border border-blue-200">Admin / TU</span>'
                      : (u.role === 'KESISWAAN'
                        ? '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">Kesiswaan</span>'
                        : '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200">Wali Kelas</span>');
                    const assignedClasses = classes.filter(c => c.wali_kelas === u.nama).map(c => c.nama_kelas);
                    const isSelf = u.user_id === state.session.user.user_id;
                    return `<tr class="${selectedAccs.includes(u.user_id) ? 'bg-blue-50/60' : ''}">
                      <td>${!isSelf ? `<input type="checkbox" onchange="AdminViews.toggleSelectAccount('${esc(u.user_id)}', this.checked)" ${selectedAccs.includes(u.user_id) ? 'checked' : ''} class="w-3.5 h-3.5 accent-brand-800" />` : ''}</td>
                      <td class="font-mono text-xs font-bold text-slate-900">${esc(u.username)}</td>
                      <td class="text-xs font-bold text-slate-800">${esc(u.nama)}</td>
                      <td>${rolePill}</td>
                      <td class="text-xs font-medium">${u.role === 'GURU' ? esc(assignedClasses.join(', ') || u.kelas_ampu || 'Pilih di Manajemen Kelas') : '<span class="text-indigo-700 font-semibold">Semua Kelas</span>'}</td>
                      <td class="text-xs font-mono">${esc(u.no_wa || '-')}</td>
                      <td>${statusBadge(u.status || 'Aktif')}</td>
                      <td>
                        <div class="flex flex-wrap gap-1.5">
                          <button onclick="AdminViews.resetPasswordDefault('${esc(u.user_id)}','${esc(u.username)}')" class="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold" title="Ubah password ke 123">Reset 123</button>
                          <button onclick="Modals.openAccountModal('${esc(u.role)}','${esc(u.user_id)}')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-brand-50 text-xs font-semibold">Edit</button>
                          ${!isSelf ? `<button onclick="AdminViews.deleteAccount('${esc(u.user_id)}','${esc(u.username)}')" class="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold">Hapus</button>` : ''}
                        </div>
                      </td>
                    </tr>`;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        ` : `
          <div class="card overflow-hidden">
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Jenjang</th><th>Nama Kelas</th><th>Wali Kelas &amp; WA (Sinkron Akun)</th><th>Jumlah Siswa</th><th>Kapasitas</th><th>Status</th><th>Aksi</th></tr></thead>
                <tbody>
                  ${classes.map(c => {
                    const count = students.filter(s => s.kelas === c.nama_kelas).length;
                    const guruAcc = users.find(u => u.role === 'GURU' && u.nama === c.wali_kelas);
                    const syncedWa = (guruAcc && guruAcc.no_wa) ? guruAcc.no_wa : (c.wa_wali || '');
                    return `<tr>
                      <td>${jenjangBadge(c.jenjang)}</td>
                      <td class="text-xs font-extrabold text-slate-900">${esc(c.nama_kelas)}</td>
                      <td class="text-xs">
                        <p class="font-semibold text-slate-800">${esc(c.wali_kelas || '-')}</p>
                        <p class="text-[10px] font-mono text-emerald-700">${esc(syncedWa || '-')}</p>
                      </td>
                      <td class="text-xs font-bold">${count} Siswa</td>
                      <td class="text-xs text-slate-500">${esc(c.kapasitas || 28)}</td>
                      <td>${statusBadge(c.status || 'Aktif')}</td>
                      <td>
                        <div class="flex gap-1.5">
                          <button onclick="Modals.openClassModal('${esc(c.class_id)}')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-brand-50 text-xs font-semibold">Edit</button>
                          <button onclick="AdminViews.deleteClass('${esc(c.class_id)}','${esc(c.nama_kelas)}', ${count})" class="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold">Hapus</button>
                        </div>
                      </td>
                    </tr>`;
                  }).join('') || `<tr><td colspan="7">${emptyState('Belum ada kelas', 'Klik Tambah Kelas Baru untuk membuat kelas.', 'school')}</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        `}
      </div>`;
  }

  // ==================== 8. PENGATURAN SISTEM, TARIF, DISKON, CUSTOM 1-3 & KONEKSI GAS ====================
  function renderPengaturan(state) {
    const tab = state.ui.setTab || 'umum';
    const s = state.data.settings;
    const gasUrl = window.SIAKAD_CONFIG.getGasUrl();
    const isLive = window.SIAKAD_CONFIG.isLiveMode();

    return `
      <div class="space-y-5 animate-fade-in">
        <div>
          <h2 class="text-lg font-extrabold text-slate-900">Pengaturan Sistem & Konfigurasi Sekolah</h2>
          <p class="text-xs text-slate-500">Profil sekolah, Master Tarif & Diskon, Slot Custom 1–3, Cache, serta koneksi Google Apps Script Live.</p>
        </div>

        <div class="flex gap-1 bg-slate-200/70 p-1 rounded-xl w-fit flex-wrap">
          ${[
            ['umum', 'Umum & Sekolah'],
            ['tarif', 'Master Tarif & Diskon'],
            ['libur', 'Kalender & Hari Libur'],
            ['bantuan', 'Bantuan & Kontak Sekolah'],
            ['performa', 'Performa, Cache & Koneksi GAS']
          ].map(([k, lbl]) => `
            <button onclick="App.setUi('setTab','${k}')" class="px-3.5 py-2 rounded-lg text-xs font-semibold transition ${tab === k ? 'bg-white text-brand-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}">${lbl}</button>
          `).join('')}
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <div class="xl:col-span-2 space-y-5">
            ${tab === 'umum' ? `
              <form onsubmit="AdminViews.saveGeneralSettings(event)" class="card p-5 space-y-4">
                <h3 class="text-sm font-bold text-slate-900">Profil Sekolah & Tahun Ajaran</h3>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div><label class="text-[11px] font-bold text-slate-600 block mb-1">Nama Sekolah</label><input name="school_name" value="${esc(s.school_name)}" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" /></div>
                  <div><label class="text-[11px] font-bold text-slate-600 block mb-1">NPSN</label><input name="npsn" value="${esc(s.npsn)}" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" /></div>
                  <div class="sm:col-span-2"><label class="text-[11px] font-bold text-slate-600 block mb-1">Alamat Sekolah</label><input name="school_address" value="${esc(s.school_address)}" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" /></div>
                  <div><label class="text-[11px] font-bold text-slate-600 block mb-1">Tahun Ajaran Aktif</label><input name="academic_year" value="${esc(s.academic_year)}" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" /></div>
                  <div><label class="text-[11px] font-bold text-slate-600 block mb-1">Jatuh Tempo SPP (Tgl)</label><input name="spp_due_day" type="number" min="1" max="28" value="${esc(s.spp_due_day || 10)}" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" /></div>
                  <div><label class="text-[11px] font-bold text-slate-600 block mb-1">Tarif Catering TK (Rp/hadir)</label><input name="catering_rate" type="number" value="${esc(s.catering_rate || 10000)}" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" /></div>
                  <div><label class="text-[11px] font-bold text-slate-600 block mb-1">No. WA Tata Usaha</label><input name="wa_tu" value="${esc(s.wa_tu || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" /></div>
                </div>
                <label class="flex items-center gap-2.5 p-3 rounded-xl bg-teal-50 border border-teal-200 cursor-pointer">
                  <input type="checkbox" name="auto_deduct_catering" ${s.auto_deduct_catering !== false ? 'checked' : ''} class="w-4 h-4 accent-teal-600" />
                  <span class="text-xs font-semibold text-teal-900">Auto-Potong Saldo Catering TK saat Simpan Presensi (idempoten via <code>ref_key</code>)</span>
                </label>
                <div class="flex justify-end">
                  <button type="submit" class="px-5 py-2.5 rounded-xl bg-brand-800 text-white text-xs font-bold hover:bg-brand-900 transition">Simpan Pengaturan Umum</button>
                </div>
              </form>
            ` : tab === 'tarif' ? `
              <!-- 1. Master Tarif Dasar -->
              <div class="card p-5 space-y-3">
                <h3 class="text-sm font-bold text-slate-900">1. Master Tarif Dasar per Jenjang</h3>
                <div class="table-wrap">
                  <table class="data-table">
                    <thead><tr><th>Komponen</th><th>Jenjang</th><th>Kelas / Angkatan</th><th class="text-right">Nominal Dasar</th></tr></thead>
                    <tbody>
                      ${state.data.tarifs.map(t => `
                        <tr>
                          <td>${componentBadge(t.komponen)}</td>
                          <td>${jenjangBadge(t.jenjang)}</td>
                          <td class="text-xs">${esc(t.kelas_angkatan)}</td>
                          <td class="text-right">
                            <input type="number" id="tarif-${esc(t.tarif_id)}" value="${Number(t.nominal_dasar)}" class="w-32 text-right px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold" />
                          </td>
                        </tr>`).join('')}
                    </tbody>
                  </table>
                </div>
                <div class="flex justify-end"><button onclick="AdminViews.saveAllTarifs()" class="px-4 py-2 rounded-xl bg-brand-800 text-white text-xs font-bold">Simpan Tarif Dasar</button></div>
              </div>

              <!-- 2. Katalog Diskon -->
              <div class="card p-5 space-y-3">
                <div class="flex items-center justify-between">
                  <div>
                    <h3 class="text-sm font-bold text-slate-900">2. Katalog Diskon & Keringanan</h3>
                    <p class="text-[11px] text-slate-500">Berlaku otomatis sesuai cakupan komponen (tidak berlaku pada DSP & Catering TK).</p>
                  </div>
                  <button onclick="Modals.openDiskonModal()" class="px-3 py-1.5 rounded-lg bg-brand-50 text-brand-800 text-xs font-bold hover:bg-blue-100">+ Tambah Diskon</button>
                </div>
                <div class="table-wrap">
                  <table class="data-table">
                    <thead><tr><th>Kode</th><th>Kategori</th><th>Potongan</th><th>Cakupan</th><th>Status</th></tr></thead>
                    <tbody>
                      ${state.data.discounts.map(d => `
                        <tr>
                          <td class="font-mono text-xs font-bold">${esc(d.kode_diskon)}</td>
                          <td class="text-xs font-semibold">${esc(d.nama_kategori)}</td>
                          <td class="text-xs font-bold text-emerald-700">${d.tipe_potongan === 'PERCENT' ? `${d.besar_potongan}%` : formatRp(d.besar_potongan)}</td>
                          <td class="text-[11px]">${esc(d.cakupan_komponen)}</td>
                          <td>${statusBadge(d.status)}</td>
                        </tr>`).join('')}
                    </tbody>
                  </table>
                </div>
              </div>

              <!-- 3. Custom 1, 2, 3 Slots -->
              <div class="card p-5 space-y-3">
                <div>
                  <h3 class="text-sm font-bold text-slate-900">3. Tarif Custom / Override per Siswa (Custom 1, 2, 3)</h3>
                  <p class="text-[11px] text-slate-500">Prioritas tertinggi di server: override nilai <b>Custom Slot</b> mengalahkan tarif dasar & diskon reguler.</p>
                </div>
                <div class="space-y-3">
                  ${state.data.customSlots.map((slot, i) => `
                    <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end">
                      <div class="sm:col-span-2">
                        <label class="text-[10px] font-bold text-brand-800 uppercase block mb-1">${esc(slot.slot)} — Label</label>
                        <input id="cs-label-${i}" value="${esc(slot.label)}" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white font-semibold" />
                      </div>
                      <div>
                        <label class="text-[10px] font-bold text-slate-500 block mb-1">SPP Custom</label>
                        <input id="cs-spp-${i}" type="number" value="${Number(slot.spp_custom)}" class="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs bg-white font-bold" />
                      </div>
                      <div>
                        <label class="text-[10px] font-bold text-slate-500 block mb-1">DSP Custom</label>
                        <input id="cs-dsp-${i}" type="number" value="${Number(slot.dsp_custom)}" class="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs bg-white font-bold" />
                      </div>
                      <div class="flex gap-1.5 items-end">
                        <div class="flex-1">
                          <label class="text-[10px] font-bold text-slate-500 block mb-1">DU Custom</label>
                          <input id="cs-du-${i}" type="number" value="${Number(slot.daftar_ulang_custom)}" class="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs bg-white font-bold" />
                        </div>
                        <button onclick="AdminViews.saveCustomSlot(${i}, '${esc(slot.slot)}')" class="px-2.5 py-1.5 rounded-lg bg-brand-800 text-white text-xs font-bold shrink-0">Simpan</button>
                      </div>
                    </div>`).join('')}
                </div>
              </div>
            ` : tab === 'libur' ? `
              <!-- Kalender & Hari Libur Sekolah -->
              <div class="card p-5 space-y-4">
                <div>
                  <h3 class="text-sm font-bold text-slate-900">Tentukan Tanggal Libur Sekolah</h3>
                  <p class="text-xs text-slate-500">Tanggal libur otomatis tampil di kalender orang tua, tidak dihitung sebagai hari efektif presensi, dan tidak memotong saldo Catering TK.</p>
                </div>
                <form onsubmit="AdminViews.addHoliday(event)" class="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div>
                    <label class="text-[11px] font-bold text-slate-600 block mb-1">Tanggal Libur *</label>
                    <input name="tanggal" type="date" required value="${getTodayStr()}" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white font-semibold" />
                  </div>
                  <div class="sm:col-span-2">
                    <label class="text-[11px] font-bold text-slate-600 block mb-1">Keterangan Libur *</label>
                    <input name="keterangan" required placeholder="Contoh: Libur Semester / Hari Raya / Cuti Bersama" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white" />
                  </div>
                  <div class="flex gap-2">
                    <select name="jenjang" class="px-2.5 py-2 rounded-xl border border-slate-200 text-xs bg-white font-semibold flex-1">
                      <option value="SEMUA">TK & SD</option>
                      <option value="TK">TK Saja</option>
                      <option value="SD">SD Saja</option>
                    </select>
                    <button type="submit" class="px-4 py-2 rounded-xl bg-brand-800 text-white text-xs font-bold hover:bg-brand-900 shrink-0">+ Tambah</button>
                  </div>
                </form>

                <div class="table-wrap border border-slate-200 rounded-xl overflow-hidden">
                  <table class="data-table">
                    <thead><tr><th>Tanggal</th><th>Keterangan</th><th>Berlaku Untuk</th><th>Aksi</th></tr></thead>
                    <tbody>
                      ${(s.holidays || []).slice().sort((a, b) => a.tanggal.localeCompare(b.tanggal)).map(h => `
                        <tr class="bg-red-50/40">
                          <td class="text-xs font-bold text-red-900 whitespace-nowrap">${esc(formatDate(h.tanggal))}</td>
                          <td class="text-xs font-medium text-red-800">${esc(h.keterangan)}</td>
                          <td><span class="px-2 py-0.5 rounded text-[11px] font-bold bg-red-100 text-red-700">${esc(h.jenjang || 'SEMUA')}</span></td>
                          <td><button onclick="AdminViews.deleteHoliday('${esc(h.id)}')" class="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold">Hapus</button></td>
                        </tr>`).join('') || `<tr><td colspan="4">${emptyState('Belum ada tanggal libur diatur', 'Tambahkan tanggal libur di formulir atas.', 'calendar-off')}</td></tr>`}
                    </tbody>
                  </table>
                </div>
              </div>

              <!-- Pengaturan Kegiatan / Event Sekolah -->
              <div class="card p-5 space-y-4">
                <div>
                  <h3 class="text-sm font-bold text-slate-900">Tentukan Kegiatan / Event Sekolah</h3>
                  <p class="text-xs text-slate-500">Tambahkan agenda kegiatan sekolah (misal: Market Day, Outing Class, Pembagian Rapor). Ditampilkan di kalender orang tua.</p>
                </div>
                <form onsubmit="AdminViews.addEvent(event)" class="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end p-4 rounded-xl bg-blue-50/50 border border-blue-200">
                  <div>
                    <label class="text-[11px] font-bold text-brand-900 block mb-1">Tanggal *</label>
                    <input name="tanggal" type="date" required value="${getTodayStr()}" class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs bg-white font-semibold" />
                  </div>
                  <div class="sm:col-span-2">
                    <label class="text-[11px] font-bold text-brand-900 block mb-1">Nama Kegiatan / Event *</label>
                    <input name="nama" required placeholder="Contoh: Market Day / Outing Class / Rapor" class="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs bg-white" />
                  </div>
                  <div class="flex gap-2">
                    <select name="jenjang" class="px-2.5 py-2 rounded-xl border border-blue-200 text-xs bg-white font-semibold flex-1">
                      <option value="SEMUA">TK &amp; SD</option>
                      <option value="TK">TK Saja</option>
                      <option value="SD">SD Saja</option>
                    </select>
                    <button type="submit" class="px-4 py-2 rounded-xl bg-brand-800 text-white text-xs font-bold hover:bg-brand-900 shrink-0">+ Tambah</button>
                  </div>
                </form>
                <div class="table-wrap border border-slate-200 rounded-xl overflow-hidden">
                  <table class="data-table">
                    <thead><tr><th>Tanggal</th><th>Nama Kegiatan</th><th>Peserta</th><th>Aksi</th></tr></thead>
                    <tbody>
                      ${(s.school_events || []).slice().sort((a, b) => a.tanggal.localeCompare(b.tanggal)).map(ev => `
                        <tr class="bg-blue-50/30">
                          <td class="text-xs font-bold text-brand-900 whitespace-nowrap">${esc(formatDate(ev.tanggal))}</td>
                          <td class="text-xs font-medium text-slate-800">${esc(ev.nama)}</td>
                          <td><span class="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-100 text-brand-800">${esc(ev.jenjang || 'SEMUA')}</span></td>
                          <td><button onclick="AdminViews.deleteEvent('${esc(ev.id)}')" class="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold">Hapus</button></td>
                        </tr>`).join('') || `<tr><td colspan="4">${emptyState('Belum ada kegiatan sekolah', 'Tambahkan agenda kegiatan di formulir atas.', 'calendar-star')}</td></tr>`}
                    </tbody>
                  </table>
                </div>
              </div>

              <!-- Pengaturan Jumlah Total Catering TK Selama Satu Bulan (Otomatis Hari Kerja Efektif) -->
              <div class="card p-5 space-y-4">
                <div>
                  <h3 class="text-sm font-bold text-slate-900">Jumlah Total Catering TK per Bulan (Otomatis Hari Efektif)</h3>
                  <p class="text-xs text-slate-500">Saat bulan dipilih, total hari otomatis menyesuaikan <b>hari kerja efektif</b> (Senin–Jumat dikurangi libur nasional &amp; libur sekolah). Menambah/menghapus libur akan langsung mengubah angka efektifnya.</p>
                </div>
                ${(() => {
                  const selCatMo = state.ui.catQuotaMonth || getTodayStr().slice(0, 7);
                  const effDays = countEffectiveWorkDays(selCatMo, 'TK', s);
                  return `
                  <form onsubmit="AdminViews.saveCateringQuota(event)" class="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end p-4 rounded-xl bg-teal-50/60 border border-teal-200">
                    <div>
                      <label class="text-[11px] font-bold text-teal-900 block mb-1">Bulan *</label>
                      <input id="cat-quota-month" name="month" type="month" required value="${selCatMo}" onchange="AdminViews.onCatQuotaMonthChange(this.value)" class="w-full px-3 py-2 rounded-xl border border-teal-200 text-xs bg-white font-semibold" />
                    </div>
                    <div>
                      <label class="text-[11px] font-bold text-teal-900 block mb-1">Total Hari Kerja Efektif *</label>
                      <input id="cat-quota-days" name="days" type="number" min="0" max="31" required value="${effDays}" class="w-full px-3 py-2 rounded-xl border border-teal-200 text-xs bg-white font-bold" />
                    </div>
                    <button type="submit" class="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold hover:bg-teal-700">Simpan Total Catering</button>
                  </form>
                  <p class="text-[11px] text-teal-800">Hari kerja efektif bulan <b>${esc(selCatMo)}</b>: <b>${effDays} hari</b> (sudah otomatis dikurangi Sabtu/Minggu, tanggal merah nasional, &amp; libur sekolah).</p>`;
                })()}

                <div class="table-wrap border border-slate-200 rounded-xl overflow-hidden">
                  <table class="data-table">
                    <thead><tr><th>Bulan</th><th>Hari Kerja Efektif (Otomatis)</th><th>Estimasi Biaya Full</th><th>Aksi</th></tr></thead>
                    <tbody>
                      ${Object.keys(s.catering_monthly_quota || {}).sort().reverse().map(mk => {
                        const effCnt = countEffectiveWorkDays(mk, 'TK', s);
                        const rate = Number(s.catering_rate || 10000);
                        return `<tr>
                          <td class="text-xs font-bold text-slate-800">${esc(mk)}</td>
                          <td class="text-xs font-bold text-teal-700">${effCnt} Hari <span class="text-[10px] font-normal text-slate-400">(simpanan: ${Number(s.catering_monthly_quota[mk] || 0)})</span></td>
                          <td class="text-xs font-semibold text-slate-600">${formatRp(effCnt * rate)} / siswa (Full)</td>
                          <td><button onclick="AdminViews.deleteCateringQuota('${esc(mk)}')" class="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold">Hapus</button></td>
                        </tr>`;
                      }).join('') || `<tr><td colspan="4">${emptyState('Belum ada kuota catering bulanan diatur', 'Gunakan formulir di atas untuk mengatur jumlah hari catering per bulan.', 'utensils')}</td></tr>`}
                    </tbody>
                  </table>
                </div>
              </div>

              <!-- Daftar Tanggal Merah Nasional Indonesia -->
              <div class="card p-5 space-y-3">
                <h3 class="text-sm font-bold text-slate-900">Tanggal Merah Nasional Indonesia (Otomatis Aktif)</h3>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1 text-[11px]">
                  ${ID_NATIONAL_HOLIDAYS.filter(h => h.tanggal.startsWith('2026') || h.tanggal.startsWith('2027')).map(h => `
                    <div class="px-3 py-2 rounded-lg bg-red-50/70 border border-red-100 flex items-center justify-between gap-2">
                      <span class="font-bold text-red-800 whitespace-nowrap">${esc(formatDate(h.tanggal, 'short'))}</span>
                      <span class="text-red-700 truncate">${esc(h.keterangan)}</span>
                    </div>`).join('')}
                </div>
              </div>
            ` : tab === 'bantuan' ? `
              <!-- Pengaturan Bantuan & Kontak Sekolah oleh Admin -->
              ${(() => {
                const hc = s.help_config || {};
                const faqs = Array.isArray(hc.faqs) ? hc.faqs : [];
                return `
                <form onsubmit="AdminViews.saveHelpConfig(event)" class="card p-5 space-y-4">
                  <div>
                    <h3 class="text-sm font-bold text-slate-900">Setting Bantuan & Kontak Sekolah (Portal Orang Tua)</h3>
                    <p class="text-xs text-slate-500">Atur kontak WhatsApp, jam layanan Tata Usaha, dan kartu bantuan tambahan yang tampil di menu Bantuan & Kontak.</p>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                    <div><label class="font-bold text-slate-600 block mb-1">Judul Kartu Kontak Utama</label><input name="tu_title" value="${esc(hc.tu_title || 'Tata Usaha & Keuangan')}" class="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
                    <div><label class="font-bold text-slate-600 block mb-1">Nomor WA Tata Usaha</label><input name="wa_tu" value="${esc(s.wa_tu || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono" /></div>
                    <div class="sm:col-span-2"><label class="font-bold text-slate-600 block mb-1">Deskripsi Kartu Tata Usaha</label><input name="tu_desc" value="${esc(hc.tu_desc || 'Konfirmasi SPP, DSP, Daftar Ulang & Buku Induk')}" class="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
                    <div class="sm:col-span-2"><label class="font-bold text-slate-600 block mb-1">Jam Layanan TU</label><input name="operating_hours" value="${esc(s.operating_hours || 'Sen–Jum, 07.30–14.30 WIB')}" class="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
                  </div>

                  <div class="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
                    <label class="flex items-center gap-2 cursor-pointer font-bold text-slate-800">
                      <input type="checkbox" name="extra_enabled" ${hc.extra_enabled ? 'checked' : ''} class="w-4 h-4 accent-brand-800" />
                      Tampilkan Kartu Kontak Tambahan (misal: Layanan Informasi / Kepala Sekolah / PPDB)
                    </label>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div><label class="font-bold text-slate-600 block mb-1">Judul Kartu</label><input name="extra_title" value="${esc(hc.extra_title || 'Layanan Informasi & PPDB')}" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" /></div>
                      <div><label class="font-bold text-slate-600 block mb-1">Nomor WhatsApp</label><input name="extra_wa" value="${esc(hc.extra_wa || '')}" placeholder="62812..." class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono" /></div>
                      <div><label class="font-bold text-slate-600 block mb-1">Deskripsi Singkat</label><input name="extra_desc" value="${esc(hc.extra_desc || 'Informasi sekolah & pendaftaran')}" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" /></div>
                    </div>
                  </div>
                  <div class="flex justify-end"><button type="submit" class="px-5 py-2.5 rounded-xl bg-brand-800 text-white text-xs font-bold">Simpan Pengaturan Kontak</button></div>
                </form>

                <div class="card p-5 space-y-4">
                  <h3 class="text-sm font-bold text-slate-900">Kelola Daftar FAQ (Pertanyaan Umum)</h3>
                  <form onsubmit="AdminViews.addFaq(event)" class="space-y-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                    <input name="q" required placeholder="Pertanyaan baru (misal: Kapan pembagian rapor?)" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold" />
                    <div class="flex gap-2">
                      <input name="a" required placeholder="Jawaban singkat dan jelas..." class="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-white" />
                      <button type="submit" class="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold shrink-0">+ Tambah FAQ</button>
                    </div>
                  </form>
                  <div class="space-y-2">
                    ${faqs.map((f, idx) => `
                      <div class="p-3 rounded-xl border border-slate-200 flex items-start justify-between gap-3 text-xs">
                        <div>
                          <p class="font-bold text-slate-900">${esc(f.q)}</p>
                          <p class="text-slate-600 mt-0.5">${esc(f.a)}</p>
                        </div>
                        <button onclick="AdminViews.deleteFaq(${idx})" class="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 font-semibold shrink-0 hover:bg-red-100">Hapus</button>
                      </div>`).join('') || `<p class="text-xs text-slate-400">Belum ada FAQ tersimpan.</p>`}
                  </div>
                </div>`;
              })()}
            ` : `
              <!-- Performa, Cache & Koneksi LIVE Apps Script -->
              <div class="card p-5 space-y-4">
                <div class="flex items-center justify-between">
                  <h3 class="text-sm font-bold text-slate-900">Koneksi Backend Google Apps Script</h3>
                  <span class="px-2.5 py-1 rounded-full text-[11px] font-bold ${isLive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}">
                    ${isLive ? 'MODE LIVE (GAS)' : 'MODE DEMO (LOCAL)'}
                  </span>
                </div>
                <p class="text-xs text-slate-500">Tempel Web App URL dari Google Apps Script (berakhiran <code>/exec</code>) untuk menyambungkan frontend GitHub Pages ini langsung ke Google Sheets & Google Drive milik sekolah.</p>
                <div class="flex flex-col sm:flex-row gap-2">
                  <input id="gas-url-input" type="url" value="${esc(gasUrl)}" placeholder="https://script.google.com/macros/s/AKfycb.../exec" class="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono" />
                  <button onclick="AdminViews.testGasUrl()" class="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50">Test Koneksi</button>
                  <button onclick="AdminViews.saveGasUrl()" class="px-4 py-2 rounded-xl bg-brand-800 text-white text-xs font-bold hover:bg-brand-900">Simpan & Aktifkan</button>
                </div>
                ${isLive ? `<button onclick="AdminViews.switchToDemoMode()" class="text-xs font-semibold text-red-600 hover:underline">Putuskan koneksi & kembali ke Mode Demo lokal</button>` : ''}
              </div>

              <div class="card p-5 space-y-3">
                <h3 class="text-sm font-bold text-slate-900">Performa & CacheService</h3>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div class="p-3 rounded-xl bg-slate-50 border border-slate-200"><span class="text-slate-500 block">Cache TTL</span><b class="text-slate-900 text-sm">${esc(s.cache_ttl_min || 15)} Menit</b></div>
                  <div class="p-3 rounded-xl bg-slate-50 border border-slate-200"><span class="text-slate-500 block">Batch Sheets I/O</span><b class="text-emerald-700 text-sm">Aktif (setValues)</b></div>
                </div>
                <div class="flex flex-wrap gap-2 pt-2">
                  <button onclick="App.sync(true)" class="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold hover:bg-brand-800 transition flex items-center gap-1.5">
                    <i data-lucide="refresh-cw" class="w-4 h-4"></i> Bersihkan Cache & Sinkronisasi Ulang
                  </button>
                  <button onclick="AdminViews.resetDemo()" class="px-4 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-bold hover:bg-red-100 transition">Reset Data Demo</button>
                </div>
              </div>
            `}
          </div>

          <!-- Right Panel: Status Koneksi & Audit Log -->
          <div class="card p-5 space-y-4 h-fit">
            <h3 class="text-sm font-bold text-slate-900">Status Koneksi & Audit</h3>
            <div class="space-y-2 text-xs">
              <div class="flex justify-between"><span class="text-slate-500">Mode Aktif</span><b class="${isLive ? 'text-emerald-700' : 'text-amber-700'}">${isLive ? 'Live Google Sheets' : 'Demo LocalStorage'}</b></div>
              <div class="flex justify-between"><span class="text-slate-500">Latensi Sinkronisasi</span><b class="font-mono">${state.syncMeta.latencyMs || 12} ms</b></div>
              <div class="flex justify-between"><span class="text-slate-500">Status Cache</span><b class="text-teal-700">${state.syncMeta.fromCache ? 'Hit (Lokal Cepat)' : 'Fresh Sync'}</b></div>
              <div class="flex justify-between"><span class="text-slate-500">Spreadsheet ID</span><b class="font-mono text-[10px] truncate max-w-[140px]" title="${esc(s.spreadsheet_id)}">${esc((s.spreadsheet_id || '').slice(0, 14))}…</b></div>
            </div>
            <div class="pt-3 border-t border-slate-100">
              <p class="text-[11px] font-bold text-slate-500 uppercase mb-2">Log Audit Terbaru</p>
              <div class="space-y-2 max-h-64 overflow-y-auto pr-1">
                ${(state.data.auditLogs || []).slice(0, 8).map(l => `
                  <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                    <div class="flex justify-between text-[10px] text-slate-400"><b class="text-slate-700">${esc(l.action)}</b><span>${esc(String(l.timestamp).slice(11, 16))}</span></div>
                    <p class="text-[11px] text-slate-600 mt-0.5 leading-snug">${esc(l.detail)}</p>
                  </div>`).join('')}
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }

  // ==================== ACTION HANDLERS ====================
  function markAllPresent(kelas) {
    const roster = App.state.data.students.filter(s => s.kelas === kelas);
    const draft = {};
    roster.forEach(s => { draft[s.student_id] = { status_hadir: 'Hadir', keterangan: '' }; });
    App.setUi('attDraft', draft);
    Utils.toast(`Semua siswa ${kelas} ditandai Hadir. Klik Simpan untuk menyimpan.`, 'info');
  }

  function setAttendanceDraft(studentId, status) {
    const draft = { ...(App.state.ui.attDraft || {}) };
    const existing = draft[studentId] || {};
    draft[studentId] = { ...existing, status_hadir: status };
    App.setUi('attDraft', draft);
  }

  function setAttendanceNote(studentId, status, note) {
    const draft = { ...(App.state.ui.attDraft || {}) };
    draft[studentId] = { status_hadir: status, keterangan: note };
    App.setUi('attDraft', draft, true);
  }

  async function saveAttendance(tanggal, kelas) {
    const roster = App.state.data.students.filter(s => s.kelas === kelas);
    const draft = App.state.ui.attDraft || {};
    const jenjang = roster[0] ? roster[0].jenjang : 'TK';
    const records = roster.map(s => {
      const ex = App.state.data.attendance.find(a => a.tanggal === tanggal && a.student_id === s.student_id);
      const d = draft[s.student_id];
      return {
        student_id: s.student_id,
        status_hadir: d ? d.status_hadir : (ex ? ex.status_hadir : 'Hadir'),
        keterangan: d ? (d.keterangan || '') : (ex ? (ex.keterangan || '') : '')
      };
    });
    try {
      const res = await API.saveAttendanceBatch({ tanggal, kelas, jenjang, records }, App.state.session);
      App.setUi('attDraft', {}, true);
      await App.sync(true);
      Utils.toast(`Presensi ${kelas} berhasil disimpan & cache disegarkan!`, 'success');
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  async function verifyTopup(txId, decision) {
    try {
      await API.verifyCateringTopup({ tx_id: txId, decision }, App.state.session);
      await App.sync(true);
      Utils.toast(decision === 'APPROVE' ? 'Top-Up diverifikasi & saldo bertambah!' : 'Top-Up ditolak.', decision === 'APPROVE' ? 'success' : 'warning');
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  async function saveGeneralSettings(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = {
      school_name: fd.get('school_name'),
      npsn: fd.get('npsn'),
      school_address: fd.get('school_address'),
      academic_year: fd.get('academic_year'),
      spp_due_day: Number(fd.get('spp_due_day') || 10),
      catering_rate: Number(fd.get('catering_rate') || 10000),
      wa_tu: fd.get('wa_tu'),
      auto_deduct_catering: fd.get('auto_deduct_catering') === 'on'
    };
    try {
      await API.saveSettings(payload, App.state.session);
      await App.sync(true);
      Utils.toast('Pengaturan umum disimpan & cache disegarkan.', 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function saveAllTarifs() {
    const tarifs = App.state.data.tarifs.map(t => ({
      ...t,
      nominal_dasar: Number((document.getElementById(`tarif-${t.tarif_id}`) || {}).value || t.nominal_dasar)
    }));
    try {
      await API.saveTarifMaster({ tarifs }, App.state.session);
      await App.sync(true);
      Utils.toast('Master Tarif Dasar diperbarui & diterapkan ke kalkulasi tagihan.', 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function saveCustomSlot(idx, slotName) {
    const payload = {
      slot: slotName,
      label: document.getElementById(`cs-label-${idx}`).value,
      spp_custom: Number(document.getElementById(`cs-spp-${idx}`).value || 0),
      dsp_custom: Number(document.getElementById(`cs-dsp-${idx}`).value || 0),
      daftar_ulang_custom: Number(document.getElementById(`cs-du-${idx}`).value || 0)
    };
    try {
      await API.saveCustomSlot(payload, App.state.session);
      await App.sync(true);
      Utils.toast(`${slotName} berhasil disimpan!`, 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function testGasUrl() {
    const url = (document.getElementById('gas-url-input') || {}).value;
    try {
      const res = await API.testConnection(url);
      Utils.toast(`Terhubung ke ${res.app || 'GAS API'} (${res.latencyMs} ms)!`, 'success');
    } catch (err) {
      Utils.toast('Gagal terhubung: ' + err.message, 'error');
    }
  }

  function saveGasUrl() {
    const url = (document.getElementById('gas-url-input') || {}).value.trim();
    if (!url.startsWith('https://script.google.com/')) {
      Utils.toast('URL Web App Apps Script harus diawali https://script.google.com/', 'warning');
      return;
    }
    localStorage.setItem(SIAKAD_CONFIG.STORAGE_KEYS.RUNTIME_API_URL, url);
    Utils.toast('Mode LIVE diaktifkan! Silakan login ulang dengan akun Sheets Anda.', 'success');
    setTimeout(() => App.logout(), 900);
  }

  function switchToDemoMode() {
    localStorage.removeItem(SIAKAD_CONFIG.STORAGE_KEYS.RUNTIME_API_URL);
    Utils.toast('Kembali ke Mode Demo lokal.', 'info');
    setTimeout(() => App.logout(), 600);
  }

  async function resetDemo() {
    API.resetDemoDb();
    await App.sync(true);
    Utils.toast('Data demo berhasil direset ke kondisi awal (148 siswa).', 'success');
  }

  async function deleteStudent(studentId, nama) {
    if (!confirm(`Yakin ingin menghapus data siswa "${nama}" dari Buku Induk? Akun login siswa terkait juga akan ikut dihapus.`)) return;
    try {
      await API.deleteStudent(studentId, App.state.session, true);
      await App.sync(true);
      Utils.toast(`Data siswa "${nama}" berhasil dihapus.`, 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  function toggleSelectStudent(studentId, checked) {
    const cur = new Set(Array.isArray(App.state.ui.selectedStudents) ? App.state.ui.selectedStudents : []);
    if (checked) cur.add(studentId);
    else cur.delete(studentId);
    App.setUi('selectedStudents', [...cur]);
  }

  function toggleAllStudents(checked, ids) {
    const cur = new Set(Array.isArray(App.state.ui.selectedStudents) ? App.state.ui.selectedStudents : []);
    (ids || []).forEach(id => { if (checked) cur.add(id); else cur.delete(id); });
    App.setUi('selectedStudents', [...cur]);
  }

  async function deleteSelectedStudents() {
    const ids = Array.isArray(App.state.ui.selectedStudents) ? App.state.ui.selectedStudents : [];
    if (!ids.length) return;
    if (!confirm(`Yakin ingin menghapus ${ids.length} siswa terpilih beserta akun loginnya?`)) return;
    try {
      await API.deleteStudentsBatch(ids, App.state.session, true);
      App.setUi('selectedStudents', [], true);
      await App.sync(true);
      Utils.toast(`${ids.length} data siswa berhasil dihapus.`, 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function deleteStudentsInClass() {
    const sel = document.getElementById('del-class-select');
    const kelas = sel ? sel.value : '';
    if (!kelas) { Utils.toast('Pilih kelas yang ingin dihapus dulu.', 'warning'); return; }
    const count = (App.state.data.students || []).filter(s => s.kelas === kelas).length;
    if (!count) { Utils.toast(`Tidak ada siswa di kelas ${kelas}.`, 'info'); return; }
    if (!confirm(`Yakin ingin menghapus SELURUH ${count} siswa di kelas "${kelas}" beserta akun loginnya?`)) return;
    try {
      await API.deleteStudentsByClass(kelas, App.state.session, true);
      await App.sync(true);
      Utils.toast(`${count} siswa kelas ${kelas} berhasil dihapus.`, 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function approveDataChange(reqId) {
    try {
      await API.completeDataChangeRequest(reqId, App.state.session);
      await App.sync(true);
      Utils.toast('Perubahan data diterapkan & ditandai Selesai!', 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function removeDataChange(reqId) {
    if (!confirm('Hapus ajuan perubahan data ini?')) return;
    try {
      await API.deleteDataChangeRequest(reqId, App.state.session);
      await App.sync(true);
      Utils.toast('Ajuan perubahan data dihapus.', 'info');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  function toggleSelectAccount(userId, checked) {
    const cur = new Set(Array.isArray(App.state.ui.selectedAccounts) ? App.state.ui.selectedAccounts : []);
    if (checked) cur.add(userId);
    else cur.delete(userId);
    App.setUi('selectedAccounts', [...cur]);
  }

  function toggleAllAccounts(checked, ids) {
    const cur = new Set(Array.isArray(App.state.ui.selectedAccounts) ? App.state.ui.selectedAccounts : []);
    (ids || []).forEach(id => { if (checked) cur.add(id); else cur.delete(id); });
    App.setUi('selectedAccounts', [...cur]);
  }

  async function deleteSelectedAccounts() {
    const ids = Array.isArray(App.state.ui.selectedAccounts) ? App.state.ui.selectedAccounts : [];
    if (!ids.length) return;
    if (!confirm(`Yakin ingin menghapus ${ids.length} akun terpilih?`)) return;
    try {
      await API.deleteUsersBatch(ids, App.state.session);
      App.setUi('selectedAccounts', [], true);
      await App.sync(true);
      Utils.toast(`${ids.length} akun berhasil dihapus.`, 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function resetPasswordDefault(userId, username) {
    if (!confirm(`Reset password akun "${username}" ke default "123"?`)) return;
    try {
      await API.resetUserPassword(userId, '123', App.state.session);
      await App.sync(true);
      Utils.toast(`Password "${username}" berhasil direset ke: 123`, 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  function onCatQuotaMonthChange(monthKey) {
    App.setUi('catQuotaMonth', monthKey, false);
  }

  async function addEvent(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const cur = [...(App.state.data.settings.school_events || [])];
    cur.push({
      id: 'EVT-' + Date.now(),
      tanggal: fd.get('tanggal'),
      nama: fd.get('nama'),
      jenjang: fd.get('jenjang') || 'SEMUA'
    });
    try {
      await API.saveSettings({ school_events: cur }, App.state.session);
      await App.sync(true);
      Utils.toast('Kegiatan sekolah berhasil ditambahkan!', 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function deleteEvent(evId) {
    const cur = (App.state.data.settings.school_events || []).filter(ev => ev.id !== evId);
    try {
      await API.saveSettings({ school_events: cur }, App.state.session);
      await App.sync(true);
      Utils.toast('Kegiatan sekolah dihapus.', 'info');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function saveCateringQuota(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const month = String(fd.get('month') || '').trim();
    const days = Number(fd.get('days') || 0);
    if (!month) return;
    const cur = { ...(App.state.data.settings.catering_monthly_quota || {}) };
    cur[month] = days;
    try {
      await API.saveSettings({ catering_monthly_quota: cur }, App.state.session);
      await App.sync(true);
      Utils.toast(`Total Catering bulan ${month} disimpan (${days} hari).`, 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function deleteCateringQuota(month) {
    const cur = { ...(App.state.data.settings.catering_monthly_quota || {}) };
    delete cur[month];
    try {
      await API.saveSettings({ catering_monthly_quota: cur }, App.state.session);
      await App.sync(true);
      Utils.toast(`Kuota catering bulan ${month} dihapus.`, 'info');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function deleteAccount(userId, username) {
    if (!confirm(`Yakin ingin menghapus akun "${username}"?`)) return;
    try {
      await API.deleteUser(userId, App.state.session);
      await App.sync(true);
      Utils.toast(`Akun "${username}" berhasil dihapus.`, 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function deleteClass(classId, namaKelas, studentCount) {
    if (studentCount > 0 && !confirm(`Kelas "${namaKelas}" masih memiliki ${studentCount} siswa. Tetap hapus dari daftar kelas?`)) return;
    if (studentCount === 0 && !confirm(`Hapus kelas "${namaKelas}"?`)) return;
    try {
      await API.deleteClass(classId, App.state.session);
      await App.sync(true);
      Utils.toast(`Kelas "${namaKelas}" dihapus.`, 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function generateMissingStudentAccounts() {
    const users = App.state.data.users || [];
    const students = App.state.data.students || [];
    const missing = students.filter(s => !users.some(u => u.student_id === s.student_id && u.role === 'PARENT'));
    if (!missing.length) return;
    for (const s of missing) {
      await API.saveStudent({ ...s, auto_create_account: true }, App.state.session);
    }
    await App.sync(true);
    Utils.toast(`${missing.length} akun siswa otomatis berhasil dibuat!`, 'success');
  }

  async function addHoliday(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const cur = [...(App.state.data.settings.holidays || [])];
    cur.push({
      id: 'HOL-' + Date.now(),
      tanggal: fd.get('tanggal'),
      keterangan: fd.get('keterangan'),
      jenjang: fd.get('jenjang') || 'SEMUA'
    });
    try {
      await API.saveSettings({ holidays: cur }, App.state.session);
      await App.sync(true);
      Utils.toast('Tanggal libur berhasil ditambahkan!', 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function deleteHoliday(holId) {
    const cur = (App.state.data.settings.holidays || []).filter(h => h.id !== holId);
    try {
      await API.saveSettings({ holidays: cur }, App.state.session);
      await App.sync(true);
      Utils.toast('Tanggal libur dihapus.', 'info');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function saveHelpConfig(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const oldHc = App.state.data.settings.help_config || {};
    const help_config = {
      ...oldHc,
      tu_title: fd.get('tu_title'),
      tu_desc: fd.get('tu_desc'),
      extra_enabled: fd.get('extra_enabled') === 'on',
      extra_title: fd.get('extra_title'),
      extra_wa: fd.get('extra_wa'),
      extra_desc: fd.get('extra_desc')
    };
    try {
      await API.saveSettings({
        wa_tu: fd.get('wa_tu'),
        operating_hours: fd.get('operating_hours'),
        help_config
      }, App.state.session);
      await App.sync(true);
      Utils.toast('Pengaturan Bantuan & Kontak Sekolah disimpan!', 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function addFaq(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const oldHc = App.state.data.settings.help_config || {};
    const faqs = [...(Array.isArray(oldHc.faqs) ? oldHc.faqs : []), { q: fd.get('q'), a: fd.get('a') }];
    try {
      await API.saveSettings({ help_config: { ...oldHc, faqs } }, App.state.session);
      await App.sync(true);
      Utils.toast('FAQ baru ditambahkan!', 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function deleteFaq(idx) {
    const oldHc = App.state.data.settings.help_config || {};
    const faqs = (oldHc.faqs || []).filter((_, i) => i !== idx);
    try {
      await API.saveSettings({ help_config: { ...oldHc, faqs } }, App.state.session);
      await App.sync(true);
      Utils.toast('FAQ dihapus.', 'info');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  function exportSiswaExcel() {
    const rows = (App.state.data.students || []).map(s => ({
      NISN: s.nisn, NIS: s.nis, 'Nama Lengkap': s.nama_lengkap, 'Nama Panggilan': s.nama_panggilan || '',
      Gender: s.jenis_kelamin || 'L', 'Tanggal Lahir': s.tanggal_lahir || '', 'Tempat Tanggal Lahir': s.ttl || '',
      Agama: s.agama || 'Islam', 'Anak Ke': s.anak_ke || '', Alamat: s.alamat || '', 'Golongan Darah': s.golongan_darah || '',
      'Status Keluarga': s.status_keluarga || 'Anak Kandung', Jenjang: s.jenjang, Kelas: s.kelas,
      'Tanggal Masuk': s.tanggal_masuk || '', 'Nama Ayah': s.nama_ayah || '', 'Pekerjaan Ayah': s.pekerjaan_ayah || '',
      'Nama Ibu / Wali': s.nama_ibu_wali, 'Pekerjaan Ibu': s.pekerjaan_ibu || '', 'No. WA': s.no_wa,
      'Alamat Wali': s.alamat_wali || '', 'No. Akta Kelahiran': s.no_akta_kelahiran || '', 'No. KK': s.no_kk || '',
      'Asal Sekolah': s.asal_sekolah || '', 'Catatan Alergi': s.catatan_alergi || '',
      'Status Catering': s.catering_tipe, 'Hari Catering': s.catering_hari || '',
      'Kode Diskon': s.kode_diskon || '', 'Custom Slot': s.custom_slot || '', Status: s.status
    }));
    Utils.exportToExcel(rows, 'data-siswa-siakad-mandiri.xlsx', 'Buku_Induk');
  }

  function exportLaporanExcel(mode = 'umum') {
    if (mode === 'catering') {
      const rows = (App.state.data.cateringTx || []).filter(c => c.tipe === 'TOPUP' && c.status === 'Terverifikasi').map(c => {
        const s = App.state.data.students.find(x => x.student_id === c.student_id);
        return {
          'No. Kwitansi': c.no_kwitansi, Tanggal: c.tanggal,
          Siswa: s ? s.nama_lengkap : c.student_id, Kelas: s ? s.kelas : '-',
          Komponen: 'CATERING_TK', Nominal: c.nominal, Metode: c.metode_bank, Status: c.status
        };
      });
      Utils.exportToExcel(rows, 'laporan-catering-tk.xlsx', 'Catering_TK');
      return;
    }
    const rows = (App.state.data.payments || []).filter(p => VALID_STATUS.includes(p.status)).map(p => {
      const s = App.state.data.students.find(x => x.student_id === p.student_id);
      return {
        'No. Kwitansi': p.no_kwitansi, Tanggal: p.tanggal_verifikasi || p.tanggal_upload,
        Siswa: s ? s.nama_lengkap : p.student_id, Kelas: s ? s.kelas : '-',
        Komponen: p.jenis, Periode: p.periode, 'Nominal Bayar': p.nominal_bayar,
        'Sisa Tagihan': p.sisa_tagihan, Metode: p.metode_bank, Status: p.status
      };
    });
    Utils.exportToExcel(rows, 'laporan-spp-dsp-du.xlsx', 'SPP_DSP_DU');
  }

  return {
    renderBeranda, renderSiswa, renderPresensi, renderVerifikasi, renderCatering, renderLaporan, renderAkunKelas, renderPengaturan,
    markAllPresent, setAttendanceDraft, setAttendanceNote, saveAttendance, verifyTopup,
    saveGeneralSettings, saveAllTarifs, saveCustomSlot, testGasUrl, saveGasUrl, switchToDemoMode, resetDemo,
    deleteStudent, toggleSelectStudent, toggleAllStudents, deleteSelectedStudents, deleteStudentsInClass,
    approveDataChange, removeDataChange,
    deleteAccount, toggleSelectAccount, toggleAllAccounts, deleteSelectedAccounts, resetPasswordDefault,
    deleteClass, generateMissingStudentAccounts,
    addHoliday, deleteHoliday, addEvent, deleteEvent,
    onCatQuotaMonthChange, saveCateringQuota, deleteCateringQuota, saveHelpConfig, addFaq, deleteFaq,
    exportSiswaExcel, exportLaporanExcel
  };
})();
