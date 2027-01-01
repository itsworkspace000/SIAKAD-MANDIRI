/**
 * SIAKAD MANDIRI — Modals, Client-Side Image Compression & SheetJS Excel Import
 */
window.Modals = (function () {
  const { esc, formatRp, formatBytes, waLink, compressImage, SPP_MONTHS, getTodayStr } = window.Utils;
  const { statusBadge, receiptCard, refreshIcons } = window.UI;

  let uploadedFileState = null;
  let studentDocState = { foto: null, kk: null, akta: null };
  let importPreviewState = { rows: [], validRows: [], duplicateCount: 0, errorCount: 0 };

  function show(title, bodyHtml, widthClass = 'max-w-lg') {
    const root = document.getElementById('modal-root');
    root.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/50 backdrop-blur-[2px]" onclick="if(event.target===this) Modals.close()">
        <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full ${widthClass} max-h-[90vh] flex flex-col animate-modal-in overflow-hidden">
          <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
            <h3 class="text-sm sm:text-base font-extrabold text-slate-900">${esc(title)}</h3>
            <button onclick="Modals.close()" class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition">
              <i data-lucide="x" class="w-5 h-5"></i>
            </button>
          </div>
          <div class="p-5 overflow-y-auto flex-1">${bodyHtml}</div>
        </div>
      </div>`;
    refreshIcons(root);
  }

  function close() {
    document.getElementById('modal-root').innerHTML = '';
    uploadedFileState = null;
  }

  // Reusable client-side compressed file input widget
  function fileUploadHtml(label = 'Upload Bukti Transfer (JPG/PNG/PDF)') {
    return `
      <div>
        <label class="text-[11px] font-bold text-slate-600 block mb-1">${esc(label)}</label>
        <label class="flex flex-col items-center justify-center gap-1.5 p-4 border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 hover:bg-blue-50/40 hover:border-brand-600 cursor-pointer transition">
          <i data-lucide="cloud-upload" class="w-6 h-6 text-brand-600"></i>
          <span class="text-xs font-semibold text-slate-700">Klik untuk pilih file foto / bukti</span>
          <span class="text-[10px] text-slate-400">Otomatis dikompresi di browser (&lt;300KB) agar upload super cepat</span>
          <input type="file" accept="image/*,application/pdf" class="hidden" onchange="Modals.previewCompressedFile(this)" />
        </label>
        <div id="compress-preview" class="mt-2 hidden"></div>
      </div>`;
  }

  async function previewCompressedFile(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    const box = document.getElementById('compress-preview');
    box.classList.remove('hidden');
    box.innerHTML = `<div class="p-2.5 rounded-lg bg-blue-50 text-xs text-blue-700 font-medium">Mengompresi gambar di browser...</div>`;
    try {
      const res = await compressImage(file);
      uploadedFileState = res;
      box.innerHTML = `
        <div class="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-3">
          ${res.mimeType.startsWith('image/') ? `<img src="${res.dataUrl}" class="w-12 h-12 rounded-lg object-cover border border-emerald-300 shrink-0" />` : `<div class="w-12 h-12 rounded-lg bg-white flex items-center justify-center text-emerald-700 font-bold text-xs border">PDF</div>`}
          <div class="text-xs min-w-0">
            <p class="font-bold text-emerald-900 truncate">${esc(res.fileName)}</p>
            <p class="text-emerald-700 font-semibold">${res.wasCompressed ? `${formatBytes(res.originalBytes)} → ${formatBytes(res.compressedBytes)} (Hemat ${Math.max(0, Math.round((1 - res.compressedBytes / Math.max(1, res.originalBytes)) * 100))}%)` : formatBytes(res.originalBytes)}</p>
          </div>
        </div>`;
    } catch (err) {
      box.innerHTML = `<div class="p-2.5 rounded-lg bg-red-50 text-xs text-red-700">${esc(err.message)}</div>`;
    }
  }

  // ==================== 1. PAYMENT UPLOAD MODAL (SPP / DSP / DAFTAR ULANG) ====================
  function openPaymentModal(jenis, studentId, periode = '', stageNum = 1) {
    uploadedFileState = null;
    const st = App.state.data.students.find(s => s.student_id === studentId);
    if (!st) return;
    const eff = st.effective_tariff ? st.effective_tariff[jenis] : { tagihan_efektif: 250000, source: 'Tarif Standar' };
    const defaultNom = jenis === 'SPP' ? eff.tagihan_efektif : (jenis === 'DSP' ? 500000 : 350000);
    const title = jenis === 'SPP' ? 'Bayar SPP Bulanan' : (jenis === 'DSP' ? 'Cicil DSP / Uang Gedung' : 'Cicil Daftar Ulang');
    const banks = App.state.data.settings.bank_accounts || [];

    show(title, `
      <form onsubmit="Modals.submitPaymentForm(event, '${jenis}', '${esc(studentId)}')" class="space-y-4">
        <div class="p-3 rounded-xl bg-brand-50 border border-blue-100 text-xs">
          <p class="font-bold text-brand-900">${esc(st.nama_lengkap)} (${esc(st.kelas)})</p>
          <p class="text-blue-700 mt-0.5">Tagihan Efektif: <b>${formatRp(eff.tagihan_efektif)}</b> • ${esc(eff.source)}</p>
        </div>

        ${jenis === 'SPP' ? `
          <div>
            <label class="text-[11px] font-bold text-slate-600 block mb-1">Bulan Pembayaran</label>
            <select name="periode" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white">
              ${SPP_MONTHS.map(m => `<option value="${m.key}" ${m.key === periode ? 'selected' : ''}>${m.label}</option>`).join('')}
            </select>
          </div>` : `
          <div>
            <label class="text-[11px] font-bold text-slate-600 block mb-1">Tahun Ajaran</label>
            <input name="periode" value="TA ${esc(App.state.data.settings.academic_year)}" readonly class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50 font-semibold" />
            <input type="hidden" name="cicilan_ke" value="" />
            <p class="text-[10px] text-slate-500 mt-1">Nominal bebas — dapat dibayar lunas sekaligus maupun dicicil sesuai kemampuan.</p>
          </div>`}

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label class="text-[11px] font-bold text-slate-600 block mb-1">Tanggal Pembayaran *</label>
            <input name="tanggal_bayar" type="date" required value="${getTodayStr()}" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white" />
          </div>
          <div>
            <label class="text-[11px] font-bold text-slate-600 block mb-1">Nominal Transfer (Rp)</label>
            <input name="nominal_bayar" type="number" min="10000" required value="${defaultNom}" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-extrabold text-brand-900" />
          </div>
          <div>
            <label class="text-[11px] font-bold text-slate-600 block mb-1">Bank Tujuan Transfer</label>
            <select name="metode_bank" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white">
              ${banks.map(b => `<option value="${esc(b.bank)}">${esc(b.bank)} — ${esc(b.number)}</option>`).join('')}
            </select>
          </div>
        </div>

        ${fileUploadHtml('Upload Bukti Transfer')}

        <div>
          <label class="text-[11px] font-bold text-slate-600 block mb-1">Catatan (opsional)</label>
          <input name="catatan" placeholder="Contoh: Transfer dari rekening a.n. Ibu Aminah" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick="Modals.close()" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600">Batal</button>
          <button type="submit" class="px-5 py-2 rounded-xl bg-brand-800 text-white text-xs font-bold hover:bg-brand-900 transition">Kirim Bukti Pembayaran</button>
        </div>
      </form>`);
  }

  async function submitPaymentForm(e, jenis, studentId) {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      let buktiUrl = '';
      if (uploadedFileState) {
        const up = await API.uploadFile(uploadedFileState, 'bukti', App.state.session);
        buktiUrl = up.fileUrl;
      }
      const cicilan = fd.get('cicilan_ke') || '';
      const priorCount = (App.state.data.payments || []).filter(p => p.student_id === studentId && p.jenis === jenis).length;
      const tahapLabel = jenis === 'SPP' ? '' : `Pembayaran Ke-${priorCount + 1}`;
      const tglBayar = fd.get('tanggal_bayar') || getTodayStr();
      await API.submitPayment({
        student_id: studentId,
        jenis,
        periode: fd.get('periode'),
        cicilan_ke: cicilan,
        tahap: tahapLabel,
        nominal_bayar: Number(fd.get('nominal_bayar')),
        metode_bank: fd.get('metode_bank'),
        catatan: fd.get('catatan'),
        tanggal_upload: tglBayar,
        tanggal_bayar: tglBayar,
        bukti_url: buktiUrl
      }, App.state.session);
      close();
      await App.sync(true);
      Utils.toast('Bukti pembayaran berhasil dikirim! Menunggu verifikasi TU.', 'success');
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  // ==================== 2. CATERING TOP-UP (PARENT & ADMIN) ====================
  function openCateringTopupModal(studentId, defaultNominal = 100000) {
    uploadedFileState = null;
    const st = App.state.data.students.find(s => s.student_id === studentId);
    const banks = App.state.data.settings.bank_accounts || [];
    const nomVal = Math.max(10000, Math.round(Number(defaultNominal || 100000)));
    const catLabel = st.catering_tipe === 'FULL'
      ? 'Full (Sen–Jum)'
      : (st.catering_tipe === 'PILIHAN' || st.catering_tipe === 'CUSTOM'
        ? `Custom: ${esc(st.catering_hari)}`
        : (st.catering_tipe === 'TIDAK' ? 'Tidak Ikut' : 'Wajib: Kamis'));
    show('Top-Up Saldo Deposit Catering TK', `
      <form onsubmit="Modals.submitCateringTopupForm(event, '${esc(studentId)}')" class="space-y-4">
        <div class="p-3 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-900">
          <b>${esc(st.nama_lengkap)} (${esc(st.kelas)})</b> • Tarif Rp 10.000/hari hadir (${catLabel}). Saldo positif otomatis berlanjut ke bulan berikutnya.
        </div>
        <div class="flex flex-wrap gap-2">
          ${[30000, 50000, 100000, 150000, 200000].map(amt => `<button type="button" onclick="document.getElementById('topup-nom').value=${amt}" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-teal-50 hover:text-teal-800 text-xs font-bold">${formatRp(amt)}</button>`).join('')}
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div><label class="text-[11px] font-bold text-slate-600 block mb-1">Tanggal Pembayaran *</label><input name="tanggal_bayar" type="date" required value="${getTodayStr()}" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white" /></div>
          <div><label class="text-[11px] font-bold text-slate-600 block mb-1">Nominal Top-Up (Rp)</label><input id="topup-nom" name="nominal" type="number" min="10000" required value="${nomVal}" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-extrabold text-teal-800" /></div>
          <div><label class="text-[11px] font-bold text-slate-600 block mb-1">Bank Tujuan</label><select name="metode_bank" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white font-semibold">${banks.map(b => `<option value="${esc(b.bank)}">${esc(b.bank)}</option>`).join('')}</select></div>
        </div>
        ${fileUploadHtml('Upload Bukti Transfer Top-Up')}
        <div class="flex justify-end gap-2">
          <button type="button" onclick="Modals.close()" class="px-4 py-2 rounded-xl border text-xs font-semibold">Batal</button>
          <button type="submit" class="px-5 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold hover:bg-teal-700">Kirim Top-Up</button>
        </div>
      </form>`);
  }

  async function submitCateringTopupForm(e, studentId) {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      let buktiUrl = '';
      if (uploadedFileState) buktiUrl = (await API.uploadFile(uploadedFileState, 'bukti', App.state.session)).fileUrl;
      const tglBayar = fd.get('tanggal_bayar') || getTodayStr();
      await API.submitCateringTopup({ student_id: studentId, nominal: Number(fd.get('nominal')), metode_bank: fd.get('metode_bank'), tanggal: tglBayar, bukti_url: buktiUrl }, App.state.session);
      close();
      await App.sync(true);
      Utils.toast('Pengajuan top-up Catering TK dikirim! Menunggu verifikasi TU.', 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  function openAdminTopupModal(studentId) {
    const st = App.state.data.students.find(s => s.student_id === studentId);
    show('Input Top-Up / Koreksi Saldo Catering TK', `
      <form onsubmit="Modals.submitAdminTopupForm(event, '${esc(studentId)}')" class="space-y-4">
        <div class="p-3 rounded-xl bg-teal-50 border border-teal-200 text-xs font-semibold text-teal-900">${esc(st.nama_lengkap)} (${esc(st.kelas)})</div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div><label class="text-[11px] font-bold text-slate-600 block mb-1">Tanggal Pembayaran *</label><input name="tanggal" type="date" required value="${getTodayStr()}" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white" /></div>
          <div><label class="text-[11px] font-bold text-slate-600 block mb-1">Nominal (+ Top-Up / - Koreksi)</label><input name="nominal" type="number" required value="150000" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold" /></div>
          <div><label class="text-[11px] font-bold text-slate-600 block mb-1">Metode</label><select name="metode_bank" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"><option>Tunai di TU</option><option>Transfer Mandiri</option><option>Transfer BCA</option><option>Koreksi Saldo</option></select></div>
        </div>
        <div><label class="text-[11px] font-bold text-slate-600 block mb-1">Catatan Audit</label><input name="catatan" value="Top-Up langsung oleh Tata Usaha" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" /></div>
        <div class="flex justify-end gap-2">
          <button type="button" onclick="Modals.close()" class="px-4 py-2 rounded-xl border text-xs font-semibold">Batal</button>
          <button type="submit" class="px-5 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold">Simpan & Update Saldo</button>
        </div>
      </form>`);
  }

  async function submitAdminTopupForm(e, studentId) {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await API.adjustCateringBalance({
        student_id: studentId,
        nominal: Number(fd.get('nominal')),
        metode_bank: fd.get('metode_bank'),
        tanggal: fd.get('tanggal') || getTodayStr(),
        catatan: fd.get('catatan')
      }, App.state.session);
      close();
      await App.sync(true);
      Utils.toast('Saldo Catering TK berhasil diperbarui!', 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  // ==================== 2B. ADMIN MANUAL PAYMENT INPUT (SPP/DSP/DU/CATERING) ====================
  function openAdminPaymentModal(defaultJenis = 'SPP') {
    const jenis = ['SPP', 'DSP', 'DAFTAR_ULANG', 'CATERING_TK'].includes(defaultJenis) ? defaultJenis : 'SPP';
    const allStudents = (App.state.data.students || []).filter(s => s.status === 'Aktif');
    const filtered = jenis === 'CATERING_TK' ? allStudents.filter(s => s.jenjang === 'TK') : allStudents;
    const defaultNom = jenis === 'SPP' ? 250000 : (jenis === 'DSP' ? 500000 : (jenis === 'DAFTAR_ULANG' ? 350000 : 100000));
    const currentPeriode = SPP_MONTHS.find(m => m.key === getTodayStr().slice(0, 7)) ? getTodayStr().slice(0, 7) : (SPP_MONTHS[0] ? SPP_MONTHS[0].key : '2026-12');

    show('Input Pembayaran oleh Admin (TU)', `
      <form onsubmit="Modals.submitAdminPaymentForm(event)" class="space-y-4 text-xs">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="text-[11px] font-bold text-slate-600 block mb-1">Jenis Pembiayaan *</label>
            <select id="adm-pay-jenis" name="jenis" onchange="Modals.onAdminPayJenisChange(this.value)" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold text-brand-900">
              <option value="SPP" ${jenis === 'SPP' ? 'selected' : ''}>SPP Bulanan</option>
              <option value="DSP" ${jenis === 'DSP' ? 'selected' : ''}>DSP / Uang Gedung</option>
              <option value="DAFTAR_ULANG" ${jenis === 'DAFTAR_ULANG' ? 'selected' : ''}>Daftar Ulang</option>
              <option value="CATERING_TK" ${jenis === 'CATERING_TK' ? 'selected' : ''}>Catering TK (Top-Up Saldo)</option>
            </select>
          </div>
          <div>
            <label class="text-[11px] font-bold text-slate-600 block mb-1">Tanggal Pembayaran *</label>
            <input name="tanggal_bayar" type="date" required value="${getTodayStr()}" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold" />
          </div>
        </div>

        <div>
          <label class="text-[11px] font-bold text-slate-600 block mb-1">Pilih Siswa *</label>
          <select id="adm-pay-student" name="student_id" required class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold">
            ${filtered.map(s => `<option value="${esc(s.student_id)}">${esc(s.nama_lengkap)} — ${esc(s.kelas)} (${esc(s.jenjang)})</option>`).join('')}
          </select>
          <p id="adm-pay-cat-note" class="text-[11px] text-teal-700 mt-1 ${jenis === 'CATERING_TK' ? '' : 'hidden'}">Menampilkan khusus siswa jenjang TK. Nominal akan langsung ditambahkan ke saldo deposit Catering TK.</p>
        </div>

        <div id="adm-pay-spp-wrap" style="display:${jenis === 'SPP' ? 'block' : 'none'}">
          <label class="text-[11px] font-bold text-slate-600 block mb-1">Bulan SPP</label>
          <select name="periode" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold">
            ${SPP_MONTHS.map(m => `<option value="${m.key}" ${m.key === currentPeriode ? 'selected' : ''}>${m.label}</option>`).join('')}
          </select>
        </div>

        <div id="adm-pay-cicilan-wrap" style="display:${jenis === 'DSP' || jenis === 'DAFTAR_ULANG' ? 'grid' : 'none'}" class="grid-cols-2 gap-3">
          <div>
            <label class="text-[11px] font-bold text-slate-600 block mb-1">Cicilan / Tahap</label>
            <select name="cicilan_ke" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold">
              <option value="1">Cicilan / Tahap 1</option>
              <option value="2">Cicilan / Tahap 2</option>
              <option value="3">Cicilan 3 (Pelunasan)</option>
            </select>
          </div>
          <div>
            <label class="text-[11px] font-bold text-slate-600 block mb-1">Tahun Ajaran</label>
            <input name="periode_ta" value="TA ${esc(App.state.data.settings.academic_year)}" readonly class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50" />
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="text-[11px] font-bold text-slate-600 block mb-1">Nominal Bayar (Rp) *</label>
            <input id="adm-pay-nominal" name="nominal_bayar" type="number" min="1000" required value="${defaultNom}" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-extrabold text-brand-900" />
          </div>
          <div>
            <label class="text-[11px] font-bold text-slate-600 block mb-1">Metode Pembayaran</label>
            <select name="metode_bank" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold">
              <option value="Tunai di TU">Tunai di TU</option>
              <option value="Transfer Mandiri">Transfer Mandiri</option>
              <option value="Transfer BCA">Transfer BCA</option>
              <option value="Transfer BNI">Transfer BNI</option>
            </select>
          </div>
        </div>

        <div>
          <label class="text-[11px] font-bold text-slate-600 block mb-1">Catatan (opsional)</label>
          <input name="catatan" value="Diinput langsung oleh Admin/TU" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick="Modals.close()" class="px-4 py-2 rounded-xl border border-slate-200 font-semibold text-slate-600">Batal</button>
          <button type="submit" class="px-5 py-2 rounded-xl bg-brand-800 hover:bg-brand-900 text-white font-bold">Simpan &amp; Terbitkan Kwitansi</button>
        </div>
      </form>`, 'max-w-lg');
  }

  function onAdminPayJenisChange(jenis) {
    const allStudents = (App.state.data.students || []).filter(s => s.status === 'Aktif');
    const filtered = jenis === 'CATERING_TK' ? allStudents.filter(s => s.jenjang === 'TK') : allStudents;
    const stuSel = document.getElementById('adm-pay-student');
    if (stuSel) {
      stuSel.innerHTML = filtered.map(s => `<option value="${esc(s.student_id)}">${esc(s.nama_lengkap)} — ${esc(s.kelas)} (${esc(s.jenjang)})</option>`).join('');
    }
    const sppW = document.getElementById('adm-pay-spp-wrap');
    const cicW = document.getElementById('adm-pay-cicilan-wrap');
    const catN = document.getElementById('adm-pay-cat-note');
    const nomEl = document.getElementById('adm-pay-nominal');
    if (sppW) sppW.style.display = jenis === 'SPP' ? 'block' : 'none';
    if (cicW) cicW.style.display = (jenis === 'DSP' || jenis === 'DAFTAR_ULANG') ? 'grid' : 'none';
    if (catN) catN.classList.toggle('hidden', jenis !== 'CATERING_TK');
    if (nomEl) nomEl.value = jenis === 'SPP' ? 250000 : (jenis === 'DSP' ? 500000 : (jenis === 'DAFTAR_ULANG' ? 350000 : 100000));
  }

  async function submitAdminPaymentForm(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const jenis = fd.get('jenis');
    const studentId = fd.get('student_id');
    const tgl = fd.get('tanggal_bayar') || getTodayStr();
    const nom = Number(fd.get('nominal_bayar'));
    const metode = fd.get('metode_bank');
    const catatan = fd.get('catatan') || 'Diinput langsung oleh Admin/TU';

    try {
      if (jenis === 'CATERING_TK') {
        await API.adjustCateringBalance({
          student_id: studentId,
          nominal: nom,
          metode_bank: metode,
          tanggal: tgl,
          catatan
        }, App.state.session);
        close();
        await App.sync(true);
        Utils.toast('Pembayaran Catering TK berhasil dicatat & saldo diperbarui!', 'success');
      } else {
        const cicilan = fd.get('cicilan_ke') || '';
        const tahapLabel = jenis === 'DSP'
          ? `Cicilan ${cicilan}`
          : (jenis === 'DAFTAR_ULANG' ? (cicilan === '2' ? 'Tahap 2 - Seragam & Buku' : 'Tahap 1 - Berkas & Kegiatan') : '');
        const periode = jenis === 'SPP' ? fd.get('periode') : (fd.get('periode_ta') || `TA ${App.state.data.settings.academic_year}`);
        const res = await API.recordAdminPayment({
          student_id: studentId,
          jenis,
          periode,
          cicilan_ke: jenis === 'SPP' ? '' : cicilan,
          tahap: tahapLabel,
          nominal_bayar: nom,
          metode_bank: metode,
          tanggal_bayar: tgl,
          catatan
        }, App.state.session);
        close();
        await App.sync(true);
        const kw = (res && res.tx && res.tx.no_kwitansi) ? ` (Kwitansi ${res.tx.no_kwitansi})` : '';
        Utils.toast(`Pembayaran ${jenis.replace('_', ' ')} berhasil disimpan${kw}!`, 'success');
      }
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  // ==================== 3. PENGAJUAN IZIN / SAKIT ====================
  function openIzinModal(studentId, defaultDate = '') {
    uploadedFileState = null;
    const dVal = defaultDate || getTodayStr();
    show('Ajukan Izin / Sakit Siswa', `
      <form onsubmit="Modals.submitIzinForm(event, '${esc(studentId)}')" class="space-y-4">
        <div class="grid grid-cols-3 gap-3">
          <div><label class="text-[11px] font-bold text-slate-600 block mb-1">Jenis</label><select name="tipe" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white font-semibold"><option value="Sakit">Sakit</option><option value="Izin">Izin</option></select></div>
          <div><label class="text-[11px] font-bold text-slate-600 block mb-1">Mulai Tanggal</label><input name="tanggal_mulai" type="date" required value="${dVal}" class="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs" /></div>
          <div><label class="text-[11px] font-bold text-slate-600 block mb-1">Sampai Tanggal</label><input name="tanggal_selesai" type="date" required value="${dVal}" class="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs" /></div>
        </div>
        <div><label class="text-[11px] font-bold text-slate-600 block mb-1">Alasan / Keterangan</label><textarea name="alasan" required rows="3" placeholder="Tuliskan keterangan kondisi siswa..." class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"></textarea></div>
        ${fileUploadHtml('Lampiran Surat Dokter / Izin (opsional)')}
        <div class="flex justify-end gap-2">
          <button type="button" onclick="Modals.close()" class="px-4 py-2 rounded-xl border text-xs font-semibold">Batal</button>
          <button type="submit" class="px-5 py-2 rounded-xl bg-brand-800 text-white text-xs font-bold">Kirim Pengajuan</button>
        </div>
      </form>`);
  }

  async function submitIzinForm(e, studentId) {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      let url = '';
      if (uploadedFileState) url = (await API.uploadFile(uploadedFileState, 'izin', App.state.session)).fileUrl;
      await API.submitIzin({ student_id: studentId, tipe: fd.get('tipe'), tanggal_mulai: fd.get('tanggal_mulai'), tanggal_selesai: fd.get('tanggal_selesai'), alasan: fd.get('alasan'), lampiran_url: url }, App.state.session);
      close();
      await App.sync(true);
      Utils.toast('Pengajuan izin berhasil dikirim ke Wali Kelas.', 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  // ==================== 4. ADMIN VERIFICATION MODAL ====================
  function openVerifyModal(txId) {
    const tx = App.state.data.payments.find(p => p.tx_id === txId);
    if (!tx) return;
    const s = App.state.data.students.find(x => x.student_id === tx.student_id);
    const isDu = tx.jenis === 'DAFTAR_ULANG';
    show('Detail & Verifikasi Pembayaran', `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div class="rounded-xl border border-slate-200 overflow-hidden bg-slate-50 flex items-center justify-center min-h-[260px]">
          ${tx.bukti_url ? `<img src="${esc(tx.bukti_url)}" class="w-full h-auto max-h-[380px] object-contain cursor-zoom-in" onclick="Modals.openImageModal('${esc(tx.bukti_url)}','Bukti Transfer')" />` : `<p class="text-xs text-slate-400">Tidak ada lampiran bukti</p>`}
        </div>
        <div class="space-y-3 text-xs">
          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p class="font-bold text-slate-900 text-sm">${esc(s ? s.nama_lengkap : tx.student_id)}</p>
            <p class="text-slate-500">${esc(s ? s.kelas : '-')} • ${esc(tx.jenis)} (${esc(tx.periode)})</p>
            <div class="mt-2">${statusBadge(tx.status)}</div>
          </div>

          <div class="space-y-1.5 border-y border-slate-100 py-3">
            <div class="flex justify-between"><span class="text-slate-500">Tarif Dasar</span><b>${formatRp(tx.tarif_dasar)}</b></div>
            <div class="flex justify-between"><span class="text-slate-500">Potongan Diskon / Override</span><b class="text-emerald-700">-${formatRp(tx.potongan_diskon)}</b></div>
            <div class="flex justify-between"><span class="text-slate-500">Tagihan Efektif</span><b>${formatRp(tx.tagihan_efektif)}</b></div>
            <div class="flex justify-between pt-1.5 border-t border-dashed"><span class="font-bold text-slate-700">Nominal Transfer Masuk</span><b class="text-base text-brand-900">${formatRp(tx.nominal_bayar)}</b></div>
            <div class="flex justify-between"><span class="text-slate-500">Estimasi Sisa Tagihan</span><b class="text-amber-700">${formatRp(tx.sisa_tagihan)}</b></div>
          </div>

          ${isDu ? `
            <div>
              <label class="text-[11px] font-bold text-slate-600 block mb-1">Kelengkapan Berkas Daftar Ulang</label>
              <select id="ver-berkas" class="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white font-semibold">
                <option value="Lengkap" ${tx.kelengkapan_berkas === 'Lengkap' ? 'selected' : ''}>Lengkap</option>
                <option value="Perlu Revisi" ${tx.kelengkapan_berkas === 'Perlu Revisi' ? 'selected' : ''}>Perlu Revisi</option>
              </select>
            </div>` : ''}

          <div>
            <label class="text-[11px] font-bold text-slate-600 block mb-1">Catatan Verifikator</label>
            <input id="ver-note" value="${esc(tx.catatan || '')}" class="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs" />
          </div>

          ${tx.status === 'Menunggu Verifikasi' ? `
            <div class="flex flex-col gap-2 pt-1">
              <button onclick="Modals.submitVerify('${esc(tx.tx_id)}','APPROVE')" class="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition">✓ Setujui & Terbitkan Kwitansi</button>
              <div class="flex gap-2">
                ${isDu ? `<button onclick="Modals.submitVerify('${esc(tx.tx_id)}','REVISE_DOCS')" class="flex-1 py-2 rounded-xl bg-amber-500 text-white font-bold">Minta Revisi Berkas</button>` : ''}
                <button onclick="Modals.submitVerify('${esc(tx.tx_id)}','REJECT')" class="flex-1 py-2 rounded-xl bg-red-100 text-red-700 font-bold hover:bg-red-200">Tolak</button>
              </div>
            </div>` : (tx.no_kwitansi ? `<button onclick="Modals.openReceiptModal('${esc(tx.tx_id)}')" class="w-full py-2.5 rounded-xl bg-brand-800 text-white font-bold">Lihat / Cetak Kwitansi (${esc(tx.no_kwitansi)})</button>` : '')}
        </div>
      </div>`, 'max-w-3xl');
  }

  async function submitVerify(txId, decision) {
    const berkasEl = document.getElementById('ver-berkas');
    const noteEl = document.getElementById('ver-note');
    try {
      const res = await API.verifyPayment({
        tx_id: txId,
        decision,
        kelengkapan_berkas: berkasEl ? berkasEl.value : undefined,
        catatan: noteEl ? noteEl.value : ''
      }, App.state.session);
      close();
      await App.sync(true);
      Utils.toast(decision === 'APPROVE' ? `Pembayaran terverifikasi! Kwitansi ${res.tx && res.tx.no_kwitansi ? res.tx.no_kwitansi : res.no_kwitansi} diterbitkan.` : 'Status pembayaran diperbarui.', decision === 'APPROVE' ? 'success' : 'warning');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  // ==================== 5. MODAL RINCIAN PEMBAYARAN SPP PER KELAS (TK / SD) ====================
  function openSppClassModal(jenjang = 'TK') {
    const students = App.state.data.students.filter(s => s.jenjang === jenjang && s.status === 'Aktif');
    const paidIds = new Set(App.state.data.payments.filter(p => p.jenis === 'SPP' && p.periode === '2026-12' && p.status === 'Lunas').map(p => p.student_id));
    const classes = [...new Set(students.map(s => s.kelas))];
    const unpaidAll = students.filter(s => !paidIds.has(s.student_id));

    show(`Rincian Pembayaran SPP Des 2026 — Jenjang ${jenjang}`, `
      <div class="space-y-4">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex gap-1 bg-slate-100 p-1 rounded-xl">
            <button onclick="Modals.openSppClassModal('TK')" class="px-3.5 py-1.5 rounded-lg text-xs font-bold ${jenjang === 'TK' ? 'bg-teal-600 text-white' : 'text-slate-600'}">Jenjang TK</button>
            <button onclick="Modals.openSppClassModal('SD')" class="px-3.5 py-1.5 rounded-lg text-xs font-bold ${jenjang === 'SD' ? 'bg-indigo-600 text-white' : 'text-slate-600'}">Jenjang SD</button>
          </div>
          <button onclick="Modals.exportSppUnpaid('${jenjang}')" class="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1">
            <i data-lucide="download" class="w-3.5 h-3.5"></i> Export Rincian
          </button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          ${classes.map(cls => {
            const roster = students.filter(s => s.kelas === cls);
            const paid = roster.filter(s => paidIds.has(s.student_id)).length;
            const pct = roster.length ? Math.round((paid / roster.length) * 100) : 0;
            return `<div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div class="flex justify-between items-center"><b class="text-xs text-slate-900">${esc(cls)}</b><span class="text-xs font-extrabold ${pct >= 80 ? 'text-emerald-700' : 'text-amber-700'}">${pct}%</span></div>
              <div class="h-2 bg-slate-200 rounded-full overflow-hidden mt-2"><div class="h-full ${jenjang === 'TK' ? 'bg-teal-600' : 'bg-indigo-600'} rounded-full" style="width:${pct}%"></div></div>
              <p class="text-[11px] text-slate-500 mt-1.5">Lunas: <b>${paid}</b> • Belum: <b class="text-red-600">${roster.length - paid}</b></p>
            </div>`;
          }).join('')}
        </div>

        <div>
          <h4 class="text-xs font-bold text-slate-800 mb-2">Daftar Siswa Belum Bayar SPP Des 2026 (${unpaidAll.length})</h4>
          <div class="border border-slate-200 rounded-xl overflow-hidden max-h-64 overflow-y-auto">
            <table class="data-table">
              <thead><tr><th>Nama Siswa</th><th>Kelas</th><th>Orang Tua</th><th>Pengingat</th></tr></thead>
              <tbody>
                ${unpaidAll.map(s => `
                  <tr>
                    <td class="text-xs font-bold">${esc(s.nama_lengkap)}</td>
                    <td class="text-xs">${esc(s.kelas)}</td>
                    <td class="text-xs">${esc(s.nama_ibu_wali)}</td>
                    <td><a href="${waLink(s.no_wa, `Assalamu'alaikum ${s.nama_ibu_wali}, pengingat ramah pembayaran SPP bulan Desember 2026 untuk ananda ${s.nama_lengkap} (${s.kelas}). Terima kasih.`)}" target="_blank" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">Kirim WA</a></td>
                  </tr>`).join('') || `<tr><td colspan="4" class="text-center text-xs text-emerald-700 py-6 font-semibold">Seluruh siswa jenjang ${jenjang} sudah lunas!</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>`, 'max-w-3xl');
  }

  function exportSppUnpaid(jenjang) {
    const students = App.state.data.students.filter(s => s.jenjang === jenjang && s.status === 'Aktif');
    const paidIds = new Set(App.state.data.payments.filter(p => p.jenis === 'SPP' && p.periode === '2026-12' && p.status === 'Lunas').map(p => p.student_id));
    const rows = students.map(s => ({
      NISN: s.nisn, Nama: s.nama_lengkap, Kelas: s.kelas, 'Nama Ortu': s.nama_ibu_wali,
      'No. WA': s.no_wa, 'Status SPP Des 2026': paidIds.has(s.student_id) ? 'Lunas' : 'Belum Bayar'
    }));
    Utils.exportToExcel(rows, `rincian-spp-${jenjang.toLowerCase()}-des-2026.xlsx`, `SPP_${jenjang}`);
  }

  // ==================== 6. MODAL IMPORT EXCEL / CSV (SHEETJS CLIENT-SIDE) ====================
  function openExcelImportModal() {
    importPreviewState = { rows: [], validRows: [], duplicateCount: 0, errorCount: 0 };
    show('Import Data Siswa (Excel / CSV)', `
      <div class="space-y-4">
        <div class="p-3.5 rounded-xl bg-blue-50 border border-blue-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="text-xs text-blue-900">
            <b>Langkah 1:</b> Unduh template Excel resmi agar urutan kolom sesuai sistem.
          </div>
          <button onclick="Modals.downloadStudentTemplate()" class="px-3.5 py-2 rounded-lg bg-brand-800 text-white text-xs font-bold shrink-0 flex items-center gap-1.5">
            <i data-lucide="download" class="w-3.5 h-3.5"></i> Unduh Template (.xlsx)
          </button>
        </div>

        <label class="flex flex-col items-center justify-center gap-1.5 p-6 border-2 border-dashed border-emerald-300 rounded-xl bg-emerald-50/40 hover:bg-emerald-50 cursor-pointer transition">
          <i data-lucide="file-spreadsheet" class="w-8 h-8 text-emerald-600"></i>
          <span class="text-xs font-bold text-slate-800">Langkah 2: Pilih file .xlsx atau .csv</span>
          <span class="text-[11px] text-slate-500">Diparse & divalidasi langsung di browser menggunakan SheetJS (tanpa membebani server GAS)</span>
          <input type="file" accept=".xlsx,.xls,.csv" class="hidden" onchange="Modals.handleExcelFile(this)" />
        </label>

        <div id="excel-preview-area"></div>
      </div>`, 'max-w-4xl');
  }

  function downloadStudentTemplate() {
    const sample = [
      {
        NISN: '3204099001', NIS: '26901', 'Nama Lengkap': 'Raka Pradipta', 'Nama Panggilan': 'Raka',
        Gender: 'L', 'Tanggal Lahir': '2021-06-15', 'Tempat Tanggal Lahir': 'Bandung, 15 Juni 2021',
        Agama: 'Islam', 'Anak Ke': '1 dari 2', Alamat: 'Jl. Melati No. 10, Bandung',
        'Golongan Darah': 'O', 'Status Keluarga': 'Anak Kandung', Jenjang: 'TK', Kelas: 'TK-A (Pelangi)',
        'Tanggal Masuk': '2026-07-15', 'Nama Ayah': 'Budi Pradipta', 'Pekerjaan Ayah': 'Wiraswasta',
        'Nama Ibu / Wali': 'Ibu Lestari', 'Pekerjaan Ibu': 'Ibu Rumah Tangga', 'No. WA': '6281299990001',
        'Alamat Wali': 'Sama dengan alamat siswa', 'No. Akta Kelahiran': 'AK-2021-9001', 'No. KK': '32040920260001',
        'Asal Sekolah': '-', 'Catatan Alergi': 'Tidak ada alergi',
        'Status Catering': 'WAJIB', 'Hari Catering': 'Kam', Kode_Diskon: '', Status: 'Aktif'
      },
      {
        NISN: '3204099002', NIS: '23902', 'Nama Lengkap': 'Nadia Kusuma', 'Nama Panggilan': 'Nadia',
        Gender: 'P', 'Tanggal Lahir': '2018-09-20', 'Tempat Tanggal Lahir': 'Cimahi, 20 September 2018',
        Agama: 'Islam', 'Anak Ke': '2 dari 2', Alamat: 'Jl. Mawar No. 5, Bandung',
        'Golongan Darah': 'A', 'Status Keluarga': 'Anak Kandung', Jenjang: 'SD', Kelas: 'SD-2',
        'Tanggal Masuk': '2024-07-15', 'Nama Ayah': 'Hendra Kusuma', 'Pekerjaan Ayah': 'Karyawan Swasta',
        'Nama Ibu / Wali': 'Ibu Rina', 'Pekerjaan Ibu': 'Guru', 'No. WA': '6281299990002',
        'Alamat Wali': 'Sama dengan alamat siswa', 'No. Akta Kelahiran': 'AK-2018-9002', 'No. KK': '32040920260002',
        'Asal Sekolah': 'TK Mandiri', 'Catatan Alergi': 'Tidak ada',
        'Status Catering': 'TIDAK', 'Hari Catering': '', Kode_Diskon: 'DOMISILI', Status: 'Aktif'
      }
    ];
    Utils.exportToExcel(sample, 'template-import-siswa-siakad.xlsx', 'Template_Siswa');
  }

  function handleExcelFile(input) {
    const file = input.files && input.files[0];
    if (!file || !window.XLSX) {
      Utils.toast('Pastikan file valid dan library SheetJS sudah termuat.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const wb = XLSX.read(e.target.result, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json(ws, { defval: '' });
        const existingNisn = new Set(App.state.data.students.map(s => String(s.nisn).trim()));

        let validRows = [], duplicateCount = 0, errorCount = 0;
        const checked = json.map(r => {
          const nisn = String(r.NISN || r.nisn || '').trim();
          const nama = String(r['Nama Lengkap'] || r.nama_lengkap || r.Nama || '').trim();
          const jenjang = String(r.Jenjang || r.jenjang || '').trim().toUpperCase();
          const kelas = String(r.Kelas || r.kelas || '').trim();
          const ortu = String(r['Nama Ibu / Wali'] || r['Nama Ortu'] || r.nama_ibu_wali || '').trim();
          const wa = String(r['No. WA'] || r.no_wa || '').trim();
          const catRaw = jenjang === 'SD' ? 'TIDAK' : (String(r['Status Catering'] || r.catering_tipe || 'WAJIB').trim().toUpperCase());
          const cat = ['WAJIB', 'PILIHAN', 'TIDAK'].includes(catRaw) ? catRaw : (jenjang === 'SD' ? 'TIDAK' : 'WAJIB');
          const catHari = jenjang === 'SD' ? '' : (cat === 'WAJIB' ? 'Kam' : String(r['Hari Catering'] || r.catering_hari || 'Kam').trim());
          const diskon = String(r.Kode_Diskon || r.kode_diskon || '').trim();
          const dob = String(r['Tanggal Lahir'] || r.tanggal_lahir || '').trim();
          const ttlRaw = String(r['Tempat Tanggal Lahir'] || r.ttl || '').trim();
          const jkRaw = String(r.Gender || r.jenis_kelamin || 'L').trim().toUpperCase();

          let flag = 'VALID', reason = 'Siap impor';
          if (!nisn || !nama || !wa || !['TK', 'SD'].includes(jenjang)) {
            flag = 'ERROR';
            reason = !['TK', 'SD'].includes(jenjang) ? 'Jenjang harus TK/SD' : 'NISN/Nama/WA wajib diisi';
            errorCount++;
          } else if (existingNisn.has(nisn)) {
            flag = 'DUPLICATE';
            reason = 'NISN sudah ada';
            duplicateCount++;
          }

          const mapped = {
            nisn, nis: String(r.NIS || r.nis || ''), nama_lengkap: nama,
            nama_panggilan: String(r['Nama Panggilan'] || r.nama_panggilan || nama.split(' ')[0] || '').trim(),
            jenis_kelamin: jkRaw.startsWith('P') ? 'P' : 'L',
            tanggal_lahir: dob,
            ttl: ttlRaw || (dob ? `Indonesia, ${window.Utils.formatDate(dob)}` : ''),
            agama: String(r.Agama || r.agama || 'Islam').trim(),
            anak_ke: String(r['Anak Ke'] || r.anak_ke || '').trim(),
            alamat: String(r.Alamat || r.alamat || '').trim(),
            golongan_darah: String(r['Golongan Darah'] || r.golongan_darah || '').trim(),
            status_keluarga: String(r['Status Keluarga'] || r.status_keluarga || 'Anak Kandung').trim(),
            jenjang, kelas: kelas || (jenjang === 'TK' ? 'TK-A (Pelangi)' : 'SD-1'),
            tanggal_masuk: String(r['Tanggal Masuk'] || r.tanggal_masuk || '').trim(),
            tahun_ajaran: App.state.data.settings.academic_year,
            nama_ayah: String(r['Nama Ayah'] || r.nama_ayah || '').trim(),
            pekerjaan_ayah: String(r['Pekerjaan Ayah'] || r.pekerjaan_ayah || '').trim(),
            nama_ibu_wali: ortu || '-',
            pekerjaan_ibu: String(r['Pekerjaan Ibu'] || r.pekerjaan_ibu || '').trim(),
            no_wa: wa,
            alamat_wali: String(r['Alamat Wali'] || r.alamat_wali || '').trim(),
            no_akta_kelahiran: String(r['No. Akta Kelahiran'] || r.no_akta_kelahiran || '').trim(),
            no_kk: String(r['No. KK'] || r.no_kk || '').trim(),
            asal_sekolah: String(r['Asal Sekolah'] || r.asal_sekolah || '').trim(),
            catatan_alergi: String(r['Catatan Alergi'] || r.catatan_alergi || '').trim(),
            catering_tipe: cat, catering_hari: catHari,
            kode_diskon: diskon, status: String(r.Status || 'Aktif')
          };
          if (flag !== 'ERROR') validRows.push(mapped);
          return { flag, reason, data: mapped };
        });

        importPreviewState = { rows: checked, validRows, duplicateCount, errorCount };
        const area = document.getElementById('excel-preview-area');
        area.innerHTML = `
          <div class="space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div class="flex gap-2">
                <span class="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">Valid: ${checked.length - duplicateCount - errorCount}</span>
                <span class="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 font-bold border border-amber-200">Duplikat: ${duplicateCount}</span>
                <span class="px-2.5 py-1 rounded-full bg-red-50 text-red-700 font-bold border border-red-200">Error (Skip): ${errorCount}</span>
              </div>
              <select id="dup-mode" class="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold bg-white">
                <option value="skip">Jika Duplikat: Lewati</option>
                <option value="update">Jika Duplikat: Perbarui Data</option>
              </select>
            </div>
            <div class="border border-slate-200 rounded-xl overflow-hidden max-h-60 overflow-y-auto">
              <table class="data-table">
                <thead><tr><th>Status</th><th>NISN</th><th>Nama Lengkap</th><th>Jenjang / Kelas</th><th>No. WA</th><th>Keterangan</th></tr></thead>
                <tbody>
                  ${checked.slice(0, 50).map(c => `
                    <tr class="${c.flag === 'ERROR' ? 'bg-red-50' : (c.flag === 'DUPLICATE' ? 'bg-amber-50' : '')}">
                      <td><span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${c.flag === 'VALID' ? 'bg-emerald-100 text-emerald-800' : (c.flag === 'DUPLICATE' ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800')}">${c.flag}</span></td>
                      <td class="font-mono text-xs">${esc(c.data.nisn)}</td>
                      <td class="text-xs font-bold">${esc(c.data.nama_lengkap)}</td>
                      <td class="text-xs">${esc(c.data.jenjang)} / ${esc(c.data.kelas)}</td>
                      <td class="text-xs font-mono">${esc(c.data.no_wa)}</td>
                      <td class="text-[11px] text-slate-600">${esc(c.reason)}</td>
                    </tr>`).join('')}
                </tbody>
              </table>
            </div>
            <div class="flex justify-end gap-2">
              <button onclick="Modals.close()" class="px-4 py-2 rounded-xl border text-xs font-semibold">Batal</button>
              <button onclick="Modals.confirmExcelImport()" class="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold" ${validRows.length === 0 ? 'disabled style="opacity:.4"' : ''}>Konfirmasi Import Batch (${validRows.length} baris)</button>
            </div>
          </div>`;
      } catch (err) {
        Utils.toast('Gagal membaca file Excel: ' + err.message, 'error');
      }
    };
    reader.readAsArrayBuffer(file);
  }

  async function confirmExcelImport() {
    const mode = (document.getElementById('dup-mode') || {}).value || 'skip';
    try {
      const res = await API.importStudentsBatch({ rows: importPreviewState.validRows, duplicateMode: mode }, App.state.session);
      close();
      await App.sync(true);
      Utils.toast(`Import selesai! +${res.inserted} baru, ${res.updated} update, ${res.skipped} skip.`, 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  // ==================== 7. ADD / EDIT STUDENT MODAL (LENGKAP + AUTO ACCOUNT + DOKUMEN) ====================
  function openStudentFormModal(studentId = '') {
    studentDocState = { foto: null, kk: null, akta: null };
    const classes = App.state.data.classes || [];
    const s = studentId
      ? App.state.data.students.find(x => x.student_id === studentId)
      : {
          jenjang: 'TK', kelas: classes[0] ? classes[0].nama_kelas : 'TK-A (Pelangi)',
          status: 'Aktif', jenis_kelamin: 'L',
          agama: 'Islam', status_keluarga: 'Anak Kandung', berkas_lengkap: 'Lengkap',
          tanggal_lahir: '2021-05-10', tanggal_masuk: getTodayStr(), tahun_ajaran: App.state.data.settings.academic_year,
          foto_url: '', dok_kk_url: '', dok_akta_url: ''
        };
    const discounts = App.state.data.discounts || [];
    const customSlots = App.state.data.customSlots || [];
    const classNames = [...new Set([...classes.map(c => c.nama_kelas), ...(s.kelas ? [s.kelas] : [])])];

    show(studentId ? 'Edit Data Siswa (Buku Induk Lengkap)' : 'Tambah Siswa Baru (+ Akun Otomatis)', `
      <form onsubmit="Modals.submitStudentForm(event, '${esc(studentId)}')" class="space-y-4 text-xs">
        <!-- Bagian 1: Data Pribadi -->
        <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <p class="font-extrabold text-brand-900 uppercase tracking-wide text-[11px]">1. Data Pribadi Siswa</p>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div><label class="font-bold text-slate-600 block mb-1">NISN *</label><input name="nisn" required value="${esc(s.nisn || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono" /></div>
            <div><label class="font-bold text-slate-600 block mb-1">NIS</label><input name="nis" value="${esc(s.nis || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono" /></div>
            <div><label class="font-bold text-slate-600 block mb-1">Gender</label><select name="jenis_kelamin" class="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white"><option value="L" ${s.jenis_kelamin === 'L' ? 'selected' : ''}>Laki-laki</option><option value="P" ${s.jenis_kelamin === 'P' ? 'selected' : ''}>Perempuan</option></select></div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label class="font-bold text-slate-600 block mb-1">Nama Lengkap *</label><input name="nama_lengkap" required value="${esc(s.nama_lengkap || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold" /></div>
            <div><label class="font-bold text-slate-600 block mb-1">Nama Panggilan</label><input name="nama_panggilan" value="${esc(s.nama_panggilan || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" /></div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label class="font-bold text-slate-600 block mb-1">Tanggal Lahir *</label><input name="tanggal_lahir" type="date" required value="${esc(s.tanggal_lahir || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold" /></div>
            <div><label class="font-bold text-slate-600 block mb-1">Tempat, Tanggal Lahir</label><input name="ttl" value="${esc(s.ttl || '')}" placeholder="Contoh: Bandung, 14 Maret 2021" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" /></div>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div><label class="font-bold text-slate-600 block mb-1">Agama</label><input name="agama" value="${esc(s.agama || 'Islam')}" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" /></div>
            <div><label class="font-bold text-slate-600 block mb-1">Anak Ke-</label><input name="anak_ke" value="${esc(s.anak_ke || '')}" placeholder="2 dari 3" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" /></div>
            <div><label class="font-bold text-slate-600 block mb-1">Gol. Darah</label><select name="golongan_darah" class="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white"><option value="">-</option>${['A', 'B', 'AB', 'O'].map(g => `<option value="${g}" ${s.golongan_darah === g ? 'selected' : ''}>${g}</option>`).join('')}</select></div>
            <div><label class="font-bold text-slate-600 block mb-1">Status Keluarga</label><input name="status_keluarga" value="${esc(s.status_keluarga || 'Anak Kandung')}" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" /></div>
          </div>
          <div><label class="font-bold text-slate-600 block mb-1">Alamat Rumah Siswa</label><input name="alamat" value="${esc(s.alamat || '')}" placeholder="Jl. ..., RT/RW, Kel., Kec., Kota" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" /></div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div><label class="font-bold text-slate-600 block mb-1">Jenjang</label><select name="jenjang" class="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white font-semibold"><option value="TK" ${s.jenjang === 'TK' ? 'selected' : ''}>TK</option><option value="SD" ${s.jenjang === 'SD' ? 'selected' : ''}>SD</option></select></div>
            <div><label class="font-bold text-slate-600 block mb-1">Kelas</label><select name="kelas" required class="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white font-semibold">${classNames.map(c => `<option value="${esc(c)}" ${s.kelas === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
            <div><label class="font-bold text-slate-600 block mb-1">Status Siswa</label><select name="status" class="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white"><option value="Aktif" ${s.status === 'Aktif' ? 'selected' : ''}>Aktif</option><option value="Mutasi" ${s.status === 'Mutasi' ? 'selected' : ''}>Mutasi</option><option value="Lulus" ${s.status === 'Lulus' ? 'selected' : ''}>Lulus</option></select></div>
          </div>
        </div>

        <!-- Bagian 2: Data Orang Tua / Wali (termasuk Pekerjaan Ibu) -->
        <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <p class="font-extrabold text-brand-900 uppercase tracking-wide text-[11px]">2. Data Orang Tua / Wali</p>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label class="font-bold text-slate-600 block mb-1">Nama Ayah</label><input name="nama_ayah" value="${esc(s.nama_ayah || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" /></div>
            <div><label class="font-bold text-slate-600 block mb-1">Pekerjaan Ayah</label><input name="pekerjaan_ayah" value="${esc(s.pekerjaan_ayah || '')}" placeholder="Karyawan / Wiraswasta / PNS" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" /></div>
            <div><label class="font-bold text-slate-600 block mb-1">Nama Ibu / Wali *</label><input name="nama_ibu_wali" required value="${esc(s.nama_ibu_wali || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" /></div>
            <div><label class="font-bold text-slate-600 block mb-1">Pekerjaan Ibu</label><input name="pekerjaan_ibu" value="${esc(s.pekerjaan_ibu || '')}" placeholder="Ibu Rumah Tangga / Guru / ..." class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" /></div>
            <div><label class="font-bold text-slate-600 block mb-1">No. WhatsApp Wali *</label><input name="no_wa" required value="${esc(s.no_wa || '')}" placeholder="62812..." class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono" /></div>
            <div><label class="font-bold text-slate-600 block mb-1">Alamat Wali</label><input name="alamat_wali" value="${esc(s.alamat_wali || '')}" placeholder="Sama dengan alamat siswa" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" /></div>
          </div>
        </div>

        <!-- Bagian 3: Administrasi, Riwayat & Kesehatan -->
        <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <p class="font-extrabold text-brand-900 uppercase tracking-wide text-[11px]">3. Administrasi & Kesehatan (Buku Induk)</p>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div><label class="font-bold text-slate-600 block mb-1">Tanggal Masuk</label><input name="tanggal_masuk" type="date" value="${esc(s.tanggal_masuk || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" /></div>
            <div><label class="font-bold text-slate-600 block mb-1">No. Akta Kelahiran</label><input name="no_akta_kelahiran" value="${esc(s.no_akta_kelahiran || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono" /></div>
            <div><label class="font-bold text-slate-600 block mb-1">No. Kartu Keluarga (KK)</label><input name="no_kk" value="${esc(s.no_kk || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono" /></div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div><label class="font-bold text-slate-600 block mb-1">Asal Sekolah</label><input name="asal_sekolah" value="${esc(s.asal_sekolah || '')}" placeholder="- / TK ..." class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" /></div>
            <div><label class="font-bold text-slate-600 block mb-1">Catatan Khusus / Alergi</label><input name="catatan_alergi" value="${esc(s.catatan_alergi || '')}" placeholder="Tidak ada alergi" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" /></div>
            <div><label class="font-bold text-slate-600 block mb-1">Kelengkapan Berkas</label><select name="berkas_lengkap" class="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white"><option value="Lengkap" ${s.berkas_lengkap !== 'Perlu Revisi' ? 'selected' : ''}>Lengkap</option><option value="Perlu Revisi" ${s.berkas_lengkap === 'Perlu Revisi' ? 'selected' : ''}>Perlu Revisi</option></select></div>
          </div>
        </div>

        <!-- Bagian 4: Upload Dokumen Siswa (Pas Foto, KK, Akta Kelahiran) -->
        <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <p class="font-extrabold text-brand-900 uppercase tracking-wide text-[11px]">4. Dokumen Siswa (Input oleh Admin / TU)</p>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div class="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <label class="font-bold text-slate-700">Pas Foto</label>
                ${s.foto_url ? `<button type="button" onclick="Modals.openImageModal('${esc(s.foto_url)}','Pas Foto — ${esc(s.nama_lengkap)}')" class="text-[10px] font-bold text-brand-700 hover:underline">Lihat</button>` : '<span class="text-[10px] text-slate-400">Belum ada</span>'}
              </div>
              <input type="file" accept="image/*" onchange="Modals.handleStudentDocUpload(this, 'foto')" class="block w-full text-[11px] text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[10px] file:font-bold file:bg-brand-50 file:text-brand-800 hover:file:bg-brand-100 cursor-pointer" />
              <div id="doc-preview-foto" class="text-[10px] text-slate-500">${s.foto_url ? 'Foto tersimpan. Pilih file baru untuk mengganti.' : 'JPG/PNG, otomatis dikompresi.'}</div>
            </div>
            <div class="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <label class="font-bold text-slate-700">Kartu Keluarga (KK)</label>
                ${s.dok_kk_url ? `<button type="button" onclick="Modals.openImageModal('${esc(s.dok_kk_url)}','Dokumen KK — ${esc(s.nama_lengkap)}')" class="text-[10px] font-bold text-brand-700 hover:underline">Lihat</button>` : '<span class="text-[10px] text-slate-400">Belum ada</span>'}
              </div>
              <input type="file" accept="image/*,application/pdf" onchange="Modals.handleStudentDocUpload(this, 'kk')" class="block w-full text-[11px] text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[10px] file:font-bold file:bg-brand-50 file:text-brand-800 hover:file:bg-brand-100 cursor-pointer" />
              <div id="doc-preview-kk" class="text-[10px] text-slate-500">${s.dok_kk_url ? 'KK tersimpan. Pilih file baru untuk mengganti.' : 'JPG/PNG/PDF, otomatis dikompresi.'}</div>
            </div>
            <div class="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <label class="font-bold text-slate-700">Akta Kelahiran</label>
                ${s.dok_akta_url ? `<button type="button" onclick="Modals.openImageModal('${esc(s.dok_akta_url)}','Akta Kelahiran — ${esc(s.nama_lengkap)}')" class="text-[10px] font-bold text-brand-700 hover:underline">Lihat</button>` : '<span class="text-[10px] text-slate-400">Belum ada</span>'}
              </div>
              <input type="file" accept="image/*,application/pdf" onchange="Modals.handleStudentDocUpload(this, 'akta')" class="block w-full text-[11px] text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[10px] file:font-bold file:bg-brand-50 file:text-brand-800 hover:file:bg-brand-100 cursor-pointer" />
              <div id="doc-preview-akta" class="text-[10px] text-slate-500">${s.dok_akta_url ? 'Akta tersimpan. Pilih file baru untuk mengganti.' : 'JPG/PNG/PDF, otomatis dikompresi.'}</div>
            </div>
          </div>
          <input type="hidden" name="foto_url" value="${esc(s.foto_url || '')}" />
          <input type="hidden" name="dok_kk_url" value="${esc(s.dok_kk_url || '')}" />
          <input type="hidden" name="dok_akta_url" value="${esc(s.dok_akta_url || '')}" />
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div><label class="font-bold text-slate-600 block mb-1">Kategori Diskon</label><select name="kode_diskon" class="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white"><option value="">Tidak ada (Tarif Standar)</option>${discounts.map(d => `<option value="${esc(d.kode_diskon)}" ${s.kode_diskon === d.kode_diskon ? 'selected' : ''}>${esc(d.nama_kategori)}</option>`).join('')}</select></div>
          <div><label class="font-bold text-slate-600 block mb-1">Override Custom Slot</label><select name="custom_slot" class="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white"><option value="">Tidak ada</option>${customSlots.map(c => `<option value="${esc(c.slot)}" ${s.custom_slot === c.slot ? 'selected' : ''}>${esc(c.slot)} (${esc(c.label)})</option>`).join('')}</select></div>
        </div>

        ${!studentId ? `
        <label class="flex items-start gap-2.5 p-3 rounded-xl bg-blue-50 border border-blue-200 cursor-pointer">
          <input type="checkbox" name="auto_create_account" checked class="w-4 h-4 accent-brand-800 mt-0.5" />
          <span class="text-blue-900 leading-snug"><b>Otomatis buatkan akun login siswa</b> dari Nama & Tanggal Lahir (password awal: <code>DDMMYYYY</code>).</span>
        </label>` : ''}

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick="Modals.close()" class="px-4 py-2 rounded-xl border font-semibold">Batal</button>
          <button type="submit" class="px-5 py-2 rounded-xl bg-brand-800 text-white font-bold">Simpan Data Siswa</button>
        </div>
      </form>`, 'max-w-3xl');
  }

  async function handleStudentDocUpload(input, docKey) {
    const file = input.files && input.files[0];
    if (!file) return;
    const prev = document.getElementById(`doc-preview-${docKey}`);
    if (prev) prev.innerHTML = `<span class="text-blue-700 font-semibold">Mengompresi file...</span>`;
    try {
      const comp = await compressImage(file, docKey === 'foto' ? { maxWidth: 640, quality: 0.76 } : { maxWidth: 1280, quality: 0.72 });
      studentDocState[docKey] = comp;
      if (prev) prev.innerHTML = `<span class="text-emerald-700 font-bold">✓ ${esc(comp.fileName)} (${formatBytes(comp.compressedBytes)})</span>`;
    } catch (err) {
      studentDocState[docKey] = null;
      if (prev) prev.innerHTML = `<span class="text-red-600 font-semibold">${esc(err.message)}</span>`;
    }
  }

  async function submitStudentForm(e, studentId) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = Object.fromEntries(fd.entries());
    const existing = studentId ? App.state.data.students.find(x => x.student_id === studentId) : null;
    if (studentId) payload.student_id = studentId;
    if (payload.jenjang === 'SD') {
      payload.catering_tipe = 'TIDAK';
      payload.catering_hari = '';
    } else if (existing) {
      payload.catering_tipe = existing.catering_tipe || 'WAJIB';
      payload.catering_hari = existing.catering_hari || 'Kam';
    } else {
      payload.catering_tipe = 'WAJIB';
      payload.catering_hari = 'Kam';
    }
    if (payload.tanggal_lahir && !payload.ttl) {
      payload.ttl = `Indonesia, ${window.Utils.formatDate(payload.tanggal_lahir)}`;
    }
    if (!payload.nama_panggilan && payload.nama_lengkap) {
      payload.nama_panggilan = payload.nama_lengkap.split(' ')[0];
    }
    payload.auto_create_account = fd.get('auto_create_account') === 'on';
    try {
      if (studentDocState.foto) {
        const up = await API.uploadFile(studentDocState.foto, 'foto', App.state.session);
        payload.foto_url = up.fileUrl;
      }
      if (studentDocState.kk) {
        const up = await API.uploadFile(studentDocState.kk, 'dokumen', App.state.session);
        payload.dok_kk_url = up.fileUrl;
      }
      if (studentDocState.akta) {
        const up = await API.uploadFile(studentDocState.akta, 'dokumen', App.state.session);
        payload.dok_akta_url = up.fileUrl;
      }
      const res = await API.saveStudent(payload, App.state.session);
      studentDocState = { foto: null, kk: null, akta: null };
      close();
      await App.sync(true);
      if (res.createdAccount) {
        Utils.toast(`Siswa disimpan & akun dibuat! Username: ${res.createdAccount.username} • Password: ${res.createdAccount.password}`, 'success');
      } else {
        Utils.toast('Data Buku Induk siswa berhasil disimpan!', 'success');
      }
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  // ==================== 7B. ACCOUNT & CLASS MODALS ====================
  function openAccountModal(defaultRole = 'GURU', userId = '') {
    const users = App.state.data.users || [];
    const students = App.state.data.students || [];
    const classes = App.state.data.classes || [];
    const u = userId ? users.find(x => x.user_id === userId) : { role: defaultRole, status: 'Aktif', kelas_ampu: classes[0] ? classes[0].nama_kelas : '' };
    const role = u.role || defaultRole;

    show(userId ? 'Edit Akun Pengguna' : 'Tambah Akun Pengguna Baru', `
      <form onsubmit="Modals.submitAccountForm(event, '${esc(userId)}')" class="space-y-3.5 text-xs">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="font-bold text-slate-600 block mb-1">Role / Peran *</label>
            <select name="role" onchange="Modals.toggleAccountRoleFields(this.value)" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold">
              <option value="GURU" ${role === 'GURU' ? 'selected' : ''}>Wali Kelas (Pilih Kelas)</option>
              <option value="KESISWAAN" ${role === 'KESISWAAN' ? 'selected' : ''}>Kesiswaan (Semua Kelas)</option>
              <option value="ADMIN" ${role === 'ADMIN' ? 'selected' : ''}>Admin / Tata Usaha</option>
              <option value="PARENT" ${role === 'PARENT' ? 'selected' : ''}>Siswa / Orang Tua</option>
            </select>
          </div>
          <div>
            <label class="font-bold text-slate-600 block mb-1">Status</label>
            <select name="status" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold">
              <option value="Aktif" ${u.status === 'Aktif' ? 'selected' : ''}>Aktif</option>
              <option value="Nonaktif" ${u.status === 'Nonaktif' ? 'selected' : ''}>Nonaktif</option>
            </select>
          </div>
        </div>

        <div id="acc-kelas-wrap" style="display:${role === 'GURU' ? 'block' : 'none'}" class="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-[11px]">
          Penentuan <b>kelas yang diampu</b> oleh Wali Kelas dilakukan di tab <b>Manajemen Kelas</b> (otomatis terhubung dengan akun guru ini).
        </div>

        <div id="acc-kesiswaan-info" style="display:${role === 'KESISWAAN' ? 'block' : 'none'}" class="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 font-medium">
          Role <b>Kesiswaan</b> otomatis dapat melihat dan memantau presensi serta data siswa untuk <b>seluruh kelas TK & SD</b>.
        </div>

        <div id="acc-student-wrap" style="display:${role === 'PARENT' ? 'block' : 'none'}" class="p-3 rounded-xl bg-blue-50 border border-blue-200">
          <label class="font-bold text-blue-900 block mb-1">Siswa Terhubung *</label>
          <select name="student_id" onchange="Modals.prefillStudentAccount(this)" class="w-full px-3 py-2 rounded-lg border border-blue-300 bg-white font-semibold">
            <option value="">-- Pilih Siswa --</option>
            ${students.map(s => `<option value="${esc(s.student_id)}" ${u.student_id === s.student_id ? 'selected' : ''}>${esc(s.nama_lengkap)} (${esc(s.kelas)})</option>`).join('')}
          </select>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div><label class="font-bold text-slate-600 block mb-1">Username *</label><input id="acc-username" name="username" required value="${esc(u.username || '')}" placeholder="tanpa spasi, huruf kecil" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono" /></div>
          <div><label class="font-bold text-slate-600 block mb-1">${userId ? 'Password Baru (kosongkan jika tetap)' : 'Password (min. 3 karakter) *'}</label><input id="acc-password" name="password" ${userId ? '' : 'required'} minlength="3" value="${userId ? '' : '123'}" placeholder="Minimal 3 karakter (default: 123)" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono" /></div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div><label class="font-bold text-slate-600 block mb-1">Nama Lengkap *</label><input id="acc-nama" name="nama" required value="${esc(u.nama || '')}" placeholder="Nama Lengkap" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold" /></div>
          <div><label class="font-bold text-slate-600 block mb-1">No. WhatsApp</label><input id="acc-wa" name="no_wa" value="${esc(u.no_wa || '')}" placeholder="62812..." class="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono" /></div>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick="Modals.close()" class="px-4 py-2 rounded-xl border font-semibold">Batal</button>
          <button type="submit" class="px-5 py-2 rounded-xl bg-brand-800 text-white font-bold">Simpan Akun</button>
        </div>
      </form>`, 'max-w-lg');
  }

  function toggleAccountRoleFields(role) {
    const kw = document.getElementById('acc-kelas-wrap');
    const ki = document.getElementById('acc-kesiswaan-info');
    const sw = document.getElementById('acc-student-wrap');
    if (kw) kw.style.display = role === 'GURU' ? 'block' : 'none';
    if (ki) ki.style.display = role === 'KESISWAAN' ? 'block' : 'none';
    if (sw) sw.style.display = role === 'PARENT' ? 'block' : 'none';
  }

  function prefillStudentAccount(selectEl) {
    const sid = selectEl.value;
    const st = App.state.data.students.find(s => s.student_id === sid);
    if (!st) return;
    const creds = API.buildStudentCreds(st);
    const unEl = document.getElementById('acc-username');
    const pwEl = document.getElementById('acc-password');
    const nmEl = document.getElementById('acc-nama');
    const waEl = document.getElementById('acc-wa');
    if (unEl && !unEl.value) unEl.value = creds.username;
    if (pwEl) pwEl.value = creds.password;
    if (nmEl) nmEl.value = st.nama_lengkap || '';
    if (waEl && !waEl.value) waEl.value = st.no_wa || '';
  }

  async function submitAccountForm(e, userId) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = Object.fromEntries(fd.entries());
    if (userId) payload.user_id = userId;
    try {
      await API.saveUser(payload, App.state.session);
      close();
      await App.sync(true);
      Utils.toast('Akun pengguna berhasil disimpan!', 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  function openClassModal(classId = '') {
    const c = classId ? (App.state.data.classes || []).find(x => x.class_id === classId) : { jenjang: 'TK', kapasitas: 30, status: 'Aktif' };
    const guruUsers = (App.state.data.users || []).filter(u => u.role === 'GURU' && u.status !== 'Nonaktif');
    const hasCurrentGuru = c.wali_kelas && guruUsers.some(g => g.nama === c.wali_kelas);
    show(classId ? 'Edit Data Kelas' : 'Tambah Kelas Baru', `
      <form onsubmit="Modals.submitClassForm(event, '${esc(classId)}')" class="space-y-3.5 text-xs">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="font-bold text-slate-600 block mb-1">Jenjang *</label>
            <select name="jenjang" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold">
              <option value="TK" ${c.jenjang === 'TK' ? 'selected' : ''}>TK (Taman Kanak-Kanak)</option>
              <option value="SD" ${c.jenjang === 'SD' ? 'selected' : ''}>SD (Sekolah Dasar)</option>
            </select>
          </div>
          <div><label class="font-bold text-slate-600 block mb-1">Nama Kelas *</label><input name="nama_kelas" required value="${esc(c.nama_kelas || '')}" placeholder="Misal: TK-A (Matahari) / SD-1B" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold" /></div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="font-bold text-slate-600 block mb-1">Wali Kelas (Akun Guru Aktif)</label>
            <select name="wali_kelas" onchange="Modals.onSelectWaliGuru(this)" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold">
              <option value="">-- Belum Ditentukan --</option>
              ${guruUsers.map(g => `<option value="${esc(g.nama)}" data-wa="${esc(g.no_wa || '')}" ${c.wali_kelas === g.nama ? 'selected' : ''}>${esc(g.nama)}${g.kelas_ampu ? ` (${esc(g.kelas_ampu)})` : ''}</option>`).join('')}
              ${c.wali_kelas && !hasCurrentGuru ? `<option value="${esc(c.wali_kelas)}" data-wa="${esc(c.wa_wali || '')}" selected>${esc(c.wali_kelas)} (Data Lama)</option>` : ''}
            </select>
            ${guruUsers.length === 0 ? `<p class="text-[10px] text-amber-700 mt-1">Belum ada akun Guru aktif. Tambahkan dulu di menu Akun &amp; Kelas.</p>` : ''}
          </div>
          <div><label class="font-bold text-slate-600 block mb-1">Kapasitas Siswa</label><input name="kapasitas" type="number" min="5" value="${Number(c.kapasitas || 28)}" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold" /></div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div><label class="font-bold text-slate-600 block mb-1">No. WA Wali Kelas</label><input id="cls-wa-wali" name="wa_wali" value="${esc(c.wa_wali || '')}" placeholder="62813..." class="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono" /></div>
          <div><label class="font-bold text-slate-600 block mb-1">Status</label><select name="status" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"><option value="Aktif" ${c.status === 'Aktif' ? 'selected' : ''}>Aktif</option><option value="Nonaktif" ${c.status === 'Nonaktif' ? 'selected' : ''}>Nonaktif</option></select></div>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick="Modals.close()" class="px-4 py-2 rounded-xl border font-semibold">Batal</button>
          <button type="submit" class="px-5 py-2 rounded-xl bg-brand-800 text-white font-bold">Simpan Kelas</button>
        </div>
      </form>`, 'max-w-lg');
  }

  function onSelectWaliGuru(selectEl) {
    const opt = selectEl.options[selectEl.selectedIndex];
    const waEl = document.getElementById('cls-wa-wali');
    if (waEl && opt) {
      const wa = opt.getAttribute('data-wa') || '';
      if (wa) waEl.value = wa;
    }
  }

  async function submitClassForm(e, classId) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = Object.fromEntries(fd.entries());
    if (classId) payload.class_id = classId;
    try {
      await API.saveClass(payload, App.state.session);
      close();
      await App.sync(true);
      Utils.toast('Data kelas berhasil disimpan!', 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  function openIzinArchiveModal(studentId) {
    const list = (App.state.data.izinRequests || []).filter(i => i.student_id === studentId);
    show('Arsip Pengajuan Izin & Sakit', `
      <div class="space-y-2.5">
        ${list.length ? list.map(iz => `
          <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
            <div class="flex items-center justify-between"><b>${esc(iz.tipe)} • ${esc(window.Utils.formatDate(iz.tanggal_mulai))}</b>${statusBadge(iz.status)}</div>
            <p class="text-slate-600">${esc(iz.alasan)}</p>
            ${iz.catatan_guru ? `<p class="text-teal-700 italic">Catatan: ${esc(iz.catatan_guru)}</p>` : ''}
          </div>`).join('') : '<p class="text-xs text-slate-500 text-center py-6">Belum ada riwayat pengajuan.</p>'}
      </div>`, 'max-w-lg');
  }

  // ==================== 8. DISKON MODAL ====================
  function openDiskonModal() {
    show('Tambah Kategori Diskon Baru', `
      <form onsubmit="Modals.submitDiskonForm(event)" class="space-y-3.5 text-xs">
        <div class="grid grid-cols-2 gap-3">
          <div><label class="font-bold text-slate-600 block mb-1">Kode Diskon *</label><input name="kode_diskon" required placeholder="YATIM_26" class="w-full px-3 py-2 rounded-xl border font-mono uppercase" /></div>
          <div><label class="font-bold text-slate-600 block mb-1">Nama Kategori *</label><input name="nama_kategori" required placeholder="Keringanan Yatim" class="w-full px-3 py-2 rounded-xl border" /></div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div><label class="font-bold text-slate-600 block mb-1">Tipe Potongan</label><select name="tipe_potongan" class="w-full px-3 py-2 rounded-xl border bg-white"><option value="PERCENT">Persentase (%)</option><option value="FIXED">Nominal Tetap (Rp)</option></select></div>
          <div><label class="font-bold text-slate-600 block mb-1">Besar Potongan *</label><input name="besar_potongan" type="number" required value="25" class="w-full px-3 py-2 rounded-xl border font-bold" /></div>
        </div>
        <div>
          <label class="font-bold text-slate-600 block mb-1">Cakupan Komponen (bukan DSP/Catering)</label>
          <div class="flex gap-4"><label class="flex items-center gap-1.5"><input type="checkbox" name="scope_spp" checked /> SPP Bulanan</label><label class="flex items-center gap-1.5"><input type="checkbox" name="scope_du" /> Daftar Ulang</label></div>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick="Modals.close()" class="px-4 py-2 rounded-xl border font-semibold">Batal</button>
          <button type="submit" class="px-5 py-2 rounded-xl bg-brand-800 text-white font-bold">Simpan Diskon</button>
        </div>
      </form>`);
  }

  async function submitDiskonForm(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const scope = [];
    if (fd.get('scope_spp') === 'on') scope.push('SPP');
    if (fd.get('scope_du') === 'on') scope.push('DAFTAR_ULANG');
    try {
      await API.saveDiskon({
        kode_diskon: String(fd.get('kode_diskon')).toUpperCase().trim(),
        nama_kategori: fd.get('nama_kategori'),
        tipe_potongan: fd.get('tipe_potongan'),
        besar_potongan: Number(fd.get('besar_potongan')),
        cakupan_komponen: scope.join(',') || 'SPP',
        status: 'Aktif'
      }, App.state.session);
      close();
      await App.sync(true);
      Utils.toast('Kategori diskon baru berhasil ditambahkan!', 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  // ==================== 9. RECEIPT, PRINT & LIGHTBOX ====================
  function findTx(txId) {
    return App.state.data.payments.find(p => p.tx_id === txId) || App.state.data.cateringTx.find(c => c.tx_id === txId);
  }

  function openReceiptModal(txId) {
    const tx = findTx(txId);
    if (!tx) return;
    const s = App.state.data.students.find(x => x.student_id === tx.student_id);
    show('Kwitansi Digital Resmi', `
      <div class="space-y-4">
        ${receiptCard(tx, s, App.state.data.settings)}
        <div class="flex gap-2">
          <button onclick="Modals.printReceipt('${esc(txId)}')" class="flex-1 py-2.5 rounded-xl bg-brand-800 text-white text-xs font-bold flex items-center justify-center gap-1.5"><i data-lucide="printer" class="w-4 h-4"></i> Cetak / Simpan PDF</button>
          <button onclick="Modals.close()" class="px-4 py-2.5 rounded-xl border text-xs font-semibold">Tutup</button>
        </div>
      </div>`, 'max-w-xl');
  }

  function printReceipt(txId) {
    const tx = findTx(txId);
    if (!tx) return;
    const s = App.state.data.students.find(x => x.student_id === tx.student_id);
    const pr = document.getElementById('print-root');
    pr.innerHTML = `<div class="print-receipt">${receiptCard(tx, s, App.state.data.settings)}</div>`;
    refreshIcons(pr);
    setTimeout(() => window.print(), 120);
  }

  function openImageModal(src, title = 'Pratinjau Gambar') {
    show(title, `<div class="flex justify-center bg-slate-50 rounded-xl p-2 border border-slate-200"><img src="${esc(src)}" alt="${esc(title)}" class="max-h-[72vh] w-auto rounded-lg object-contain" /></div>`, 'max-w-2xl');
  }

  // ==================== 10. DIRECT COMPRESSED PHOTO & POSTER UPLOAD ====================
  async function handleProfilePhoto(input, studentId) {
    const file = input.files && input.files[0];
    if (!file) return;
    try {
      const comp = await compressImage(file, { maxWidth: 640, quality: 0.76 });
      const up = await API.uploadFile(comp, 'foto', App.state.session);
      const st = App.state.data.students.find(s => s.student_id === studentId);
      await API.saveStudent({ ...st, foto_url: up.fileUrl }, App.state.session);
      await App.sync(true);
      Utils.toast(`Foto profil diperbarui (${formatBytes(comp.originalBytes)} → ${formatBytes(comp.compressedBytes)})!`, 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function handlePosterUpload(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    try {
      const comp = await compressImage(file, { maxWidth: 1200, quality: 0.75 });
      const up = await API.uploadFile(comp, 'poster', App.state.session);
      await API.saveCateringPoster({ url: up.fileUrl, month: 'Desember 2026' }, App.state.session);
      await App.sync(true);
      Utils.toast(`Poster menu diperbarui (${formatBytes(comp.originalBytes)} → ${formatBytes(comp.compressedBytes)})!`, 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  // ==================== 11. GENDER BREAKDOWN MODAL (KELAS / JENJANG / ANGKATAN) ====================
  function openGenderBreakdownModal(tab = 'kelas') {
    const all = (App.state.data.students || []).filter(s => s.status === 'Aktif');
    const makeRows = (keyFn) => {
      const map = {};
      all.forEach(s => {
        const k = keyFn(s) || 'Tidak Diketahui';
        if (!map[k]) map[k] = { key: k, L: 0, P: 0 };
        if (s.jenis_kelamin === 'L') map[k].L++;
        else map[k].P++;
      });
      return Object.values(map).sort((a, b) => a.key.localeCompare(b.key));
    };
    const rows = tab === 'jenjang'
      ? makeRows(s => s.jenjang)
      : (tab === 'angkatan' ? makeRows(s => s.tahun_ajaran || (s.tanggal_masuk ? String(s.tanggal_masuk).slice(0, 4) : 'Lainnya')) : makeRows(s => s.kelas));
    const totalL = all.filter(s => s.jenis_kelamin === 'L').length;
    const totalP = all.filter(s => s.jenis_kelamin === 'P').length;

    show('Rincian Siswa Laki-laki & Perempuan', `
      <div class="space-y-4 text-xs">
        <div class="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
          <button onclick="Modals.openGenderBreakdownModal('kelas')" class="px-3.5 py-1.5 rounded-lg font-bold ${tab === 'kelas' ? 'bg-white text-brand-900 shadow-sm' : 'text-slate-600'}">Per Kelas</button>
          <button onclick="Modals.openGenderBreakdownModal('jenjang')" class="px-3.5 py-1.5 rounded-lg font-bold ${tab === 'jenjang' ? 'bg-white text-brand-900 shadow-sm' : 'text-slate-600'}">Per Jenjang</button>
          <button onclick="Modals.openGenderBreakdownModal('angkatan')" class="px-3.5 py-1.5 rounded-lg font-bold ${tab === 'angkatan' ? 'bg-white text-brand-900 shadow-sm' : 'text-slate-600'}">Per Angkatan</button>
        </div>
        <div class="border border-slate-200 rounded-xl overflow-hidden">
          <table class="data-table">
            <thead><tr><th>${tab === 'jenjang' ? 'Jenjang' : (tab === 'angkatan' ? 'Angkatan / TA' : 'Kelas')}</th><th class="text-right text-blue-700">Laki-laki (L)</th><th class="text-right text-pink-700">Perempuan (P)</th><th class="text-right">Total</th></tr></thead>
            <tbody>
              ${rows.map(r => `<tr>
                <td class="font-bold text-slate-800">${esc(r.key)}</td>
                <td class="text-right font-bold text-blue-700">${r.L}</td>
                <td class="text-right font-bold text-pink-700">${r.P}</td>
                <td class="text-right font-extrabold text-slate-900">${r.L + r.P}</td>
              </tr>`).join('')}
              <tr class="bg-slate-50 font-extrabold">
                <td>TOTAL KESELURUHAN</td>
                <td class="text-right text-blue-800">${totalL}</td>
                <td class="text-right text-pink-800">${totalP}</td>
                <td class="text-right text-slate-900">${totalL + totalP}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>`, 'max-w-xl');
  }

  // ==================== 12. FORM AJUKAN PERUBAHAN DATA (ORANG TUA -> WA TU) ====================
  function openDataChangeModal(studentId) {
    const s = App.state.data.students.find(x => x.student_id === studentId);
    if (!s) return;
    show('Ajukan Perubahan Data Buku Induk', `
      <form onsubmit="Modals.submitDataChangeForm(event, '${esc(studentId)}')" class="space-y-3.5 text-xs">
        <div class="p-3 rounded-xl bg-blue-50 border border-blue-200 text-brand-900">
          Silakan ubah data yang perlu diperbaiki. Setelah dikirim, ajuan akan tercatat dengan status <b>Dalam Proses</b> dan Anda dapat langsung mengirim ringkasannya ke <b>WhatsApp TU</b>.
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div><label class="font-bold text-slate-600 block mb-1">Nama Lengkap</label><input name="nama_lengkap" value="${esc(s.nama_lengkap || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
          <div><label class="font-bold text-slate-600 block mb-1">Nama Panggilan</label><input name="nama_panggilan" value="${esc(s.nama_panggilan || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
          <div><label class="font-bold text-slate-600 block mb-1">Tempat, Tanggal Lahir</label><input name="ttl" value="${esc(s.ttl || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
          <div><label class="font-bold text-slate-600 block mb-1">Agama</label><input name="agama" value="${esc(s.agama || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
          <div class="sm:col-span-2"><label class="font-bold text-slate-600 block mb-1">Alamat Rumah</label><input name="alamat" value="${esc(s.alamat || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
          <div><label class="font-bold text-slate-600 block mb-1">Nama Ayah</label><input name="nama_ayah" value="${esc(s.nama_ayah || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
          <div><label class="font-bold text-slate-600 block mb-1">Pekerjaan Ayah</label><input name="pekerjaan_ayah" value="${esc(s.pekerjaan_ayah || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
          <div><label class="font-bold text-slate-600 block mb-1">Nama Ibu / Wali</label><input name="nama_ibu_wali" value="${esc(s.nama_ibu_wali || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
          <div><label class="font-bold text-slate-600 block mb-1">Pekerjaan Ibu</label><input name="pekerjaan_ibu" value="${esc(s.pekerjaan_ibu || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
          <div><label class="font-bold text-slate-600 block mb-1">No. WhatsApp Wali</label><input name="no_wa" value="${esc(s.no_wa || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono" /></div>
          <div><label class="font-bold text-slate-600 block mb-1">Catatan Alergi / Kesehatan</label><input name="catatan_alergi" value="${esc(s.catatan_alergi || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
        </div>
        <div><label class="font-bold text-slate-600 block mb-1">Catatan Tambahan untuk TU</label><input name="catatan" placeholder="Misal: Penyesuaian sesuai KK terbaru" class="w-full px-3 py-2 rounded-xl border border-slate-200" /></div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick="Modals.close()" class="px-4 py-2 rounded-xl border font-semibold">Batal</button>
          <button type="submit" class="px-5 py-2 rounded-xl bg-brand-800 text-white font-bold">Simpan &amp; Ajukan ke WA TU</button>
        </div>
      </form>`, 'max-w-2xl');
  }

  async function submitDataChangeForm(e, studentId) {
    e.preventDefault();
    const s = App.state.data.students.find(x => x.student_id === studentId);
    if (!s) return;
    const fd = new FormData(e.target);
    const labels = {
      nama_lengkap: 'Nama Lengkap', nama_panggilan: 'Nama Panggilan', ttl: 'TTL', agama: 'Agama',
      alamat: 'Alamat', nama_ayah: 'Nama Ayah', pekerjaan_ayah: 'Pekerjaan Ayah',
      nama_ibu_wali: 'Nama Ibu', pekerjaan_ibu: 'Pekerjaan Ibu', no_wa: 'No. WA', catatan_alergi: 'Catatan Alergi'
    };
    const changes = [];
    const proposed = {};
    Object.keys(labels).forEach(k => {
      const nv = String(fd.get(k) || '').trim();
      const ov = String(s[k] || '').trim();
      if (nv && nv !== ov) {
        changes.push({ field: k, label: labels[k], oldVal: ov, newVal: nv });
        proposed[k] = nv;
      }
    });
    const catatan = String(fd.get('catatan') || '').trim();
    if (!changes.length && !catatan) {
      Utils.toast('Belum ada perubahan data yang diubah.', 'warning');
      return;
    }
    try {
      await API.submitDataChangeRequest({ student_id: studentId, changes, proposed_data: proposed, catatan }, App.state.session);
      const msgLines = changes.map(c => `- ${c.label}: ${c.oldVal || '-'} -> ${c.newVal}`).join('\n');
      const waMsg = `Assalamu'alaikum Tata Usaha, saya orang tua dari ${s.nama_lengkap} (${s.kelas}) mengajukan perubahan data Buku Induk:\n${msgLines}${catatan ? `\nCatatan: ${catatan}` : ''}`;
      const waUrl = waLink(App.state.data.settings.wa_tu, waMsg);
      close();
      await App.sync(true);
      Utils.toast('Ajuan disimpan! Membuka WhatsApp TU...', 'success');
      window.open(waUrl, '_blank', 'noopener');
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  return {
    show, close, previewCompressedFile,
    openPaymentModal, submitPaymentForm,
    openCateringTopupModal, submitCateringTopupForm,
    openAdminTopupModal, submitAdminTopupForm,
    openAdminPaymentModal, onAdminPayJenisChange, submitAdminPaymentForm,
    openIzinModal, submitIzinForm, openIzinArchiveModal,
    openVerifyModal, submitVerify,
    openSppClassModal, exportSppUnpaid,
    openExcelImportModal, downloadStudentTemplate, handleExcelFile, confirmExcelImport,
    openStudentFormModal, handleStudentDocUpload, submitStudentForm,
    openAccountModal, toggleAccountRoleFields, prefillStudentAccount, submitAccountForm,
    openClassModal, onSelectWaliGuru, submitClassForm,
    openDiskonModal, submitDiskonForm,
    openReceiptModal, printReceipt, openImageModal,
    openGenderBreakdownModal, openDataChangeModal, submitDataChangeForm,
    handleProfilePhoto, handlePosterUpload
  };
})();
