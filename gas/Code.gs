/**
 * SIAKAD MANDIRI — Google Apps Script Backend API
 *
 * Fitur Utama:
 * - Single JSON endpoint (doGet & doPost) CORS-safe untuk frontend GitHub Pages
 * - CacheService (TTL 15 menit default) dengan invalidasi otomatis saat write
 * - LockService untuk penomoran kwitansi sekuensial & mutasi saldo Catering TK
 * - Batch Sheets I/O (getValues / setValues) untuk impor massal Excel & simpan presensi
 * - Idempotent Catering Auto-Deduction (ref_key) + KOREKSI refund saat edit status
 * - Otoritas tarif server-side: Custom 1/2/3 > Master_Tarif - Master_Diskon > Default
 * - Upload file Base64 terkompresi (<300KB) langsung ke folder Drive ter-cache
 * - Audit log untuk perubahan penting
 */

// ==================== ENTRY POINTS ====================

function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'health';
    if (action === 'health') {
      return jsonResponse_({
        ok: true,
        app: 'SIAKAD MANDIRI API',
        status: 'connected',
        timestamp: new Date().toISOString()
      });
    }
    var params = (e && e.parameter) ? e.parameter : {};
    return handleAction_(action, params, params.token || '');
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  }
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body = JSON.parse(raw);
    var action = body.action || '';
    var payload = body.payload || {};
    var token = body.token || '';
    return handleAction_(action, payload, token);
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  }
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ==================== ROUTER ====================

function handleAction_(action, payload, token) {
  if (action === 'login') return jsonResponse_(login_(payload));
  if (action === 'health') return jsonResponse_({ ok: true, status: 'connected', timestamp: new Date().toISOString() });

  var session = verifyToken_(token);
  if (!session) {
    return jsonResponse_({ ok: false, code: 'UNAUTHORIZED', error: 'Sesi habis atau tidak valid. Silakan login kembali.' });
  }

  switch (action) {
    case 'bootstrap':
      return jsonResponse_(getBootstrap_(session, payload.forceRefresh));
    case 'logout':
      CacheService.getScriptCache().remove('TOK_' + token);
      return jsonResponse_({ ok: true });

    // Data Siswa
    case 'saveStudent':
      requireRole_(session, ['ADMIN']);
      return jsonResponse_(saveStudent_(payload, session));
    case 'importStudentsBatch':
      requireRole_(session, ['ADMIN']);
      return jsonResponse_(importStudentsBatch_(payload, session));

    // Presensi (dengan silent auto-potong Catering TK yang idempoten)
    case 'saveAttendanceBatch':
      requireRole_(session, ['ADMIN', 'GURU', 'KESISWAAN']);
      return jsonResponse_(saveAttendanceBatch_(payload, session));
    case 'submitIzin':
      return jsonResponse_(submitIzin_(payload, session));
    case 'updateIzinStatus':
      requireRole_(session, ['ADMIN', 'GURU', 'KESISWAAN']);
      return jsonResponse_(updateIzinStatus_(payload, session));

    // Manajemen Akun (Siswa, Guru/Wali Kelas, Kesiswaan, Admin) & Kelas
    case 'saveUser':
      requireRole_(session, ['ADMIN']);
      return jsonResponse_(saveUser_(payload, session));
    case 'deleteUser':
      requireRole_(session, ['ADMIN']);
      return jsonResponse_(deleteUser_(payload, session));
    case 'saveClass':
      requireRole_(session, ['ADMIN']);
      return jsonResponse_(saveClass_(payload, session));
    case 'deleteClass':
      requireRole_(session, ['ADMIN']);
      return jsonResponse_(deleteClass_(payload, session));

    // Pembayaran (SPP / DSP / Daftar Ulang)
    case 'submitPayment':
      return jsonResponse_(submitPayment_(payload, session));
    case 'verifyPayment':
      requireRole_(session, ['ADMIN']);
      return jsonResponse_(verifyPayment_(payload, session));

    // Catering TK
    case 'saveCateringPreference':
      return jsonResponse_(saveCateringPreference_(payload, session));
    case 'submitCateringTopup':
      return jsonResponse_(submitCateringTopup_(payload, session));
    case 'verifyCateringTopup':
      requireRole_(session, ['ADMIN']);
      return jsonResponse_(verifyCateringTopup_(payload, session));
    case 'adjustCateringBalance':
      requireRole_(session, ['ADMIN']);
      return jsonResponse_(adjustCateringBalance_(payload, session));
    case 'saveCateringPoster':
      requireRole_(session, ['ADMIN']);
      return jsonResponse_(saveCateringPoster_(payload, session));

    // Pengaturan, Tarif, Diskon, Custom Slot
    case 'saveSettings':
      requireRole_(session, ['ADMIN']);
      return jsonResponse_(saveSettings_(payload, session));
    case 'saveTarifMaster':
      requireRole_(session, ['ADMIN']);
      return jsonResponse_(saveTarifMaster_(payload, session));
    case 'saveDiskon':
      requireRole_(session, ['ADMIN']);
      return jsonResponse_(saveDiskon_(payload, session));
    case 'saveCustomSlot':
      requireRole_(session, ['ADMIN']);
      return jsonResponse_(saveCustomSlot_(payload, session));
    case 'clearCache':
      requireRole_(session, ['ADMIN']);
      invalidateAllCache_();
      logAudit_(session, 'CLEAR_CACHE', 'CacheService', 'Cache dibersihkan manual oleh admin');
      return jsonResponse_({ ok: true, message: 'Cache berhasil dibersihkan.' });

    // Upload File (gambar terkompresi dari browser)
    case 'uploadFile':
      return jsonResponse_(uploadFile_(payload, session));

    default:
      return jsonResponse_({ ok: false, error: 'Aksi tidak dikenal: ' + action });
  }
}

// ==================== AUTH & SESSION ====================

function login_(payload) {
  var username = String(payload.username || '').trim().toLowerCase();
  var password = String(payload.password || '');
  if (!username || !password) {
    return { ok: false, error: 'Username dan password wajib diisi.' };
  }
  var users = readSheetAsObjects_('Users');
  var hash = hashPassword_(password);
  var found = null;
  for (var i = 0; i < users.length; i++) {
    if (String(users[i].username).toLowerCase() === username && users[i].status === 'Aktif') {
      found = users[i];
      break;
    }
  }
  if (!found || found.password_hash !== hash) {
    return { ok: false, error: 'Username atau password salah.' };
  }
  var token = Utilities.getUuid();
  var session = {
    user_id: found.user_id,
    username: found.username,
    role: found.role,
    nama: found.nama,
    student_id: found.student_id || '',
    kelas_ampu: found.kelas_ampu || '',
    no_wa: found.no_wa || ''
  };
  // Simpan sesi 6 jam di CacheService
  CacheService.getScriptCache().put('TOK_' + token, JSON.stringify(session), 21600);
  logAudit_(session, 'LOGIN', found.username, 'Login berhasil');
  return { ok: true, token: token, user: session };
}

function verifyToken_(token) {
  if (!token) return null;
  var raw = CacheService.getScriptCache().get('TOK_' + token);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

function requireRole_(session, allowed) {
  if (allowed.indexOf(session.role) === -1) {
    throw new Error('Akses ditolak: fitur ini khusus ' + allowed.join('/') + '.');
  }
}

// ==================== HELPERS: SHEETS & CACHE ====================

function getSS_() {
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  return SpreadsheetApp.getActiveSpreadsheet();
}

function getCacheTtl_() {
  var sec = Number(PropertiesService.getScriptProperties().getProperty('CACHE_TTL_SEC') || '900');
  return Math.min(Math.max(sec, 60), 21600);
}

function invalidateAllCache_() {
  var cache = CacheService.getScriptCache();
  cache.removeAll(['BOOT_ADMIN', 'BOOT_PARENT_PREFIX']);
  // Bump version key agar cache per-parent juga ter-invalidasi otomatis
  PropertiesService.getScriptProperties().setProperty('CACHE_VERSION', String(Date.now()));
}

function getCacheVersion_() {
  return PropertiesService.getScriptProperties().getProperty('CACHE_VERSION') || '1';
}

function readSheetAsObjects_(sheetName) {
  var sheet = getSS_().getSheetByName(sheetName);
  if (!sheet) return [];
  var values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];
  var headers = values[0];
  var rows = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    if (row.join('') === '') continue;
    var obj = {};
    for (var c = 0; c < headers.length; c++) {
      var val = row[c];
      if (val instanceof Date) {
        obj[headers[c]] = Utilities.formatDate(val, 'Asia/Jakarta', 'yyyy-MM-dd');
      } else {
        obj[headers[c]] = val;
      }
    }
    rows.push(obj);
  }
  return rows;
}

function getSettingsMap_() {
  var rows = readSheetAsObjects_('Pengaturan');
  var map = {};
  rows.forEach(function (r) {
    if (r.key === 'bank_accounts' || r.key === 'holidays' || r.key === 'help_config') {
      try { map[r.key] = JSON.parse(r.value); } catch (e) { map[r.key] = (r.key === 'help_config' ? {} : []); }
    } else if (r.value === 'true' || r.value === 'false') {
      map[r.key] = r.value === 'true';
    } else {
      map[r.key] = r.value;
    }
  });
  return map;
}

function upsertRowByKey_(sheetName, keyCol, keyVal, obj) {
  var sheet = getSS_().getSheetByName(sheetName);
  var values = sheet.getDataRange().getValues();
  var headers = values[0];
  var keyIdx = headers.indexOf(keyCol);
  var rowIdx = -1;
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][keyIdx]) === String(keyVal)) {
      rowIdx = i + 1;
      break;
    }
  }
  var rowArr = headers.map(function (h, idx) {
    if (obj.hasOwnProperty(h)) return obj[h];
    if (rowIdx > 0) return values[rowIdx - 1][idx];
    return '';
  });
  if (rowIdx > 0) {
    sheet.getRange(rowIdx, 1, 1, headers.length).setValues([rowArr]);
  } else {
    sheet.appendRow(rowArr);
  }
}

function logAudit_(session, action, target, detail) {
  try {
    var sheet = getSS_().getSheetByName('Audit_Log');
    sheet.appendRow([
      'LOG-' + Date.now(),
      new Date().toISOString(),
      session ? session.nama : 'System',
      session ? session.role : 'SYSTEM',
      action,
      target,
      detail
    ]);
  } catch (e) {}
}

// ==================== SERVER-SIDE TARIFF ENGINE ====================

function computeStudentTariff_(student, tarifs, discounts, customSlots) {
  var jenjang = student.jenjang || 'TK';
  var findBase = function (komp) {
    for (var i = 0; i < tarifs.length; i++) {
      if (tarifs[i].komponen === komp && tarifs[i].jenjang === jenjang) {
        return Number(tarifs[i].nominal_dasar) || 0;
      }
    }
    if (komp === 'SPP') return jenjang === 'TK' ? 250000 : 300000;
    if (komp === 'DSP') return jenjang === 'TK' ? 2000000 : 3500000;
    return jenjang === 'TK' ? 650000 : 750000;
  };

  var base = {
    SPP: findBase('SPP'),
    DSP: findBase('DSP'),
    DAFTAR_ULANG: findBase('DAFTAR_ULANG')
  };

  // Priority 1: Per-student explicit override columns (from import/edit)
  var hasInlineOverride = student.spp_custom || student.dsp_target_custom || student.du_target_custom;

  // Priority 2: Assigned Custom 1/2/3 slot
  var slotObj = null;
  if (student.custom_slot) {
    for (var s = 0; s < customSlots.length; s++) {
      if (customSlots[s].slot === student.custom_slot) {
        slotObj = customSlots[s];
        break;
      }
    }
  }

  // Priority 3: Master_Diskon (tidak berlaku untuk DSP/Catering kecuali tercantum eksplisit)
  var discObj = null;
  if (student.kode_diskon) {
    for (var d = 0; d < discounts.length; d++) {
      if (discounts[d].kode_diskon === student.kode_diskon && discounts[d].status === 'Aktif') {
        discObj = discounts[d];
        break;
      }
    }
  }

  var result = {};
  ['SPP', 'DSP', 'DAFTAR_ULANG'].forEach(function (komp) {
    var dasar = base[komp];
    var efektif = dasar;
    var potongan = 0;
    var source = 'Tarif Standar';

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
      var slotVal = komp === 'SPP' ? slotObj.spp_custom : (komp === 'DSP' ? slotObj.dsp_custom : slotObj.daftar_ulang_custom);
      if (slotVal !== '' && slotVal !== null && !isNaN(Number(slotVal))) {
        efektif = Number(slotVal);
        potongan = Math.max(0, dasar - efektif);
        source = slotObj.slot + ' (' + slotObj.label + ')';
      }
    } else if (discObj && komp !== 'DSP') {
      var scope = String(discObj.cakupan_komponen || '').split(',').map(function (x) { return x.trim(); });
      if (scope.indexOf(komp) !== -1) {
        if (discObj.tipe_potongan === 'PERCENT') {
          potongan = Math.round(dasar * (Number(discObj.besar_potongan) / 100));
        } else {
          potongan = Number(discObj.besar_potongan) || 0;
        }
        efektif = Math.max(0, dasar - potongan);
        source = discObj.nama_kategori;
      }
    }

    result[komp] = {
      tarif_dasar: dasar,
      potongan_diskon: potongan,
      tagihan_efektif: efektif,
      source: source
    };
  });

  if (hasInlineOverride) result.overrideMode = true;
  return result;
}

// ==================== SEQUENTIAL RECEIPT NUMBER (LOCKED) ====================

function nextReceiptNumber_(prefix) {
  var dateStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMdd');
  var props = PropertiesService.getScriptProperties();
  var key = 'SEQ_' + prefix + '_' + dateStr;
  var cur = Number(props.getProperty(key) || '0') + 1;
  props.setProperty(key, String(cur));
  var pad = ('000' + cur).slice(-3);
  return prefix + '-' + dateStr + '-' + pad;
}

// ==================== BOOTSTRAP (SINGLE PAYLOAD) ====================

function getBootstrap_(session, forceRefresh) {
  var cache = CacheService.getScriptCache();
  var cacheKey = 'BOOT_' + getCacheVersion_() + '_' + session.role + '_' + (session.student_id || 'ALL');
  if (!forceRefresh) {
    var cached = cache.get(cacheKey);
    if (cached) {
      var parsed = JSON.parse(cached);
      parsed.meta.fromCache = true;
      return parsed;
    }
  }

  var settings = getSettingsMap_();
  var students = readSheetAsObjects_('Master_Siswa');
  var classes = readSheetAsObjects_('Master_Kelas');
  var tarifs = readSheetAsObjects_('Master_Tarif');
  var discounts = readSheetAsObjects_('Master_Diskon');
  var customSlots = readSheetAsObjects_('Custom_Tarif_Slot');
  var payments = readSheetAsObjects_('Pembayaran');
  var attendance = readSheetAsObjects_('Presensi');
  var cateringTx = readSheetAsObjects_('Transaksi_Catering');
  var izin = readSheetAsObjects_('Izin_Requests');
  var audit = session.role === 'ADMIN' ? readSheetAsObjects_('Audit_Log').slice(-50).reverse() : [];
  var users = session.role === 'ADMIN'
    ? readSheetAsObjects_('Users').map(function (u) {
        return {
          user_id: u.user_id, username: u.username, role: u.role,
          nama: u.nama, student_id: u.student_id || '',
          kelas_ampu: u.kelas_ampu || '', no_wa: u.no_wa || '', status: u.status
        };
      })
    : [];

  if (session.role === 'PARENT') {
    students = students.filter(function (s) { return s.student_id === session.student_id; });
    payments = payments.filter(function (p) { return p.student_id === session.student_id; });
    attendance = attendance.filter(function (a) { return a.student_id === session.student_id; });
    cateringTx = cateringTx.filter(function (c) { return c.student_id === session.student_id; });
    izin = izin.filter(function (i) { return i.student_id === session.student_id; });
  } else if (session.role === 'GURU' && session.kelas_ampu) {
    students = students.filter(function (s) { return s.kelas === session.kelas_ampu; });
    var allowedIds = {};
    students.forEach(function (s) { allowedIds[s.student_id] = true; });
    attendance = attendance.filter(function (a) { return allowedIds[a.student_id]; });
    izin = izin.filter(function (i) { return allowedIds[i.student_id]; });
    payments = [];
    cateringTx = cateringTx.filter(function (c) { return allowedIds[c.student_id]; });
  } else if (session.role === 'KESISWAAN') {
    // Kesiswaan dapat melihat & mengelola presensi + data siswa SEMUA kelas
    payments = [];
  }

  // Enrich effective tariff server-side
  students = students.map(function (s) {
    s.effective_tariff = computeStudentTariff_(s, tarifs, discounts, customSlots);
    return s;
  });

  var response = {
    ok: true,
    data: {
      settings: settings,
      classes: classes,
      users: users,
      students: students,
      tarifs: tarifs,
      discounts: discounts,
      customSlots: customSlots,
      payments: payments,
      attendance: attendance,
      cateringTx: cateringTx,
      izinRequests: izin,
      auditLogs: audit
    },
    meta: {
      syncedAt: new Date().toISOString(),
      fromCache: false,
      cacheTtlMin: settings.cache_ttl_min || 15
    }
  };

  try {
    var str = JSON.stringify(response);
    if (str.length < 95000) { // CacheService limit ~100KB per key
      cache.put(cacheKey, str, getCacheTtl_());
    }
  } catch (e) {}
  return response;
}

// ==================== STUDENTS (CRUD + AUTO ACCOUNT + BATCH EXCEL IMPORT) ====================

function buildStudentCreds_(student) {
  var rawName = String(student.nama_lengkap || student.nama_panggilan || 'siswa').toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
  var parts = rawName.split(/\s+/);
  var slug = (parts[0] || 'siswa') + (parts[1] ? '_' + parts[1].slice(0, 4) : '');
  var dob = String(student.tanggal_lahir || '').trim(); // yyyy-mm-dd
  var pass = '12345678';
  var ddmmyy = '0101';
  if (/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
    var dp = dob.split('-');
    pass = dp[2] + dp[1] + dp[0]; // DDMMYYYY
    ddmmyy = dp[2] + dp[1];
  } else {
    var digits = String(student.nis || student.nisn || '').replace(/\D/g, '');
    if (digits.length >= 4) ddmmyy = digits.slice(-4);
    pass = 'mandiri' + ddmmyy;
  }
  return { username: slug + ddmmyy, password: pass };
}

function saveStudent_(payload, session) {
  var isNew = !payload.student_id;
  var id = payload.student_id || ('SIS-' + Date.now());
  payload.student_id = id;
  if (!payload.status) payload.status = 'Aktif';
  upsertRowByKey_('Master_Siswa', 'student_id', id, payload);

  var createdAccount = null;
  if (isNew || payload.auto_create_account) {
    var users = readSheetAsObjects_('Users');
    var hasAcc = users.some(function (u) { return u.student_id === id && u.role === 'PARENT'; });
    if (!hasAcc) {
      var creds = buildStudentCreds_(payload);
      var username = creds.username;
      var suffix = 1;
      while (users.some(function (u) { return String(u.username).toLowerCase() === username; })) {
        username = creds.username + (++suffix);
      }
      var uObj = {
        user_id: 'USR-S-' + id,
        username: username,
        password_hash: hashPassword_(creds.password),
        role: 'PARENT',
        nama: payload.nama_ibu_wali || ('Wali ' + payload.nama_lengkap),
        student_id: id,
        kelas_ampu: payload.kelas || '',
        no_wa: payload.no_wa || '',
        status: 'Aktif'
      };
      upsertRowByKey_('Users', 'user_id', uObj.user_id, uObj);
      createdAccount = { username: username, password: creds.password };
    }
  }

  invalidateAllCache_();
  logAudit_(session, 'SAVE_STUDENT', id, payload.nama_lengkap + ' (' + payload.kelas + ')' + (createdAccount ? ' + Akun: ' + createdAccount.username : ''));
  return { ok: true, student_id: id, createdAccount: createdAccount, message: 'Data siswa berhasil disimpan.' };
}

// ==================== MANAJEMEN AKUN & KELAS ====================

function deleteRowByKey_(sheetName, keyCol, keyVal) {
  var sheet = getSS_().getSheetByName(sheetName);
  var values = sheet.getDataRange().getValues();
  var headers = values[0];
  var keyIdx = headers.indexOf(keyCol);
  for (var i = values.length - 1; i >= 1; i--) {
    if (String(values[i][keyIdx]) === String(keyVal)) {
      sheet.deleteRow(i + 1);
      return true;
    }
  }
  return false;
}

function saveUser_(payload, session) {
  var id = payload.user_id || ('USR-' + Date.now());
  var username = String(payload.username || '').trim().toLowerCase();
  if (!username) return { ok: false, error: 'Username wajib diisi.' };
  var users = readSheetAsObjects_('Users');
  var existing = users.filter(function (u) { return u.user_id === id; })[0];
  var dup = users.some(function (u) { return String(u.username).toLowerCase() === username && u.user_id !== id; });
  if (dup) return { ok: false, error: 'Username "' + username + '" sudah dipakai.' };

  var obj = {
    user_id: id,
    username: username,
    password_hash: payload.password ? hashPassword_(String(payload.password)) : (existing ? existing.password_hash : hashPassword_('mandiri123')),
    role: payload.role || 'GURU',
    nama: payload.nama || username,
    student_id: payload.student_id || '',
    kelas_ampu: payload.role === 'GURU' ? (payload.kelas_ampu || '') : '',
    no_wa: payload.no_wa || '',
    status: payload.status || 'Aktif'
  };
  upsertRowByKey_('Users', 'user_id', id, obj);
  invalidateAllCache_();
  logAudit_(session, 'SAVE_USER', id, username + ' (' + obj.role + (obj.kelas_ampu ? ' - ' + obj.kelas_ampu : '') + ')');
  return { ok: true, user_id: id };
}

function deleteUser_(payload, session) {
  if (!payload.user_id) return { ok: false, error: 'user_id wajib.' };
  if (payload.user_id === session.user_id) return { ok: false, error: 'Tidak bisa menghapus akun sendiri yang sedang login.' };
  deleteRowByKey_('Users', 'user_id', payload.user_id);
  invalidateAllCache_();
  logAudit_(session, 'DELETE_USER', payload.user_id, 'Akun dihapus');
  return { ok: true };
}

function saveClass_(payload, session) {
  var id = payload.class_id || ('KLS-' + Date.now());
  var obj = {
    class_id: id,
    jenjang: payload.jenjang || 'TK',
    nama_kelas: String(payload.nama_kelas || '').trim(),
    wali_kelas: payload.wali_kelas || '',
    wa_wali: payload.wa_wali || '',
    kapasitas: Number(payload.kapasitas || 28),
    status: payload.status || 'Aktif'
  };
  if (!obj.nama_kelas) return { ok: false, error: 'Nama kelas wajib diisi.' };
  upsertRowByKey_('Master_Kelas', 'class_id', id, obj);
  invalidateAllCache_();
  logAudit_(session, 'SAVE_CLASS', id, obj.nama_kelas + ' (' + obj.jenjang + ')');
  return { ok: true, class_id: id };
}

function deleteClass_(payload, session) {
  if (!payload.class_id) return { ok: false, error: 'class_id wajib.' };
  deleteRowByKey_('Master_Kelas', 'class_id', payload.class_id);
  invalidateAllCache_();
  logAudit_(session, 'DELETE_CLASS', payload.class_id, 'Kelas dihapus');
  return { ok: true };
}

function importStudentsBatch_(payload, session) {
  var rows = payload.rows || [];
  var mode = payload.duplicateMode || 'skip'; // 'skip' | 'update'
  if (!rows.length) return { ok: false, error: 'Tidak ada baris valid untuk diimpor.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sheet = getSS_().getSheetByName('Master_Siswa');
    var existingVals = sheet.getDataRange().getValues();
    var headers = existingVals[0];
    var nisnIdx = headers.indexOf('nisn');
    var existingMap = {};
    for (var i = 1; i < existingVals.length; i++) {
      var n = String(existingVals[i][nisnIdx] || '').trim();
      if (n) existingMap[n] = i + 1;
    }

    var toInsert = [];
    var newStudents = [];
    var updated = 0;
    var skipped = 0;

    rows.forEach(function (r, idx) {
      var nisn = String(r.nisn || '').trim();
      if (existingMap[nisn]) {
        if (mode === 'update') {
          var rNum = existingMap[nisn];
          var cur = existingVals[rNum - 1];
          var merged = headers.map(function (h, c) {
            return (r[h] !== undefined && r[h] !== '') ? r[h] : cur[c];
          });
          sheet.getRange(rNum, 1, 1, headers.length).setValues([merged]);
          updated++;
        } else {
          skipped++;
        }
        return;
      }
      r.student_id = r.student_id || ('SIS-' + Date.now() + '-' + idx);
      r.status = r.status || 'Aktif';
      if (r.jenjang === 'SD') r.catering_tipe = 'TIDAK';
      toInsert.push(headers.map(function (h) { return r[h] !== undefined ? r[h] : ''; }));
      newStudents.push(r);
    });

    if (toInsert.length > 0) {
      sheet.getRange(sheet.getLastRow() + 1, 1, toInsert.length, headers.length).setValues(toInsert);
      // Otomatis buat akun login siswa (nama + tanggal lahir) secara batch
      var uSheet = getSS_().getSheetByName('Users');
      var existingUsers = readSheetAsObjects_('Users');
      var usedUsernames = {};
      existingUsers.forEach(function (u) { usedUsernames[String(u.username).toLowerCase()] = true; });
      var uHeaders = uSheet.getRange(1, 1, 1, uSheet.getLastColumn()).getValues()[0];
      var uToInsert = [];
      newStudents.forEach(function (st) {
        var creds = buildStudentCreds_(st);
        var uname = creds.username;
        var suf = 1;
        while (usedUsernames[uname]) { uname = creds.username + (++suf); }
        usedUsernames[uname] = true;
        var uObj = {
          user_id: 'USR-S-' + st.student_id,
          username: uname,
          password_hash: hashPassword_(creds.password),
          role: 'PARENT',
          nama: st.nama_ibu_wali || ('Wali ' + st.nama_lengkap),
          student_id: st.student_id,
          kelas_ampu: st.kelas || '',
          no_wa: st.no_wa || '',
          status: 'Aktif'
        };
        uToInsert.push(uHeaders.map(function (h) { return uObj[h] !== undefined ? uObj[h] : ''; }));
      });
      if (uToInsert.length > 0) {
        uSheet.getRange(uSheet.getLastRow() + 1, 1, uToInsert.length, uHeaders.length).setValues(uToInsert);
      }
    }

    invalidateAllCache_();
    logAudit_(session, 'IMPORT_BATCH', 'Master_Siswa', 'Tambah: ' + toInsert.length + ', Update: ' + updated + ', Skip: ' + skipped);
    return {
      ok: true,
      inserted: toInsert.length,
      updated: updated,
      skipped: skipped,
      message: 'Import selesai: ' + toInsert.length + ' ditambahkan, ' + updated + ' diperbarui, ' + skipped + ' dilewati.'
    };
  } finally {
    lock.releaseLock();
  }
}

// ==================== ATTENDANCE + IDEMPOTENT CATERING AUTO-DEDUCT ====================

function getDayShortId_(dateStr) {
  var parts = String(dateStr).split('-');
  var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'][d.getDay()];
}

function isHolidayDate_(dateStr, jenjang, settings) {
  var holidays = settings.holidays || [];
  for (var i = 0; i < holidays.length; i++) {
    if (String(holidays[i].tanggal) === String(dateStr)) {
      var hJenjang = holidays[i].jenjang || 'SEMUA';
      if (hJenjang === 'SEMUA' || hJenjang === jenjang) return true;
    }
  }
  return false;
}

function saveAttendanceBatch_(payload, session) {
  var tanggal = payload.tanggal;
  var kelas = payload.kelas;
  var jenjang = payload.jenjang;
  var records = payload.records || [];
  if (!tanggal || !records.length) return { ok: false, error: 'Tanggal dan data presensi wajib diisi.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var settings = getSettingsMap_();
    var autoDeduct = settings.auto_deduct_catering !== false;
    var cateringRate = Number(settings.catering_rate || 10000);
    var isHoliday = isHolidayDate_(tanggal, jenjang, settings);
    var now = new Date().toISOString();

    var pSheet = getSS_().getSheetByName('Presensi');
    var pVals = pSheet.getDataRange().getValues();
    var pHeaders = pVals[0];
    var pidIdx = pHeaders.indexOf('presensi_id');
    var existingRow = {};
    for (var i = 1; i < pVals.length; i++) {
      existingRow[String(pVals[i][pidIdx])] = i + 1;
    }

    var toAppend = [];
    records.forEach(function (rec) {
      var pid = tanggal + '|' + rec.student_id;
      var rowObj = {
        presensi_id: pid,
        tanggal: tanggal,
        jenjang: jenjang || rec.jenjang,
        kelas: kelas || rec.kelas,
        student_id: rec.student_id,
        status_hadir: rec.status_hadir,
        keterangan: rec.keterangan || '',
        lampiran_foto_url: rec.lampiran_foto_url || '',
        dicatat_oleh: session.nama,
        updated_at: now
      };
      var rowArr = pHeaders.map(function (h) { return rowObj[h] !== undefined ? rowObj[h] : ''; });
      if (existingRow[pid]) {
        pSheet.getRange(existingRow[pid], 1, 1, pHeaders.length).setValues([rowArr]);
      } else {
        toAppend.push(rowArr);
      }
    });
    if (toAppend.length > 0) {
      pSheet.getRange(pSheet.getLastRow() + 1, 1, toAppend.length, pHeaders.length).setValues(toAppend);
    }

    // Idempotent silent Catering TK auto-deduction
    var deducted = 0;
    var refunded = 0;
    if (autoDeduct && jenjang === 'TK' && !isHoliday) {
      var students = readSheetAsObjects_('Master_Siswa');
      var studentMap = {};
      students.forEach(function (s) { studentMap[s.student_id] = s; });

      var cSheet = getSS_().getSheetByName('Transaksi_Catering');
      var cRows = readSheetAsObjects_('Transaksi_Catering');
      var netByRef = {};
      var balanceByStudent = {};

      cRows.forEach(function (c) {
        if (c.status === 'Ditolak' || c.status === 'Menunggu Verifikasi') return;
        balanceByStudent[c.student_id] = (balanceByStudent[c.student_id] || 0) + Number(c.nominal || 0);
        if (c.ref_key) {
          netByRef[c.ref_key] = (netByRef[c.ref_key] || 0) + Number(c.nominal || 0);
        }
      });

      var dayName = getDayShortId_(tanggal);
      var newCatRows = [];
      var cHeaders = cSheet.getRange(1, 1, 1, cSheet.getLastColumn()).getValues()[0];

      records.forEach(function (rec) {
        var st = studentMap[rec.student_id];
        if (!st || st.jenjang !== 'TK') return;
        var tipe = String(st.catering_tipe || 'WAJIB').toUpperCase();
        var eligible = false;
        if (tipe === 'WAJIB') eligible = (dayName === 'Kam'); // Catering Wajib khusus hari Kamis saja
        else if (tipe === 'PILIHAN') {
          var days = String(st.catering_hari || '').split(',').map(function (x) { return x.trim(); });
          eligible = days.indexOf(dayName) !== -1;
        }
        if (!eligible) return;

        var refKey = rec.student_id + '|' + tanggal + '|CATERING';
        var currentNet = netByRef[refKey] || 0;
        var curBal = balanceByStudent[rec.student_id] || 0;

        if (rec.status_hadir === 'Hadir' && currentNet === 0) {
          var newBal = curBal - cateringRate;
          balanceByStudent[rec.student_id] = newBal;
          netByRef[refKey] = -cateringRate;
          deducted++;
          newCatRows.push({
            tx_id: 'CAT-' + Date.now() + '-' + deducted,
            no_kwitansi: '',
            tanggal: tanggal,
            student_id: rec.student_id,
            tipe: 'POTONG_HARIAN',
            nominal: -cateringRate,
            status_presensi: 'Hadir',
            metode_bank: 'Auto-Presensi',
            bukti_url: '',
            status: 'Terverifikasi',
            saldo_akhir: newBal,
            ref_key: refKey,
            catatan: 'Potong otomatis Catering TK (' + tanggal + ')',
            created_at: now
          });
        } else if (rec.status_hadir !== 'Hadir' && currentNet < 0) {
          var refundAmt = Math.abs(currentNet);
          var refBal = curBal + refundAmt;
          balanceByStudent[rec.student_id] = refBal;
          netByRef[refKey] = 0;
          refunded++;
          newCatRows.push({
            tx_id: 'KOR-' + Date.now() + '-' + refunded,
            no_kwitansi: '',
            tanggal: tanggal,
            student_id: rec.student_id,
            tipe: 'KOREKSI',
            nominal: refundAmt,
            status_presensi: rec.status_hadir,
            metode_bank: 'Koreksi Presensi',
            bukti_url: '',
            status: 'Terverifikasi',
            saldo_akhir: refBal,
            ref_key: refKey,
            catatan: 'Koreksi presensi diubah ke ' + rec.status_hadir,
            created_at: now
          });
        }
      });

      if (newCatRows.length > 0) {
        var mat = newCatRows.map(function (obj) {
          return cHeaders.map(function (h) { return obj[h] !== undefined ? obj[h] : ''; });
        });
        cSheet.getRange(cSheet.getLastRow() + 1, 1, mat.length, cHeaders.length).setValues(mat);
      }
    }

    invalidateAllCache_();
    logAudit_(session, 'SAVE_ATTENDANCE', kelas + ' ' + tanggal, 'Total: ' + records.length + ', Auto-potong: ' + deducted + ', Koreksi: ' + refunded);
    return {
      ok: true,
      saved: records.length,
      deducted: deducted,
      refunded: refunded,
      message: 'Presensi ' + kelas + ' berhasil disimpan.'
    };
  } finally {
    lock.releaseLock();
  }
}

function submitIzin_(payload, session) {
  var studentId = session.role === 'PARENT' ? session.student_id : payload.student_id;
  var obj = {
    request_id: 'IZN-' + Date.now(),
    tanggal_pengajuan: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd'),
    tanggal_mulai: payload.tanggal_mulai,
    tanggal_selesai: payload.tanggal_selesai || payload.tanggal_mulai,
    student_id: studentId,
    tipe: payload.tipe || 'Izin',
    alasan: payload.alasan || '',
    lampiran_url: payload.lampiran_url || '',
    status: 'Menunggu Konfirmasi',
    catatan_guru: ''
  };
  upsertRowByKey_('Izin_Requests', 'request_id', obj.request_id, obj);
  invalidateAllCache_();
  return { ok: true, request: obj };
}

function updateIzinStatus_(payload, session) {
  upsertRowByKey_('Izin_Requests', 'request_id', payload.request_id, {
    request_id: payload.request_id,
    status: payload.status,
    catatan_guru: payload.catatan_guru || ''
  });
  invalidateAllCache_();
  return { ok: true };
}

// ==================== PAYMENTS & VERIFICATION ====================

function submitPayment_(payload, session) {
  var studentId = session.role === 'PARENT' ? session.student_id : payload.student_id;
  var students = readSheetAsObjects_('Master_Siswa');
  var student = students.filter(function (s) { return s.student_id === studentId; })[0];
  if (!student) return { ok: false, error: 'Siswa tidak ditemukan.' };

  var eff = computeStudentTariff_(
    student,
    readSheetAsObjects_('Master_Tarif'),
    readSheetAsObjects_('Master_Diskon'),
    readSheetAsObjects_('Custom_Tarif_Slot')
  );
  var jenis = payload.jenis || 'SPP';
  var tInfo = eff[jenis] || eff.SPP;
  var nominal = Number(payload.nominal_bayar || 0);
  if (nominal <= 0) return { ok: false, error: 'Nominal pembayaran harus lebih dari Rp 0.' };

  var obj = {
    tx_id: 'PAY-' + Date.now(),
    no_kwitansi: '',
    tanggal_upload: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd'),
    tanggal_verifikasi: '',
    student_id: studentId,
    jenis: jenis,
    periode: payload.periode || '',
    cicilan_ke: payload.cicilan_ke || '',
    tahap: payload.tahap || '',
    tahun_ajaran: payload.tahun_ajaran || getSettingsMap_().academic_year || '2026/2027',
    kelas_tujuan: payload.kelas_tujuan || student.kelas,
    kelengkapan_berkas: payload.kelengkapan_berkas || 'Lengkap',
    metode_bank: payload.metode_bank || 'Transfer Bank',
    tarif_dasar: tInfo.tarif_dasar,
    potongan_diskon: tInfo.potongan_diskon,
    tagihan_efektif: tInfo.tagihan_efektif,
    nominal_bayar: nominal,
    sisa_tagihan: Math.max(0, tInfo.tagihan_efektif - nominal),
    bukti_url: payload.bukti_url || '',
    status: 'Menunggu Verifikasi',
    catatan: payload.catatan || '',
    verified_by: ''
  };
  upsertRowByKey_('Pembayaran', 'tx_id', obj.tx_id, obj);
  invalidateAllCache_();
  return { ok: true, payment: obj, message: 'Bukti pembayaran berhasil dikirim. Menunggu verifikasi TU.' };
}

function verifyPayment_(payload, session) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var payments = readSheetAsObjects_('Pembayaran');
    var tx = payments.filter(function (p) { return p.tx_id === payload.tx_id; })[0];
    if (!tx) return { ok: false, error: 'Transaksi tidak ditemukan.' };

    var decision = payload.decision; // 'APPROVE' | 'REJECT' | 'REVISE_DOCS'
    var status = 'Ditolak';
    var noKwitansi = tx.no_kwitansi || '';
    var sisa = Number(tx.sisa_tagihan || 0);

    if (decision === 'APPROVE') {
      var prefix = tx.jenis === 'DSP' ? 'KW-DSP' : (tx.jenis === 'DAFTAR_ULANG' ? 'DU' : 'KW');
      if (!noKwitansi) noKwitansi = nextReceiptNumber_(prefix);

      if (tx.jenis === 'SPP') {
        status = 'Lunas';
        sisa = 0;
      } else {
        // Hitung total terbayar sebelumnya untuk komponen yang sama
        var priorPaid = 0;
        payments.forEach(function (p) {
          if (p.student_id === tx.student_id && p.jenis === tx.jenis && p.tx_id !== tx.tx_id) {
            if (['Lunas', 'Lunas DSP', 'Cicilan Lunas', 'Terverifikasi'].indexOf(p.status) !== -1) {
              priorPaid += Number(p.nominal_bayar || 0);
            }
          }
        });
        var totalPaid = priorPaid + Number(tx.nominal_bayar || 0);
        sisa = Math.max(0, Number(tx.tagihan_efektif || 0) - totalPaid);
        if (tx.jenis === 'DSP') {
          status = sisa <= 0 ? 'Lunas DSP' : 'Cicilan Lunas';
        } else {
          status = payload.kelengkapan_berkas === 'Perlu Revisi' ? 'Perlu Revisi Berkas' : (sisa <= 0 ? 'Terverifikasi' : 'Sebagian');
        }
      }
    } else if (decision === 'REVISE_DOCS') {
      status = 'Perlu Revisi Berkas';
    }

    var updates = {
      tx_id: tx.tx_id,
      no_kwitansi: noKwitansi,
      tanggal_verifikasi: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd'),
      status: status,
      sisa_tagihan: sisa,
      kelengkapan_berkas: payload.kelengkapan_berkas || tx.kelengkapan_berkas,
      catatan: payload.catatan || tx.catatan,
      verified_by: session.nama
    };
    upsertRowByKey_('Pembayaran', 'tx_id', tx.tx_id, updates);
    invalidateAllCache_();
    logAudit_(session, 'VERIFY_PAYMENT', tx.tx_id, status + (noKwitansi ? ' (' + noKwitansi + ')' : ''));
    return { ok: true, status: status, no_kwitansi: noKwitansi, sisa_tagihan: sisa };
  } finally {
    lock.releaseLock();
  }
}

// ==================== CATERING TK ====================

function saveCateringPreference_(payload, session) {
  var studentId = session.role === 'PARENT' ? session.student_id : payload.student_id;
  if (!studentId) return { ok: false, error: 'student_id wajib diisi.' };
  var students = readSheetAsObjects_('Master_Siswa');
  var st = students.filter(function (s) { return s.student_id === studentId; })[0];
  if (!st) return { ok: false, error: 'Siswa tidak ditemukan.' };
  if (st.jenjang !== 'TK') return { ok: false, error: 'Catering hanya berlaku untuk jenjang TK.' };

  var tipe = String(payload.catering_tipe || 'WAJIB').toUpperCase();
  if (['WAJIB', 'PILIHAN', 'TIDAK'].indexOf(tipe) === -1) tipe = 'WAJIB';
  var hari = tipe === 'WAJIB' ? 'Kam' : (tipe === 'PILIHAN' ? String(payload.catering_hari || 'Kam') : '');

  upsertRowByKey_('Master_Siswa', 'student_id', studentId, {
    student_id: studentId,
    catering_tipe: tipe,
    catering_hari: hari
  });
  invalidateAllCache_();
  logAudit_(session, 'SAVE_CATERING_PREF', studentId, tipe + (hari ? ' (' + hari + ')' : ''));
  return { ok: true, catering_tipe: tipe, catering_hari: hari };
}

function submitCateringTopup_(payload, session) {
  var studentId = session.role === 'PARENT' ? session.student_id : payload.student_id;
  var nominal = Number(payload.nominal || 0);
  if (nominal <= 0) return { ok: false, error: 'Nominal top-up tidak valid.' };

  var obj = {
    tx_id: 'TOP-' + Date.now(),
    no_kwitansi: '',
    tanggal: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd'),
    student_id: studentId,
    tipe: 'TOPUP',
    nominal: nominal,
    status_presensi: '',
    metode_bank: payload.metode_bank || 'Transfer Bank',
    bukti_url: payload.bukti_url || '',
    status: 'Menunggu Verifikasi',
    saldo_akhir: '',
    ref_key: 'TOPUP|' + studentId + '|' + Date.now(),
    catatan: payload.catatan || 'Top-Up Deposit Catering TK',
    created_at: new Date().toISOString()
  };
  upsertRowByKey_('Transaksi_Catering', 'tx_id', obj.tx_id, obj);
  invalidateAllCache_();
  return { ok: true, tx: obj };
}

function verifyCateringTopup_(payload, session) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var rows = readSheetAsObjects_('Transaksi_Catering');
    var tx = rows.filter(function (c) { return c.tx_id === payload.tx_id; })[0];
    if (!tx) return { ok: false, error: 'Transaksi top-up tidak ditemukan.' };

    var status = payload.decision === 'APPROVE' ? 'Terverifikasi' : 'Ditolak';
    var noKw = '';
    var newBal = tx.saldo_akhir;

    if (status === 'Terverifikasi') {
      noKw = nextReceiptNumber_('KW-CAT');
      var curBal = 0;
      rows.forEach(function (c) {
        if (c.student_id === tx.student_id && c.status === 'Terverifikasi' && c.tx_id !== tx.tx_id) {
          curBal += Number(c.nominal || 0);
        }
      });
      newBal = curBal + Number(tx.nominal || 0);
    }

    upsertRowByKey_('Transaksi_Catering', 'tx_id', tx.tx_id, {
      tx_id: tx.tx_id,
      no_kwitansi: noKw,
      status: status,
      saldo_akhir: newBal,
      catatan: payload.catatan || tx.catatan
    });
    invalidateAllCache_();
    logAudit_(session, 'VERIFY_CATERING', tx.tx_id, status + ' Rp ' + tx.nominal);
    return { ok: true, status: status, no_kwitansi: noKw, saldo_akhir: newBal };
  } finally {
    lock.releaseLock();
  }
}

function adjustCateringBalance_(payload, session) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var rows = readSheetAsObjects_('Transaksi_Catering');
    var curBal = 0;
    rows.forEach(function (c) {
      if (c.student_id === payload.student_id && c.status === 'Terverifikasi') {
        curBal += Number(c.nominal || 0);
      }
    });
    var amt = Number(payload.nominal || 0);
    var newBal = curBal + amt;
    var noKw = amt > 0 ? nextReceiptNumber_('KW-CAT') : '';
    var obj = {
      tx_id: 'CADJ-' + Date.now(),
      no_kwitansi: noKw,
      tanggal: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd'),
      student_id: payload.student_id,
      tipe: amt > 0 ? 'TOPUP' : 'KOREKSI',
      nominal: amt,
      status_presensi: '',
      metode_bank: payload.metode_bank || 'Tunai / Input TU',
      bukti_url: '',
      status: 'Terverifikasi',
      saldo_akhir: newBal,
      ref_key: 'MANUAL|' + payload.student_id + '|' + Date.now(),
      catatan: payload.catatan || 'Input langsung oleh Admin / TU',
      created_at: new Date().toISOString()
    };
    upsertRowByKey_('Transaksi_Catering', 'tx_id', obj.tx_id, obj);
    invalidateAllCache_();
    logAudit_(session, 'ADJUST_CATERING', payload.student_id, 'Nominal: ' + amt + ' -> Saldo: ' + newBal);
    return { ok: true, tx: obj, saldo_akhir: newBal };
  } finally {
    lock.releaseLock();
  }
}

function saveCateringPoster_(payload, session) {
  var now = new Date().toISOString();
  upsertRowByKey_('Pengaturan', 'key', 'catering_poster_url', { key: 'catering_poster_url', value: payload.url || '', updated_at: now });
  upsertRowByKey_('Pengaturan', 'key', 'catering_poster_month', { key: 'catering_poster_month', value: payload.month || '', updated_at: now });
  invalidateAllCache_();
  logAudit_(session, 'UPDATE_POSTER', 'Catering TK', 'Poster menu diperbarui: ' + (payload.month || ''));
  return { ok: true };
}

// ==================== SETTINGS, TARIFF, DISKON & CUSTOM SLOTS ====================

function saveSettings_(payload, session) {
  var now = new Date().toISOString();
  Object.keys(payload).forEach(function (k) {
    var val = payload[k];
    if (typeof val === 'object') val = JSON.stringify(val);
    upsertRowByKey_('Pengaturan', 'key', k, { key: k, value: String(val), updated_at: now });
  });
  if (payload.cache_ttl_min) {
    PropertiesService.getScriptProperties().setProperty('CACHE_TTL_SEC', String(Number(payload.cache_ttl_min) * 60));
  }
  invalidateAllCache_();
  logAudit_(session, 'SAVE_SETTINGS', 'Pengaturan', Object.keys(payload).join(', '));
  return { ok: true, message: 'Pengaturan disimpan & cache disegarkan.' };
}

function saveTarifMaster_(payload, session) {
  var rows = payload.tarifs || [];
  rows.forEach(function (t) {
    upsertRowByKey_('Master_Tarif', 'tarif_id', t.tarif_id, t);
  });
  invalidateAllCache_();
  logAudit_(session, 'SAVE_TARIF', 'Master_Tarif', rows.length + ' tarif diperbarui');
  return { ok: true };
}

function saveDiskon_(payload, session) {
  upsertRowByKey_('Master_Diskon', 'kode_diskon', payload.kode_diskon, payload);
  invalidateAllCache_();
  logAudit_(session, 'SAVE_DISKON', payload.kode_diskon, payload.nama_kategori);
  return { ok: true };
}

function saveCustomSlot_(payload, session) {
  payload.updated_at = new Date().toISOString();
  upsertRowByKey_('Custom_Tarif_Slot', 'slot', payload.slot, payload);
  invalidateAllCache_();
  logAudit_(session, 'SAVE_CUSTOM_SLOT', payload.slot, payload.label);
  return { ok: true };
}

// ==================== DRIVE UPLOAD (CLIENT-COMPRESSED) ====================

function uploadFile_(payload, session) {
  var props = PropertiesService.getScriptProperties();
  var folderKey = {
    bukti: 'FOLDER_BUKTI_ID',
    poster: 'FOLDER_POSTER_ID',
    foto: 'FOLDER_FOTO_ID',
    izin: 'FOLDER_IZIN_ID'
  }[payload.category || 'bukti'] || 'FOLDER_BUKTI_ID';

  var folderId = props.getProperty(folderKey);
  var folder = folderId ? DriveApp.getFolderById(folderId) : DriveApp.getRootFolder();

  var base64Data = String(payload.base64 || '').replace(/^data:[^;]+;base64,/, '');
  var mimeType = payload.mimeType || 'image/jpeg';
  var fileName = payload.fileName || ('upload_' + Date.now() + '.jpg');
  var bytes = Utilities.base64Decode(base64Data);
  var blob = Utilities.newBlob(bytes, mimeType, fileName);
  var file = folder.createFile(blob);

  // Untuk poster menu & foto profil agar mudah dirender; bukti pembayaran bisa tetap dibatasi sesuai kebijakan sekolah
  if (payload.category === 'poster' || payload.category === 'foto') {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  }

  var fileId = file.getId();
  return {
    ok: true,
    fileId: fileId,
    fileUrl: 'https://drive.google.com/uc?export=view&id=' + fileId,
    viewUrl: file.getUrl(),
    sizeBytes: bytes.length
  };
}
