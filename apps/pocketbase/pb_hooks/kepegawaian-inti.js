// INTI MODUL KEPEGAWAIAN: setelan, hak akses, baca data, hitung ulang, rekap,
// dan penanda antrean laporan. Aturan hitungnya sendiri ada di
// kepegawaian-aturan.js (salinan kode lama).

const A = require(`${__hooks}/kepegawaian-aturan.js`);

const TAB = ["Absensi", "Evaluasi", "Pelanggaran", "Reschedule", "Rekap Gaji"];

// ---------------------------------------------------------------- dasar ----
function semua(app, koleksi, filter, urut, params) {
  return app.findRecordsByFilter(koleksi, filter || "", urut || "", 0, 0, params || {});
}
function satu(app, koleksi, filter, params) {
  try { return app.findFirstRecordByFilter(koleksi, filter, params || {}); } catch (_) { return null; }
}
function baru(app, koleksi, isi) {
  const r = new Record(app.findCollectionByNameOrId(koleksi));
  Object.keys(isi || {}).forEach((k) => r.set(k, isi[k]));
  return r;
}
function json(rec, field, bawaan) {
  try {
    const s = rec.getString(field);
    if (!s) return bawaan;
    const v = JSON.parse(s);
    return v === null ? bawaan : v;
  } catch (_) {
    return bawaan;
  }
}
const s = (v, max) => String(v === undefined || v === null ? "" : v).trim().slice(0, max || 300);
const hariIni = () => A.keyTanggal_(new Date());
/** Tanggal PocketBase ("2026-12-01 03:00:00.000Z") -> kunci tanggal WIB. */
function kunciTanggalPb(teks) {
  const t = Date.parse(String(teks || "").replace(" ", "T"));
  return isFinite(t) ? A.keyTanggal_(new Date(t)) : "";
}

// -------------------------------------------------------------- setelan ----
function recSetelan(app) {
  let r = satu(app, "kpg_setelan", "kunci = 'utama'");
  if (r) return r;
  r = baru(app, "kpg_setelan", { kunci: "utama", aktif: false, data: {}, seq: {}, status: {} });
  app.save(r);
  return r;
}

/** Setelan berlaku = bawaan kontrak, ditimpa yang disimpan HRD. */
function setelan(app) {
  const r = recSetelan(app);
  const d = json(r, "data", {});
  const cfg = {};
  A.CFG_DEFAULT.forEach((p) => { cfg[p[0]] = p[1]; });
  Object.keys(d.cfg || {}).forEach((k) => { if (k in cfg) cfg[k] = d.cfg[k]; });
  const tampilan = {};
  A.TAMPILAN_DEFAULT.forEach((p) => { tampilan[p[0]] = p[1]; });
  Object.keys(d.tampilan || {}).forEach((k) => { tampilan[k] = d.tampilan[k]; });
  const periods = (d.periode && d.periode.length ? d.periode : A.PERIODE_DEFAULT)
    .map((p) => ({ nama: p[0], semester: p[1], mulai: p[2], selesai: p[3] }));
  const tarif = (d.tarif && d.tarif.length ? d.tarif : A.TARIF_DEFAULT.map((t) => [t[0], t[1], t[2], t[3], t[4]]))
    .map((t) => ({ kode: t[0], min: Number(t[2]), max: Number(t[3]), nominal: Number(t[4]) }));
  const jenisList = (d.jenis && d.jenis.length ? d.jenis : A.JENIS_DEFAULT).map((j) => ({
    nama: j[0], aturan: j[1], kode: j[2], tambahOffline: j[3] === "Ya", aktif: j[4] !== "Tidak", ket: j[5],
    reguler: j[6] === "Ya", minimal: j[7] === "Ya",
  }));
  const jenisMap = {};
  jenisList.forEach((j) => { jenisMap[j.nama] = j; });
  const pertanyaan = (d.pertanyaan && d.pertanyaan.length ? d.pertanyaan : A.PERTANYAAN_DEFAULT)
    .filter((q) => q[5] !== "Tidak")
    .map((q) => ({ no: A.toNum_(q[0]) || 999, teks: String(q[1]), tipe: String(q[2]),
      pilihan: String(q[3]).split(";").map((x) => x.trim()).filter(String), wajib: q[4] === "Ya",
      utama: q[6] === "Ya" && q[2] === "BINTANG" }))
    .sort((a, b) => a.no - b.no);
  if (!pertanyaan.some((q) => q.utama)) {
    const b = pertanyaan.filter((q) => q.tipe === "BINTANG")[0];
    if (b) b.utama = true;
  }
  return { rec: r, aktif: r.getBool("aktif"), data: d, cfg, tampilan, periods, tarif, jenisList, jenisMap, pertanyaan };
}

/** Nomor urut berikutnya (ABS-00001, RS-0001, ...). Panggil di dalam transaksi. */
function nomorBaru(app, awalan, lebar, koleksi) {
  const r = recSetelan(app);
  const seq = json(r, "seq", {});
  const hasil = new DynamicModel({ n: 0 });
  app.db().newQuery("SELECT COALESCE(MAX(CAST(SUBSTR(kode, {:p}) AS INTEGER)), 0) AS n FROM " + koleksi +
    " WHERE kode LIKE {:l}").bind({ p: awalan.length + 1, l: awalan + "%" }).one(hasil);
  const n = Math.max(Number(seq[awalan]) || 0, hasil.n) + 1;
  seq[awalan] = n;
  r.set("seq", seq);
  app.save(r);
  return awalan + String(n).padStart(lebar, "0");
}

// -------------------------------------------------------------- antrean ----
/** Tandai tab laporan perlu dikirim ulang. Ikut transaksi pemanggil. */
function tandai(app, ...tab) {
  tab.forEach((t) => {
    let r = satu(app, "kpg_antrean", "tab = {:t}", { t });
    if (!r) r = baru(app, "kpg_antrean", { tab: t, versi: 0, terkirim: 0 });
    r.set("versi", r.getInt("versi") + 1);
    r.set("berikutnya", 0);
    app.save(r);
  });
}

// ----------------------------------------------------------------- akses ----
/** Peran (kpg_staf.peran) yang boleh masuk tanpa terdaftar di Staff Database. */
const PIMPINAN = ["CEO", "WEB_DEVELOPER", "HRD", "MANAGER"];

/**
 * Email yang boleh masuk portal pengajar: perannya CEO/HRD/MANAGER, atau milik
 * tentor aktif di Staff Database. Email yang dipakai dua tentor tidak ditautkan.
 */
function terdaftar(app, email) {
  const e = String(email || "").trim().toLowerCase();
  if (e.indexOf("@") < 1) return null;
  const akun = satu(app, "kpg_staf", "email = {:e}", { e });
  const peran = akun ? akun.getString("peran") : "";
  const tentor = semua(app, "kpg_tentor", "email = {:e} && aktif = true", "nama", { e });
  if (PIMPINAN.indexOf(peran) < 0 && !tentor.length) return null;
  return { peran, tentor: tentor.length === 1 ? tentor[0] : null, nama: tentor.length ? tentor[0].getString("nama") : "" };
}

/**
 * Akun portal untuk email ini; dibuat kalau belum ada (tanpa mengirim apa pun).
 * `peran` hanya mengisi yang masih kosong, tidak menimpa pilihan yang sudah ada.
 */
function akunStaf(app, email, nama, peran) {
  let r = null;
  try { r = app.findAuthRecordByEmail("kpg_staf", email); } catch (_) { /* belum ada */ }
  const baruDibuat = !r;
  if (baruDibuat) {
    r = new Record(app.findCollectionByNameOrId("kpg_staf"));
    r.setEmail(email);
    r.setPassword($security.randomString(40));
    r.set("name", nama || "");
  }
  const isiPeran = peran && !r.getString("peran");
  if (isiPeran) r.set("peran", peran);
  if (baruDibuat || isiPeran) app.save(r);
  return r;
}

/** Hak orang yang sedang login. Hanya akun portal pengajar (kpg_staf) atau superuser. */
function hak(app, e) {
  // hrd = seluruh panel HRD (CEO, Web Developer, HRD). acc = ACC absen & rekap gaji
  // (+ Manager). input / lihat = dashboard jadwal tentor (+ Manager).
  // aturPeran = mengubah peran orang lain (hanya CEO & Web Developer).
  const h = { aturPeran: false, hrd: false, acc: false, input: false, lihat: false, peran: "", tentor: null, user: null, nama: "", email: "" };
  if (e.hasSuperuserAuth()) {
    h.aturPeran = h.hrd = h.acc = h.input = h.lihat = true;
    h.nama = e.auth.getString("email");
    return h;
  }
  const u = e.auth;
  if (!u || u.collection().name !== "kpg_staf") return h;
  const email = u.email().toLowerCase();
  const t = terdaftar(app, email);
  if (!t) return h;
  h.user = u;
  h.email = email;
  h.nama = email;
  h.peran = t.peran;
  h.aturPeran = t.peran === "CEO" || t.peran === "WEB_DEVELOPER";
  h.hrd = h.aturPeran || t.peran === "HRD";
  h.acc = h.input = h.lihat = h.hrd || t.peran === "MANAGER";
  h.tentor = t.tentor;
  return h;
}

function wajib(e, perlu) {
  const app = e.app;
  const st = setelan(app);
  const h = hak(app, e);
  // HRD boleh bekerja saat modul masih mati (menyiapkan data sebelum dibuka).
  if (!st.aktif && !h.hrd) throw new NotFoundError("Modul ini belum dinyalakan.");
  if (!h.user && !h.hrd) throw new UnauthorizedError("Silakan masuk dulu.");
  if (perlu === "tentor" && !h.tentor) {
    throw new ForbiddenError("Email ini belum terdaftar sebagai tentor di Staff Database. Hubungi HRD.");
  }
  if (perlu === "hrd" && !h.hrd) throw new ForbiddenError("Khusus HRD.");
  if (perlu === "peran" && !h.aturPeran) throw new ForbiddenError("Peran hanya bisa diatur CEO.");
  if (perlu === "acc" && !h.acc) throw new ForbiddenError("Khusus HRD dan Manager.");
  if (perlu === "input" && !h.input) throw new ForbiddenError("Akun ini tidak boleh mengubah data dashboard.");
  if (perlu === "lihat" && !h.lihat) throw new ForbiddenError("Akun ini belum punya akses dashboard.");
  return { app, st, h };
}

// ------------------------------------------------------------- data ----
function tentorKeAturan(r) {
  return {
    kunci: r.getString("kunci"), nama: r.getString("nama"), emails: r.getString("email") ? [r.getString("email")] : [],
    emailsLama: json(r, "emailLama", []), mengajarSejak: r.getString("mengajarSejak"), aktif: r.getBool("aktif"),
    bank: r.getString("bank"), norek: r.getString("norek"), namaRek: r.getString("namaRek"), kodeEval: r.getString("kodeLink"),
  };
}
function daftarTentor(app) {
  return semua(app, "kpg_tentor", "", "nama").map(tentorKeAturan);
}
/** kunci tentor -> nama resmi sekarang (nama di Staff Database bisa berubah). */
function petaNama(tentor) {
  const m = {};
  tentor.forEach((t) => { m[t.kunci] = t.nama; });
  return m;
}

const ISIAN = ["jamMulai", "jamSelesai", "jenisKelas", "review", "soal", "lokasi", "alamat", "jarak", "ppt", "formasi",
  "pasangan", "kelas", "topik", "jmlSiswa", "tambahan", "accTugas", "link", "catatan"];

function namaBukti(r) {
  return [].concat(r.getStringSlice("bukti")).filter(String);
}

/** Record kpg_absen -> bentuk yang dipakai aturan lama. */
function absenKeRec(r) {
  const isian = json(r, "isian", {});
  const rec = {};
  ISIAN.forEach((k) => { rec[k] = isian[k] === undefined ? "" : isian[k]; });
  const link = r.getString("buktiLink").split("\n").filter(String);
  Object.assign(rec, {
    id: r.getString("kode"), tentorKunci: r.getString("tentor"), nama: r.getString("nama"), email: r.getString("email"),
    klaim: r.getString("klaim"), tanggal: r.getString("tanggal"), tanggalKey: r.getString("tanggal"),
    lapor: kunciTanggalPb(r.getString("dilaporkan")), status: r.getString("status"), qc: r.getString("qc"),
    durasiKoreksi: r.getString("durasiKoreksi"), jarakKoreksi: r.getString("jarakKoreksi"),
    tarifManual: r.getString("tarifManual"), catatanHrd: r.getString("catatanHrd"),
    bukti: namaBukti(r).concat(link).join("\n"), durasi: r.getFloat("durasi") || "",
  });
  return rec;
}

function evaluasiKeRec(r) {
  return {
    record: r, sesi: r.getString("sesi"), tentorKunci: r.getString("tentor"), tentor: r.getString("nama"),
    tanggalKey: r.getString("tanggal"), siswa: r.getString("siswa"), rating: r.getString("rating"),
    kelas: r.getString("dariKelas"), valid: r.getString("valid"), catSistem: r.getString("catSistem"),
    perangkat: r.getString("perangkat"),
  };
}

// ------------------------------------------------------- hitung absen ----
/**
 * Sama dengan hitungUlangAbsensi_ lama. kode = daftar kode yang dihitung ulang,
 * null = semua. Baris impor yang nominalnya dikunci tetap memakai angka lama.
 */
function hitungUlang(app, kode, st) {
  st = st || setelan(app);
  const records = semua(app, "kpg_absen", "", "created,kode");
  if (!records.length) return;
  const byNorm = {};
  daftarTentor(app).forEach((t) => { byNorm[A.normNama_(t.nama)] = t; });
  const ctx = { cfg: st.cfg, periods: st.periods, tentorByNorm: byNorm, duplikat: {} };
  const recs = records.map(absenKeRec);
  recs.forEach((rec) => {
    const k = A.kunciDuplikat_(rec);
    if (k) (ctx.duplikat[k] = ctx.duplikat[k] || []).push(rec.id);
  });
  const mau = kode ? {} : null;
  if (kode) kode.forEach((k) => { mau[k] = true; });

  records.forEach((r, i) => {
    const rec = recs[i];
    if (mau && !mau[rec.id]) return;
    const dJam = A.durasiDariJam_(rec.jamMulai, rec.jamSelesai);
    const durasiAsli = isNaN(dJam) ? A.toNum_(rec.durasi) : dJam;
    const durasi = A.toNum_(rec.durasiKoreksi) >= 0 ? A.toNum_(rec.durasiKoreksi) : durasiAsli;
    const jarak = A.toNum_(rec.jarakKoreksi) >= 0 ? A.toNum_(rec.jarakKoreksi) : A.toNum_(rec.jarak);
    const calc = A.hitungNominal_({
      klaim: rec.klaim, jenisKelas: rec.jenisKelas, lokasi: rec.lokasi, review: rec.review, soal: rec.soal,
      ppt: rec.ppt, formasi: rec.formasi, durasi, jarak, qc: A.toNum_(rec.qc),
    }, st.tarif, st.cfg, st.jenisMap);
    rec.durasi = durasi;
    const warn = calc.peringatan.concat(A.validasiBaris_(rec, ctx));
    const p = A.cariPeriode_(st.periods, rec.tanggalKey);
    const manual = A.toNum_(rec.tarifManual);
    const isi = {
      durasi: isNaN(durasiAsli) ? 0 : durasiAsli, periode: p ? p.nama : "", semester: p ? p.semester : "",
      peringatan: warn.join(" | "),
    };
    if (!r.getBool("nominalTerkunci")) {
      isi.dasar = calc.dasar + (manual >= 0 ? " (tarif manual)" : "");
      isi.nominalSistem = calc.nominal;
      isi.nominalFinal = manual >= 0 ? manual : calc.nominal;
    }
    if (!r.getString("kodeEval") && rec.klaim === A.KLAIM_SESI) isi.kodeEval = A.kodeAcak_(8);
    let berubah = false;
    Object.keys(isi).forEach((k) => {
      const lama = typeof isi[k] === "number" ? r.getFloat(k) : r.getString(k);
      if (lama !== isi[k]) { r.set(k, isi[k]); berubah = true; }
    });
    if (berubah) app.save(r);
  });
}

/** Hubungkan evaluasi "belum cocok" ke absen yang baru masuk. */
function cocokkanEvaluasi(app, st) {
  const menunggu = semua(app, "kpg_evaluasi", "valid = {:v} && catSistem = {:c} && sesi = '' && tanggal != ''", "",
    { v: A.PERLU_CEK, c: A.EV_BELUM_COCOK });
  if (!menunggu.length) return;
  const nama = petaNama(daftarTentor(app));
  const abs = semua(app, "kpg_absen", "", "created,kode").map((r) => ({
    id: r.getString("kode"), nama: nama[r.getString("tentor")] || r.getString("nama"), klaim: r.getString("klaim"),
    status: r.getString("status"), tanggalKey: r.getString("tanggal"),
  }));
  menunggu.forEach((r) => {
    const e = evaluasiKeRec(r);
    const a = A.cariSesiUntukEvaluasi_(abs, nama[e.tentorKunci] || e.tentor, e.tanggalKey, 1);
    if (!a) return;
    const hasil = A.statusEvaluasi_(e.siswa, a.id, false, A.anonimSah_(st.cfg, st.periods, a.tanggalKey));
    r.set("sesi", a.id);
    r.set("valid", hasil[0]);
    r.set("catSistem", hasil[1]);
    app.save(r);
  });
}

// ----------------------------------------------------------------- rekap ----
/** Sama dengan hitungRekapPeriode_ lama. */
function hitungRekap(app, p, st) {
  st = st || setelan(app);
  cocokkanEvaluasi(app, st);
  const tentor = daftarTentor(app);
  const nama = petaNama(tentor);
  const namaUntuk = (r) => nama[r.getString("tentor")] || r.getString("nama");

  const regulerSesi = {};
  const absensi = semua(app, "kpg_absen", "", "created,kode").map((r) => {
    const isian = json(r, "isian", {});
    const j = r.getString("klaim") === A.KLAIM_SESI ? st.jenisMap[String(isian.jenisKelas)] : null;
    if (j && j.reguler) regulerSesi[r.getString("kode")] = true;
    return { nama: namaUntuk(r), klaim: r.getString("klaim"), tanggalKey: r.getString("tanggal"), status: r.getString("status"),
      nominalFinal: r.getFloat("nominalFinal"), reguler: !!(j && j.reguler), minimal: !!(j && j.minimal) };
  });
  const pelanggaran = semua(app, "kpg_pelanggaran", "", "tanggal,kode").map((r) => ({
    nama: namaUntuk(r), tanggalKey: r.getString("tanggal"), poin: r.getFloat("poin"), denda: r.getFloat("denda"),
    integritas: r.getBool("integritas"),
  }));
  const evaluasi = semua(app, "kpg_evaluasi", "tanggal >= {:a} && tanggal <= {:b}", "created",
    { a: p.mulai, b: p.selesai }).map((r) => {
    const e = evaluasiKeRec(r);
    e.tentor = namaUntuk(r);
    return e;
  });
  const rating = {};
  const otomatis = A.ringkasRating_(evaluasi, p, regulerSesi);
  Object.keys(otomatis).forEach((n) => { rating[n] = otomatis[n]; });
  semua(app, "kpg_penghargaan", "periode = {:p}", "created", { p: p.nama }).forEach((r) => {
    const n = namaUntuk(r);
    const m = rating[n] = rating[n] || {};
    m.awards = r.getFloat("awards");
    m.medali = r.getString("medali");
    if (r.getString("n5") !== "") m.n5 = r.getString("n5");
    if (r.getString("nPertemuan5") !== "") m.nPertemuan5 = r.getString("nPertemuan5");
  });
  return A.hitungRekap_(p, absensi, pelanggaran, rating, tentor, st.periods, st.cfg, { hariIni: hariIni() });
}

/** Simpan hasil rekap ke kpg_rekap untuk periode yang terdampak (null = semua). */
function perbaruiRekap(app, semester, st) {
  st = st || setelan(app);
  const tentor = daftarTentor(app);
  const kunciDari = {};
  tentor.forEach((t) => { kunciDari[t.nama] = t.kunci; });
  let berubah = false;
  st.periods.filter((p) => !semester || p.semester === semester).forEach((p) => {
    const lama = {};
    semua(app, "kpg_rekap", "periode = {:p}", "", { p: p.nama }).forEach((r) => { lama[r.getString("tentor")] = r; });
    hitungRekap(app, p, st).forEach((x) => {
      const k = kunciDari[x.nama] || A.normNama_(x.nama);
      const r = lama[k] || baru(app, "kpg_rekap", { periode: p.nama, tentor: k });
      delete lama[k];
      const teks = JSON.stringify(x);
      if (!r.isNew() && JSON.stringify(json(r, "data", {})) === teks) return;
      r.set("nama", x.nama);
      r.set("data", x);
      app.save(r);
      berubah = true;
    });
    Object.keys(lama).forEach((k) => { app.delete(lama[k]); berubah = true; });
  });
  if (berubah) tandai(app, "Rekap Gaji");
}

function semesterDari(st, tanggal) {
  const p = A.cariPeriode_(st.periods, tanggal);
  return p ? p.semester : null;
}
/** Perbarui rekap semester dari tanggal-tanggal yang disentuh. */
function perbaruiUntuk(app, st, ...tanggal) {
  const sem = {};
  tanggal.forEach((t) => { const x = semesterDari(st, t); if (x) sem[x] = true; });
  Object.keys(sem).forEach((x) => perbaruiRekap(app, x, st));
}

function periodeAktif(st, tanggal) {
  return A.cariPeriode_(st.periods, tanggal) ||
    st.periods.filter((x) => x.selesai < tanggal).slice(-1)[0] || st.periods[0] || null;
}

module.exports = { akunStaf,
  A, TAB, ISIAN, semua, satu, baru, json, s, hariIni, kunciTanggalPb, recSetelan, setelan, nomorBaru, tandai, terdaftar, hak, wajib,
  tentorKeAturan, daftarTentor, petaNama, namaBukti, absenKeRec, evaluasiKeRec, hitungUlang, cocokkanEvaluasi, hitungRekap,
  perbaruiRekap, perbaruiUntuk, periodeAktif,
};
