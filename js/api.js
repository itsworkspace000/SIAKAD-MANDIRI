/**
 * SIAKAD MANDIRI — Unified API Client (Demo localStorage + Live Google Apps Script)
 *
 * Fitur performa:
 * - Instant local cache rendering (0–100ms) + single combined bootstrap payload
 * - POST ke GAS menggunakan Content-Type: text/plain agar bebas CORS preflight
 * - Kalkulasi tarif efektif & idempotensi Catering TK identik dengan backend Code.gs
 */
window.API = (function () {
  const CFG = window.SIAKAD_CONFIG;

  // ==================== TARIFF ENGINE (PARITY WITH GAS) ====================
  function computeStudentTariff(student, tarifs, discounts, customSlots) {
    const jenjang = student.jenjang || 'TK';
    const findBase = (komp) => {
      const f = (tarifs || []).find(t => t.komponen === komp && t.jenjang === jenjang);
      if (f) return Number(f.nominal_dasar) || 0;
      if (komp === 'SPP') return jenjang === 'TK' ? 250000 : 300000;
      if (komp === 'DSP') return jenjang === 'TK' ? 2000000 : 3500000;
      return jenjang === 'TK' ? 650000 : 750000;
    };

    const slotObj = student.custom_slot
      ? (customSlots || []).find(s => s.slot === student.custom_slot)
      : null;

    const discObj = student.kode_diskon
      ? (discounts || []).find(d => d.kode_diskon === student.kode_diskon && d.status === 'Aktif')
      : null;

    const result = {};
    ['SPP', 'DSP', 'DAFTAR_ULANG'].forEach(komp => {
      const dasar = findBase(komp);
      let efektif = dasar;
      let potongan = 0;
      let source = 'Tarif Standar';

      if (komp === 'SPP' && Number(student.spp_custom) > 0) {
        efektif = Number(student.spp_custom);
        potongan = Math.max(0, dasar - efektif);
        source = 'Override Siswa';
      } else if (komp === 'DSP' && Number(student.dsp_target_custom) > 0) {
        efektif = Number(student.dsp_target_custom);
        potongan = Math.max(0, dasar - efektif);
        source = 'Override Siswa';
      } else if (komp === 'DAFTAR_ULANG' && Number(student.du_target_custom) > 0) {
        efektif = Number(student.du_target_custom);
        potongan = Math.max(0, dasar - efektif);
        source = 'Override Siswa';
      } else if (slotObj) {
        const slotVal = komp === 'SPP' ? slotObj.spp_custom : (komp === 'DSP' ? slotObj.dsp_custom : slotObj.daftar_ulang_custom);
        if (slotVal !== '' && slotVal !== null && slotVal !== undefined && !isNaN(Number(slotVal))) {
          efektif = Number(slotVal);
          potongan = Math.max(0, dasar - efektif);
          source = `${slotObj.slot} (${slotObj.label})`;
        }
      } else if (discObj && komp !== 'DSP') {
        const scope = String(discObj.cakupan_komponen || '').split(',').map(s => s.trim());
        if (scope.includes(komp)) {
          potongan = discObj.tipe_potongan === 'PERCENT'
            ? Math.round(dasar * (Number(discObj.besar_potongan) / 100))
            : (Number(discObj.besar_potongan) || 0);
          efektif = Math.max(0, dasar - potongan);
          source = discObj.nama_kategori;
        }
      }

      result[komp] = { tarif_dasar: dasar, potongan_diskon: potongan, tagihan_efektif: efektif, source };
    });

    return result;
  }

  function enrichData(data) {
    data.students = (data.students || []).map(s => ({
      ...s,
      effective_tariff: computeStudentTariff(s, data.tarifs, data.discounts, data.customSlots)
    }));
    return data;
  }

  // ==================== DEMO DB STORAGE ====================
  function buildStudentCreds(student) {
    const rawName = String(student.nama_lengkap || student.nama_panggilan || 'siswa').toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
    const parts = rawName.split(/\s+/);
    const slug = (parts[0] || 'siswa') + (parts[1] ? '_' + parts[1].slice(0, 4) : '');
    const dob = String(student.tanggal_lahir || '').trim();
    let pass = '12345678';
    let ddmmyy = '0101';
    if (/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
      const dp = dob.split('-');
      pass = dp[2] + dp[1] + dp[0];
      ddmmyy = dp[2] + dp[1];
    } else {
      const digits = String(student.nis || student.nisn || '').replace(/\D/g, '');
      if (digits.length >= 4) ddmmyy = digits.slice(-4);
      pass = 'mandiri' + ddmmyy;
    }
    return { username: slug + ddmmyy, password: pass };
  }

  function loadDemoDb() {
    try {
      const raw = localStorage.getItem(CFG.STORAGE_KEYS.DB_DEMO);
      if (raw) {
        const parsed = JSON.parse(raw);
        let dirty = false;
        if (!parsed.classes || !parsed.users || !parsed.settings.holidays || !parsed.settings.help_config || !parsed.settings.catering_monthly_quota || !parsed.settings.school_events || !parsed.dataChangeRequests) {
          const fresh = window.MockSeed.generate();
          if (!parsed.classes) { parsed.classes = fresh.classes; dirty = true; }
          if (!parsed.users) { parsed.users = fresh.users; dirty = true; }
          if (!parsed.settings.holidays) { parsed.settings.holidays = fresh.settings.holidays; dirty = true; }
          if (!parsed.settings.school_events) { parsed.settings.school_events = fresh.settings.school_events || []; dirty = true; }
          if (!parsed.settings.catering_monthly_quota) { parsed.settings.catering_monthly_quota = fresh.settings.catering_monthly_quota; dirty = true; }
          if (!parsed.settings.help_config) { parsed.settings.help_config = fresh.settings.help_config; dirty = true; }
          if (!parsed.settings.operating_hours) { parsed.settings.operating_hours = fresh.settings.operating_hours; dirty = true; }
          if (!parsed.dataChangeRequests) { parsed.dataChangeRequests = []; dirty = true; }
          if (dirty) saveDemoDb(parsed);
        }
        return parsed;
      }
    } catch (_) {}
    const fresh = window.MockSeed.generate();
    saveDemoDb(fresh);
    return fresh;
  }

  function saveDemoDb(db) {
    try {
      localStorage.setItem(CFG.STORAGE_KEYS.DB_DEMO, JSON.stringify(db));
    } catch (_) {}
  }

  function resetDemoDb() {
    localStorage.removeItem(CFG.STORAGE_KEYS.DB_DEMO);
    localStorage.removeItem(CFG.STORAGE_KEYS.CACHE_SNAPSHOT);
    const fresh = window.MockSeed.generate();
    saveDemoDb(fresh);
    return fresh;
  }

  function nextDemoReceipt(db, prefix) {
    db.receiptSeq = (db.receiptSeq || 500) + 1;
    const d = window.Utils.getTodayStr().replace(/-/g, '');
    return `${prefix}-${d}-${String(db.receiptSeq).padStart(3, '0')}`;
  }

  // ==================== LIVE GAS TRANSPORT ====================
  async function callGas(action, payload = {}, token = '') {
    const url = CFG.getGasUrl();
    if (!url) throw new Error('URL Google Apps Script belum dikonfigurasi.');
    const t0 = performance.now();
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // Tanpa preflight CORS
      body: JSON.stringify({ action, payload, token }),
      redirect: 'follow'
    });
    const text = await res.text();
    const json = JSON.parse(text);
    json._latencyMs = Math.round(performance.now() - t0);
    if (!json.ok) {
      throw new Error(json.error || 'Terjadi kesalahan pada server Apps Script.');
    }
    return json;
  }

  async function testConnection(url) {
    const clean = String(url || '').trim();
    if (!clean.startsWith('https://script.google.com/')) {
      throw new Error('URL harus diawali https://script.google.com/');
    }
    const t0 = performance.now();
    const res = await fetch(`${clean}?action=health`, { redirect: 'follow' });
    const json = await res.json();
    return { ...json, latencyMs: Math.round(performance.now() - t0) };
  }

  // ==================== PUBLIC API METHODS ====================
  async function login(username, password) {
    if (CFG.isLiveMode()) {
      return await callGas('login', { username, password });
    }
    const uname = String(username || '').trim().toLowerCase();
    // Quick demo shortcuts
    const quickAliases = {
      ortu_tk: { user_id: 'USR-ORTU-TK', username: 'ortu_tk', role: 'PARENT', nama: 'Ibu Aminah', student_id: 'SIS-031', kelas_ampu: 'TK-B (Bintang)' },
      ortu_sd: { user_id: 'USR-ORTU-SD', username: 'ortu_sd', role: 'PARENT', nama: 'Ibu Rahma', student_id: 'SIS-093', kelas_ampu: 'SD-3' }
    };
    if (quickAliases[uname]) {
      return { ok: true, token: 'DEMO-' + uname, user: quickAliases[uname] };
    }
    const db = loadDemoDb();
    const found = (db.users || []).find(u => String(u.username).toLowerCase() === uname && u.status === 'Aktif');
    if (!found) throw new Error('Username tidak ditemukan. Cek daftar akun di menu Admin atau gunakan masuk cepat.');
    if (password && password !== '__QUICK__' && found.password_demo && password !== found.password_demo && password !== 'mandiri123') {
      throw new Error('Password salah. Untuk siswa baru, gunakan DDMMYYYY tanggal lahir.');
    }
    const { password_demo, ...safeUser } = found;
    return { ok: true, token: 'DEMO-' + found.username, user: safeUser };
  }

  async function bootstrap(session, forceRefresh = false) {
    const t0 = performance.now();
    if (CFG.isLiveMode()) {
      const json = await callGas('bootstrap', { forceRefresh }, session.token);
      json.data = enrichData(json.data);
      json.meta.latencyMs = json._latencyMs || Math.round(performance.now() - t0);
      return json;
    }

    const db = loadDemoDb();
    const copy = JSON.parse(JSON.stringify(db));
    enrichData(copy);
    return {
      ok: true,
      data: copy,
      meta: {
        syncedAt: new Date().toISOString(),
        fromCache: !forceRefresh,
        latencyMs: Math.max(8, Math.round(performance.now() - t0) + (forceRefresh ? 65 : 12)),
        mode: 'demo'
      }
    };
  }

  async function saveStudent(payload, session) {
    if (CFG.isLiveMode()) return await callGas('saveStudent', payload, session.token);
    const db = loadDemoDb();
    const isNew = !payload.student_id;
    const id = payload.student_id || ('SIS-' + String(Date.now()).slice(-6));
    const idx = db.students.findIndex(s => s.student_id === id);
    const record = { ...payload, student_id: id, status: payload.status || 'Aktif' };
    if (record.jenjang === 'SD') record.catering_tipe = 'TIDAK';
    if (idx >= 0) db.students[idx] = { ...db.students[idx], ...record };
    else db.students.push(record);

    let createdAccount = null;
    if (isNew || payload.auto_create_account) {
      const hasAcc = (db.users || []).some(u => u.student_id === id && u.role === 'PARENT');
      if (!hasAcc) {
        const creds = buildStudentCreds(record);
        let uname = creds.username;
        let suf = 1;
        while ((db.users || []).some(u => String(u.username).toLowerCase() === uname)) {
          uname = creds.username + (++suf);
        }
        db.users.push({
          user_id: 'USR-S-' + id,
          username: uname,
          password_demo: creds.password,
          role: 'PARENT',
          nama: record.nama_ibu_wali || ('Wali ' + record.nama_lengkap),
          student_id: id,
          kelas_ampu: record.kelas || '',
          no_wa: record.no_wa || '',
          status: 'Aktif'
        });
        createdAccount = { username: uname, password: creds.password };
      }
    }

    db.auditLogs.unshift({ log_id: 'LOG-' + Date.now(), timestamp: new Date().toISOString(), actor: session.user.nama, role: session.user.role, action: 'SAVE_STUDENT', target: id, detail: `${record.nama_lengkap} (${record.kelas})${createdAccount ? ' + Akun: ' + createdAccount.username : ''}` });
    saveDemoDb(db);
    return { ok: true, student_id: id, createdAccount };
  }

  async function importStudentsBatch(payload, session) {
    if (CFG.isLiveMode()) return await callGas('importStudentsBatch', payload, session.token);
    const db = loadDemoDb();
    const { rows, duplicateMode } = payload;
    let inserted = 0, updated = 0, skipped = 0;
    const byNisn = new Map(db.students.map((s, i) => [String(s.nisn).trim(), i]));
    const usedNames = new Set((db.users || []).map(u => String(u.username).toLowerCase()));
    rows.forEach((r, idx) => {
      const nisn = String(r.nisn || '').trim();
      if (byNisn.has(nisn)) {
        if (duplicateMode === 'update') {
          const pos = byNisn.get(nisn);
          db.students[pos] = { ...db.students[pos], ...r };
          updated++;
        } else {
          skipped++;
        }
      } else {
        const sid = `SIS-IMP-${Date.now()}-${idx}`;
        const stObj = {
          ...r,
          student_id: sid,
          status: r.status || 'Aktif',
          catering_tipe: r.jenjang === 'SD' ? 'TIDAK' : (r.catering_tipe || 'WAJIB'),
          berkas_lengkap: 'Lengkap'
        };
        db.students.push(stObj);
        const creds = buildStudentCreds(stObj);
        let uname = creds.username;
        let suf = 1;
        while (usedNames.has(uname)) uname = creds.username + (++suf);
        usedNames.add(uname);
        db.users.push({
          user_id: 'USR-S-' + sid,
          username: uname,
          password_demo: creds.password,
          role: 'PARENT',
          nama: stObj.nama_ibu_wali || ('Wali ' + stObj.nama_lengkap),
          student_id: sid,
          kelas_ampu: stObj.kelas || '',
          no_wa: stObj.no_wa || '',
          status: 'Aktif'
        });
        inserted++;
      }
    });
    db.auditLogs.unshift({ log_id: 'LOG-' + Date.now(), timestamp: new Date().toISOString(), actor: session.user.nama, role: session.user.role, action: 'IMPORT_BATCH', target: 'Master_Siswa', detail: `+${inserted} baru (+akun otomatis), ${updated} update, ${skipped} skip` });
    saveDemoDb(db);
    return { ok: true, inserted, updated, skipped };
  }

  // ==================== MANAJEMEN AKUN & KELAS ====================
  async function saveUser(payload, session) {
    if (CFG.isLiveMode()) return await callGas('saveUser', payload, session.token);
    const db = loadDemoDb();
    const id = payload.user_id || ('USR-' + Date.now());
    const uname = String(payload.username || '').trim().toLowerCase();
    if (!uname) throw new Error('Username wajib diisi.');
    if ((db.users || []).some(u => String(u.username).toLowerCase() === uname && u.user_id !== id)) {
      throw new Error(`Username "${uname}" sudah digunakan.`);
    }
    const idx = (db.users || []).findIndex(u => u.user_id === id);
    const existing = idx >= 0 ? db.users[idx] : {};
    const rec = {
      user_id: id,
      username: uname,
      password_demo: payload.password ? String(payload.password) : (existing.password_demo || '123'),
      role: payload.role || 'GURU',
      nama: payload.nama || uname,
      student_id: payload.student_id || '',
      kelas_ampu: payload.role === 'GURU' ? (payload.kelas_ampu !== undefined ? payload.kelas_ampu : (existing.kelas_ampu || '')) : '',
      no_wa: payload.no_wa || '',
      status: payload.status || 'Aktif'
    };
    if (idx >= 0) db.users[idx] = rec;
    else db.users.push(rec);
    // Sinkronkan No. WA wali kelas ke Master_Kelas jika nama cocok
    if (rec.role === 'GURU' && rec.nama) {
      (db.classes || []).forEach(c => {
        if (c.wali_kelas === rec.nama || (existing.nama && c.wali_kelas === existing.nama)) {
          c.wali_kelas = rec.nama;
          if (rec.no_wa) c.wa_wali = rec.no_wa;
        }
      });
    }
    db.auditLogs.unshift({ log_id: 'LOG-' + Date.now(), timestamp: new Date().toISOString(), actor: session.user.nama, role: session.user.role, action: 'SAVE_USER', target: id, detail: `${uname} (${rec.role}${rec.kelas_ampu ? ' - ' + rec.kelas_ampu : ''})` });
    saveDemoDb(db);
    return { ok: true, user: rec };
  }

  async function deleteUsersBatch(userIds, session) {
    if (CFG.isLiveMode()) return await callGas('deleteUsersBatch', { user_ids: userIds }, session.token);
    const db = loadDemoDb();
    const skipId = session.user.user_id;
    const toDelete = (userIds || []).filter(id => id && id !== skipId);
    db.users = (db.users || []).filter(u => !toDelete.includes(u.user_id));
    db.auditLogs.unshift({ log_id: 'LOG-' + Date.now(), timestamp: new Date().toISOString(), actor: session.user.nama, role: session.user.role, action: 'DELETE_USERS_BATCH', target: `${toDelete.length} akun`, detail: 'Hapus massal akun pengguna' });
    saveDemoDb(db);
    return { ok: true, deleted: toDelete.length };
  }

  async function resetUserPassword(userId, newPassword, session) {
    if (CFG.isLiveMode()) return await callGas('resetUserPassword', { user_id: userId, password: newPassword || '123' }, session.token);
    const db = loadDemoDb();
    const u = (db.users || []).find(x => x.user_id === userId);
    if (!u) throw new Error('Akun tidak ditemukan.');
    u.password_demo = String(newPassword || '123');
    db.auditLogs.unshift({ log_id: 'LOG-' + Date.now(), timestamp: new Date().toISOString(), actor: session.user.nama, role: session.user.role, action: 'RESET_PASSWORD', target: u.username, detail: 'Password direset ke default (123)' });
    saveDemoDb(db);
    return { ok: true };
  }

  async function deleteUser(userId, session) {
    if (CFG.isLiveMode()) return await callGas('deleteUser', { user_id: userId }, session.token);
    const db = loadDemoDb();
    if (userId === session.user.user_id) throw new Error('Tidak dapat menghapus akun yang sedang aktif login.');
    db.users = (db.users || []).filter(u => u.user_id !== userId);
    db.auditLogs.unshift({ log_id: 'LOG-' + Date.now(), timestamp: new Date().toISOString(), actor: session.user.nama, role: session.user.role, action: 'DELETE_USER', target: userId, detail: 'Akun dihapus oleh Admin' });
    saveDemoDb(db);
    return { ok: true };
  }

  async function saveClass(payload, session) {
    if (CFG.isLiveMode()) return await callGas('saveClass', payload, session.token);
    const db = loadDemoDb();
    const id = payload.class_id || ('KLS-' + Date.now());
    const idx = (db.classes || []).findIndex(c => c.class_id === id);
    const rec = {
      class_id: id,
      jenjang: payload.jenjang || 'TK',
      nama_kelas: String(payload.nama_kelas || '').trim(),
      wali_kelas: payload.wali_kelas || '',
      wa_wali: payload.wa_wali || '',
      kapasitas: Number(payload.kapasitas || 28),
      status: payload.status || 'Aktif'
    };
    if (!rec.nama_kelas) throw new Error('Nama kelas wajib diisi.');
    if (idx >= 0) db.classes[idx] = rec;
    else db.classes.push(rec);
    db.auditLogs.unshift({ log_id: 'LOG-' + Date.now(), timestamp: new Date().toISOString(), actor: session.user.nama, role: session.user.role, action: 'SAVE_CLASS', target: id, detail: `${rec.nama_kelas} (${rec.jenjang})` });
    saveDemoDb(db);
    return { ok: true, kelas: rec };
  }

  async function deleteStudent(studentId, session, deleteAccount = true) {
    if (CFG.isLiveMode()) return await callGas('deleteStudent', { student_id: studentId, delete_account: deleteAccount }, session.token);
    const db = loadDemoDb();
    const st = db.students.find(s => s.student_id === studentId);
    db.students = (db.students || []).filter(s => s.student_id !== studentId);
    if (deleteAccount) {
      db.users = (db.users || []).filter(u => u.student_id !== studentId);
    }
    db.auditLogs.unshift({ log_id: 'LOG-' + Date.now(), timestamp: new Date().toISOString(), actor: session.user.nama, role: session.user.role, action: 'DELETE_STUDENT', target: studentId, detail: `Hapus siswa ${st ? st.nama_lengkap : studentId}` });
    saveDemoDb(db);
    return { ok: true };
  }

  async function deleteStudentsBatch(studentIds, session, deleteAccount = true) {
    if (CFG.isLiveMode()) return await callGas('deleteStudentsBatch', { student_ids: studentIds, delete_account: deleteAccount }, session.token);
    const db = loadDemoDb();
    const ids = new Set(studentIds || []);
    db.students = (db.students || []).filter(s => !ids.has(s.student_id));
    if (deleteAccount) {
      db.users = (db.users || []).filter(u => !ids.has(u.student_id));
    }
    db.auditLogs.unshift({ log_id: 'LOG-' + Date.now(), timestamp: new Date().toISOString(), actor: session.user.nama, role: session.user.role, action: 'DELETE_STUDENTS_BATCH', target: `${ids.size} siswa`, detail: 'Hapus massal data siswa' });
    saveDemoDb(db);
    return { ok: true, deleted: ids.size };
  }

  async function deleteStudentsByClass(kelas, session, deleteAccount = true) {
    if (CFG.isLiveMode()) return await callGas('deleteStudentsByClass', { kelas, delete_account: deleteAccount }, session.token);
    const db = loadDemoDb();
    const removedIds = new Set((db.students || []).filter(s => s.kelas === kelas).map(s => s.student_id));
    db.students = (db.students || []).filter(s => s.kelas !== kelas);
    if (deleteAccount) {
      db.users = (db.users || []).filter(u => !removedIds.has(u.student_id));
    }
    db.auditLogs.unshift({ log_id: 'LOG-' + Date.now(), timestamp: new Date().toISOString(), actor: session.user.nama, role: session.user.role, action: 'DELETE_STUDENTS_CLASS', target: kelas, detail: `Hapus ${removedIds.size} siswa di kelas ${kelas}` });
    saveDemoDb(db);
    return { ok: true, deleted: removedIds.size };
  }

  async function submitDataChangeRequest(payload, session) {
    if (CFG.isLiveMode()) return await callGas('submitDataChangeRequest', payload, session.token);
    const db = loadDemoDb();
    if (!db.dataChangeRequests) db.dataChangeRequests = [];
    const rec = {
      req_id: 'CHG-' + Date.now(),
      tanggal_pengajuan: window.Utils.getTodayStr(),
      student_id: payload.student_id,
      status: 'Dalam Proses',
      changes: payload.changes || [],
      proposed_data: payload.proposed_data || {},
      catatan: payload.catatan || ''
    };
    db.dataChangeRequests.unshift(rec);
    saveDemoDb(db);
    return { ok: true, request: rec };
  }

  async function deleteDataChangeRequest(reqId, session) {
    if (CFG.isLiveMode()) return await callGas('deleteDataChangeRequest', { req_id: reqId }, session.token);
    const db = loadDemoDb();
    db.dataChangeRequests = (db.dataChangeRequests || []).filter(r => r.req_id !== reqId);
    saveDemoDb(db);
    return { ok: true };
  }

  async function completeDataChangeRequest(reqId, session) {
    if (CFG.isLiveMode()) return await callGas('completeDataChangeRequest', { req_id: reqId }, session.token);
    const db = loadDemoDb();
    const req = (db.dataChangeRequests || []).find(r => r.req_id === reqId);
    if (req) {
      req.status = 'Selesai';
      if (req.proposed_data && req.student_id) {
        const idx = (db.students || []).findIndex(s => s.student_id === req.student_id);
        if (idx >= 0) db.students[idx] = { ...db.students[idx], ...req.proposed_data };
      }
      saveDemoDb(db);
    }
    return { ok: true };
  }

  async function deleteClass(classId, session) {
    if (CFG.isLiveMode()) return await callGas('deleteClass', { class_id: classId }, session.token);
    const db = loadDemoDb();
    db.classes = (db.classes || []).filter(c => c.class_id !== classId);
    db.auditLogs.unshift({ log_id: 'LOG-' + Date.now(), timestamp: new Date().toISOString(), actor: session.user.nama, role: session.user.role, action: 'DELETE_CLASS', target: classId, detail: 'Kelas dihapus' });
    saveDemoDb(db);
    return { ok: true };
  }

  async function saveAttendanceBatch(payload, session) {
    if (CFG.isLiveMode()) return await callGas('saveAttendanceBatch', payload, session.token);
    const db = loadDemoDb();
    const { tanggal, kelas, jenjang, records } = payload;
    const autoDeduct = db.settings.auto_deduct_catering !== false;
    const rate = Number(db.settings.catering_rate || 10000);
    const attMap = new Map(db.attendance.map((a, i) => [a.presensi_id, i]));

    records.forEach(r => {
      const pid = `${tanggal}|${r.student_id}`;
      const row = {
        presensi_id: pid,
        tanggal, jenjang, kelas,
        student_id: r.student_id,
        status_hadir: r.status_hadir,
        keterangan: r.keterangan || '',
        dicatat_oleh: session.user.nama
      };
      if (attMap.has(pid)) db.attendance[attMap.get(pid)] = row;
      else db.attendance.push(row);
    });

    // Silent Idempotent Catering TK Auto-Deduction & KOREKSI Refund (Kamis untuk Wajib, hari pilihan untuk Pilihan, skip Hari Libur)
    let deducted = 0, refunded = 0;
    const isHol = window.Utils.isHoliday(tanggal, 'TK', db.settings);
    if (autoDeduct && jenjang === 'TK' && !isHol) {
      const dayShort = window.Utils.getDayShort(tanggal);
      records.forEach(r => {
        const st = db.students.find(s => s.student_id === r.student_id);
        if (!st || st.jenjang !== 'TK') return;
        const tipe = String(st.catering_tipe || 'WAJIB').toUpperCase();
        const eligible = (tipe === 'WAJIB' && dayShort === 'Kam')
          || (tipe === 'FULL' && ['Sen', 'Sel', 'Rab', 'Kam', 'Jum'].includes(dayShort))
          || ((tipe === 'PILIHAN' || tipe === 'CUSTOM') && String(st.catering_hari || '').split(',').map(x => x.trim()).includes(dayShort));
        if (!eligible) return;

        const refKey = `${r.student_id}|${tanggal}|CATERING`;
        const refTx = db.cateringTx.filter(c => c.ref_key === refKey && c.status === 'Terverifikasi');
        const netRef = refTx.reduce((sum, c) => sum + Number(c.nominal || 0), 0);
        const curBal = db.cateringTx
          .filter(c => c.student_id === r.student_id && c.status === 'Terverifikasi')
          .reduce((sum, c) => sum + Number(c.nominal || 0), 0);

        if (r.status_hadir === 'Hadir' && netRef === 0) {
          db.cateringTx.push({
            tx_id: `CAT-${Date.now()}-${deducted}`,
            no_kwitansi: '',
            tanggal,
            student_id: r.student_id,
            tipe: 'POTONG_HARIAN',
            nominal: -rate,
            status_presensi: 'Hadir',
            metode_bank: 'Auto-Presensi',
            bukti_url: '',
            status: 'Terverifikasi',
            saldo_akhir: curBal - rate,
            ref_key: refKey,
            catatan: `Potong otomatis Catering TK (${window.Utils.formatDate(tanggal, 'short')})`
          });
          deducted++;
        } else if (r.status_hadir !== 'Hadir' && netRef < 0) {
          const refundAmt = Math.abs(netRef);
          db.cateringTx.push({
            tx_id: `KOR-${Date.now()}-${refunded}`,
            no_kwitansi: '',
            tanggal,
            student_id: r.student_id,
            tipe: 'KOREKSI',
            nominal: refundAmt,
            status_presensi: r.status_hadir,
            metode_bank: 'Koreksi Presensi',
            bukti_url: '',
            status: 'Terverifikasi',
            saldo_akhir: curBal + refundAmt,
            ref_key: refKey,
            catatan: `Koreksi presensi diubah ke ${r.status_hadir}`
          });
          refunded++;
        }
      });
    }

    db.auditLogs.unshift({ log_id: 'LOG-' + Date.now(), timestamp: new Date().toISOString(), actor: session.user.nama, role: session.user.role, action: 'SAVE_ATTENDANCE', target: `${kelas} ${tanggal}`, detail: `${records.length} siswa disimpan (auto-potong: ${deducted}, koreksi: ${refunded})` });
    saveDemoDb(db);
    return { ok: true, saved: records.length, deducted, refunded };
  }

  async function submitIzin(payload, session) {
    if (CFG.isLiveMode()) return await callGas('submitIzin', payload, session.token);
    const db = loadDemoDb();
    const rec = {
      request_id: 'IZN-' + Date.now(),
      tanggal_pengajuan: window.Utils.getTodayStr(),
      ...payload,
      status: 'Menunggu Konfirmasi',
      catatan_guru: ''
    };
    db.izinRequests.unshift(rec);
    saveDemoDb(db);
    return { ok: true, request: rec };
  }

  async function submitPayment(payload, session) {
    if (CFG.isLiveMode()) return await callGas('submitPayment', payload, session.token);
    const db = loadDemoDb();
    const student = db.students.find(s => s.student_id === payload.student_id);
    const eff = computeStudentTariff(student, db.tarifs, db.discounts, db.customSlots);
    const tInfo = eff[payload.jenis] || eff.SPP;
    const nominal = Number(payload.nominal_bayar || 0);
    const priorPaid = db.payments
      .filter(p => p.student_id === payload.student_id && p.jenis === payload.jenis && ['Lunas', 'Lunas DSP', 'Cicilan Lunas', 'Terverifikasi', 'Sebagian'].includes(p.status))
      .reduce((s, p) => s + Number(p.nominal_bayar || 0), 0);

    const rec = {
      tx_id: 'PAY-' + Date.now(),
      no_kwitansi: '',
      tanggal_upload: payload.tanggal_upload || payload.tanggal_bayar || window.Utils.getTodayStr(),
      tanggal_verifikasi: '',
      student_id: payload.student_id,
      jenis: payload.jenis,
      periode: payload.periode || 'TA 2026/2027',
      cicilan_ke: payload.cicilan_ke || '',
      tahap: payload.tahap || '',
      tahun_ajaran: db.settings.academic_year || '2026/2027',
      kelas_tujuan: payload.kelas_tujuan || student.kelas,
      kelengkapan_berkas: payload.kelengkapan_berkas || 'Lengkap',
      metode_bank: payload.metode_bank || 'Transfer Bank',
      tarif_dasar: tInfo.tarif_dasar,
      potongan_diskon: tInfo.potongan_diskon,
      tagihan_efektif: tInfo.tagihan_efektif,
      nominal_bayar: nominal,
      sisa_tagihan: payload.jenis === 'SPP' ? 0 : Math.max(0, tInfo.tagihan_efektif - priorPaid - nominal),
      bukti_url: payload.bukti_url || window.MockSeed.SAMPLE_PROOF_SVG,
      status: 'Menunggu Verifikasi',
      catatan: payload.catatan || '',
      verified_by: ''
    };
    db.payments.unshift(rec);
    saveDemoDb(db);
    return { ok: true, payment: rec };
  }

  async function recordAdminPayment(payload, session) {
    if (CFG.isLiveMode()) return await callGas('recordAdminPayment', payload, session.token);
    const db = loadDemoDb();
    const student = db.students.find(s => s.student_id === payload.student_id);
    if (!student) throw new Error('Siswa tidak ditemukan.');
    const jenis = payload.jenis || 'SPP';
    const nominal = Number(payload.nominal_bayar || 0);
    if (nominal <= 0) throw new Error('Nominal pembayaran harus lebih dari Rp 0.');
    const tgl = payload.tanggal_bayar || window.Utils.getTodayStr();
    const eff = computeStudentTariff(student, db.tarifs, db.discounts, db.customSlots);
    const tInfo = eff[jenis] || eff.SPP;
    const prefix = jenis === 'DSP' ? 'KW-DSP' : (jenis === 'DAFTAR_ULANG' ? 'DU' : 'KW');
    const noKw = nextDemoReceipt(db, prefix);
    const priorPaid = db.payments
      .filter(p => p.student_id === payload.student_id && p.jenis === jenis && ['Lunas', 'Lunas DSP', 'Cicilan Lunas', 'Terverifikasi', 'Sebagian'].includes(p.status))
      .reduce((s, p) => s + Number(p.nominal_bayar || 0), 0);
    const sisa = jenis === 'SPP' ? 0 : Math.max(0, tInfo.tagihan_efektif - priorPaid - nominal);
    const status = jenis === 'SPP' ? 'Lunas' : (jenis === 'DSP' ? (sisa <= 0 ? 'Lunas DSP' : 'Cicilan Lunas') : (sisa <= 0 ? 'Terverifikasi' : 'Sebagian'));

    const rec = {
      tx_id: 'PAY-' + Date.now(),
      no_kwitansi: noKw,
      tanggal_upload: tgl,
      tanggal_verifikasi: tgl,
      student_id: payload.student_id,
      jenis,
      periode: payload.periode || 'TA 2026/2027',
      cicilan_ke: payload.cicilan_ke || '',
      tahap: payload.tahap || '',
      tahun_ajaran: db.settings.academic_year || '2026/2027',
      kelas_tujuan: payload.kelas_tujuan || student.kelas,
      kelengkapan_berkas: payload.kelengkapan_berkas || 'Lengkap',
      metode_bank: payload.metode_bank || 'Tunai di TU',
      tarif_dasar: tInfo.tarif_dasar,
      potongan_diskon: tInfo.potongan_diskon,
      tagihan_efektif: tInfo.tagihan_efektif,
      nominal_bayar: nominal,
      sisa_tagihan: sisa,
      bukti_url: payload.bukti_url || '',
      status,
      catatan: payload.catatan || 'Input langsung oleh Admin / TU',
      verified_by: session.user.nama
    };
    db.payments.unshift(rec);
    db.auditLogs.unshift({ log_id: 'LOG-' + Date.now(), timestamp: new Date().toISOString(), actor: session.user.nama, role: session.user.role, action: 'ADMIN_INPUT_PAYMENT', target: rec.tx_id, detail: `${jenis} ${student.nama_lengkap} ${window.Utils.formatRp(nominal)} (${tgl})` });
    saveDemoDb(db);
    return { ok: true, payment: rec, no_kwitansi: noKw, status, sisa_tagihan: sisa };
  }

  async function verifyPayment(payload, session) {
    if (CFG.isLiveMode()) return await callGas('verifyPayment', payload, session.token);
    const db = loadDemoDb();
    const tx = db.payments.find(p => p.tx_id === payload.tx_id);
    if (!tx) throw new Error('Transaksi tidak ditemukan.');

    if (payload.decision === 'APPROVE') {
      const prefix = tx.jenis === 'DSP' ? 'KW-DSP' : (tx.jenis === 'DAFTAR_ULANG' ? 'DU' : 'KW');
      if (!tx.no_kwitansi) tx.no_kwitansi = nextDemoReceipt(db, prefix);
      if (tx.jenis === 'SPP') {
        tx.status = 'Lunas';
        tx.sisa_tagihan = 0;
      } else {
        const priorPaid = db.payments
          .filter(p => p.student_id === tx.student_id && p.jenis === tx.jenis && p.tx_id !== tx.tx_id && ['Lunas', 'Lunas DSP', 'Cicilan Lunas', 'Terverifikasi', 'Sebagian'].includes(p.status))
          .reduce((s, p) => s + Number(p.nominal_bayar || 0), 0);
        const sisa = Math.max(0, Number(tx.tagihan_efektif || 0) - priorPaid - Number(tx.nominal_bayar || 0));
        tx.sisa_tagihan = sisa;
        if (tx.jenis === 'DSP') tx.status = sisa <= 0 ? 'Lunas DSP' : 'Cicilan Lunas';
        else tx.status = payload.kelengkapan_berkas === 'Perlu Revisi' ? 'Perlu Revisi Berkas' : (sisa <= 0 ? 'Terverifikasi' : 'Sebagian');
      }
    } else if (payload.decision === 'REVISE_DOCS') {
      tx.status = 'Perlu Revisi Berkas';
    } else {
      tx.status = 'Ditolak';
    }
    tx.tanggal_verifikasi = window.Utils.getTodayStr();
    tx.kelengkapan_berkas = payload.kelengkapan_berkas || tx.kelengkapan_berkas;
    if (payload.catatan) tx.catatan = payload.catatan;
    tx.verified_by = session.user.nama;

    db.auditLogs.unshift({ log_id: 'LOG-' + Date.now(), timestamp: new Date().toISOString(), actor: session.user.nama, role: session.user.role, action: 'VERIFY_PAYMENT', target: tx.tx_id, detail: `${tx.status} ${tx.no_kwitansi || ''}` });
    saveDemoDb(db);
    return { ok: true, tx };
  }

  async function saveCateringPreference(payload, session) {
    if (CFG.isLiveMode()) return await callGas('saveCateringPreference', payload, session.token);
    const db = loadDemoDb();
    const sid = session.user.role === 'PARENT' ? session.user.student_id : payload.student_id;
    const st = db.students.find(s => s.student_id === sid);
    if (!st) throw new Error('Siswa tidak ditemukan.');
    if (st.jenjang !== 'TK') throw new Error('Catering hanya untuk jenjang TK.');
    let tipe = String(payload.catering_tipe || 'WAJIB').toUpperCase();
    if (!['WAJIB', 'FULL', 'PILIHAN', 'CUSTOM', 'TIDAK'].includes(tipe)) tipe = 'WAJIB';
    if (tipe === 'CUSTOM') tipe = 'PILIHAN';
    const hari = tipe === 'WAJIB' ? 'Kam' : (tipe === 'FULL' ? 'Sen,Sel,Rab,Kam,Jum' : (tipe === 'PILIHAN' ? String(payload.catering_hari || 'Kam') : ''));
    st.catering_tipe = tipe;
    st.catering_hari = hari;
    if (Array.isArray(payload.catering_selected_dates)) {
      const prev = Array.isArray(st.catering_selected_dates) ? st.catering_selected_dates : [];
      st.catering_selected_dates = [...new Set([...prev, ...payload.catering_selected_dates])].sort();
    }
    db.auditLogs.unshift({ log_id: 'LOG-' + Date.now(), timestamp: new Date().toISOString(), actor: session.user.nama, role: session.user.role, action: 'SAVE_CATERING_PREF', target: sid, detail: `${tipe} (${hari || '-'})` });
    saveDemoDb(db);
    return { ok: true, catering_tipe: tipe, catering_hari: hari };
  }

  async function submitCateringTopup(payload, session) {
    if (CFG.isLiveMode()) return await callGas('submitCateringTopup', payload, session.token);
    const db = loadDemoDb();
    const rec = {
      tx_id: 'TOP-' + Date.now(),
      no_kwitansi: '',
      tanggal: payload.tanggal || payload.tanggal_bayar || window.Utils.getTodayStr(),
      student_id: payload.student_id,
      tipe: 'TOPUP',
      nominal: Number(payload.nominal || 0),
      status_presensi: '',
      metode_bank: payload.metode_bank || 'Transfer Bank',
      bukti_url: payload.bukti_url || window.MockSeed.SAMPLE_PROOF_SVG,
      status: 'Menunggu Verifikasi',
      saldo_akhir: '',
      ref_key: `TOPUP|${payload.student_id}|${Date.now()}`,
      catatan: payload.catatan || 'Top-Up Deposit Catering TK'
    };
    db.cateringTx.unshift(rec);
    saveDemoDb(db);
    return { ok: true, tx: rec };
  }

  async function verifyCateringTopup(payload, session) {
    if (CFG.isLiveMode()) return await callGas('verifyCateringTopup', payload, session.token);
    const db = loadDemoDb();
    const tx = db.cateringTx.find(c => c.tx_id === payload.tx_id);
    if (!tx) throw new Error('Transaksi top-up tidak ditemukan.');
    if (payload.decision === 'APPROVE') {
      const curBal = db.cateringTx
        .filter(c => c.student_id === tx.student_id && c.status === 'Terverifikasi' && c.tx_id !== tx.tx_id)
        .reduce((s, c) => s + Number(c.nominal || 0), 0);
      tx.status = 'Terverifikasi';
      tx.no_kwitansi = nextDemoReceipt(db, 'KW-CAT');
      tx.saldo_akhir = curBal + Number(tx.nominal || 0);
    } else {
      tx.status = 'Ditolak';
    }
    db.auditLogs.unshift({ log_id: 'LOG-' + Date.now(), timestamp: new Date().toISOString(), actor: session.user.nama, role: session.user.role, action: 'VERIFY_CATERING', target: tx.tx_id, detail: `${tx.status} ${window.Utils.formatRp(tx.nominal)}` });
    saveDemoDb(db);
    return { ok: true, tx };
  }

  async function adjustCateringBalance(payload, session) {
    if (CFG.isLiveMode()) return await callGas('adjustCateringBalance', payload, session.token);
    const db = loadDemoDb();
    const amt = Number(payload.nominal || 0);
    const curBal = db.cateringTx
      .filter(c => c.student_id === payload.student_id && c.status === 'Terverifikasi')
      .reduce((s, c) => s + Number(c.nominal || 0), 0);
    const rec = {
      tx_id: 'CADJ-' + Date.now(),
      no_kwitansi: amt > 0 ? nextDemoReceipt(db, 'KW-CAT') : '',
      tanggal: payload.tanggal || payload.tanggal_bayar || window.Utils.getTodayStr(),
      student_id: payload.student_id,
      tipe: amt > 0 ? 'TOPUP' : 'KOREKSI',
      nominal: amt,
      status_presensi: '',
      metode_bank: payload.metode_bank || 'Tunai / Input TU',
      bukti_url: '',
      status: 'Terverifikasi',
      saldo_akhir: curBal + amt,
      ref_key: `MANUAL|${payload.student_id}|${Date.now()}`,
      catatan: payload.catatan || 'Input langsung oleh Admin / TU'
    };
    db.cateringTx.push(rec);
    db.auditLogs.unshift({ log_id: 'LOG-' + Date.now(), timestamp: new Date().toISOString(), actor: session.user.nama, role: session.user.role, action: 'ADJUST_CATERING', target: payload.student_id, detail: `${window.Utils.formatRp(amt, true)} → Saldo ${window.Utils.formatRp(rec.saldo_akhir)}` });
    saveDemoDb(db);
    return { ok: true, tx: rec };
  }

  async function saveCateringPoster(payload, session) {
    if (CFG.isLiveMode()) return await callGas('saveCateringPoster', payload, session.token);
    const db = loadDemoDb();
    db.settings.catering_poster_url = payload.url;
    db.settings.catering_poster_month = payload.month || db.settings.catering_poster_month;
    db.auditLogs.unshift({ log_id: 'LOG-' + Date.now(), timestamp: new Date().toISOString(), actor: session.user.nama, role: session.user.role, action: 'UPDATE_POSTER', target: 'Catering TK', detail: db.settings.catering_poster_month });
    saveDemoDb(db);
    return { ok: true };
  }

  async function saveSettings(payload, session) {
    if (CFG.isLiveMode()) return await callGas('saveSettings', payload, session.token);
    const db = loadDemoDb();
    db.settings = { ...db.settings, ...payload };
    db.auditLogs.unshift({ log_id: 'LOG-' + Date.now(), timestamp: new Date().toISOString(), actor: session.user.nama, role: session.user.role, action: 'SAVE_SETTINGS', target: 'Pengaturan', detail: Object.keys(payload).join(', ') });
    saveDemoDb(db);
    return { ok: true };
  }

  async function saveTarifMaster(payload, session) {
    if (CFG.isLiveMode()) return await callGas('saveTarifMaster', payload, session.token);
    const db = loadDemoDb();
    (payload.tarifs || []).forEach(t => {
      const idx = db.tarifs.findIndex(x => x.tarif_id === t.tarif_id);
      if (idx >= 0) db.tarifs[idx] = { ...db.tarifs[idx], ...t };
      else db.tarifs.push(t);
    });
    db.auditLogs.unshift({ log_id: 'LOG-' + Date.now(), timestamp: new Date().toISOString(), actor: session.user.nama, role: session.user.role, action: 'SAVE_TARIF', target: 'Master_Tarif', detail: 'Tarif dasar diperbarui' });
    saveDemoDb(db);
    return { ok: true };
  }

  async function saveDiskon(payload, session) {
    if (CFG.isLiveMode()) return await callGas('saveDiskon', payload, session.token);
    const db = loadDemoDb();
    const idx = db.discounts.findIndex(d => d.kode_diskon === payload.kode_diskon);
    if (idx >= 0) db.discounts[idx] = { ...db.discounts[idx], ...payload };
    else db.discounts.push(payload);
    db.auditLogs.unshift({ log_id: 'LOG-' + Date.now(), timestamp: new Date().toISOString(), actor: session.user.nama, role: session.user.role, action: 'SAVE_DISKON', target: payload.kode_diskon, detail: payload.nama_kategori });
    saveDemoDb(db);
    return { ok: true };
  }

  async function saveCustomSlot(payload, session) {
    if (CFG.isLiveMode()) return await callGas('saveCustomSlot', payload, session.token);
    const db = loadDemoDb();
    const idx = db.customSlots.findIndex(c => c.slot === payload.slot);
    if (idx >= 0) db.customSlots[idx] = { ...db.customSlots[idx], ...payload };
    else db.customSlots.push(payload);
    db.auditLogs.unshift({ log_id: 'LOG-' + Date.now(), timestamp: new Date().toISOString(), actor: session.user.nama, role: session.user.role, action: 'SAVE_CUSTOM_SLOT', target: payload.slot, detail: payload.label });
    saveDemoDb(db);
    return { ok: true };
  }

  async function uploadFile(compressed, category, session) {
    if (CFG.isLiveMode()) {
      return await callGas('uploadFile', {
        base64: compressed.dataUrl,
        mimeType: compressed.mimeType,
        fileName: compressed.fileName,
        category
      }, session.token);
    }
    return {
      ok: true,
      fileUrl: compressed.dataUrl,
      sizeBytes: compressed.compressedBytes
    };
  }

  return {
    computeStudentTariff,
    buildStudentCreds,
    resetDemoDb,
    testConnection,
    login,
    bootstrap,
    saveStudent,
    deleteStudent,
    deleteStudentsBatch,
    deleteStudentsByClass,
    importStudentsBatch,
    saveUser,
    deleteUser,
    deleteUsersBatch,
    resetUserPassword,
    saveClass,
    deleteClass,
    submitDataChangeRequest,
    deleteDataChangeRequest,
    completeDataChangeRequest,
    saveAttendanceBatch,
    submitIzin,
    submitPayment,
    recordAdminPayment,
    verifyPayment,
    saveCateringPreference,
    submitCateringTopup,
    verifyCateringTopup,
    adjustCateringBalance,
    saveCateringPoster,
    saveSettings,
    saveTarifMaster,
    saveDiskon,
    saveCustomSlot,
    uploadFile
  };
})();
