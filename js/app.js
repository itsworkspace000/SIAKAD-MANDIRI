/**
 * SIAKAD MANDIRI — Main Application Controller (Router, Auth, Cache-First Sync & Layout)
 */
window.App = (function () {
  const { esc, formatRp } = window.Utils;
  const { avatar, refreshIcons } = window.UI;
  const CFG = window.SIAKAD_CONFIG;

  const state = {
    session: null,
    data: null,
    route: 'beranda',
    sidebarOpen: false,
    payMenuOpen: true,
    syncMeta: { latencyMs: 12, fromCache: true, syncedAt: '' },
    ui: {}
  };

  // ==================== PERSIST SESSION ====================
  function loadSession() {
    try {
      const raw = sessionStorage.getItem(CFG.STORAGE_KEYS.SESSION);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return null;
  }

  function saveSession(sess) {
    state.session = sess;
    try {
      if (sess) sessionStorage.setItem(CFG.STORAGE_KEYS.SESSION, JSON.stringify(sess));
      else sessionStorage.removeItem(CFG.STORAGE_KEYS.SESSION);
    } catch (_) {}
  }

  // ==================== LOADING SPINNER OVERLAY ====================
  let loadingCount = 0;
  function showLoading(message = 'Memuat data...') {
    loadingCount++;
    let el = document.getElementById('global-loader');
    if (!el) {
      el = document.createElement('div');
      el.id = 'global-loader';
      el.className = 'fixed inset-0 z-[200] bg-slate-900/35 backdrop-blur-[1px] flex items-center justify-center p-4';
      el.innerHTML = `
        <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 px-6 py-5 flex items-center gap-3.5 max-w-xs w-full">
          <div class="w-8 h-8 rounded-full border-4 border-brand-100 border-t-brand-800 animate-spin shrink-0"></div>
          <div class="min-w-0">
            <p id="global-loader-text" class="text-xs font-extrabold text-slate-900 truncate"></p>
            <p class="text-[10px] text-slate-400">Mohon tunggu sebentar...</p>
          </div>
        </div>`;
      document.body.appendChild(el);
    }
    const txt = document.getElementById('global-loader-text');
    if (txt) txt.textContent = message;
    el.classList.remove('hidden');
  }

  function hideLoading() {
    loadingCount = Math.max(0, loadingCount - 1);
    if (loadingCount === 0) {
      const el = document.getElementById('global-loader');
      if (el) el.classList.add('hidden');
    }
  }

  async function withLoading(message, fn) {
    showLoading(message);
    try {
      return await fn();
    } finally {
      hideLoading();
    }
  }

  // ==================== LOGIN SCREEN ====================
  function renderLogin() {
    const isLive = CFG.isLiveMode();
    document.getElementById('app').innerHTML = `
      <div class="min-h-screen bg-gradient-to-br from-slate-100 via-blue-50/70 to-slate-200 flex items-center justify-center p-4">
        <div class="w-full max-w-md bg-white rounded-3xl shadow-xl border border-slate-200/80 p-7 sm:p-9 animate-fade-in">
          <div class="flex items-center justify-between gap-3 pb-5 mb-5 border-b border-slate-100">
            <div class="flex items-center gap-3">
              <div class="w-11 h-11 rounded-2xl bg-brand-800 text-white flex items-center justify-center shrink-0 shadow-sm">
                <i data-lucide="shield-check" class="w-6 h-6 text-teal-300"></i>
              </div>
              <div>
                <h1 class="text-lg font-extrabold text-brand-900 tracking-tight leading-tight">SIAKAD MANDIRI</h1>
                <p class="text-[11px] text-slate-500">Sistem Informasi Sekolah • TK & SD</p>
              </div>
            </div>
            <span class="px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 ${isLive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}">${isLive ? 'LIVE GAS' : 'DEMO'}</span>
          </div>

          <div class="mb-5">
            <h2 class="text-lg font-extrabold text-slate-900">Masuk ke Portal</h2>
            <p class="text-xs text-slate-500 mt-0.5">${isLive ? 'Terhubung ke Google Apps Script & Google Sheets' : 'Gunakan akun siswa (nama + tgl lahir), guru, atau pilih masuk cepat'}</p>
          </div>

          <form onsubmit="App.handleLogin(event)" class="space-y-3.5">
            <div>
              <label class="text-xs font-bold text-slate-600 block mb-1">Username</label>
              <input name="username" required placeholder="Contoh: admin / ahmad_fauz1403 / guru_tkb" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600" />
            </div>
            <div>
              <label class="text-xs font-bold text-slate-600 block mb-1">Password</label>
              <input name="password" type="password" ${isLive ? 'required' : ''} minlength="3" placeholder="${isLive ? 'Masukkan password (min. 3 karakter)' : 'Password / 123 / DDMMYYYY'}" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600" />
            </div>
            <button type="submit" class="w-full py-3 rounded-xl bg-brand-800 hover:bg-brand-900 text-white text-sm font-bold shadow-md transition">Masuk Sekarang</button>
          </form>

          ${!isLive ? `
          <div class="mt-6 pt-5 border-t border-slate-100">
            <p class="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">Masuk Cepat Mode Demo (Pilih Peran)</p>
            <div class="grid grid-cols-2 gap-2">
              <button onclick="App.quickLogin('admin')" class="p-2.5 rounded-xl border border-slate-200 hover:border-brand-600 hover:bg-brand-50/50 text-left transition">
                <p class="text-xs font-bold text-brand-900">Admin / TU</p>
                <p class="text-[10px] text-slate-500">Full Akses</p>
              </button>
              <button onclick="App.quickLogin('kesiswaan')" class="p-2.5 rounded-xl border border-slate-200 hover:border-indigo-500 hover:bg-indigo-50/50 text-left transition">
                <p class="text-xs font-bold text-indigo-800">Kesiswaan</p>
                <p class="text-[10px] text-slate-500">Lihat Semua Kelas</p>
              </button>
              <button onclick="App.quickLogin('guru_tkb')" class="p-2.5 rounded-xl border border-slate-200 hover:border-teal-500 hover:bg-teal-50/50 text-left transition">
                <p class="text-xs font-bold text-teal-800">Wali Kelas</p>
                <p class="text-[10px] text-slate-500">TK-B (Bintang)</p>
              </button>
              <button onclick="App.quickLogin('ortu_tk')" class="p-2.5 rounded-xl border border-slate-200 hover:border-teal-500 hover:bg-teal-50/50 text-left transition">
                <p class="text-xs font-bold text-teal-800">Orang Tua (TK)</p>
                <p class="text-[10px] text-slate-500">Ahmad Fauzi</p>
              </button>
              <button onclick="App.quickLogin('ortu_sd')" class="col-span-2 p-2.5 rounded-xl border border-slate-200 hover:border-indigo-500 hover:bg-indigo-50/50 text-left transition flex items-center justify-between">
                <div>
                  <p class="text-xs font-bold text-indigo-800">Orang Tua (SD)</p>
                  <p class="text-[10px] text-slate-500">Siti Nurhaliza (SD-3) • Tanpa Catering</p>
                </div>
                <i data-lucide="arrow-right" class="w-4 h-4 text-slate-400"></i>
              </button>
            </div>
          </div>` : ''}
        </div>
      </div>`;
    refreshIcons();
  }

  async function handleLogin(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    await doLogin(fd.get('username'), fd.get('password') || '');
  }

  async function quickLogin(username) {
    await doLogin(username, '__QUICK__');
  }

  async function doLogin(username, password) {
    showLoading('Memverifikasi akun...');
    try {
      const res = await API.login(username, password);
      saveSession({ token: res.token, user: res.user });
      const r = res.user.role;
      state.route = r === 'ADMIN' ? 'admin-beranda' : ((r === 'GURU' || r === 'KESISWAAN') ? 'admin-presensi' : 'beranda');
      await sync(false);
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      hideLoading();
    }
  }

  function logout() {
    saveSession(null);
    state.data = null;
    state.ui = {};
    renderLogin();
  }

  // ==================== SYNC DATA ====================
  async function sync(forceRefresh = false) {
    showLoading(forceRefresh ? 'Menyinkronkan data terbaru...' : 'Memuat portal SIAKAD...');
    try {
      const res = await API.bootstrap(state.session, forceRefresh);
      state.data = res.data;
      state.syncMeta = res.meta;
      renderShell();
    } catch (err) {
      Utils.toast('Gagal sinkronisasi: ' + err.message, 'error');
      if (String(err.message).toLowerCase().includes('sesi')) logout();
    } finally {
      hideLoading();
    }
  }

  function navigate(route) {
    state.route = route;
    state.sidebarOpen = false;
    renderShell();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function setUi(key, val, skipRender = false) {
    state.ui[key] = val;
    if (!skipRender) renderShell();
  }

  // ==================== SIDEBAR NAVIGATION ITEMS ====================
  function buildSidebarNav() {
    const role = state.session.user.role;
    const isAdmin = role === 'ADMIN';
    const isGuru = role === 'GURU';
    const isKesiswaan = role === 'KESISWAAN';

    if (isAdmin || isGuru || isKesiswaan) {
      const totalSiswa = (state.data.students || []).length;
      const pendingPay = (state.data.payments || []).filter(p => p.status === 'Menunggu Verifikasi').length;
      const navBtn = (route, icon, label, badge = '') => `
        <button onclick="App.navigate('${route}')" class="nav-item ${state.route === route ? 'active' : ''}">
          <i data-lucide="${icon}" class="w-4 h-4 shrink-0"></i>
          <span class="flex-1 truncate">${label}</span>
          ${badge}
        </button>`;

      if (isGuru) {
        return `
          <p class="px-2.5 pt-1 pb-2 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Wali Kelas • ${esc(state.session.user.kelas_ampu || '')}</p>
          ${navBtn('admin-presensi', 'calendar-check-2', 'Presensi Harian')}
          ${navBtn('admin-siswa', 'users', 'Data Siswa Kelas')}
        `;
      }

      if (isKesiswaan) {
        return `
          <p class="px-2.5 pt-1 pb-2 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Kesiswaan • Semua Kelas</p>
          ${navBtn('admin-presensi', 'calendar-check-2', 'Presensi Semua Kelas')}
          ${navBtn('admin-siswa', 'users', 'Data Siswa (Semua Kelas)', `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">${totalSiswa}</span>`)}
        `;
      }

      return `
        ${navBtn('admin-beranda', 'layout-dashboard', 'Beranda')}
        ${navBtn('admin-siswa', 'users', 'Data Siswa (Buku Induk)', `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">${totalSiswa}</span>`)}
        ${navBtn('admin-presensi', 'calendar-check-2', 'Presensi Harian')}
        <div>
          <button onclick="App.togglePayMenu()" class="nav-item ${state.route.startsWith('admin-verifikasi') ? 'active' : ''}">
            <i data-lucide="wallet" class="w-4 h-4 shrink-0"></i>
            <span class="flex-1 truncate">Verifikasi Pembayaran</span>
            ${pendingPay ? `<span class="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">${pendingPay}</span>` : ''}
          </button>
          <div class="mt-0.5 space-y-0.5 ${state.payMenuOpen ? '' : 'hidden'}">
            <button onclick="App.navigate('admin-verifikasi-spp')" class="nav-subitem ${state.route === 'admin-verifikasi-spp' ? 'active' : ''}">SPP Bulanan</button>
            <button onclick="App.navigate('admin-verifikasi-dsp')" class="nav-subitem ${state.route === 'admin-verifikasi-dsp' ? 'active' : ''}">DSP / Uang Gedung</button>
            <button onclick="App.navigate('admin-verifikasi-du')" class="nav-subitem ${state.route === 'admin-verifikasi-du' ? 'active' : ''}">Daftar Ulang</button>
          </div>
        </div>
        ${navBtn('admin-catering', 'utensils', 'Catering TK', `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200">TK</span>`)}
        ${navBtn('admin-laporan', 'file-bar-chart', 'Laporan & Kwitansi')}
        ${navBtn('admin-akun', 'user-cog', 'Manajemen Akun & Kelas')}
        ${navBtn('admin-pengaturan', 'settings', 'Pengaturan Sistem')}
      `;
    }

    // PARENT PORTAL
    const student = getActiveParentStudent();
    const isTK = student && student.jenjang === 'TK';
    const curMonth = window.Utils.getTodayStr().slice(0, 7);
    const curMonthShort = window.Utils.MONTHS_SHORT[Math.max(0, Number(curMonth.slice(5, 7)) - 1)] || 'Bln';
    const curAtt = (state.data.attendance || []).filter(a =>
      a.student_id === (student ? student.student_id : '') &&
      String(a.tanggal).startsWith(curMonth) &&
      !window.Utils.isHoliday(a.tanggal, student ? student.jenjang : 'TK', state.data.settings)
    );
    const curPct = curAtt.length ? Math.round((curAtt.filter(a => a.status_hadir === 'Hadir').length / curAtt.length) * 100) : 0;

    const navBtn = (route, icon, label, badge = '', sublabel = '') => `
      <button onclick="App.navigate('${route}')" class="nav-item ${state.route === route ? 'active' : ''}">
        <i data-lucide="${icon}" class="w-4 h-4 shrink-0"></i>
        <span class="flex-1 min-w-0 leading-tight">
          <span class="block truncate">${label}</span>
          ${sublabel ? `<span class="block text-[10px] text-slate-400 font-medium mt-0.5">${sublabel}</span>` : ''}
        </span>
        ${badge}
      </button>`;

    return `
      <p class="px-2.5 pt-1 pb-2 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Portal Orang Tua</p>
      ${navBtn('beranda', 'home', 'Beranda')}
      ${navBtn('profil', 'id-card', 'Profil Siswa', '', 'Data Buku Induk')}
      ${navBtn('presensi', 'calendar-days', 'Presensi & Kehadiran', '', `${curMonthShort}: ${curPct}%`)}
      <div>
        <button onclick="App.togglePayMenu()" class="nav-item ${state.route.startsWith('pembayaran') ? 'active' : ''}">
          <i data-lucide="wallet" class="w-4 h-4 shrink-0"></i>
          <span class="flex-1 truncate">Pembayaran</span>
          <i data-lucide="chevron-down" class="w-3.5 h-3.5 text-slate-400"></i>
        </button>
        <div class="mt-0.5 space-y-0.5 ${state.payMenuOpen ? '' : 'hidden'}">
          <button onclick="App.navigate('pembayaran-spp')" class="nav-subitem ${state.route === 'pembayaran-spp' ? 'active' : ''}">SPP Bulanan</button>
          <button onclick="App.navigate('pembayaran-dsp')" class="nav-subitem ${state.route === 'pembayaran-dsp' ? 'active' : ''}">DSP / Uang Gedung</button>
          <button onclick="App.navigate('pembayaran-du')" class="nav-subitem ${state.route === 'pembayaran-du' ? 'active' : ''}">Daftar Ulang</button>
        </div>
      </div>
      ${isTK ? navBtn('catering', 'utensils', 'Catering TK', `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200">TK</span>`) : ''}
      ${navBtn('riwayat', 'receipt', 'Riwayat & Kwitansi')}
      ${navBtn('bantuan', 'life-buoy', 'Bantuan & Kontak')}
    `;
  }

  function getActiveParentStudent() {
    const sid = state.session.user.student_id;
    return (state.data.students || []).find(s => s.student_id === sid) || (state.data.students || [])[0];
  }

  function renderMainContent() {
    const role = state.session.user.role;
    if (role === 'ADMIN' || role === 'GURU' || role === 'KESISWAAN') {
      switch (state.route) {
        case 'admin-beranda': return AdminViews.renderBeranda(state);
        case 'admin-siswa': return AdminViews.renderSiswa(state);
        case 'admin-presensi': return AdminViews.renderPresensi(state);
        case 'admin-verifikasi-spp': return AdminViews.renderVerifikasi('SPP', state);
        case 'admin-verifikasi-dsp': return AdminViews.renderVerifikasi('DSP', state);
        case 'admin-verifikasi-du': return AdminViews.renderVerifikasi('DAFTAR_ULANG', state);
        case 'admin-catering': return AdminViews.renderCatering(state);
        case 'admin-laporan': return AdminViews.renderLaporan(state);
        case 'admin-akun': return AdminViews.renderAkunKelas(state);
        case 'admin-pengaturan': return AdminViews.renderPengaturan(state);
        default: return (role === 'GURU' || role === 'KESISWAAN') ? AdminViews.renderPresensi(state) : AdminViews.renderBeranda(state);
      }
    }

    const st = getActiveParentStudent();
    switch (state.route) {
      case 'beranda': return ParentViews.renderBeranda(st, state);
      case 'profil': return ParentViews.renderProfil(st, state);
      case 'presensi': return ParentViews.renderPresensi(st, state);
      case 'pembayaran-spp': return ParentViews.renderSpp(st, state);
      case 'pembayaran-dsp': return ParentViews.renderInstallmentPage('DSP', st, state);
      case 'pembayaran-du': return ParentViews.renderInstallmentPage('DAFTAR_ULANG', st, state);
      case 'catering': return ParentViews.renderCatering(st, state);
      case 'riwayat': return ParentViews.renderRiwayat(st, state);
      case 'bantuan': return ParentViews.renderBantuan(st, state);
      default: return ParentViews.renderBeranda(st, state);
    }
  }

  // ==================== MAIN SHELL ====================
  function renderShell() {
    const activeEl = document.activeElement;
    const focusInfo = activeEl && activeEl.dataset && activeEl.dataset.focusKey
      ? { key: activeEl.dataset.focusKey, start: activeEl.selectionStart, end: activeEl.selectionEnd }
      : null;

    const user = state.session.user;
    const isAdmin = user.role === 'ADMIN';
    const isGuru = user.role === 'GURU';
    const isKesiswaan = user.role === 'KESISWAAN';
    const isParent = user.role === 'PARENT';
    const st = isParent ? getActiveParentStudent() : null;
    const isTK = st && st.jenjang === 'TK';
    const s = state.data.settings || {};

    let catBal = 0;
    if (isTK) {
      catBal = (state.data.cateringTx || [])
        .filter(c => c.student_id === st.student_id && c.status === 'Terverifikasi')
        .reduce((sum, c) => sum + Number(c.nominal || 0), 0);
    }

    const isLive = CFG.isLiveMode();
    const latencySec = ((state.syncMeta.latencyMs || 12) / 1000).toFixed(2);
    const pendingTotal = isAdmin ? (state.data.payments || []).filter(p => p.status === 'Menunggu Verifikasi').length : 0;

    document.getElementById('app').innerHTML = `
      <!-- Persistent Top Navigation Bar -->
      <header class="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-3 sm:px-5 flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5 min-w-0">
          <button onclick="App.toggleSidebar()" class="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100" aria-label="Menu">
            <i data-lucide="menu" class="w-5 h-5"></i>
          </button>
          <div class="w-9 h-9 rounded-xl bg-brand-800 text-white flex items-center justify-center shrink-0">
            <i data-lucide="shield-check" class="w-5 h-5"></i>
          </div>
          <div class="leading-tight min-w-0">
            <p class="text-sm font-extrabold text-brand-900 tracking-tight truncate">${esc(CFG.APP_NAME)}</p>
            <p class="text-[11px] text-slate-500 truncate">${isParent ? 'Portal Orang Tua • TK & SD' : (isGuru ? `Wali Kelas • ${esc(user.kelas_ampu || '')}` : (isKesiswaan ? 'Portal Kesiswaan • Semua Kelas' : 'Dashboard Admin • TK & SD'))}</p>
          </div>
        </div>

        <!-- Center Status Pills -->
        <div class="hidden xl:flex items-center gap-2">
          <span class="px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700">Tahun Ajaran: ${esc(s.academic_year || '2026/2027')} • ${esc(s.semester || 'Ganjil')}</span>
          ${isParent && st
            ? `<span class="px-3 py-1 rounded-full bg-brand-50 border border-blue-200 text-xs font-semibold text-brand-900">Siswa: ${esc(st.nama_lengkap)} (${esc(st.kelas)})</span>`
            : `<span class="px-3 py-1 rounded-full bg-brand-50 border border-blue-200 text-xs font-semibold text-brand-900">Sekolah: ${esc(s.school_name || 'TK & SD Mandiri')} (${(state.data.students || []).length} Siswa)</span>`}
        </div>

        <!-- Right Controls -->
        <div class="flex items-center gap-2 shrink-0">
          ${isTK ? `
            <button onclick="App.navigate('catering')" class="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border transition ${catBal < 0 ? 'bg-red-50 text-red-700 border-red-300' : 'bg-teal-50 text-teal-700 border-teal-200'}">
              <i data-lucide="${catBal < 0 ? 'alert-triangle' : 'utensils'}" class="w-3.5 h-3.5"></i> ${formatRp(catBal)}
            </button>` : ''}

          <button onclick="App.sync(true)" title="Sinkronisasi ulang sekarang" class="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 transition">
            <span class="w-2 h-2 rounded-full bg-emerald-500 sync-dot"></span>
            <span>${isLive ? 'LIVE' : 'Demo'} • ${latencySec}s</span>
          </button>

          ${isAdmin ? `
            <button onclick="App.navigate('admin-verifikasi-spp')" class="relative p-2 rounded-xl hover:bg-slate-100 text-slate-600" title="Antrean Verifikasi">
              <i data-lucide="bell" class="w-5 h-5"></i>
              ${pendingTotal ? `<span class="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">${pendingTotal}</span>` : ''}
            </button>` : ''}

          <div class="flex items-center gap-2 pl-2 border-l border-slate-200">
            ${avatar(user.nama, '', 'sm', isAdmin ? 'navy' : (isTK ? 'teal' : 'indigo'))}
            <div class="hidden sm:block leading-tight">
              <p class="text-xs font-bold text-slate-800 max-w-[130px] truncate">${esc(user.nama)}</p>
              <button onclick="App.logout()" class="text-[10px] font-semibold text-red-600 hover:underline">Keluar / Ganti Akun</button>
            </div>
            <button onclick="App.logout()" class="sm:hidden p-1.5 text-red-600" title="Keluar"><i data-lucide="log-out" class="w-4 h-4"></i></button>
          </div>
        </div>
      </header>

      <!-- Main Body -->
      <div class="flex-1 flex relative">
        <!-- Mobile Sidebar Backdrop -->
        ${state.sidebarOpen ? `<div onclick="App.toggleSidebar()" class="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"></div>` : ''}

        <!-- Sidebar -->
        <aside class="fixed lg:sticky top-16 left-0 z-30 h-[calc(100vh-4rem)] w-64 bg-white border-r border-slate-200 flex flex-col justify-between p-3 transition-transform duration-200 ${state.sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}">
          <nav class="space-y-1 overflow-y-auto pr-1">
            ${buildSidebarNav()}
          </nav>

          ${!isLive ? `
          <div class="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] space-y-1.5">
            <p class="font-bold text-slate-700">Ganti Peran Demo Cepat:</p>
            <div class="grid grid-cols-2 gap-1">
              <button onclick="App.quickLogin('admin')" class="py-1 px-1.5 rounded bg-white border text-[10px] font-bold hover:border-brand-600 ${isAdmin ? 'text-brand-800 border-brand-600' : 'text-slate-600'}">Admin TU</button>
              <button onclick="App.quickLogin('kesiswaan')" class="py-1 px-1.5 rounded bg-white border text-[10px] font-bold hover:border-indigo-600 ${isKesiswaan ? 'text-indigo-700 border-indigo-600' : 'text-slate-600'}">Kesiswaan</button>
              <button onclick="App.quickLogin('guru_tkb')" class="py-1 px-1.5 rounded bg-white border text-[10px] font-bold hover:border-teal-600 ${isGuru ? 'text-teal-700 border-teal-600' : 'text-slate-600'}">Wali Kelas</button>
              <button onclick="App.quickLogin('ortu_tk')" class="py-1 px-1.5 rounded bg-white border text-[10px] font-bold hover:border-teal-600 ${isParent && isTK ? 'text-teal-700 border-teal-600' : 'text-slate-600'}">Ortu TK</button>
              <button onclick="App.quickLogin('ortu_sd')" class="col-span-2 py-1 px-1.5 rounded bg-white border text-[10px] font-bold hover:border-indigo-600 ${isParent && !isTK ? 'text-indigo-700 border-indigo-600' : 'text-slate-600'}">Ortu SD</button>
            </div>
          </div>` : ''}
        </aside>

        <!-- Content Area -->
        <main class="flex-1 min-w-0 p-4 sm:p-6 flex flex-col">
          <div class="flex-1 max-w-[1400px] w-full mx-auto">
            ${renderMainContent()}
          </div>

          <!-- Footer Status Bar -->
          <footer class="mt-8 pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-400">
            <span><b>${esc(CFG.APP_NAME)}</b> v${CFG.VERSION} • GitHub Pages + Google Apps Script</span>
            <span>${isLive ? 'Tersinkronisasi dengan Google Sheets Buku Kas & Buku Induk' : 'Mode Demo Aktif (Data tersimpan di localStorage browser)'} • ${esc((state.syncMeta.syncedAt || '').slice(11, 19))} WIB</span>
          </footer>
        </main>
      </div>`;

    refreshIcons();

    if (focusInfo) {
      const next = document.querySelector(`[data-focus-key="${focusInfo.key}"]`);
      if (next) {
        next.focus();
        try { next.setSelectionRange(focusInfo.start, focusInfo.end); } catch (_) {}
      }
    }
  }

  function toggleSidebar() {
    state.sidebarOpen = !state.sidebarOpen;
    renderShell();
  }

  function togglePayMenu() {
    state.payMenuOpen = !state.payMenuOpen;
    renderShell();
  }

  // ==================== INIT ====================
  function init() {
    const saved = loadSession();
    if (saved && saved.user) {
      state.session = saved;
      const r = saved.user.role;
      state.route = r === 'ADMIN' ? 'admin-beranda' : ((r === 'GURU' || r === 'KESISWAAN') ? 'admin-presensi' : 'beranda');
      sync(false);
    } else {
      renderLogin();
    }
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    state, navigate, setUi, sync, handleLogin, quickLogin, logout, toggleSidebar, togglePayMenu,
    showLoading, hideLoading, withLoading
  };
})();
