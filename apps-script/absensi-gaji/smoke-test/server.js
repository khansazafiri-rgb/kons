/**
 * ============================================================================
 *  PCV — SERVER SMOKE TEST LOKAL
 *  Menjalankan Code.gs + Web.gs ASLI di laptop (tanpa Google), memakai
 *  Google Sheets tiruan yang disimpan di smoke-test/data/data.json.
 *
 *  Cara pakai:   node server.js        lalu buka  http://localhost:3000
 *  Panel HRD:    http://localhost:3000/admin
 *  Tidak butuh "npm install" (hanya modul bawaan Node.js 18+).
 * ============================================================================
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const os = require('os');
const { URL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'data.json');
const BUKTI_DIR = path.join(DATA_DIR, 'bukti');
const PORT = Number(process.env.PORT) || 3000;
const OWNER = 'pemilik@demo.pcv';
const DB_ID = 'STAFF-LOKAL';
const VERSI_DATA = 4; // naikkan bila struktur kolom berubah -> data uji lama otomatis dibuat ulang

// Akun tentor contoh (bisa ditambah di Panel HRD)
const TENTOR_DEMO = [
  ['dr. Andi Pratama', 'Agustus 2023', 'andi@demo.pcv', 'BCA', '1234567890', 'Andi Pratama'],
  ['Bunga Lestari S.Ked', 'Januari 2025', 'bunga@demo.pcv', 'Mandiri', '1420000000001', 'Bunga Lestari'],
  ['Citra Ayu S.Ked', 'Agustus 2026', 'citra@demo.pcv', 'BRI', '0058000000002', 'Citra Ayu'],
];

// ============================================================ Google Sheets tiruan
function colNum(s) { let n = 0; for (const ch of s) n = n * 26 + (ch.charCodeAt(0) - 64); return n; }
function fmtDate(d, tz, f) {
  const parts = {};
  new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).formatToParts(d).forEach(p => { parts[p.type] = p.value; });
  const hh = parts.hour === '24' ? '00' : parts.hour;
  return f.replace('yyyy', parts.year).replace('yy', parts.year.slice(2)).replace('MM', parts.month).replace('dd', parts.day)
    .replace('HH', hh).replace('hh', hh).replace('mm', parts.minute).replace('ss', parts.second);
}
const chain = () => new Proxy(function () { }, { get: (t, p) => (p === 'then' ? undefined : chain()), apply: () => chain() });

class Sheet {
  constructor(ss, name, o) { this.ss = ss; this.name = name; this.data = (o && o.data) || []; this.maxR = (o && o.maxR) || 1000; this.maxC = (o && o.maxC) || 26; }
  getName() { return this.name; }
  setName(n) { this.name = n; return this; }
  cell(r, c) { const v = (this.data[r - 1] || [])[c - 1]; return v === undefined || v === null ? '' : v; }
  set(r, c, v) {
    if (r > this.maxR || c > this.maxC) throw new Error('Range di luar batas sheet ' + this.name);
    (this.data[r - 1] = this.data[r - 1] || [])[c - 1] = v;
  }
  getLastRow() {
    for (let r = this.data.length; r >= 1; r--) if ((this.data[r - 1] || []).some(v => v !== '' && v !== undefined && v !== null)) return r;
    return 0;
  }
  getLastColumn() { let m = 0; this.data.forEach(row => (row || []).forEach((v, i) => { if (v !== '' && v != null) m = Math.max(m, i + 1); })); return m; }
  getMaxRows() { return this.maxR; }
  getMaxColumns() { return this.maxC; }
  insertRowsAfter(_, n) { this.maxR += n; return this; }
  deleteRow(r) { this.data.splice(r - 1, 1); return this; }
  insertColumnsAfter(_, n) { this.maxC += n; return this; }
  getRange(a, b, c, d) {
    if (typeof a === 'string') {
      const m = a.match(/^([A-Z]+)(\d*)(?::([A-Z]+)(\d*))?$/);
      if (!m) throw new Error('A1 tidak dikenal: ' + a);
      const c1 = colNum(m[1]), r1 = m[2] ? +m[2] : 1, c2 = m[3] ? colNum(m[3]) : c1;
      const r2 = m[3] ? (m[4] ? +m[4] : this.maxR) : (m[2] ? r1 : this.maxR);
      return new Range(this, r1, c1, r2 - r1 + 1, c2 - c1 + 1);
    }
    if (a < 1 || b < 1 || (c !== undefined && c < 1) || (d !== undefined && d < 1)) throw new Error('Range tidak valid di ' + this.name);
    return new Range(this, a, b, c || 1, d || 1);
  }
  setFrozenRows() { return this; } setFrozenColumns() { return this; } setRowHeight() { return this; }
  setColumnWidth() { return this; } setConditionalFormatRules() { return this; }
  getActiveRangeList() { return { getRanges: () => [] }; }
  getFormUrl() { return null; }
}
class Range {
  constructor(sh, r, c, nr, nc) {
    Object.assign(this, { sh, r, c, nr, nc });
    const px = new Proxy(this, { get: (t, p) => (p in t ? t[p] : () => px) });
    return px;
  }
  getRow() { return this.r; } getLastRow() { return this.r + this.nr - 1; }
  getColumn() { return this.c; } getLastColumn() { return this.c + this.nc - 1; }
  getSheet() { return this.sh; }
  getValues() {
    const out = [];
    for (let i = 0; i < this.nr; i++) { const row = []; for (let j = 0; j < this.nc; j++) row.push(this.sh.cell(this.r + i, this.c + j)); out.push(row); }
    return out;
  }
  getDisplayValues() { return this.getValues().map(r => r.map(v => (v instanceof Date ? fmtDate(v, this.sh.ss.tz, 'dd/MM/yyyy') : String(v)))); }
  getValue() { return this.sh.cell(this.r, this.c); }
  setValues(v) {
    if (v.length !== this.nr || v.some(r => r.length !== this.nc)) throw new Error('Ukuran setValues tidak cocok di ' + this.sh.name);
    v.forEach((row, i) => row.forEach((x, j) => this.sh.set(this.r + i, this.c + j, x)));
    return this;
  }
  setValue(x) { for (let i = 0; i < this.nr; i++) for (let j = 0; j < this.nc; j++) this.sh.set(this.r + i, this.c + j, x); return this; }
  clear() {
    for (let i = 0; i < this.nr; i++) for (let j = 0; j < this.nc; j++) {
      const row = this.sh.data[this.r + i - 1]; if (row) row[this.c + j - 1] = '';
    }
    return this;
  }
  protect() { return chain(); }
  copyTo() { return this; }
}
class SS {
  constructor(id, tz) { this.id = id; this.tz = tz || 'Asia/Jakarta'; this.sheets = []; }
  getId() { return this.id; }
  getSheetByName(n) { return this.sheets.find(s => s.name === n) || null; }
  insertSheet(n) { const s = new Sheet(this, n); this.sheets.push(s); return s; }
  getSheets() { return this.sheets.slice(); }
  deleteSheet(s) { this.sheets = this.sheets.filter(x => x !== s); }
  setSpreadsheetTimeZone(t) { this.tz = t; } getSpreadsheetTimeZone() { return this.tz; }
  getOwner() { return { getEmail: () => OWNER }; }
  getEditors() { return [{ getEmail: () => 'hrd@demo.pcv' }]; }
  toast() { } getActiveSheet() { return this.sheets[0]; }
}

// ============================================================ status & penyimpanan
let ctx, main, db, props, cache, outbox, activeUser = '', currentHost = 'localhost:' + PORT;

function simpan() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const ser = function (k, v) { const raw = this[k]; return raw instanceof Date ? { __d: raw.toISOString() } : v; };
  const dump = (s) => ({ id: s.id, tz: s.tz, sheets: s.sheets.map(sh => ({ name: sh.name, data: sh.data, maxR: sh.maxR, maxC: sh.maxC })) });
  fs.writeFileSync(DATA_FILE, JSON.stringify({ versi: VERSI_DATA, main: dump(main), db: dump(db), props, outbox: outbox.slice(-30) }, ser));
}
function muatSS(o) {
  const s = new SS(o.id, o.tz);
  s.sheets = o.sheets.map(x => new Sheet(s, x.name, x));
  return s;
}

function buatKonteks() {
  cache = {};
  const c = {
    console, Math, Date, JSON, Object, Array, String, Number, RegExp, Error, Intl, Boolean, parseFloat, parseInt, isNaN,
    SpreadsheetApp: {
      getActiveSpreadsheet: () => main,
      openById: (id) => { if (id === db.id) return db; if (id === main.id) return main; throw new Error('Spreadsheet tidak tersedia di smoke test: ' + id); },
      getUi: () => { throw new Error('UI spreadsheet tidak tersedia di smoke test'); },
      flush() { }, newDataValidation: () => chain(), newConditionalFormatRule: () => chain(),
      CopyPasteType: { PASTE_FORMAT: 1, PASTE_DATA_VALIDATION: 2 },
    },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: k => (props[k] === undefined ? null : props[k]), setProperty: (k, v) => { props[k] = String(v); },
      deleteProperty: k => { delete props[k]; }, getProperties: () => Object.assign({}, props) }) },
    CacheService: { getScriptCache: () => ({
      get: k => { const o = cache[k]; if (!o || o.x < Date.now()) { delete cache[k]; return null; } return o.v; },
      put: (k, v, ttl) => { cache[k] = { v: String(v), x: Date.now() + (ttl || 600) * 1000 }; },
      remove: k => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ waitLock() { }, tryLock() { return true; }, releaseLock() { } }) },
    Session: { getActiveUser: () => ({ getEmail: () => activeUser }) },
    MailApp: {
      getRemainingDailyQuota: () => 100,
      sendEmail: (o) => {
        const kode = (String(o.subject).match(/(\d{6})/) || [])[1] || '';
        outbox.push({ to: o.to, subject: o.subject, kode, waktu: new Date().toISOString() });
        console.log('\n✉️  Email (simulasi) ke ' + o.to + ': ' + o.subject + '\n');
      },
    },
    DriveApp: {
      createFolder: (n) => folderPalsu(),
      getFolderById: () => folderPalsu(),
    },
    ScriptApp: { getProjectTriggers: () => [], deleteTrigger() { }, newTrigger: () => chain(),
      getService: () => ({ getUrl: () => 'http://' + currentHost }) },
    Logger: { log() { } },
    Utilities: {
      formatDate: fmtDate, getUuid: () => crypto.randomUUID(),
      DigestAlgorithm: { SHA_256: 'sha256' },
      computeDigest: (alg, s) => [...crypto.createHash('sha256').update(String(s)).digest()],
      base64EncodeWebSafe: (bytes) => Buffer.from(bytes).toString('base64url'),
      base64Decode: (s) => [...Buffer.from(String(s), 'base64')],
      newBlob: (bytes, mime, name) => ({ bytes, mime, name }),
    },
    HtmlService: {
      createTemplateFromFile: (name) => { const tpl = {}; tpl.evaluate = () => outputHtml(renderTemplate(name, tpl)); return tpl; },
      createHtmlOutputFromFile: (name) => ({ getContent: () => bacaHtml(name) }),
      XFrameOptionsMode: { ALLOWALL: 'ALLOWALL', DEFAULT: 'DEFAULT' },
    },
  };
  vm.createContext(c);
  const kode = ['Code.gs', 'Web.gs'].map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  vm.runInContext(kode, c, { filename: 'Code.gs+Web.gs' });
  return c;
}
function folderPalsu() {
  return {
    getId: () => 'FOLDER-LOKAL',
    createFile: (blob) => {
      fs.mkdirSync(BUKTI_DIR, { recursive: true });
      const nama = String(blob.name).replace(/[^\w.\-]/g, '_');
      fs.writeFileSync(path.join(BUKTI_DIR, nama), Buffer.from(blob.bytes));
      return { getUrl: () => '/bukti/' + encodeURIComponent(nama) };
    },
  };
}
function bacaHtml(name) { return fs.readFileSync(path.join(ROOT, name + '.html'), 'utf8'); }
function renderTemplate(name, tpl) {
  return bacaHtml(name).replace(/<\?!=([\s\S]*?)\?>/g, (_, expr) => {
    ctx.__tpl = tpl;
    const e = expr.trim().replace(/;$/, '');
    return String(vm.runInContext('(function(){ with (__tpl) { return (' + e + '); } })()', ctx));
  });
}
function outputHtml(html) {
  const o = { html, title: 'PCV', metas: [] };
  o.setTitle = (t) => { o.title = t; return o; };
  o.addMetaTag = (n, c) => { o.metas.push([n, c]); return o; };
  o.setXFrameOptionsMode = () => o;
  o.setFaviconUrl = () => o;
  o.getContent = () => o.html;
  return o;
}

function mulai(reset) {
  outbox = [];
  props = {};
  if (!reset && fs.existsSync(DATA_FILE)) {
    const rev = (k, v) => (v && typeof v === 'object' && v.__d ? new Date(v.__d) : v);
    const o = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'), rev);
    if (o.versi !== VERSI_DATA) {
      fs.renameSync(DATA_FILE, DATA_FILE + '.lama-' + Date.now());
      console.log('♻️  Data uji lama memakai format kolom versi sebelumnya, jadi dibuat ulang (file lama disimpan sebagai cadangan).');
      return mulai(true);
    }
    main = muatSS(o.main); db = muatSS(o.db); props = o.props || {}; outbox = o.outbox || [];
    ctx = buatKonteks();
    console.log('📂 Data lama dimuat dari ' + DATA_FILE);
    return;
  }
  if (reset) { fs.rmSync(BUKTI_DIR, { recursive: true, force: true }); if (fs.existsSync(DATA_FILE)) fs.rmSync(DATA_FILE); }
  main = new SS('SPREADSHEET-LOKAL'); main.insertSheet('Sheet1');
  db = new SS(DB_ID);
  const dbs = db.insertSheet('Database Tentor PCV');
  dbs.data = [['Tentor PCV Classroom'], [], ['No', 'Nama', 'Tahun', 'Mengajar Sejak', 'Universitas', 'Tanggal Lahir', 'Email', 'User IG', 'No HP', 'Bank', 'Nomor Rekening', 'Nama Rekening']]
    .concat(TENTOR_DEMO.map((t, i) => [String(i + 1), t[0], '', t[1], '', '', t[2], '', '', t[3], t[4], t[5]]));
  ctx = buatKonteks();
  props.ID_STAFF = DB_ID;
  activeUser = OWNER;
  ctx.setupAwal();
  activeUser = '';
  // nomor WA HRD contoh supaya tombol "Hubungi HRD" tampil
  simpan();
  console.log('🆕 Spreadsheet tiruan baru dibuat (setupAwal dijalankan).');
}

// ============================================================ helper HRD (meniru edit manual di spreadsheet)
function editSel(sheetName, row, col, value) {
  const sh = main.getSheetByName(sheetName);
  sh.set(row, col, value);
  activeUser = OWNER;
  try { ctx.saatSheetDiedit({ source: main, range: sh.getRange(row, col) }); } finally { activeUser = ''; }
}
function nilaiForm(v) {
  const s = String(v === undefined ? '' : v).trim();
  if (s === '') return '';
  const n = Number(s.replace(',', '.'));
  return isNaN(n) ? s : n;
}

function isiContohData() {
  // 14 sesi disetujui + 16 rating siswa untuk tentor pertama, supaya beranda & rekap terlihat "hidup"
  const t = TENTOR_DEMO[0];
  const token = crypto.randomBytes(32).toString('hex');
  props['T_' + ctx.hashToken_(token)] = JSON.stringify({ e: t[2], x: Date.now() + 3600e3 });
  const hari = (d) => fmtDate(new Date(Date.now() - d * 86400000), 'Asia/Jakarta', 'yyyy-MM-dd');
  const img = fs.readFileSync(path.join(__dirname, 'contoh-bukti.jpg')).toString('base64');
  const topik = ['Anatomi Pelvis', 'Farmako Obat SSP', 'Fisiologi Jantung', 'Histologi GIT', 'Biokimia Enzim', 'PA Cell Injury', 'Mikro Bakteri Gram +'];
  const AC = vm.runInContext('AC', ctx);
  const abs = main.getSheetByName('Absensi');
  const idBaru = [];
  for (let i = 0; i < 14; i++) {
    const r = ctx.apiKirimAbsen(token, {
      klaim: 'Sesi Mengajar', tanggal: hari(1 + (i % 9)), jamMulai: i < 9 ? '19:00' : '13:00', jamSelesai: i < 9 ? (i % 3 ? '20:40' : '20:00') : '14:40',
      link: 'https://drive.google.com/contoh-record-zoom-' + (i + 1),
      jenisKelas: i % 4 ? 'Reguler Preklinik - Privat / Semi Privat' : 'Reguler Preklinik - Kelompok', review: 'Tidak',
      lokasi: i % 5 ? 'Online' : 'Offline - Kantor PCV (Wisma Permai)', ppt: 'PPT Standarisasi PCV Classroom',
      kelas: 'Privat Contoh ' + (i % 3 + 1), topik: topik[i % topik.length], jmlSiswa: '2', tambahan: 'Tidak',
      files: [{ name: 'bukti.jpg', mime: 'image/jpeg', b64: img }],
    });
    if (r.ok) idBaru.push(r.id);
  }
  const rows = abs.getRange(2, 1, abs.getLastRow() - 1, AC.id + 1).getValues();
  rows.forEach((r, i) => {
    if (idBaru.indexOf(r[AC.id]) >= 0) {
      abs.set(i + 2, AC.qc + 1, i % 2 ? 9 : 6);
      abs.set(i + 2, AC.status + 1, 'Disetujui');
    }
  });
  activeUser = OWNER;
  ctx.saatSheetDiedit({ source: main, range: abs.getRange(2, AC.qc + 1, abs.getLastRow() - 1, AC.status - AC.qc + 1) });
  activeUser = '';
  // 16 rating siswa dari 6 sesi berbeda
  const all = abs.getRange(2, 1, abs.getLastRow() - 1, 40).getValues().filter(r => idBaru.indexOf(r[AC.id]) >= 0);
  let n = 0;
  all.slice(0, 6).forEach((r) => {
    for (let k = 0; k < 3 && n < 16; k++) {
      n++;
      ctx.apiKirimEvaluasi({ kodeSesi: r[AC.kodeEval], namaSiswa: 'Siswa Contoh ' + n, jawaban: { 1: n === 3 ? 4 : 5, 2: 'Sangat Baik' }, perangkat: 'dev-contoh-' + n });
    }
  });
  delete props['T_' + ctx.hashToken_(token)];
  ctx.perbaruiRekap_();
}

// ============================================================ halaman Panel HRD
const esc = (s) => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rp = (n) => (n === '' || n === null || n === undefined || isNaN(Number(n)) ? esc(n) : 'Rp' + Math.round(Number(n)).toLocaleString('id-ID'));
const tgl = (v) => (v instanceof Date ? fmtDate(v, 'Asia/Jakarta', 'dd/MM/yyyy') : esc(v));

function halamanAdmin(pesan) {
  const AC = vm.runInContext('AC', ctx);
  const STATUS = vm.runInContext('STATUS', ctx);
  const abs = main.getSheetByName('Absensi');
  const absRows = abs.getLastRow() >= 2 ? abs.getRange(2, 1, abs.getLastRow() - 1, 40).getValues() : [];
  const ev = main.getSheetByName('Evaluasi Siswa');
  const evRows = ev.getLastRow() >= 2 ? ev.getRange(2, 1, ev.getLastRow() - 1, 14).getValues() : [];
  const rek = main.getSheetByName('Rekap Gaji');
  const pg = ctx.bacaPengaturan_(main);
  const tentor = ctx.bacaTentor_(main);
  const geSh = main.getSheetByName('Ganti Email');
  const geRows = geSh && geSh.getLastRow() >= 2 ? geSh.getRange(2, 1, geSh.getLastRow() - 1, 6).getDisplayValues() : [];
  const geHtml = geRows.length ? '<table style="margin-top:10px"><tr><th>Tanggal</th><th>Tentor</th><th>Email lama</th><th>Email baru</th><th>Alasan</th><th>Status</th></tr>' +
    geRows.map(r => `<tr>${r.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('') + '</table>' : '';
  const pelRef = vm.runInContext('PELANGGARAN_REF', ctx);
  const pel = main.getSheetByName('Pelanggaran');
  const pelRows = pel.getLastRow() >= 2 ? pel.getRange(2, 1, pel.getLastRow() - 1, 7).getValues() : [];
  const periodeAktif = String(rek.getRange('B2').getValue());
  const rekHead = rek.getRange(5, 1, 1, 27).getValues()[0];
  const rekRows = rek.getLastRow() >= 6 ? rek.getRange(6, 1, rek.getLastRow() - 5, 27).getValues() : [];
  const kodeTerakhir = {};
  outbox.forEach(m => { kodeTerakhir[m.to] = m.kode; });

  const absHtml = absRows.map((r, i) => {
    const row = i + 2;
    return `<tr>
      <td><b>${esc(r[AC.id])}</b><div class="mut">${tgl(r[AC.tanggal])}</div></td>
      <td>${esc(r[AC.nama])}<div class="mut">${esc(r[AC.klaim])}</div></td>
      <td>${esc(r[AC.jenisKelas])}<div class="mut">${esc(r[AC.lokasi])}${r[AC.jarak] !== '' ? ' · ' + esc(r[AC.jarak]) + ' km' : ''}</div></td>
      <td>${esc(r[AC.topik])}<div class="mut">${esc(r[AC.ppt])}${r[AC.review] === 'Ya' ? ' · Review ' + esc(r[AC.soal]) : ''}</div>
        ${r[AC.riwayatEdit] ? `<div class="edit">✏️ ${esc(r[AC.riwayatEdit]).split('\n').join('<br>✏️ ')}</div>` : ''}</td>
      <td>${esc(r[AC.durasi])} mnt<div class="mut">${esc(r[AC.jamMulai])}–${esc(r[AC.jamSelesai])}</div></td>
      <td>${String(r[AC.bukti] || '').split('\n').filter(Boolean).map((u, k) => `<a href="${esc(u)}" target="_blank">foto ${k + 1}</a>`).join(' ')}
        ${r[AC.link] ? `<a href="${esc(r[AC.link])}" target="_blank">link</a>` : ''}</td>
      <td><div class="mut">${esc(r[AC.dasar])}</div><b>${rp(r[AC.nominalFinal])}</b></td>
      <td class="warn">${esc(r[AC.peringatan]).split(' | ').join('<br>')}</td>
      <td><form method="post" action="/admin/absen" class="row-form">
        <input type="hidden" name="row" value="${row}">
        <select name="status">${STATUS.map(s => `<option ${s === r[AC.status] ? 'selected' : ''}>${s}</option>`).join('')}</select>
        <input name="qc" placeholder="QC 0-12" value="${esc(r[AC.qc])}" size="5">
        <input name="tarifManual" placeholder="Tarif manual" value="${esc(r[AC.tarifManual])}" size="9">
        <input name="catatanHrd" placeholder="Catatan HRD" value="${esc(r[AC.catatanHrd])}">
        <button>Simpan</button></form></td></tr>`;
  }).join('') || '<tr><td colspan="9" class="mut">Belum ada absen. Coba isi dari web tentor.</td></tr>';

  const evHtml = evRows.map((r, i) => `<tr><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td>${esc(r[3])}</td><td>${esc(r[7])}</td>
    <td>${'★'.repeat(Number(r[8]) || 0)} ${esc(r[8])}</td><td>${esc(r[10])}</td>
    <td><form method="post" action="/admin/evaluasi" class="row-form"><input type="hidden" name="row" value="${i + 2}">
      <select name="valid">${['Ya', 'Tidak', 'Perlu cek'].map(v => `<option ${v === r[9] ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <button>Simpan</button></form></td></tr>`).join('') || '<tr><td colspan="7" class="mut">Belum ada evaluasi.</td></tr>';

  const uangKol = new Set(['Honor Mengajar', 'Honor Tugas', 'Honorarium', 'Bonus Pertemuan', 'Bonus Kualitas', 'Bonus Loyalitas',
    'Bonus Tentor Awards', 'Bonus Golden/Silver/Bronze', 'Total Bruto', 'Denda Periode', 'Potongan Denda', 'Sisa Denda', 'TOTAL DIBAYAR']);
  const tampilKol = ['Nama Tentor', 'Sesi Sah', 'Honor Mengajar', 'Honor Tugas', 'Total Sesi Semester s/d Periode Ini', 'Bonus Pertemuan',
    'Rata-rata Rating', 'Jumlah Rating Valid', 'Bonus Kualitas', 'Semester Aktif', 'Bonus Loyalitas', 'Status Disiplin', 'Potongan Denda',
    'TOTAL DIBAYAR', 'Absen Belum di-ACC', 'Keterangan'];
  const idx = tampilKol.map(k => rekHead.indexOf(k));
  const rekHtml = rekRows.filter(r => r[0] !== '').map(r => `<tr class="${r[0] === 'TOTAL' ? 'total' : ''}">${idx.map((j, k) =>
    `<td>${j < 0 ? '' : uangKol.has(tampilKol[k]) ? rp(r[j]) : esc(r[j])}</td>`).join('')}</tr>`).join('')
    || `<tr><td colspan="${tampilKol.length}" class="mut">Belum ada data disetujui di periode ini.</td></tr>`;

  const pelHtml = pelRows.filter(r => r[1]).map(r => `<tr><td>${tgl(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td>${esc(r[3])}</td><td>${rp(r[4])}</td><td>${esc(r[5])}</td></tr>`).join('')
    || '<tr><td colspan="6" class="mut">Belum ada pelanggaran.</td></tr>';

  const base = 'http://' + currentHost;
  return `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Panel HRD — Smoke Test PCV</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
  body{font-family:'Plus Jakarta Sans',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;-webkit-font-smoothing:antialiased;letter-spacing:-.1px;margin:0;background:#faf6f6;color:#1c0b0d;font-size:14px}
  header{background:linear-gradient(90deg,#8B0000,#c0262d);color:#fff;padding:18px 24px}
  header h1{margin:0;font-size:20px} header p{margin:4px 0 0;opacity:.85}
  main{padding:20px 24px;max-width:1500px;margin:auto}
  section{background:#fff;border:1px solid #f0dede;border-radius:16px;padding:18px 20px;margin-bottom:18px;box-shadow:0 6px 20px rgba(120,10,20,.05)}
  h2{font-size:16px;margin:0 0 12px} .mut{color:#8a7375;font-size:12px} .warn{color:#9a3412;font-size:12px;max-width:280px} .edit{margin-top:6px;font-size:11.5px;color:#1d4ed8;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:5px 7px}
  table{border-collapse:collapse;width:100%} th,td{text-align:left;padding:8px;border-bottom:1px solid #f3e6e6;vertical-align:top}
  th{font-size:12px;color:#8a7375;font-weight:600;background:#fdf8f8;position:sticky;top:0}
  .scroll{overflow:auto;max-height:560px}
  .row-form{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
  h1,h2{letter-spacing:-.3px} input,select,button{font:inherit;padding:6px 8px;border:1px solid #e7d4d4;border-radius:8px;background:#fff}
  button{background:#8B0000;color:#fff;border-color:#8B0000;cursor:pointer;font-weight:600} button.ghost{background:#fff;color:#8B0000}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px}
  .card{border:1px solid #f0dede;border-radius:12px;padding:12px} a{color:#8B0000;font-weight:600}
  .flash{background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;padding:10px 14px;border-radius:10px;margin-bottom:14px}
  tr.total td{font-weight:700;background:#fdf2f2} code{background:#f6eeee;padding:2px 6px;border-radius:6px}
</style></head><body>
<header><h1>🧪 Panel HRD — Smoke Test PCV (data lokal)</h1>
<p>Halaman ini meniru apa yang HRD lihat & ubah di Google Spreadsheet. Data tersimpan di <code style="color:#1c0b0d">smoke-test/data/data.json</code>.</p></header>
<main>
${pesan ? `<div class="flash">${esc(pesan)}</div>` : ''}
<section><h2>1. Buka website</h2><div class="grid">
  <div class="card"><b>Web tentor</b><br><a href="/" target="_blank">${base}/</a>
    <div class="mut">Login pakai salah satu email di bawah. Kode 6 digit langsung muncul di layar login (mode uji).</div></div>
  <div class="card"><b>Web evaluasi siswa (umum)</b><br><a href="/?p=evaluasi" target="_blank">${base}/?p=evaluasi</a>
    <div class="mut">Link evaluasi khusus per sesi muncul di web tentor setelah absen.</div></div>
  <div class="card"><b>Buka dari HP (WiFi yang sama)</b><br>${alamatLan().map(a => `<a href="http://${a}:${PORT}/" target="_blank">http://${a}:${PORT}/</a>`).join('<br>') || '<span class="mut">tidak terdeteksi</span>'}</div>
</div>
<h2 style="margin-top:16px" id="tentor">Akun tentor contoh</h2>
<table><tr><th>Nama</th><th>Email login</th><th>Mengajar sejak</th><th>Kode login terakhir</th></tr>
${tentor.map(t => `<tr><td>${esc(t.nama)}</td><td><code>${esc(t.emails[0] || '')}</code></td><td>${esc(t.mengajarSejak)}</td><td><b>${esc(kodeTerakhir[t.emails[0]] || '-')}</b></td></tr>`).join('')}
</table>
<form method="post" action="/admin/tentor" class="row-form" style="margin-top:10px">
  <b>Tambah tentor:</b><input name="nama" placeholder="Nama tentor" required><input name="email" placeholder="email@contoh.com" required>
  <input name="sejak" placeholder="Mengajar sejak, mis. Agustus 2024"><button>Tambah</button></form>
<h2 style="margin-top:16px">Sheet "Ganti Email" — kalau tentor mengajukan ganti email</h2>
<div class="mut" style="margin-bottom:8px">Absen hanya bisa pakai email terdaftar. Di spreadsheet asli: buka sheet <b>Ganti Email</b>, pilih nama, isi Email Baru → langsung diterapkan (sheet Tentor + PCV Staff Database). Email lama otomatis tidak bisa login lagi.</div>
<form method="post" action="/admin/gantiemail" class="row-form">
  <select name="nama">${tentor.map(t => `<option>${esc(t.nama)}</option>`).join('')}</select>
  <input name="email" placeholder="email baru" required><input name="alasan" placeholder="Alasan (opsional)"><button>Ganti email</button></form>
${geHtml}
</section>

<section id="absensi"><h2>2. Sheet "Absensi" — cek bukti, isi nilai QC, ACC</h2>
<div class="mut" style="margin-bottom:8px">Ubah Status / QC / Tarif manual lalu klik Simpan: nominal langsung dihitung ulang seperti di spreadsheet asli.</div>
<div class="scroll"><table><tr><th>ID / Tanggal</th><th>Tentor</th><th>Jenis / Lokasi</th><th>Topik / PPT</th><th>Durasi</th><th>Bukti</th><th>Nominal</th><th>Peringatan sistem</th><th>Tindakan HRD</th></tr>${absHtml}</table></div>
</section>

<section id="evaluasi"><h2>3. Sheet "Evaluasi Siswa"</h2>
<div class="scroll"><table><tr><th>ID</th><th>Sesi</th><th>Tentor</th><th>Siswa</th><th>Rating</th><th>Catatan sistem</th><th>Valid?</th></tr>${evHtml}</table></div>
</section>

<section id="pelanggaran"><h2>4. Sheet "Pelanggaran"</h2>
<form method="post" action="/admin/pelanggaran" class="row-form" style="margin-bottom:10px">
  <input type="date" name="tanggal" value="${fmtDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd')}">
  <select name="nama">${tentor.map(t => `<option>${esc(t.nama)}</option>`).join('')}</select>
  <select name="jenis">${pelRef.map(p => `<option>${esc(p[0])}</option>`).join('')}</select><button>Tambah pelanggaran</button></form>
<table><tr><th>Tanggal</th><th>Tentor</th><th>Jenis</th><th>Poin</th><th>Denda</th><th>Integritas?</th></tr>${pelHtml}</table>
</section>

<section id="rekap"><h2>5. Sheet "Rekap Gaji"</h2>
<form method="post" action="/admin/rekap" class="row-form" style="margin-bottom:10px"><b>Periode:</b>
  <select name="periode">${pg.periods.map(p => `<option ${p.nama === periodeAktif ? 'selected' : ''}>${esc(p.nama)}</option>`).join('')}</select>
  <button>Perbarui Rekap Gaji</button><span class="mut">${esc(rek.getRange('C2').getValue())}</span></form>
<div class="scroll"><table><tr>${tampilKol.map(k => `<th>${esc(k)}</th>`).join('')}</tr>${rekHtml}</table></div>
</section>

<section><h2>Alat uji</h2><div class="row-form">
  <form method="post" action="/admin/contoh"><button class="ghost">Isi contoh data (14 sesi + 16 rating untuk ${esc(TENTOR_DEMO[0][0])})</button></form>
  <form method="post" action="/admin/reset" onsubmit="return confirm('Hapus semua data uji dan mulai dari awal?')"><button>Reset semua data</button></form>
</div></section>
</main></body></html>`;
}

function alamatLan() {
  const out = [];
  Object.values(os.networkInterfaces()).forEach(list => (list || []).forEach(a => { if (a.family === 'IPv4' && !a.internal) out.push(a.address); }));
  return out;
}

// ============================================================ server HTTP
const SHIM = `<script>
window.google = { script: { run: (function make(s, f) {
  return new Proxy({}, { get(_, fn) {
    if (fn === 'withSuccessHandler') return (h) => make(h, f);
    if (fn === 'withFailureHandler') return (h) => make(s, h);
    return (...args) => {
      fetch('/api/' + fn, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(args) })
        .then(r => r.json()).then(j => { if (j.error) { f && f(new Error(j.error)); } else { s && s(j.result); } })
        .catch(e => f && f(e));
    };
  } });
})() } };
</script>`;
const PITA = `<div style="position:relative;z-index:200;background:#fff3cd;color:#664d03;font:600 12px system-ui,sans-serif;text-align:center;padding:6px 10px">
🧪 Mode smoke test (data lokal) · <a href="/?p=hrd" target="_blank" style="color:#8B0000">Panel HRD (web)</a> · <a href="/admin" target="_blank" style="color:#8B0000">Panel tiruan spreadsheet</a></div>`;

function kirim(res, code, type, body) { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(body); }
function bacaBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let n = 0;
    req.on('data', (c) => { n += c.length; if (n > 60 * 1024 * 1024) { reject(new Error('Upload terlalu besar')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}
const keJSON = (v) => JSON.stringify(v, function (k, x) { const raw = this[k]; return raw instanceof Date ? raw.toISOString() : x; });

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  currentHost = req.headers.host || ('localhost:' + PORT);
  try {
    // --- API yang dipanggil website (google.script.run)
    if (req.method === 'POST' && u.pathname.startsWith('/api/')) {
      const fn = u.pathname.slice(5);
      if (!/^api[A-Z]\w*$/.test(fn) || typeof ctx[fn] !== 'function') return kirim(res, 404, 'application/json', keJSON({ error: 'Fungsi tidak dikenal' }));
      const args = JSON.parse((await bacaBody(req)) || '[]');
      activeUser = '';
      let hasil;
      try { hasil = ctx[fn].apply(null, args); } catch (e) { return kirim(res, 200, 'application/json', keJSON({ error: e.message })); }
      if ((fn === 'apiKirimKode' || fn === 'apiAdminKirimKode') && hasil && hasil.ok) {
        const m = outbox.filter(x => x.to === String(args[0]).toLowerCase().trim()).pop();
        if (m) hasil.pesan += '\n\n🧪 Mode uji: kode kamu ' + m.kode + ' (di versi asli dikirim ke email).';
      }
      simpan();
      return kirim(res, 200, 'application/json', keJSON({ result: hasil }));
    }
    // --- file bukti
    if (req.method === 'GET' && u.pathname.startsWith('/bukti/')) {
      const f = path.join(BUKTI_DIR, path.basename(decodeURIComponent(u.pathname.slice(7))));
      if (!fs.existsSync(f)) return kirim(res, 404, 'text/plain', 'Tidak ada');
      return kirim(res, 200, f.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg', fs.readFileSync(f));
    }
    // --- Panel HRD
    if (u.pathname === '/admin' && req.method === 'GET') return kirim(res, 200, 'text/html; charset=utf-8', halamanAdmin(u.searchParams.get('pesan')));
    if (u.pathname.startsWith('/admin/') && req.method === 'POST') {
      const f = Object.fromEntries(new URLSearchParams(await bacaBody(req)));
      const AC = vm.runInContext('AC', ctx);
      let pesan = 'Tersimpan.', anchor = '';
      if (u.pathname === '/admin/absen') {
        const row = Number(f.row);
        editSel('Absensi', row, AC.qc + 1, nilaiForm(f.qc));
        editSel('Absensi', row, AC.tarifManual + 1, nilaiForm(f.tarifManual));
        editSel('Absensi', row, AC.catatanHrd + 1, String(f.catatanHrd || ''));
        editSel('Absensi', row, AC.status + 1, f.status);
        activeUser = OWNER; ctx.perbaruiRekap_(); activeUser = '';
        pesan = 'Baris ' + row + ' disimpan & rekap diperbarui.'; anchor = '#absensi';
      } else if (u.pathname === '/admin/evaluasi') {
        editSel('Evaluasi Siswa', Number(f.row), 10, f.valid);
        activeUser = OWNER; ctx.perbaruiRekap_(); activeUser = '';
        anchor = '#evaluasi';
      } else if (u.pathname === '/admin/pelanggaran') {
        const sh = main.getSheetByName('Pelanggaran');
        const r = sh.getLastRow() + 1;
        sh.set(r, 1, ctx.tanggalKeDate_(f.tanggal)); sh.set(r, 2, f.nama);
        editSel('Pelanggaran', r, 3, f.jenis);
        activeUser = OWNER; ctx.perbaruiRekap_(); activeUser = '';
        pesan = 'Pelanggaran ditambahkan (poin & denda terisi otomatis).'; anchor = '#pelanggaran';
      } else if (u.pathname === '/admin/rekap') {
        main.getSheetByName('Rekap Gaji').set(2, 2, f.periode);
        activeUser = OWNER; ctx.perbaruiRekap_(); activeUser = '';
        pesan = 'Rekap gaji diperbarui untuk ' + f.periode + '.'; anchor = '#rekap';
      } else if (u.pathname === '/admin/tentor') {
        const dbs = db.getSheetByName('Database Tentor PCV');
        const r = dbs.getLastRow() + 1;
        dbs.data[r - 1] = [String(r - 3), f.nama, '', f.sejak || 'Agustus 2026', '', '', String(f.email).toLowerCase().trim(), '', '', '', '', f.nama];
        activeUser = OWNER; ctx.sinkronTentor_(main); activeUser = '';
        pesan = 'Tentor ' + f.nama + ' ditambahkan. Sekarang bisa login pakai ' + f.email + '.';
      } else if (u.pathname === '/admin/gantiemail') {
        const ge = main.getSheetByName('Ganti Email');
        const r = ge.getLastRow() + 1;
        ge.set(r, 5, f.alasan || '');
        editSel('Ganti Email', r, 2, f.nama);
        editSel('Ganti Email', r, 4, f.email);
        pesan = 'Ganti email: ' + String(ge.cell(r, 6)); anchor = '#tentor';
      } else if (u.pathname === '/admin/contoh') {
        isiContohData(); pesan = 'Contoh data dibuat: 14 sesi disetujui + 16 rating untuk ' + TENTOR_DEMO[0][0] + '. Login pakai ' + TENTOR_DEMO[0][2] + ' untuk melihat berandanya.';
      } else if (u.pathname === '/admin/reset') {
        mulai(true); pesan = 'Semua data uji dihapus. Spreadsheet tiruan dibuat ulang.';
      }
      simpan();
      res.writeHead(303, { Location: '/admin?pesan=' + encodeURIComponent(pesan) + anchor }); return res.end();
    }
    // --- halaman website (doGet)
    if (req.method === 'GET' && (u.pathname === '/' || u.pathname === '/exec')) {
      const out = ctx.doGet({ parameter: Object.fromEntries(u.searchParams) });
      const meta = out.metas.map(([n, c]) => `<meta name="${esc(n)}" content="${esc(c)}">`).join('');
      let html = out.getContent().replace('<head>', '<head>' + meta + '<title>' + esc(out.title) + '</title>' + SHIM);
      html = html.replace(/<body>/, '<body>' + PITA);
      return kirim(res, 200, 'text/html; charset=utf-8', html);
    }
    if (u.pathname === '/favicon.ico') return kirim(res, 204, 'text/plain', '');
    kirim(res, 404, 'text/plain; charset=utf-8', 'Halaman tidak ditemukan');
  } catch (e) {
    console.error(e);
    kirim(res, 500, 'text/plain; charset=utf-8', 'Error: ' + e.message);
  }
});

mulai(false);
server.listen(PORT, () => {
  console.log('\n✅ Smoke test PCV berjalan');
  console.log('   Web tentor   : http://localhost:' + PORT + '/');
  console.log('   Web evaluasi : http://localhost:' + PORT + '/?p=evaluasi');
  console.log('   Panel HRD    : http://localhost:' + PORT + '/admin');
  alamatLan().forEach(a => console.log('   Dari HP (WiFi sama): http://' + a + ':' + PORT + '/'));
  console.log('\n   Akun tentor contoh: ' + TENTOR_DEMO.map(t => t[2]).join(', '));
  console.log('   Tekan Ctrl+C untuk berhenti.\n');
});
