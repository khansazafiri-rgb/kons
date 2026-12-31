// Tiruan layanan Google di memori, untuk menjalankan Code.gs + Web.gs di Node.
const vm = require('vm'), fs = require('fs'), path = require('path'), crypto = require('crypto');
module.exports = function (opsi) {
  const D = 864e5, dunia = { ss: {}, surat: [], trig: [], now: opsi.now, kal: opsi.kal || [], file: opsi.file || [] };
  class Rng {
    constructor(sh, r, c, n, m) { Object.assign(this, { sh, r, c, n: n || 1, m: m || 1 }); }
    _g() { const o = []; for (let i = 0; i < this.n; i++) { const b = this.sh.v[this.r - 1 + i] || [], x = []; for (let j = 0; j < this.m; j++) { const y = b[this.c - 1 + j]; x.push(y === undefined ? '' : y); } o.push(x); } return o; }
    getValues() { return this._g(); } getValue() { return this._g()[0][0]; } getDisplayValues() { return this._g().map(r => r.map(String)); }
    setValues(v) {
      if (v.length !== this.n || v.some(x => x.length !== this.m)) throw new Error('Ukuran data tidak cocok: ' + v.length + 'x' + v[0].length + ' vs ' + this.n + 'x' + this.m);
      if (this.sh.cek) v.forEach(this.sh.cek);
      v.forEach((r, i) => { const b = this.sh.v[this.r - 1 + i] = this.sh.v[this.r - 1 + i] || []; r.forEach((x, j) => { if (typeof x === 'string' && /^=/.test(x)) throw new Error('rumus tertulis: ' + x); b[this.c - 1 + j] = typeof x === 'string' && x[0] === "'" ? x.slice(1) : x; }); }); return this;
    }
    clearContent() { for (let i = 0; i < this.n; i++) for (let j = 0; j < this.m; j++) if (this.sh.v[this.r - 1 + i]) this.sh.v[this.r - 1 + i][this.c - 1 + j] = ''; return this; }
    setDataValidation() { return this; } getDataValidation() { return this.sh.jenis ? { getCriteriaValues: () => [this.sh.jenis, true] } : null; }
  }
  ['setNumberFormat', 'setFontWeight', 'setBackground', 'setFontColor'].forEach(k => Rng.prototype[k] = function () { return this; });
  class Sh {
    constructor(n, v) { this.n = n; this.v = v || []; }
    getName() { return this.n; } getMaxRows() { return Math.max(1000, this.v.length); }
    getLastRow() { for (let i = this.v.length; i > 0; i--) if ((this.v[i - 1] || []).some(x => x !== '' && x !== undefined)) return i; return 0; }
    getLastColumn() { return Math.max(0, ...this.v.map(r => (r || []).length)); }
    getRange(a, b, c, d) { return typeof a === 'string' ? new Rng(this, 2, 1) : new Rng(this, a, b, c, d); }
    getDataRange() { return new Rng(this, 1, 1, this.getLastRow(), this.getLastColumn()); }
    deleteRow(i) { this.v.splice(i - 1, 1); } insertRowAfter() {} insertRowsAfter() {} setFrozenRows() { return this; } setColumnWidth() { return this; }
  }
  class SS {
    constructor(id, s) { this.id = id; this.s = Object.entries(s || {}).map(([n, v]) => new Sh(n, v)); dunia.ss[id] = this; }
    getId() { return this.id; } getUrl() { return 'https://docs.google.com/spreadsheets/d/' + this.id; } getSheets() { return this.s; } getSheetByName(n) { return this.s.find(x => x.n === n) || null; }
    insertSheet(n) { const x = new Sh(n); this.s.push(x); return x; } deleteSheet(x) { this.s = this.s.filter(y => y !== x); } setSpreadsheetTimeZone() {}
  }
  Object.entries(opsi.buku).forEach(([id, s]) => new SS(id, s)); new SS('DASH', { Sheet1: [] });
  dunia.isiAkses = () => dunia.ss.DASH.getSheetByName('Akses').v.push(['hrd@x.id', 'HRD', 'HRD', 'Ya'], ['ops@x.id', 'Manager', 'Input', 'Ya']);
  const dv = { requireValueInList() { return this; }, setAllowInvalid() { return this; }, build() { return {}; } };
  const prop = { ID_STAFF: 'STAFF', ID_ABSENSI: 'ABSENSI' }, cache = {};
  const g = {
    console, JSON, Math, Object, String, Number, Array, RegExp, Error,
    Date: class extends Date { constructor(...a) { a.length ? super(...a) : super(dunia.now); } static now() { return dunia.now; } },
    SpreadsheetApp: { openById: id => { if (!dunia.ss[id]) throw new Error('tidak ada ' + id); return dunia.ss[id]; }, getActiveSpreadsheet: () => dunia.ss.DASH, newDataValidation: () => dv, flush() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => k in prop ? prop[k] : null, setProperty: (k, v) => { prop[k] = v; }, deleteProperty: k => { delete prop[k]; }, getProperties: () => ({ ...prop }) }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'pemilik@x.id' }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => !dunia.terkunci && (dunia.terkunci = true), releaseLock: () => { dunia.terkunci = false; } }) },
    MailApp: { getRemainingDailyQuota: () => 90, sendEmail: m => { if (dunia.emailMati) throw new Error('kuota'); dunia.surat.push(m); } },
    Utilities: { DigestAlgorithm: {}, computeDigest: (a, t) => crypto.createHash('sha256').update(t).digest(), base64EncodeWebSafe: b => b.toString('base64url'), getUuid: () => crypto.randomUUID() },
    ScriptApp: { getProjectTriggers: () => dunia.trig, deleteTrigger: t => { dunia.trig = dunia.trig.filter(x => x !== t); }, newTrigger: f => ({ timeBased() { return this; }, everyMinutes() { return this; }, create() { dunia.trig.push({ getHandlerFunction: () => f }); } }) },
    CalendarApp: { getAllCalendars: () => dunia.kal.map(k => ({ getId: () => k.id, getName: () => k.nama })), getCalendarById: id => { const k = dunia.kal.find(x => x.id === id); return k && { getEvents: (a, b) => k.acara.filter(e => e.mulai >= a && e.mulai < b).map(e => ({ isAllDayEvent: () => !!e.penuh, getTitle: () => e.judul, getLocation: () => '', getStartTime: () => new Date(e.mulai), getEndTime: () => new Date(e.mulai + 72e5), getGuestList: () => e.tamu.map(m => ({ getEmail: () => m, getGuestStatus: () => 'INVITED' })) })) }; } },
    DriveApp: { searchFiles: () => { let i = 0; const f = dunia.file.filter(x => !x.hapus); return { hasNext: () => i < f.length, next: () => { const x = f[i++]; return { getId: () => x.id, getName: () => x.nama, getLastUpdated: () => new Date(x.edit), getDateCreated: () => new Date(x.dibuat) }; } }; } },
  };
  vm.createContext(g);
  const akar = path.join(__dirname, '..');
  vm.runInContext(fs.readFileSync(akar + '/Code.gs', 'utf8') + '\n' + fs.readFileSync(akar + '/Web.gs', 'utf8') +
    '\nthis.__k = { K, R_TUNGGU, R_TERCATAT, R_SETUJU, R_BATAL, A_TANPA, A_SAKIT, A_KAMPUS, ALASAN, PIHAK, A_KELUARGA, JENIS_TANPA, JENIS_TELAT };', g);
  return { g, dunia, k: g.__k };
};
