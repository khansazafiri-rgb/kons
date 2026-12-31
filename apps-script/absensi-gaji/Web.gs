/**
 * ============================================================================
 *  PCV CLASSROOM — WEBSITE (File 2/2)
 *  - Web tentor  : URL utama          -> login kode email, absen, riwayat & gaji
 *  - Web evaluasi: URL + ?p=evaluasi  -> siswa memberi rating & masukan
 *      ?p=evaluasi&s=KODESESI  (link khusus 1 sesi, muncul setelah tentor absen)
 *      ?p=evaluasi&t=KODETENTOR (link khusus 1 tentor, lihat sheet Tentor)
 *  - Panel HRD   : URL + ?p=hrd       -> khusus pemilik & Editor spreadsheet: ACC absen, bukti, rekap, evaluasi
 * ============================================================================
 */

const TOKEN_HARI = 30;        // lama login tersimpan di HP tentor
const MAKS_FILE_MB = 8;        // batas ukuran 1 file bukti setelah dikompres

// ------------------------------------------------------------- halaman --
function doGet(e) {
  const p = (e && e.parameter) || {};
  const ss = ssAktif_();
  const tampil = bacaTampilan_(ss);
  let t, judul;
  if (p.p === 'hrd') {
    t = HtmlService.createTemplateFromFile('Hrd');
    t.boot = jsonAman_({ tampilan: tampilanPublik_(tampil) });
    judul = 'Panel HRD — ' + tampil['Nama Brand'];
  } else if (p.p === 'evaluasi') {
    t = HtmlService.createTemplateFromFile('Evaluasi');
    t.boot = jsonAman_(bootEvaluasi_(ss, p, tampil));
    judul = 'Evaluasi Kelas — ' + tampil['Nama Brand'];
  } else {
    t = HtmlService.createTemplateFromFile('Index');
    t.boot = jsonAman_(bootTentor_(ss, tampil));
    judul = tampil['Judul Web Tentor'] + ' — ' + tampil['Nama Brand'];
  }
  const out = t.evaluate()
    .setTitle(judul)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  const logo = urlGambar_(tampil['URL Logo']);
  if (logo && /\.(png|ico)(\?|$)/i.test(logo)) {
    try { out.setFaviconUrl(logo); } catch (err) { /* abaikan */ }
  }
  return out;
}

/** Dipanggil dari template: <?!= include('Style') ?> */
function include(nama) {
  if (['Style'].indexOf(nama) < 0) return '';
  return HtmlService.createHtmlOutputFromFile(nama).getContent();
}

function jsonAman_(o) {
  return JSON.stringify(o).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/\u2028|\u2029/g, '');
}

function warnaAman_(v, cadangan) {
  return /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(String(v || '').trim()) ? String(v).trim() : cadangan;
}

/** Link Google Drive -> link gambar langsung. */
function urlGambar_(u) {
  u = String(u || '').trim();
  if (!u) return '';
  const m = u.match(/\/d\/([\w-]{20,})/) || u.match(/[?&]id=([\w-]{20,})/);
  if (m && /drive\.google|docs\.google/.test(u)) return 'https://lh3.googleusercontent.com/d/' + m[1];
  return /^https:\/\//.test(u) ? u : '';
}

function tampilanPublik_(t) {
  return {
    brand: t['Nama Brand'],
    logo: urlGambar_(t['URL Logo']),
    warnaUtama: warnaAman_(t['Warna Utama'], '#8B0000'),
    warnaAksen: warnaAman_(t['Warna Aksen'], '#FFB547'),
    temaDefault: ['Gelap', 'Terang'].indexOf(String(t['Tema Default'] || '').trim()) >= 0 ? String(t['Tema Default']).trim() : 'Ikuti Perangkat',
    judulTentor: t['Judul Web Tentor'],
    sapaan: t['Sapaan Tentor'],
    pengumumanTentor: t['Pengumuman Tentor'],
    tampilNominal: t['Tampilkan Nominal ke Tentor'] !== TIDAK,
    pesanSukses: t['Pesan Sukses Absen'],
    waHrd: String(t['No. WA HRD (format 628...)'] || '').replace(/[^0-9]/g, ''),
    judulEval: t['Judul Web Evaluasi'],
    subjudulEval: t['Subjudul Web Evaluasi'],
    pengumumanSiswa: t['Pengumuman Siswa'],
    terimaKasih: t['Pesan Terima Kasih Siswa'],
  };
}

function urlWeb_() {
  try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; }
}

function bootTentor_(ss, tampil) {
  return {
    tampilan: tampilanPublik_(tampil),
    jenisKelas: bacaJenis_(ss).filter(function (j) { return j.aktif; })
      .map(function (j) { return { nama: j.nama, aturan: j.aturan, ket: j.ket }; }),
    lokasi: LOKASI, ppt: PPT, soal: SOAL,
    konst: { L_SISWA: L_SISWA, L_ONLINE: L_ONLINE, P_BARU: P_BARU, P_LAMA: P_LAMA, P_STD: P_STD,
      KLAIM_SESI: KLAIM_SESI, KLAIM_TUGAS: KLAIM_TUGAS, YA: YA, TIDAK: TIDAK, F_PASANG: F_PASANG, F_SENDIRI: F_SENDIRI },
    urlWeb: urlWeb_(),
    hariIni: keyTanggal_(new Date(), ss.getSpreadsheetTimeZone()),
    batasHari: Number(bacaPengaturan_(ss).cfg[K.MUNDUR]) || 10,
  };
}

function bootEvaluasi_(ss, p, tampil) {
  const tz = ss.getSpreadsheetTimeZone();
  const boot = {
    tampilan: tampilanPublik_(tampil),
    pertanyaan: bacaPertanyaan_(ss),
    kelasOpsi: String(tampil['Pilihan "Dari Kelas Apa?"'] || '').split(';').map(function (x) { return x.trim(); }).filter(String),
    hariIni: keyTanggal_(new Date(), tz),
    sesi: null, tentorTetap: '', tentorList: [],
  };
  if (p.s) {
    const info = cariSesiDariKode_(ss, String(p.s));
    if (info) boot.sesi = info;
  }
  if (!boot.sesi) {
    const tentor = bacaTentor_(ss).filter(function (t) { return t.aktif; });
    if (p.t) {
      const t = tentor.filter(function (x) { return x.kodeEval && x.kodeEval === String(p.t).trim(); })[0];
      if (t) boot.tentorTetap = t.nama;
    }
    boot.tentorList = tentor.map(function (t) { return t.nama; }).sort();
  }
  return boot;
}

function cariSesiDariKode_(ss, kode) {
  if (!/^[a-z0-9]{6,12}$/.test(kode)) return null;
  const sh = ss.getSheetByName(SH.ABSENSI);
  const tz = ss.getSpreadsheetTimeZone();
  const rows = bacaAbsensi_(sh);
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i];
    if (String(r[AC.kodeEval]) === kode && r[AC.status] !== S_TOLAK) {
      return { kode: kode, id: String(r[AC.id]), tentor: String(r[AC.nama]), jenis: String(r[AC.jenisKelas]), kelas: String(r[AC.kelas]),
        topik: String(r[AC.topik]), tanggal: keyTanggal_(r[AC.tanggal], tz) };
    }
  }
  return null;
}

// ---------------------------------------------------------------- login --
function cariTentorByEmail_(ss, email) {
  email = String(email || '').toLowerCase().trim();
  return bacaTentor_(ss).filter(function (t) { return t.emails.indexOf(email) >= 0; })[0] || null;
}

function hashToken_(t) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(t)));
}

function cekToken_(token) {
  if (!token || String(token).length < 40) throw new Error('SESI_HABIS');
  const props = PropertiesService.getScriptProperties();
  const key = 'T_' + hashToken_(token);
  const raw = props.getProperty(key);
  if (!raw) throw new Error('SESI_HABIS');
  const o = JSON.parse(raw);
  if (o.x < Date.now()) { props.deleteProperty(key); throw new Error('SESI_HABIS'); }
  const ss = ssAktif_();
  const tentor = cariTentorByEmail_(ss, o.e);
  if (!tentor || !tentor.aktif) throw new Error('SESI_HABIS');
  return { ss: ss, email: o.e, tentor: tentor };
}

function bersihkanTokenKadaluarsa_() {
  const props = PropertiesService.getScriptProperties();
  const all = props.getProperties();
  const now = Date.now();
  Object.keys(all).forEach(function (k) {
    if (k.indexOf('T_') !== 0 && k.indexOf('A_') !== 0) return;
    try { if (JSON.parse(all[k]).x < now) props.deleteProperty(k); } catch (e) { props.deleteProperty(k); }
  });
}

function apiKirimKode(email) {
  email = String(email || '').toLowerCase().trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, pesan: 'Format email belum benar.' };
  const ss = ssAktif_();
  const t = cariTentorByEmail_(ss, email);
  if (!t) {
    if (daftarAdmin_(ss).indexOf(email) >= 0) {
      return { ok: false, panelHrd: urlWeb_() + '?p=hrd',
        pesan: 'Ini email admin, bukan email tentor. Untuk ACC absen & rekap gaji, buka Panel HRD.' };
    }
    return { ok: false, pesan: 'Email ini belum terdaftar. Absen hanya bisa pakai email yang terdaftar di HRD. Kalau ingin ganti email, ajukan ke HRD ya.' };
  }
  if (!t.aktif) return { ok: false, pesan: 'Akun tentor ini sedang tidak aktif. Hubungi HRD ya.' };
  return kirimKode_(ss, email, t.nama, '', 'web absensi tentor');
}

/** Kirim kode 6 digit ke email. pfx membedakan login tentor ('') dan Panel HRD ('A'). */
function kirimKode_(ss, email, nama, pfx, untuk) {
  const cache = CacheService.getScriptCache();
  if (cache.get(pfx + 'LS_' + email)) return { ok: false, pesan: 'Kode baru saja dikirim. Tunggu 1 menit sebelum kirim ulang.' };
  const n = Number(cache.get(pfx + 'RL_' + email) || 0);
  if (n >= 5) return { ok: false, pesan: 'Terlalu banyak permintaan kode. Coba lagi 1 jam lagi.' };
  if (MailApp.getRemainingDailyQuota() < 1) return { ok: false, pesan: 'Kuota email harian habis. Coba lagi besok / hubungi HRD.' };

  const kode = String(Math.floor(100000 + Math.random() * 900000));
  cache.put(pfx + 'OTP_' + email, JSON.stringify({ c: kode, n: 0 }), 600);
  cache.put(pfx + 'LS_' + email, '1', 60);
  cache.put(pfx + 'RL_' + email, String(n + 1), 3600);
  const brand = bacaTampilan_(ss)['Nama Brand'];
  MailApp.sendEmail({
    to: email,
    subject: 'Kode masuk ' + brand + ': ' + kode,
    name: brand,
    htmlBody: '<div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;padding:24px;border:1px solid #eee;border-radius:16px">' +
      '<p>Halo ' + namaDepan_(nama) + ',</p><p>Kode masuk ' + untuk + ' kamu:</p>' +
      '<p style="font-size:32px;font-weight:bold;letter-spacing:8px;margin:16px 0">' + kode + '</p>' +
      '<p style="color:#666">Berlaku 10 menit. Jangan bagikan kode ini ke siapa pun.</p></div>',
  });
  return { ok: true, pesan: 'Kode 6 digit sudah dikirim ke ' + email + '. Cek inbox / folder spam.' };
}

/** Periksa kode. Mengembalikan pesan error, atau '' bila benar. */
function cekKode_(pfx, email, kode) {
  const cache = CacheService.getScriptCache();
  const raw = cache.get(pfx + 'OTP_' + email);
  if (!raw) return 'Kode sudah kedaluwarsa. Minta kode baru ya.';
  const o = JSON.parse(raw);
  if (o.n >= 5) { cache.remove(pfx + 'OTP_' + email); return 'Terlalu banyak percobaan. Minta kode baru.'; }
  if (o.c !== kode) {
    o.n++;
    cache.put(pfx + 'OTP_' + email, JSON.stringify(o), 600);
    return 'Kode salah. Sisa percobaan: ' + (5 - o.n);
  }
  cache.remove(pfx + 'OTP_' + email);
  return '';
}

function apiMasuk(email, kode) {
  email = String(email || '').toLowerCase().trim();
  kode = String(kode || '').replace(/\D/g, '');
  const salah = cekKode_('', email, kode);
  if (salah) return { ok: false, pesan: salah };
  const ss = ssAktif_();
  const t = cariTentorByEmail_(ss, email);
  if (!t || !t.aktif) return { ok: false, pesan: 'Akun tidak aktif.' };
  bersihkanTokenKadaluarsa_();
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty('T_' + hashToken_(token),
    JSON.stringify({ e: email, x: Date.now() + TOKEN_HARI * 86400000 }));
  return { ok: true, token: token, profil: profil_(t, email) };
}

function profil_(t, email) {
  return { nama: t.nama, namaDepan: namaDepan_(t.nama), email: email };
}

function apiProfil(token) {
  const u = cekToken_(token);
  return { ok: true, profil: profil_(u.tentor, u.email),
    tentorLain: bacaTentor_(u.ss).filter(function (t) { return t.aktif && t.nama !== u.tentor.nama; })
      .map(function (t) { return t.nama; }).sort() };
}

function apiKeluar(token) {
  try { PropertiesService.getScriptProperties().deleteProperty('T_' + hashToken_(token)); } catch (e) { /* abaikan */ }
  return { ok: true };
}

// ---------------------------------------------------------------- absen --
// Kolom yang diisi tentor (dipakai untuk edit & riwayat perubahan)
const FIELD_TENTOR = ['tanggal', 'jamMulai', 'jamSelesai', 'jenisKelas', 'review', 'soal', 'lokasi', 'alamat', 'jarak', 'ppt',
  'formasi', 'pasangan', 'kelas', 'topik', 'jmlSiswa', 'tambahan', 'accTugas', 'link', 'catatan'];
const LABEL_FIELD = { tanggal: 'Tanggal', jamMulai: 'Jam mulai', jamSelesai: 'Jam selesai', jenisKelas: 'Jenis kelas',
  review: 'Review ujian', soal: 'Jumlah soal', lokasi: 'Lokasi', alamat: 'Alamat', jarak: 'Jarak (km)', ppt: 'PPT', formasi: 'Formasi',
  pasangan: 'Pasangan', kelas: 'Kelas/siswa', topik: 'Topik', jmlSiswa: 'Siswa hadir', tambahan: 'Kelas tambahan', accTugas: 'ACC tugas oleh',
  link: 'Link', catatan: 'Catatan' };
const FIELD_SESI_SAJA = ['jamMulai', 'jamSelesai', 'jenisKelas', 'review', 'soal', 'lokasi', 'alamat', 'jarak', 'ppt', 'formasi',
  'pasangan', 'jmlSiswa', 'tambahan'];

function bersihkanInput_(d) {
  const s = function (v, max) { return String(v === undefined || v === null ? '' : v).trim().slice(0, max || 300); };
  return {
    klaim: s(d.klaim, 40), tanggal: s(d.tanggal, 10), jamMulai: s(d.jamMulai, 5), jamSelesai: s(d.jamSelesai, 5),
    jenisKelas: s(d.jenisKelas, 120), review: d.review === YA ? YA : TIDAK, soal: SOAL.indexOf(d.soal) >= 0 ? d.soal : '',
    lokasi: s(d.lokasi, 120), alamat: s(d.alamat, 300), jarak: s(d.jarak, 8).replace(',', '.'),
    ppt: s(d.ppt, 120), formasi: d.formasi === F_PASANG ? F_PASANG : F_SENDIRI, pasangan: s(d.pasangan, 120),
    kelas: s(d.kelas, 200), topik: s(d.topik, 1000), jmlSiswa: s(d.jmlSiswa, 4), tambahan: d.tambahan === YA ? YA : TIDAK,
    accTugas: s(d.accTugas, 200), link: s(d.link, 500), catatan: s(d.catatan, 1000),
    files: Array.isArray(d.files) ? d.files.slice(0, 6) : [],
    buktiLama: Array.isArray(d.buktiLama) ? d.buktiLama.map(function (x) { return s(x, 500); }).filter(String).slice(0, 6) : [],
  };
}

/** Periksa & ubah file upload jadi blob. Pesan error ditambahkan ke err. */
function siapkanFile_(files, err) {
  const out = [];
  files.forEach(function (f, i) {
    const mime = String(f && f.mime || '');
    if (!/^image\/(jpeg|png|webp)$|^application\/pdf$/.test(mime)) { err.push('File ke-' + (i + 1) + ' harus foto (JPG/PNG) atau PDF.'); return; }
    const bytes = Utilities.base64Decode(String(f.b64 || ''));
    if (bytes.length > MAKS_FILE_MB * 1024 * 1024) { err.push('File ke-' + (i + 1) + ' terlalu besar (maks ' + MAKS_FILE_MB + ' MB).'); return; }
    out.push({ bytes: bytes, mime: mime, ext: mime === 'application/pdf' ? 'pdf' : mime.split('/')[1].replace('jpeg', 'jpg') });
  });
  return out;
}

function simpanFile_(ss, files, prefix) {
  const folder = ambilFolderBukti_(ss);
  return files.map(function (f, i) {
    return folder.createFile(Utilities.newBlob(f.bytes, f.mime, prefix + '_' + (i + 1) + '.' + f.ext)).getUrl();
  });
}

/** Rapikan nilai isian tentor sesuai jenis klaim (kosongkan kolom yang tidak relevan). */
function rapikanRec_(rec, d, jenisAktif) {
  FIELD_TENTOR.forEach(function (k) { rec[k] = d[k]; });
  rec.klaim = d.klaim;
  rec.tanggal = tanggalKeDate_(keyTanggal_(d.tanggal));
  rec.jarak = toNum_(d.jarak) >= 0 ? toNum_(d.jarak) : '';
  rec.jmlSiswa = toNum_(d.jmlSiswa) >= 0 ? toNum_(d.jmlSiswa) : '';
  if (d.klaim === KLAIM_TUGAS) {
    FIELD_SESI_SAJA.forEach(function (k) { rec[k] = ''; });
  } else {
    rec.accTugas = '';
    const jenis = jenisAktif[d.jenisKelas];
    if (!(jenis && (jenis.aturan === A_TRAMED || d.review === YA))) { rec.formasi = F_SENDIRI; rec.pasangan = ''; }
    if (d.lokasi !== L_SISWA) { rec.alamat = ''; rec.jarak = ''; }
  }
  return rec;
}

function jenisAktif_(ss) {
  const m = {};
  bacaJenis_(ss).forEach(function (j) { if (j.aktif) m[j.nama] = j; });
  return m;
}

function apiKirimAbsen(token, data) {
  const u = cekToken_(token);
  const ss = u.ss;
  const d = bersihkanInput_(data || {});
  const ctx = konteks_(ss);
  const hariIni = keyTanggal_(new Date(), ctx.tz);
  const jenisAktif = jenisAktif_(ss);
  const err = validasiInputAbsen_(d, jenisAktif, hariIni, ctx.cfg);
  const files = siapkanFile_(d.files, err);
  if (err.length) return { ok: false, pesan: err[0], semua: err };

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  let id, row;
  try {
    const props = PropertiesService.getScriptProperties();
    const seq = (Number(props.getProperty('ABS_SEQ')) || 0) + 1;
    props.setProperty('ABS_SEQ', String(seq));
    id = 'ABS-' + ('00000' + seq).slice(-5);
    const links = simpanFile_(ss, files, id + '_' + namaDepan_(u.tentor.nama) + '_' + d.tanggal);

    const rec = {};
    ABS.forEach(function (c) { rec[c[0]] = ''; });
    rapikanRec_(rec, d, jenisAktif);
    rec.id = id;
    rec.waktuLapor = new Date();
    rec.email = u.email;
    rec.nama = u.tentor.nama;
    rec.bukti = links.join('\n');
    rec.status = S_TUNGGU;
    const sh = ss.getSheetByName(SH.ABSENSI);
    row = sh.getLastRow() + 1;
    pastikanBaris_(sh, row, ABS.length);
    sh.getRange(row, 1, 1, ABS.length).setValues([ABS.map(function (c) { return rec[c[0]]; })]);
    SpreadsheetApp.flush();
    hitungUlangAbsensi_(ss, [row - 2]);
    tandaiRekapPerluUpdate_();
  } finally {
    lock.releaseLock();
  }
  const hasil = ss.getSheetByName(SH.ABSENSI).getRange(row, 1, 1, ABS.length).getValues()[0];
  const url = urlWeb_();
  // Nominal sengaja TIDAK dikirim: honor baru tampil di Riwayat setelah di-ACC HRD.
  return {
    ok: true, id: id,
    linkEvaluasi: d.klaim === KLAIM_SESI && url ? url + '?p=evaluasi&s=' + hasil[AC.kodeEval] : '',
    topik: d.topik,
  };
}

// ---------------------------------------------------------- edit absen --
function bolehEdit_(status) {
  return status === S_TUNGGU || status === S_REVISI || kosong_(status);
}

/** Cari baris absen milik tentor yang login. */
function cariAbsenMilik_(u, id) {
  const sh = u.ss.getSheetByName(SH.ABSENSI);
  const rows = bacaAbsensi_(sh);
  const n = normNama_(u.tentor.nama);
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][AC.id]) === String(id) && normNama_(rows[i][AC.nama]) === n) return { sh: sh, row: i + 2, r: rows[i] };
  }
  return null;
}

function apiAmbilAbsen(token, id) {
  const u = cekToken_(token);
  const f = cariAbsenMilik_(u, id);
  if (!f) return { ok: false, pesan: 'Absen tidak ditemukan.' };
  const r = f.r;
  if (!bolehEdit_(r[AC.status])) return { ok: false, pesan: 'Absen yang sudah ' + r[AC.status] + ' tidak bisa diedit. Hubungi HRD bila perlu koreksi.' };
  const tz = u.ss.getSpreadsheetTimeZone();
  const data = { id: String(r[AC.id]), klaim: String(r[AC.klaim]), status: String(r[AC.status] || S_TUNGGU), catatanHrd: String(r[AC.catatanHrd] || '') };
  FIELD_TENTOR.forEach(function (k) { data[k] = k === 'tanggal' ? keyTanggal_(r[AC.tanggal], tz) : String(r[AC[k]] === undefined ? '' : r[AC[k]]); });
  data.bukti = String(r[AC.bukti] || '').split('\n').map(function (x) { return x.trim(); }).filter(String);
  return { ok: true, data: data };
}

function nilaiRingkas_(k, v, tz) {
  if (k === 'tanggal') return keyTanggal_(v, tz);
  const s = String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim();
  return s.length > 40 ? s.slice(0, 37) + '...' : s;
}

function apiEditAbsen(token, id, data) {
  const u = cekToken_(token);
  const ss = u.ss;
  const d = bersihkanInput_(data || {});
  const ctx = konteks_(ss);
  const tz = ctx.tz;
  const awal = cariAbsenMilik_(u, id);
  if (!awal) return { ok: false, pesan: 'Absen tidak ditemukan.' };
  if (!bolehEdit_(awal.r[AC.status])) return { ok: false, pesan: 'Absen ini sudah ' + awal.r[AC.status] + ' sehingga tidak bisa diedit.' };
  d.klaim = String(awal.r[AC.klaim]); // jenis klaim tidak boleh berubah
  const buktiAda = String(awal.r[AC.bukti] || '').split('\n').map(function (x) { return x.trim(); }).filter(String);
  const buktiTetap = d.buktiLama.filter(function (x) { return buktiAda.indexOf(x) >= 0; });
  const jenisAktif = jenisAktif_(ss);
  const err = validasiInputAbsen_(d, jenisAktif, keyTanggal_(new Date(), tz), ctx.cfg,
    { tanggalLama: keyTanggal_(awal.r[AC.tanggal], tz), jumlahBuktiLama: buktiTetap.length });
  const files = siapkanFile_(d.files, err);
  if (err.length) return { ok: false, pesan: err[0], semua: err };

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const f = cariAbsenMilik_(u, id); // baca ulang di dalam kunci
    if (!f || !bolehEdit_(f.r[AC.status])) return { ok: false, pesan: 'Absen ini baru saja diproses HRD sehingga tidak bisa diedit.' };
    const rec = {};
    ABS.forEach(function (c, i) { rec[c[0]] = f.r[i]; });
    const lama = {};
    FIELD_TENTOR.forEach(function (k) { lama[k] = nilaiRingkas_(k, rec[k], tz); });
    rapikanRec_(rec, d, jenisAktif);
    const baru = simpanFile_(ss, files, id + '_' + namaDepan_(u.tentor.nama) + '_edit' + Utilities.formatDate(new Date(), tz, 'MMddHHmm'));
    rec.bukti = buktiTetap.concat(baru).join('\n');

    const ubah = [];
    FIELD_TENTOR.forEach(function (k) {
      const a = lama[k], b = nilaiRingkas_(k, rec[k], tz);
      if (a !== b) ubah.push((LABEL_FIELD[k] || k) + ': ' + (a || '-') + ' → ' + (b || '-'));
    });
    const dihapus = buktiAda.length - buktiTetap.length;
    if (baru.length) ubah.push('foto bukti +' + baru.length);
    if (dihapus) ubah.push('foto bukti -' + dihapus);
    const log = Utilities.formatDate(new Date(), tz, 'dd/MM HH:mm') + ' — ' + (ubah.length ? ubah.join('; ') : 'disimpan tanpa perubahan');
    rec.riwayatEdit = (rec.riwayatEdit ? rec.riwayatEdit + '\n' : '') + log;
    if (String(rec.riwayatEdit).length > 3000) rec.riwayatEdit = String(rec.riwayatEdit).slice(-3000);
    const statusLama = String(f.r[AC.status] || '');
    if (statusLama === S_REVISI || kosong_(statusLama)) rec.status = S_TUNGGU;

    // tulis hanya kolom isian tentor + status (kolom HRD lain tidak disentuh)
    const c1 = AC.email, c2 = AC.riwayatEdit;
    f.sh.getRange(f.row, c1 + 1, 1, c2 - c1 + 1).setValues([ABS.slice(c1, c2 + 1).map(function (c) { return rec[c[0]]; })]);
    f.sh.getRange(f.row, AC.status + 1).setValue(rec.status);
    SpreadsheetApp.flush();
    hitungUlangAbsensi_(ss, [f.row - 2]);
    tandaiRekapPerluUpdate_();
  } finally {
    lock.releaseLock();
  }
  return { ok: true, id: String(id), diedit: true };
}

// -------------------------------------------------------------- riwayat --
function apiRiwayat(token) {
  const u = cekToken_(token);
  const ss = u.ss;
  const tz = ss.getSpreadsheetTimeZone();
  const pg = bacaPengaturan_(ss);
  const tampil = bacaTampilan_(ss)['Tampilkan Nominal ke Tentor'] !== TIDAK;
  const hariIni = keyTanggal_(new Date(), tz);
  const p = cariPeriode_(pg.periods, hariIni) ||
    pg.periods.filter(function (x) { return x.selesai < hariIni; }).slice(-1)[0] || pg.periods[0] || null;
  const n = normNama_(u.tentor.nama);
  const url = urlWeb_();
  const semDari = function (key) { const x = cariPeriode_(pg.periods, key); return x ? x.semester : ''; };
  const jenisMap = petaJenis_(bacaJenis_(ss));
  const regulerSesi = {};

  const milik = bacaAbsensi_(ss.getSheetByName(SH.ABSENSI)).filter(function (r) { return normNama_(r[AC.nama]) === n; })
    .map(function (r) {
      const j = r[AC.klaim] === KLAIM_SESI ? jenisMap[String(r[AC.jenisKelas])] : null;
      if (j && j.reguler) regulerSesi[String(r[AC.id])] = true;
      const status = String(r[AC.status] || S_TUNGGU);
      return { id: String(r[AC.id]), klaim: String(r[AC.klaim]), reguler: !!(j && j.reguler), minimal: !!(j && j.minimal), tanggal: keyTanggal_(r[AC.tanggal], tz), jenis: String(r[AC.jenisKelas]),
        kelas: String(r[AC.kelas]), topik: String(r[AC.topik]), durasi: toNum_(r[AC.durasi]) || '', status: status,
        // honor hanya ditampilkan setelah benar-benar di-ACC HRD
        nominal: tampil && status === S_OK ? (toNum_(r[AC.nominalFinal]) || 0) : null,
        catatanHrd: String(r[AC.catatanHrd] || ''), bisaEdit: bolehEdit_(r[AC.status]),
        diedit: !kosong_(r[AC.riwayatEdit]),
        linkEvaluasi: r[AC.klaim] === KLAIM_SESI && url && r[AC.kodeEval] ? url + '?p=evaluasi&s=' + r[AC.kodeEval] : '' };
    });

  const ringkas = { periode: p ? p.nama : '-', rentang: p ? p.mulai + ' s/d ' + p.selesai : '', sesiOk: 0, menunggu: 0,
    honorOk: 0, kumSemester: 0, kelipatan: pg.cfg[K.BP_N], bonusPertemuan: pg.cfg[K.BP],
    kelasSemester: 0, minimal: pg.cfg[K.MIN_K],
    rating: null, nRating: 0, rating5: 0, kelipatanRating: pg.cfg[K.BR_N], bonusRating: pg.cfg[K.BR], tampilNominal: tampil };
  if (p) {
    milik.forEach(function (a) {
      const dalam = a.tanggal >= p.mulai && a.tanggal <= p.selesai;
      if (a.status === S_OK && a.klaim === KLAIM_SESI && semDari(a.tanggal) === p.semester && a.tanggal <= p.selesai) {
        if (a.reguler) ringkas.kumSemester++;
        if (a.minimal) ringkas.kelasSemester++;
      }
      if (!dalam) return;
      if (a.status === S_OK) { if (a.klaim === KLAIM_SESI) ringkas.sesiOk++; ringkas.honorOk += a.nominal || 0; }
      if (a.status === S_TUNGGU || a.status === S_REVISI) ringkas.menunggu++;
    });
    const rt = ringkasRating_(bacaEvaluasi_(ss), p, regulerSesi)[u.tentor.nama];
    if (rt) { ringkas.rating = rt.avg; ringkas.nRating = rt.nRating; ringkas.rating5 = rt.n5; }
    if (!tampil) ringkas.honorOk = null;
  }
  milik.sort(function (a, b) { return a.tanggal < b.tanggal ? 1 : a.tanggal > b.tanggal ? -1 : (a.id < b.id ? 1 : -1); });
  return { ok: true, ringkas: ringkas, daftar: milik.slice(0, 60) };
}

// ------------------------------------------------------------- evaluasi --
function apiKirimEvaluasi(data) {
  data = data || {};
  const ss = ssAktif_();
  const tz = ss.getSpreadsheetTimeZone();
  const s = function (v, max) { return String(v === undefined || v === null ? '' : v).trim().slice(0, max || 300); };
  const perangkat = s(data.perangkat, 64);
  const cache = CacheService.getScriptCache();
  const rlKey = 'EVRL_' + (perangkat || 'anon');
  const nRl = Number(cache.get(rlKey) || 0);
  if (nRl >= 15) return { ok: false, pesan: 'Terlalu banyak pengiriman. Coba lagi nanti ya.' };

  const pertanyaan = bacaPertanyaan_(ss);
  const jawaban = data.jawaban || {};
  const namaSiswa = s(data.namaSiswa, 120);
  if (namaSiswa.length < 2) return { ok: false, pesan: 'Isi nama kamu dulu ya (minimal 2 huruf).' };
  let rating = '';
  for (let i = 0; i < pertanyaan.length; i++) {
    const q = pertanyaan[i];
    const v = jawaban[String(q.no)];
    const isi = !(v === undefined || v === null || String(v).trim() === '');
    if (q.wajib && !isi) return { ok: false, pesan: 'Pertanyaan "' + q.teks + '" wajib diisi.' };
    if (isi && (q.tipe === 'BINTANG' || q.tipe === 'SKALA')) {
      const n = toNum_(v);
      if (!(n >= 1 && n <= 5)) return { ok: false, pesan: 'Nilai untuk "' + q.teks + '" harus 1-5.' };
    }
    if (isi && q.tipe === 'PILIHAN' && q.pilihan.indexOf(String(v)) < 0) return { ok: false, pesan: 'Pilihan tidak valid.' };
    if (isi && q.tipe === 'EMAIL' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(v).trim())) {
      return { ok: false, pesan: 'Format email belum benar. Kosongkan saja kalau tidak mau mengisi.' };
    }
    if (q.utama && isi) rating = toNum_(v);
  }

  let tentor = '', idSesi = '', tanggal = '', topik = s(data.topik, 300), kelas = s(data.kelas, 100), sumber = '';
  const absAll = bacaAbsensi_(ss.getSheetByName(SH.ABSENSI));
  if (data.kodeSesi) {
    const info = cariSesiDariKode_(ss, s(data.kodeSesi, 12));
    if (!info) return { ok: false, pesan: 'Link sesi tidak ditemukan. Coba minta link baru ke tentor.' };
    tentor = info.tentor; idSesi = info.id; tanggal = info.tanggal; topik = info.topik || topik;
    kelas = kelas || info.jenis; sumber = 'Link sesi';
  } else {
    const daftar = bacaTentor_(ss).map(function (t) { return t.nama; });
    tentor = s(data.tentor, 120);
    if (daftar.indexOf(tentor) < 0) return { ok: false, pesan: 'Pilih nama tentor dari daftar ya.' };
    tanggal = keyTanggal_(s(data.tanggal, 10));
    const hariIni = keyTanggal_(new Date(), tz);
    if (!tanggal || tanggal > hariIni) return { ok: false, pesan: 'Tanggal kelas belum benar.' };
    if (selisihHari_(tanggal, hariIni) > 14) return { ok: false, pesan: 'Evaluasi hanya untuk kelas maksimal 14 hari terakhir.' };
    if (!topik) return { ok: false, pesan: 'Isi topik kelasnya ya.' };
    const abs = absAll.map(function (r) {
      return { id: r[AC.id], nama: r[AC.nama], klaim: r[AC.klaim], status: r[AC.status], tanggalKey: keyTanggal_(r[AC.tanggal], tz) };
    });
    const a = cariSesiUntukEvaluasi_(abs, tentor, tanggal, 1);
    if (a) { idSesi = a.id; tanggal = a.tanggalKey; }
    sumber = data.kodeTentor ? 'Link tentor' : 'Link umum';
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = ss.getSheetByName(SH.EVALUASI);
    const ada = bacaEvaluasi_(ss);
    const nSiswa = normNama_(namaSiswa);
    const sama = function (e) { return idSesi ? e.sesi === idSesi : (normNama_(e.tentor) === normNama_(tentor) && e.tanggalKey === tanggal); };
    if (ada.some(function (e) { return sama(e) && normNama_(e.siswa) === nSiswa && e.valid !== TIDAK; })) {
      return { ok: false, sudah: true, pesan: 'Kamu sudah mengisi evaluasi untuk kelas ini. Makasih! 💛' };
    }
    const ganda = !!perangkat && ada.some(function (e) { return sama(e) && e.perangkat === perangkat && normNama_(e.siswa) !== nSiswa; });
    const pgE = bacaPengaturan_(ss);
    const st = statusEvaluasi_(namaSiswa, idSesi, ganda, anonimSah_(pgE.cfg, pgE.periods, tanggal));

    // kolom jawaban dinamis (judul kolom = teks pertanyaan)
    const lastCol = Math.max(sh.getLastColumn(), EV_COLS.length);
    const header = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
    const baris = new Array(header.length).fill('');
    pertanyaan.forEach(function (q) {
      let c = header.indexOf(q.teks);
      if (c < 0) {
        c = header.length;
        header.push(q.teks);
        baris.push('');
        if (sh.getMaxColumns() < header.length) sh.insertColumnsAfter(sh.getMaxColumns(), 1);
        sh.getRange(1, c + 1).setValue(q.teks).setFontWeight('bold').setBackground('#7030a0').setFontColor('#ffffff').setWrap(true);
      }
      const v = jawaban[String(q.no)];
      baris[c] = v === undefined || v === null ? '' : s(v, 2000);
    });
    const idEv = 'EV-' + Utilities.formatDate(new Date(), tz, 'yyMMddHHmmss') + '-' + kodeAcak_(3);
    const tetap = [new Date(), idEv, idSesi, tentor, kelas, topik, tanggalKeDate_(tanggal), namaSiswa, rating, st[0], st[1], '', perangkat, sumber];
    tetap.forEach(function (v, i) { baris[i] = v; });
    const r = sh.getLastRow() + 1;
    if (r > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 500);
    sh.getRange(r, 1, 1, baris.length).setValues([baris]);
    tandaiRekapPerluUpdate_();
  } finally {
    lock.releaseLock();
  }
  cache.put(rlKey, String(nRl + 1), 3600);
  return { ok: true };
}

// ============================================================ PANEL HRD (URL + ?p=hrd)
// Yang boleh masuk: pemilik & Editor spreadsheet ini (sama dengan yang boleh memakai menu PCV Gaji).
const TOKEN_ADMIN_HARI = 7;

function daftarAdmin_(ss) {
  const cache = CacheService.getScriptCache();
  const c = cache.get('ADM_LIST');
  if (c) return JSON.parse(c);
  const list = [];
  try { const o = ss.getOwner(); if (o) list.push(String(o.getEmail()).toLowerCase()); } catch (e) { /* abaikan */ }
  try { ss.getEditors().forEach(function (u) { list.push(String(u.getEmail()).toLowerCase()); }); } catch (e) { /* abaikan */ }
  cache.put('ADM_LIST', JSON.stringify(list), 600);
  return list;
}

function cekTokenAdmin_(token) {
  if (!token || String(token).length < 40) throw new Error('SESI_HABIS');
  const props = PropertiesService.getScriptProperties();
  const key = 'A_' + hashToken_(token);
  const raw = props.getProperty(key);
  if (!raw) throw new Error('SESI_HABIS');
  const o = JSON.parse(raw);
  if (o.x < Date.now()) { props.deleteProperty(key); throw new Error('SESI_HABIS'); }
  const ss = ssAktif_();
  if (daftarAdmin_(ss).indexOf(o.e) < 0) throw new Error('SESI_HABIS');
  return { ss: ss, email: o.e };
}

function apiAdminKirimKode(email) {
  email = String(email || '').toLowerCase().trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, pesan: 'Format email belum benar.' };
  const ss = ssAktif_();
  if (daftarAdmin_(ss).indexOf(email) < 0) {
    return { ok: false, pesan: 'Email ini bukan admin. Panel HRD hanya untuk pemilik & Editor spreadsheet absensi.' };
  }
  return kirimKode_(ss, email, email.split('@')[0], 'A', 'Panel HRD');
}

function apiAdminMasuk(email, kode) {
  email = String(email || '').toLowerCase().trim();
  const salah = cekKode_('A', email, String(kode || '').replace(/\D/g, ''));
  if (salah) return { ok: false, pesan: salah };
  const ss = ssAktif_();
  if (daftarAdmin_(ss).indexOf(email) < 0) return { ok: false, pesan: 'Email ini bukan admin.' };
  bersihkanTokenKadaluarsa_();
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty('A_' + hashToken_(token),
    JSON.stringify({ e: email, x: Date.now() + TOKEN_ADMIN_HARI * 86400000 }));
  return { ok: true, token: token, email: email };
}

function apiAdminKeluar(token) {
  try { PropertiesService.getScriptProperties().deleteProperty('A_' + hashToken_(token)); } catch (e) { /* abaikan */ }
  return { ok: true };
}

/** Nilai sel -> teks rapi (jam dari sheet bisa berupa Date). */
function teksSel_(v, tz) {
  if (v instanceof Date) {
    return v.getFullYear() < 1950 ? Utilities.formatDate(v, tz, 'HH:mm') : Utilities.formatDate(v, tz, 'dd/MM/yyyy HH:mm');
  }
  return v === null || v === undefined ? '' : String(v);
}

function periodeAktif_(pg, hariIni) {
  return cariPeriode_(pg.periods, hariIni) ||
    pg.periods.filter(function (x) { return x.selesai < hariIni; }).slice(-1)[0] || pg.periods[0] || null;
}

function apiAdminBoot(token) {
  const u = cekTokenAdmin_(token);
  const ss = u.ss;
  const pg = bacaPengaturan_(ss);
  const p = periodeAktif_(pg, keyTanggal_(new Date(), ss.getSpreadsheetTimeZone()));
  return { ok: true, email: u.email, urlSheet: ss.getUrl ? ss.getUrl() : '', urlWeb: urlWeb_(),
    periode: pg.periods.map(function (x) { return { nama: x.nama, mulai: x.mulai, selesai: x.selesai }; }),
    periodeAktif: p ? p.nama : '', status: STATUS };
}

function absenKeAdmin_(r, tz) {
  const bukti = String(r[AC.bukti] || '').split(/\s*\n\s*|\s*,\s*(?=https?:|\/)/).map(function (x) { return x.trim(); }).filter(String);
  return {
    id: String(r[AC.id]), lapor: teksSel_(r[AC.waktuLapor], tz), email: String(r[AC.email] || ''), nama: String(r[AC.nama] || ''),
    klaim: String(r[AC.klaim] || ''), tanggal: keyTanggal_(r[AC.tanggal], tz),
    jamMulai: teksSel_(r[AC.jamMulai], tz), jamSelesai: teksSel_(r[AC.jamSelesai], tz), durasi: toNum_(r[AC.durasi]) || '',
    jenis: String(r[AC.jenisKelas] || ''), review: String(r[AC.review] || ''), soal: String(r[AC.soal] || ''),
    lokasi: String(r[AC.lokasi] || ''), alamat: String(r[AC.alamat] || ''), jarak: teksSel_(r[AC.jarak], tz),
    ppt: String(r[AC.ppt] || ''), formasi: String(r[AC.formasi] || ''), pasangan: String(r[AC.pasangan] || ''),
    kelas: String(r[AC.kelas] || ''), topik: String(r[AC.topik] || ''), jmlSiswa: teksSel_(r[AC.jmlSiswa], tz),
    tambahan: String(r[AC.tambahan] || ''), accTugas: String(r[AC.accTugas] || ''), bukti: bukti,
    link: String(r[AC.link] || ''), catatan: String(r[AC.catatan] || ''), riwayatEdit: String(r[AC.riwayatEdit] || ''),
    qc: teksSel_(r[AC.qc], tz), durasiKoreksi: teksSel_(r[AC.durasiKoreksi], tz), jarakKoreksi: teksSel_(r[AC.jarakKoreksi], tz),
    tarifManual: teksSel_(r[AC.tarifManual], tz), status: String(r[AC.status] || S_TUNGGU), catatanHrd: String(r[AC.catatanHrd] || ''),
    periode: String(r[AC.periode] || ''), dasar: String(r[AC.dasar] || ''),
    nominalSistem: toNum_(r[AC.nominalSistem]) || 0, nominal: toNum_(r[AC.nominalFinal]) || 0,
    peringatan: String(r[AC.peringatan] || '').split(' | ').filter(String),
  };
}

/** Daftar absen untuk Panel HRD. f = { status, periode, cari } */
function apiAdminAbsen(token, f) {
  const u = cekTokenAdmin_(token);
  const ss = u.ss;
  const tz = ss.getSpreadsheetTimeZone();
  f = f || {};
  const pg = bacaPengaturan_(ss);
  const p = pg.periods.filter(function (x) { return x.nama === f.periode; })[0] || null;
  const cari = normNama_(String(f.cari || '')).slice(0, 60);
  const semua = bacaAbsensi_(ss.getSheetByName(SH.ABSENSI)).filter(function (r) { return !kosong_(r[AC.id]); })
    .map(function (r) { return absenKeAdmin_(r, tz); })
    .filter(function (a) {
      if (p && !(a.tanggal >= p.mulai && a.tanggal <= p.selesai)) return false;
      if (cari && normNama_(a.nama + ' ' + a.topik + ' ' + a.kelas + ' ' + a.id).indexOf(cari) < 0) return false;
      return true;
    });
  const hitung = {};
  STATUS.forEach(function (s) { hitung[s] = 0; });
  semua.forEach(function (a) { hitung[a.status] = (hitung[a.status] || 0) + 1; });
  const daftar = semua.filter(function (a) { return !f.status || f.status === 'Semua' || a.status === f.status; });
  daftar.sort(function (a, b) {
    if (a.tanggal !== b.tanggal) return a.tanggal < b.tanggal ? (f.status === S_TUNGGU ? -1 : 1) : (f.status === S_TUNGGU ? 1 : -1);
    return a.id < b.id ? -1 : 1;
  });
  return { ok: true, hitung: hitung, total: daftar.length, daftar: daftar.slice(0, 150) };
}

function cariBarisAbsen_(sh, id) {
  const ids = sh.getLastRow() < 2 ? [] : sh.getRange(2, AC.id + 1, sh.getLastRow() - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i;
  return -1;
}

/** Simpan isian HRD untuk 1 absen: { status, catatanHrd, qc, durasiKoreksi, jarakKoreksi, tarifManual } */
function apiAdminSimpan(token, id, d) {
  const u = cekTokenAdmin_(token);
  const ss = u.ss;
  d = d || {};
  const angka = function (v, label, maks) {
    const t = String(v === undefined || v === null ? '' : v).trim().replace(',', '.');
    if (t === '') return '';
    const n = Number(t);
    if (!(n >= 0) || (maks && n > maks)) throw new Error(label + ' tidak valid.');
    return n;
  };
  let nilai;
  try {
    nilai = { qc: angka(d.qc, 'Nilai QC', 12), durasiKoreksi: angka(d.durasiKoreksi, 'Koreksi durasi', 600),
      jarakKoreksi: angka(d.jarakKoreksi, 'Koreksi jarak', 500), tarifManual: angka(d.tarifManual, 'Tarif manual', 100000000) };
  } catch (e) { return { ok: false, pesan: e.message }; }
  const status = STATUS.indexOf(d.status) >= 0 ? d.status : S_TUNGGU;
  const catatan = String(d.catatanHrd || '').trim().slice(0, 1000);
  if ((status === S_REVISI || status === S_TOLAK) && !catatan) {
    return { ok: false, pesan: 'Isi Catatan HRD dulu supaya tentor tahu apa yang harus diperbaiki / alasan ditolak.' };
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = ss.getSheetByName(SH.ABSENSI);
    const i = cariBarisAbsen_(sh, id);
    if (i < 0) return { ok: false, pesan: 'Absen tidak ditemukan (mungkin baris sudah dihapus).' };
    sh.getRange(i + 2, AC.qc + 1, 1, AC.catatanHrd - AC.qc + 1)
      .setValues([[nilai.qc, nilai.durasiKoreksi, nilai.jarakKoreksi, nilai.tarifManual, status, catatan]]);
    hitungUlangAbsensi_(ss, [i]);
    tandaiRekapPerluUpdate_();
    const r = sh.getRange(i + 2, 1, 1, ABS.length).getValues()[0];
    return { ok: true, absen: absenKeAdmin_(r, ss.getSpreadsheetTimeZone()) };
  } finally {
    lock.releaseLock();
  }
}

/** ACC banyak absen sekaligus (hanya yang masih "Menunggu ACC"). */
function apiAdminSetujuiBanyak(token, ids) {
  const u = cekTokenAdmin_(token);
  const ss = u.ss;
  const mau = {};
  (Array.isArray(ids) ? ids : []).slice(0, 300).forEach(function (x) { mau[String(x)] = true; });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = ss.getSheetByName(SH.ABSENSI);
    const n = sh.getLastRow() - 1;
    if (n < 1) return { ok: true, jumlah: 0 };
    const vals = sh.getRange(2, 1, n, AC.status + 1).getValues();
    const st = vals.map(function (r) { return [r[AC.status]]; });
    const idx = [];
    vals.forEach(function (r, i) {
      if (mau[String(r[AC.id])] && String(r[AC.status] || S_TUNGGU) === S_TUNGGU) { st[i][0] = S_OK; idx.push(i); }
    });
    if (idx.length) {
      sh.getRange(2, AC.status + 1, n, 1).setValues(st);
      hitungUlangAbsensi_(ss, idx);
      tandaiRekapPerluUpdate_();
    }
    return { ok: true, jumlah: idx.length };
  } finally {
    lock.releaseLock();
  }
}

/** Tampilkan file bukti ke HRD tanpa perlu akses Drive: gambar dikirim sebagai data URI. */
function apiAdminBukti(token, url) {
  const u = cekTokenAdmin_(token);
  url = String(url || '').trim();
  // hanya file yang memang tercatat sebagai bukti di sheet Absensi
  const ada = bacaAbsensi_(u.ss.getSheetByName(SH.ABSENSI)).some(function (r) { return String(r[AC.bukti] || '').indexOf(url) >= 0; });
  if (url.length < 8 || !ada) return { ok: false, pesan: 'File bukti tidak dikenal.' };
  const m = url.match(/\/d\/([\w-]{20,})/) || url.match(/[?&]id=([\w-]{20,})/);
  if (!m) return { ok: true, src: /\.pdf(\?|$)/i.test(url) ? '' : url, link: url };
  try {
    const file = DriveApp.getFileById(m[1]);
    const mime = file.getMimeType();
    if (/^image\//.test(mime) && file.getSize() <= 6 * 1024 * 1024) {
      return { ok: true, src: 'data:' + mime + ';base64,' + Utilities.base64Encode(file.getBlob().getBytes()), link: url };
    }
    return { ok: true, src: '', link: url, nama: file.getName() };
  } catch (e) {
    return { ok: true, src: '', link: url };
  }
}

/** Rekap gaji 1 periode. tulis = true -> juga tulis ke sheet Rekap Gaji. */
function apiAdminRekap(token, namaPeriode, tulis) {
  const u = cekTokenAdmin_(token);
  const ss = u.ss;
  const tz = ss.getSpreadsheetTimeZone();
  const pg = bacaPengaturan_(ss);
  const p = pg.periods.filter(function (x) { return x.nama === namaPeriode; })[0] || periodeAktif_(pg, keyTanggal_(new Date(), tz));
  if (!p) return { ok: false, pesan: 'Belum ada periode gaji di sheet Pengaturan.' };
  const rows = hitungRekapPeriode_(ss, p, pg);
  if (tulis) {
    const sh = ss.getSheetByName(SH.REKAP);
    sh.getRange('B2').setValue(p.nama);
    tulisRekap_(ss, sh, p, rows, tz);
  }
  return { ok: true, periode: { nama: p.nama, mulai: p.mulai, selesai: p.selesai, semester: p.semester }, rows: rows };
}

/** Evaluasi siswa yang perlu dicek HRD (Valid? = Perlu cek). */
function apiAdminEvaluasi(token) {
  const u = cekTokenAdmin_(token);
  const ss = u.ss;
  const tz = ss.getSpreadsheetTimeZone();
  const sh = ss.getSheetByName(SH.EVALUASI);
  if (!sh || sh.getLastRow() < 2) return { ok: true, daftar: [] };
  const daftar = sh.getRange(2, 1, sh.getLastRow() - 1, EV_COLS.length).getValues()
    .filter(function (r) { return String(r[EC.valid]) === PERLU_CEK && !kosong_(r[EC.id]); })
    .map(function (r) {
      return { id: String(r[EC.id]), waktu: teksSel_(r[EC.waktu], tz), sesi: String(r[EC.sesi] || ''), tentor: String(r[EC.tentor] || ''),
        kelas: String(r[EC.kelas] || ''), topik: String(r[EC.topik] || ''), tanggal: keyTanggal_(r[EC.tanggal], tz),
        siswa: String(r[EC.siswa] || ''), rating: toNum_(r[EC.rating]) || '', catSistem: String(r[EC.catSistem] || '') };
    });
  daftar.reverse();
  return { ok: true, daftar: daftar.slice(0, 150), total: daftar.length };
}

function apiAdminValidEvaluasi(token, id, valid, catatan) {
  const u = cekTokenAdmin_(token);
  if ([YA, TIDAK].indexOf(valid) < 0) return { ok: false, pesan: 'Pilihan tidak valid.' };
  const sh = u.ss.getSheetByName(SH.EVALUASI);
  if (!sh || sh.getLastRow() < 2) return { ok: false, pesan: 'Evaluasi tidak ditemukan.' };
  const ids = sh.getRange(2, EC.id + 1, sh.getLastRow() - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) {
      sh.getRange(i + 2, EC.valid + 1).setValue(valid);
      sh.getRange(i + 2, EC.catHrd + 1).setValue(String(catatan || ('Dicek via Panel HRD oleh ' + u.email)).slice(0, 300));
      tandaiRekapPerluUpdate_();
      return { ok: true };
    }
  }
  return { ok: false, pesan: 'Evaluasi tidak ditemukan.' };
}

/**
 * Hapus 1 absen permanen (baris di sheet Absensi). Foto bukti yang diupload lewat web ikut dipindah ke Trash Drive
 * (masih bisa dipulihkan 30 hari), dan rating siswa untuk sesi itu ditandai tidak sah.
 */
function apiAdminHapus(token, id) {
  const u = cekTokenAdmin_(token);
  const ss = u.ss;
  id = String(id || '');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sh = ss.getSheetByName(SH.ABSENSI);
    const i = cariBarisAbsen_(sh, id);
    if (i < 0) return { ok: false, pesan: 'Absen tidak ditemukan (mungkin sudah dihapus).' };
    const bukti = String(sh.getRange(i + 2, AC.bukti + 1).getValue() || '');
    sh.deleteRow(i + 2);

    // foto bukti web (nama file diawali ID absen) -> Trash
    let nFile = 0;
    (bukti.match(/\/d\/([\w-]{20,})/g) || []).forEach(function (m) {
      try {
        const f = DriveApp.getFileById(m.slice(3));
        if (String(f.getName()).indexOf(id + '_') === 0) { f.setTrashed(true); nFile++; }
      } catch (e) { /* file sudah tidak ada / bukan milik sistem */ }
    });

    // rating siswa untuk sesi ini tidak dihitung lagi
    let nEval = 0;
    const ev = ss.getSheetByName(SH.EVALUASI);
    if (ev && ev.getLastRow() >= 2) {
      const vals = ev.getRange(2, 1, ev.getLastRow() - 1, EV_COLS.length).getValues();
      vals.forEach(function (r, j) {
        if (String(r[EC.sesi]) !== id || r[EC.valid] === TIDAK) return;
        ev.getRange(j + 2, EC.valid + 1).setValue(TIDAK);
        ev.getRange(j + 2, EC.catHrd + 1).setValue('Absen ' + id + ' dihapus HRD');
        nEval++;
      });
    }

    // baris lain yang menyebut absen ini sebagai "kemungkinan dobel" dihitung ulang
    const sisa = bacaAbsensi_(sh);
    const idx = [];
    sisa.forEach(function (r, j) { if (String(r[AC.peringatan] || '').indexOf(id) >= 0) idx.push(j); });
    if (idx.length) hitungUlangAbsensi_(ss, idx);
    tandaiRekapPerluUpdate_();
    Logger.log('Absen ' + id + ' dihapus oleh ' + u.email);
    return { ok: true, nFile: nFile, nEval: nEval };
  } finally {
    lock.releaseLock();
  }
}
