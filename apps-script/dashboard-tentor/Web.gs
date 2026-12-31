/**
 * ============================================================================
 *  PCV CLASSROOM — DASHBOARD DATABASE TENTOR (File 2/2: login + API web)
 *  Peran (sheet "Akses"):
 *   HRD   = semua, termasuk menyetujui poin
 *   Input = catat reschedule, ubah kapasitas, cocokkan nama
 *   Lihat = hanya melihat
 * ============================================================================
 */
const TOKEN_HARI = 30;

function doGet() {
  const t = HtmlService.createTemplateFromFile('Index');
  t.boot = JSON.stringify({ alasan: ALASAN, pihak: PIHAK, tanpa: A_TANPA, lapor: [A_SAKIT, A_KELUARGA],
    status: { tercatat: R_TERCATAT, tunggu: R_TUNGGU, setuju: R_SETUJU, batal: R_BATAL } }).replace(/</g, '\\u003c');
  return t.evaluate().setTitle('Dashboard Tentor — PCV Classroom')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
}
function include(nama) { return nama === 'Style' ? HtmlService.createHtmlOutputFromFile('Style').getContent() : ''; }

// ---------------------------------------------------------------- login --
function hash_(t) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(t))); }
function cariAkses_(ss, email) { return bacaAkses_(ss).filter(function (a) { return a.email === email; })[0] || null; }

function apiKirimKode(email) {
  email = String(email || '').toLowerCase().trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, pesan: 'Format email belum benar.' };
  const a = cariAkses_(ss_(), email), c = CacheService.getScriptCache();
  if (!a) return { ok: false, pesan: 'Email ini belum punya akses. Minta HRD menambahkannya di sheet Akses.' };
  if (c.get('LS_' + email)) return { ok: false, pesan: 'Kode baru saja dikirim. Tunggu 1 menit sebelum kirim ulang.' };
  const n = Number(c.get('RL_' + email) || 0);
  if (n >= 5) return { ok: false, pesan: 'Terlalu banyak permintaan kode. Coba lagi 1 jam lagi.' };
  if (MailApp.getRemainingDailyQuota() < 1) return { ok: false, pesan: 'Kuota email harian habis. Coba lagi besok.' };
  const kode = String(Math.floor(100000 + Math.random() * 900000));
  MailApp.sendEmail({ to: email, name: 'PCV Classroom', subject: 'Kode masuk Dashboard Tentor: ' + kode,
    htmlBody: surat_('Halo ' + a.nama + ',', '<p>Kode masuk Dashboard Tentor:</p><p style="font-size:32px;font-weight:bold;letter-spacing:8px;margin:16px 0">' + kode +
      '</p><p style="color:#666">Berlaku 10 menit. Jangan bagikan kode ini ke siapa pun.</p>') });
  c.put('OTP_' + email, JSON.stringify({ c: kode, n: 0 }), 600); c.put('LS_' + email, '1', 60); c.put('RL_' + email, String(n + 1), 3600);
  return { ok: true, pesan: 'Kode 6 digit sudah dikirim ke ' + email + '. Cek inbox atau folder spam.' };
}

function apiMasuk(email, kode) {
  email = String(email || '').toLowerCase().trim(); kode = String(kode || '').replace(/\D/g, '');
  const c = CacheService.getScriptCache(), raw = c.get('OTP_' + email);
  if (!raw) return { ok: false, pesan: 'Kode sudah kedaluwarsa. Minta kode baru ya.' };
  const o = JSON.parse(raw);
  if (o.n >= 5) { c.remove('OTP_' + email); return { ok: false, pesan: 'Terlalu banyak percobaan. Minta kode baru.' }; }
  if (o.c !== kode) { o.n++; c.put('OTP_' + email, JSON.stringify(o), 600); return { ok: false, pesan: 'Kode salah. Sisa percobaan: ' + (5 - o.n) }; }
  c.remove('OTP_' + email);
  if (!cariAkses_(ss_(), email)) return { ok: false, pesan: 'Akses sudah dicabut.' };
  const p = PropertiesService.getScriptProperties(), semua = p.getProperties(), now = Date.now();
  Object.keys(semua).forEach(function (k) {
    if (k.indexOf('T_') !== 0) return;
    let x = 0; try { x = JSON.parse(semua[k]).x; } catch (e) { x = 0; }
    if (x < now) p.deleteProperty(k);
  });
  const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  p.setProperty('T_' + hash_(token), JSON.stringify({ e: email, x: now + TOKEN_HARI * HARI }));
  return { ok: true, token: token };
}
function apiKeluar(token) { PropertiesService.getScriptProperties().deleteProperty('T_' + hash_(token)); return { ok: true }; }

/** Peran dicek ulang ke sheet Akses di setiap panggilan, jadi akses yang dicabut langsung berlaku. */
function izin_(token, peran) {
  const raw = String(token || '').length >= 40 && PropertiesService.getScriptProperties().getProperty('T_' + hash_(token));
  if (!raw) throw new Error('SESI_HABIS');
  const o = JSON.parse(raw), ss = ss_(), a = o.x > Date.now() && cariAkses_(ss, o.e);
  if (!a) throw new Error('SESI_HABIS');
  if (peran && peran.indexOf(a.peran) < 0) throw new Error('Peran ' + a.peran + ' tidak punya izin untuk ini.');
  a.ss = ss;
  return a;
}
const BOLEH_INPUT = ['HRD', 'Input'];

// ---------------------------------------------------------------- data --
function apiData(token) {
  const u = izin_(token), ss = u.ss, now = Date.now(), cfg = bacaAtur_(ss), tentor = bacaTentor_();
  const alias = baris_(ss.getSheetByName(SH.ALIAS), 2).map(function (r) { return { tulis: String(r[0]), nama: String(r[1]).trim() }; });
  const rentang = rentang_(now), awal = rentang[5].dari, akhir = rentang[4].sampai, sem = rentang[3];
  const editBerkas = {};
  baris_(ss.getSheetByName(SH.BERKAS), 3).forEach(function (r) { editBerkas[String(r[0])] = bacaWaktu_(r[2]); });
  // job tanpa tanggal hanya dihitung bila file jadwalnya masih dipakai semester ini
  const jobs = bacaJob_(ss).filter(function (j) { return j.mulai ? j.mulai >= awal && j.mulai < akhir : (editBerkas[j.idSumber] || 0) >= sem.dari - 45 * HARI; });
  const peta = petakanJob_(jobs, buatPencocok_(tentor, alias));
  const kap = {};
  baris_(ss.getSheetByName(SH.KAP), 3).forEach(function (r) { if (r[1] !== '' && Number(r[1]) >= 0) kap[norm_(r[0])] = { n: Number(r[1]), c: String(r[2]) }; });
  const rs = bacaReschedule_(ss);
  let poin = {}, poinGagal = '';
  try { poin = bacaPoin_(now); } catch (e) { poinGagal = 'Poin tidak terbaca dari sistem absensi: ' + e.message; }
  const tunggu = {}, jmlRs = {};
  rs.forEach(function (r) {
    const k = norm_(r.tentor);
    if (r.status === R_TUNGGU) tunggu[k] = (tunggu[k] || 0) + r.usul;
    if (r.status !== R_BATAL && r.pihak === 'Tentor' && r.aju >= sem.dari && r.aju < sem.sampai) jmlRs[k] = (jmlRs[k] || 0) + 1;
  });
  const ringkas = function (j) {
    return [j.mulai, j.selesai, j.kelas, j.topik, j.jenis, j.lokasi, j.sumber === 'Privat' ? 'https://docs.google.com/spreadsheets/d/' + j.idSumber : '',
      [j.catatan, j.gabung ? 'Tercatat di 2 jadwal pada jam yang sama' : ''].filter(String).join('; '), j.bentrok ? 1 : 0];
  };
  let sinkron = {}; try { sinkron = JSON.parse(PropertiesService.getScriptProperties().getProperty('SINKRON') || '{}'); } catch (e) { sinkron = {}; }
  return JSON.stringify({ aku: { nama: u.nama, email: u.email, peran: u.peran }, now: now, rentang: rentang, kapDefault: Number(cfg[K.KAP]) || 3,
    batasJam: Number(cfg[K.JAM]) || 120, sinkron: sinkron, poinGagal: poinGagal, urlSheet: u.peran === 'HRD' ? ss.getUrl() : '',
    tentor: tentor.map(function (t) {
      const k = norm_(t.nama), p = poin[k] || { poin: 0, daftar: [] };
      return { nama: t.nama, tahun: t.tahun, sejak: t.sejak, univ: t.univ, email: t.email, offline: t.offline, cluster: t.cluster, bidang: t.bidang,
        kap: kap[k] ? kap[k].n : Number(cfg[K.KAP]) || 3, kapKhusus: !!kap[k], kapCat: kap[k] ? kap[k].c : '', jobs: (peta.per[t.nama] || []).map(ringkas),
        poin: p.poin, daftarPoin: p.daftar, tunggu: tunggu[k] || 0, tingkat: tingkat_(p.poin), nRs: jmlRs[k] || 0 };
    }),
    ragu: peta.ragu, otomatis: peta.otomatis,
    kosong: peta.kosong.filter(function (j) { return j.mulai > now; }).slice(0, 100).map(ringkas),
    rs: rs.sort(function (a, b) { return b.dicatat - a.dicatat; }).slice(0, 300).map(function (r) { r.klarifikasi = batasKlarifikasi_(r.dicatat); delete r.baris; return r; }) });
}

function apiSinkron(token) { izin_(token, BOLEH_INPUT); return sinkron_(false); }

// ---------------------------------------------------------------- ubah --
function kunci_(fn) {
  const l = LockService.getScriptLock();
  if (!l.tryLock(20000)) throw new Error('Sistem sedang sinkron. Coba lagi sebentar.');
  try { return fn(); } finally { l.releaseLock(); }
}
/** Ganti baris yang kuncinya sama, atau tambah baris baru. nilai null = hapus. */
function simpanBaris_(sh, samaKunci, nilai, n) {
  const v = baris_(sh, n);
  let i = -1; v.forEach(function (r, x) { if (i < 0 && samaKunci(r)) i = x; });
  if (nilai === null) { if (i >= 0) sh.deleteRow(i + 2); return; }
  sh.getRange(i >= 0 ? i + 2 : sh.getLastRow() + 1, 1, 1, n).setValues([nilai.map(amanSel_)]);
}
function pastikanTentor_(nama) {
  const t = bacaTentor_().filter(function (x) { return norm_(x.nama) === norm_(nama); })[0];
  if (!t) throw new Error('Tentor tidak ditemukan di PCV Staff Database.');
  return t;
}
function apiKapasitas(token, nama, nilai, catatan) {
  const u = izin_(token, BOLEH_INPUT), t = pastikanTentor_(nama), kosong = nilai === '' || nilai === null, n = Number(nilai);
  if (!kosong && !(n >= 0 && n <= 30)) return { ok: false, pesan: 'Kapasitas harus angka 0 sampai 30.' };
  return kunci_(function () {
    simpanBaris_(u.ss.getSheetByName(SH.KAP), function (r) { return norm_(r[0]) === norm_(t.nama); },
      kosong ? null : [t.nama, n, String(catatan || '').slice(0, 200), u.email, teksWaktu_(Date.now())], 5);
    return { ok: true };
  });
}
function apiAlias(token, tulis, nama) {
  const u = izin_(token, BOLEH_INPUT), k = kunciNama_(tulis);
  if (!k) return { ok: false, pesan: 'Nama kosong.' };
  const isi = nama === '' ? null : [String(tulis).slice(0, 120), nama === '-' ? '-' : pastikanTentor_(nama).nama, u.email, teksWaktu_(Date.now())];
  return kunci_(function () {
    simpanBaris_(u.ss.getSheetByName(SH.ALIAS), function (r) { return kunciNama_(r[0]) === k; }, isi, 4);
    return { ok: true };
  });
}

function rapikanRs_(d) {
  d = d || {};
  const s = function (v, n) { return String(v === undefined || v === null ? '' : v).trim().slice(0, n || 200); };
  return { tentor: s(d.tentor), kelas: s(d.kelas), topik: s(d.topik), jadwal: bacaWaktu_(s(d.jadwal, 16)), aju: bacaWaktu_(s(d.aju, 16)), pihak: s(d.pihak),
    alasan: s(d.alasan), jelas: s(d.jelas, 1000), bukti: s(d.bukti, 500), lapor: d.lapor === true, baru: bacaWaktu_(s(d.baru, 16)), pengganti: s(d.pengganti) };
}
/** Pratinjau poin untuk formulir. Aturannya sama persis dengan saat disimpan. */
function apiNilai(token, d) { const u = izin_(token, BOLEH_INPUT); return nilaiReschedule_(rapikanRs_(d), bacaAtur_(u.ss)); }
function apiReschedule(token, d) {
  const u = izin_(token, BOLEH_INPUT), o = rapikanRs_(d), cfg = bacaAtur_(u.ss), now = Date.now();
  const t = pastikanTentor_(o.tentor);
  if (!o.kelas) return { ok: false, pesan: 'Kelas belum diisi.' };
  if (PIHAK.indexOf(o.pihak) < 0) return { ok: false, pesan: 'Pilih siapa yang meminta reschedule.' };
  if (o.pihak === 'Tentor' && ALASAN.indexOf(o.alasan) < 0) return { ok: false, pesan: 'Pilih alasannya.' };
  if (o.pihak !== 'Tentor') { o.alasan = '-'; o.lapor = false; }
  if (o.bukti && !/^https?:\/\//i.test(o.bukti)) return { ok: false, pesan: 'Link bukti harus diawali https://' };
  if (o.aju > now + 10 * 60000) return { ok: false, pesan: 'Waktu pengajuan tidak boleh di masa depan.' };
  const n = nilaiReschedule_(o, cfg);
  if (n.salah) return { ok: false, pesan: n.salah };
  const id = kunci_(function () {
    const sh = u.ss.getSheetByName(SH.RS), lama = bacaReschedule_(u.ss);
    if (lama.some(function (r) { return r.status !== R_BATAL && norm_(r.tentor) === norm_(t.nama) && r.jadwal === o.jadwal && r.kelas === o.kelas; })) return '';
    const baru = 'RS-' + String(lama.reduce(function (m, r) { return Math.max(m, Number(r.id.replace(/\D/g, '')) || 0); }, 0) + 1).padStart(4, '0');
    sh.getRange(sh.getLastRow() + 1, 1, 1, COL.RS.length).setNumberFormat('@').setValues([[baru, teksWaktu_(now), u.email, t.nama, o.kelas, o.topik,
      teksWaktu_(o.jadwal), teksWaktu_(o.aju), n.selisih, o.pihak, o.alasan, o.jelas, o.bukti, o.lapor ? YA : TIDAK, teksWaktu_(o.baru), o.pengganti,
      n.poin, n.dasar, n.status, '', '', '', ''].map(amanSel_)]);
    return baru;
  });
  if (!id) return { ok: false, pesan: 'Reschedule untuk sesi ini sudah pernah dicatat.' };
  let email = '';
  if (n.status === R_TUNGGU) {
    if (cfg[K.E_HRD] === YA) kirim_(bacaAkses_(u.ss).filter(function (a) { return a.peran === 'HRD'; }).map(function (a) { return a.email; }).join(','),
      'Perlu persetujuan: reschedule ' + t.nama + ' (' + n.poin + ' poin)', 'Halo HRD,', rincian_(id, t.nama, o, n) + '<p>Buka Dashboard Tentor, tab Reschedule, untuk memutuskan.</p>');
    if (cfg[K.E_TENTOR] === YA && n.poin > 0) email = !t.email ? 'Email tentor kosong di Staff Database, jadi pemberitahuan belum terkirim.' :
      kirim_(t.email, 'Pemberitahuan reschedule: usulan ' + n.poin + ' poin', 'Halo ' + t.nama + ',', '<p>Reschedule kamu sudah dicatat dengan <b>usulan ' + n.poin +
        ' poin pelanggaran</b>. Poin ini belum berlaku sampai diputuskan HRD.</p>' + rincian_(id, t.nama, o, n) + '<p>Kalau ada yang perlu diklarifikasi atau ada bukti tambahan, hubungi HRD paling lambat <b>' +
        waktuManusia_(batasKlarifikasi_(now)).replace(/ \d\d\.\d\d$/, '') + '</b> (3 hari kerja).</p>');
  }
  return { ok: true, id: id, poin: n.poin, status: n.status, email: email };
}

/** Input boleh membatalkan catatan yang belum diputuskan (salah input). */
function apiBatalRs(token, id) {
  const u = izin_(token, BOLEH_INPUT);
  return kunci_(function () {
    const r = bacaReschedule_(u.ss).filter(function (x) { return x.id === id; })[0];
    if (!r) return { ok: false, pesan: 'Data tidak ditemukan.' };
    if (r.status !== R_TUNGGU && r.status !== R_TERCATAT) return { ok: false, pesan: 'Sudah diputuskan HRD, tidak bisa dibatalkan dari sini.' };
    tulisPutusan_(u, r, R_BATAL, 0, 'Dibatalkan (salah input)');
    return { ok: true };
  });
}
function tulisPutusan_(u, r, status, poin, catatan) {
  u.ss.getSheetByName(SH.RS).getRange(r.baris, 19, 1, 5).setNumberFormat('@').setValues([[status, poin, amanSel_(catatan), u.email, teksWaktu_(Date.now())]]);
}

/** Khusus HRD: setujui (poin masuk sheet Pelanggaran sistem absensi) atau tolak. */
function apiPutuskan(token, id, setuju, poin, catatan) {
  const u = izin_(token, ['HRD']), cfg = bacaAtur_(u.ss);
  poin = Number(poin); catatan = String(catatan || '').trim().slice(0, 500);
  if (setuju && !(poin >= 0 && poin <= 12 && Math.floor(poin) === poin)) return { ok: false, pesan: 'Poin harus bilangan bulat 0 sampai 12.' };
  const h = kunci_(function () {
    const r = bacaReschedule_(u.ss).filter(function (x) { return x.id === id; })[0];
    if (!r) return { ok: false, pesan: 'Data tidak ditemukan.' };
    if (r.status !== R_TUNGGU) return { ok: false, pesan: 'Sudah diputuskan sebelumnya. Muat ulang dulu.' };
    if (setuju && poin > 0) kirimPelanggaran_(r, poin, catatan);
    tulisPutusan_(u, r, setuju ? R_SETUJU : R_BATAL, setuju ? poin : 0, catatan);
    return { ok: true, r: r };
  });
  if (!h.ok) return h;
  let email = '', total = 0;
  if (setuju && poin > 0) {
    const t = bacaTentor_().filter(function (x) { return norm_(x.nama) === norm_(h.r.tentor); })[0];
    SpreadsheetApp.flush();
    total = (bacaPoin_(Date.now())[norm_(h.r.tentor)] || { poin: poin }).poin;
    if (cfg[K.E_TENTOR] === YA) email = !t || !t.email ? 'Email tentor kosong di Staff Database, jadi peringatan belum terkirim.' :
      kirim_(t.email, 'Peringatan: ' + poin + ' poin pelanggaran (total ' + total + ')', 'Halo ' + t.nama + ',', '<p>HRD sudah memutuskan <b>' + poin +
        ' poin pelanggaran</b> untuk reschedule berikut.</p>' + rincian_(h.r.id, t.nama, h.r, { dasar: h.r.dasar, selisih: h.r.selisih }) +
        (catatan ? '<p>Catatan HRD: ' + html_(catatan) + '</p>' : '') + '<p>Total poin semester ini: <b>' + total + '</b> (' + tingkat_(total).label + ').</p>');
  }
  return { ok: true, total: total, tingkat: tingkat_(total).label, email: email };
}

/** Tambah 1 baris di sheet Pelanggaran. ID di kolom Keterangan mencegah baris dobel. */
function kirimPelanggaran_(r, poin, catatan) {
  const ab = bukaSumber_(P_ABSENSI), sh = ab.getSheetByName('Pelanggaran'), tag = '[' + r.id + ']';
  if (baris_(sh, 7).some(function (x) { return String(x[6]).indexOf(tag) >= 0; })) return;
  // nama harus persis sama dengan sheet Tentor sistem absensi (kolom B memakai dropdown ketat)
  const nama = baris_(ab.getSheetByName('Tentor'), 1).map(function (x) { return String(x[0]); }).filter(function (x) { return norm_(x) === norm_(r.tentor); })[0];
  if (!nama) throw new Error('"' + r.tentor + '" belum ada di sheet Tentor sistem absensi. Tunggu sinkronnya atau cek ejaan, lalu coba lagi.');
  const b = sh.getLastRow() + 1;
  if (b > sh.getMaxRows()) sh.insertRowAfter(sh.getMaxRows());
  const g = bagian_(r.aju);
  sh.getRange(b, 1, 1, 7).setValues([[new Date(msWib_(g.y, g.m, g.d, 12)), nama, pilihJenis_(sh, r.alasan === A_TANPA), poin, 0, TIDAK,
    tag + ' ' + r.kelas + (r.topik ? ' (' + r.topik + ')' : '') + ', jadwal asli ' + waktuManusia_(r.jadwal) + ', diajukan ' + waktuManusia_(r.aju) + '. ' + r.dasar + '.' + (catatan ? ' HRD: ' + catatan : '')]]);
  SpreadsheetApp.flush();
}
/** Pakai teks jenis dari dropdown sistem absensi kalau aturan barunya sudah ada di sana. */
function pilihJenis_(sh, tanpa) {
  let daftar = [];
  try { daftar = sh.getRange('C2').getDataValidation().getCriteriaValues()[0] || []; } catch (e) { daftar = []; }
  if (!Array.isArray(daftar)) daftar = [];   // dropdown bisa berupa rentang sel
  const x = daftar.filter(function (s) {
    s = String(s); return /reschedule/i.test(s) && !/24 jam tanpa/i.test(s) && /tanpa alasan/i.test(s) === tanpa && (tanpa || /h-5|5\s*x\s*24|batas|dengan alasan/i.test(s));
  });
  return x.length === 1 ? String(x[0]) : tanpa ? JENIS_TANPA : JENIS_TELAT;
}

// ---------------------------------------------------------------- email --
function html_(s) { return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function surat_(sapa, isi) {
  return '<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #eee;border-top:4px solid #8B0000;border-radius:12px"><p>' + html_(sapa) + '</p>' + isi + '<p style="color:#666">PCV Classroom</p></div>';
}
function rincian_(id, nama, o, n) {
  const b = [['ID', id], ['Tentor', nama], ['Kelas', o.kelas + (o.topik ? ' — ' + o.topik : '')], ['Jadwal asli', waktuManusia_(o.jadwal)], ['Diajukan', waktuManusia_(o.aju) + ' (' + n.selisih + ' jam sebelumnya)'],
    ['Alasan', o.alasan + (o.jelas ? ': ' + o.jelas : '')], ['Dasar', n.dasar]];
  return '<table style="font-size:14px;border-collapse:collapse">' + b.map(function (x) { return '<tr><td style="padding:4px 14px 4px 0;color:#666;vertical-align:top">' + x[0] + '</td><td style="padding:4px 0">' + html_(x[1]) + '</td></tr>'; }).join('') + '</table>';
}
/** Email gagal tidak boleh menggagalkan pencatatan; pesannya dikembalikan ke layar. */
function kirim_(ke, subjek, sapa, isi) {
  if (!ke) return 'Tidak ada alamat email tujuan.';
  try { MailApp.sendEmail({ to: ke, name: 'PCV Classroom', subject: subjek, htmlBody: surat_(sapa, isi) }); return ''; }
  catch (e) { return 'Email gagal dikirim: ' + e.message; }
}
