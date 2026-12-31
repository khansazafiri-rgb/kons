// PANEL HRD. Port dari bagian "Panel HRD" di apps-script/absensi-gaji/Web.gs,
// ditambah isian yang dulu diketik langsung di sheet (Pelanggaran, Penghargaan,
// Tentor) dan pengelolaan akses.

const I = require(`${__hooks}/kepegawaian-inti.js`);
const A = I.A;
const s = I.s;

const badan = (e) => e.requestInfo().body || {};

function angkaOpsional(v, label, maks) {
  const t = String(v === undefined || v === null ? "" : v).trim().replace(",", ".");
  if (t === "") return "";
  const n = Number(t);
  if (!(n >= 0) || (maks && n > maks)) throw new BadRequestError(label + " tidak valid.");
  return String(n);
}

function absenKeAdmin(r, nama) {
  const rec = I.absenKeRec(r);
  return {
    id: rec.id, pbId: r.id, lapor: r.getString("dilaporkan"), email: rec.email, nama: nama[rec.tentorKunci] || rec.nama,
    klaim: rec.klaim, tanggal: rec.tanggalKey, jamMulai: rec.jamMulai, jamSelesai: rec.jamSelesai, durasi: rec.durasi,
    jenis: rec.jenisKelas, review: rec.review, soal: rec.soal, lokasi: rec.lokasi, alamat: rec.alamat, jarak: rec.jarak,
    ppt: rec.ppt, formasi: rec.formasi, pasangan: rec.pasangan, kelas: rec.kelas, topik: rec.topik, jmlSiswa: rec.jmlSiswa,
    tambahan: rec.tambahan, accTugas: rec.accTugas, bukti: I.namaBukti(r),
    buktiLink: r.getString("buktiLink").split("\n").filter(String), link: rec.link, catatan: rec.catatan,
    riwayatEdit: r.getString("riwayatEdit"), qc: rec.qc, durasiKoreksi: rec.durasiKoreksi, jarakKoreksi: rec.jarakKoreksi,
    tarifManual: rec.tarifManual, status: rec.status || A.S_TUNGGU, catatanHrd: rec.catatanHrd, periode: r.getString("periode"),
    dasar: r.getString("dasar"), nominalSistem: r.getFloat("nominalSistem"), nominal: r.getFloat("nominalFinal"),
    peringatan: r.getString("peringatan").split(" | ").filter(String),
  };
}

function boot(e) {
  const { app, st, h } = I.wajib(e, "hrd");
  const p = I.periodeAktif(st, I.hariIni());
  return e.json(200, {
    nama: h.nama, aktif: st.aktif,
    periode: st.periods.map((x) => ({ nama: x.nama, mulai: x.mulai, selesai: x.selesai, semester: x.semester })),
    periodeAktif: p ? p.nama : "", status: A.STATUS, pelanggaranRef: A.PELANGGARAN_REF,
    tentor: I.daftarTentor(app).map((t) => ({ kunci: t.kunci, nama: t.nama, aktif: t.aktif })),
    antrean: I.semua(app, "kpg_antrean", "", "tab").map((r) => ({
      tab: r.getString("tab"), tertunda: r.getInt("versi") > r.getInt("terkirim"), percobaan: r.getInt("percobaan"),
      galat: r.getString("galat"), waktuKirim: r.getString("waktuKirim"),
    })),
    statusSinkron: I.json(st.rec, "status", {}),
  });
}

function daftarAbsen(e) {
  const { app, st } = I.wajib(e, "hrd");
  const q = e.requestInfo().query;
  const p = st.periods.filter((x) => x.nama === q.periode)[0] || null;
  const cari = A.normNama_(String(q.cari || "")).slice(0, 60);
  const nama = I.petaNama(I.daftarTentor(app));
  const semua = I.semua(app, "kpg_absen", p ? "tanggal >= {:a} && tanggal <= {:b}" : "", "",
    p ? { a: p.mulai, b: p.selesai } : {})
    .map((r) => absenKeAdmin(r, nama))
    .filter((a) => !cari || A.normNama_(a.nama + " " + a.topik + " " + a.kelas + " " + a.id).indexOf(cari) >= 0);
  const hitung = {};
  A.STATUS.forEach((x) => { hitung[x] = 0; });
  semua.forEach((a) => { hitung[a.status] = (hitung[a.status] || 0) + 1; });
  const daftar = semua.filter((a) => !q.status || q.status === "Semua" || a.status === q.status);
  const tunggu = q.status === A.S_TUNGGU;
  daftar.sort((a, b) => {
    if (a.tanggal !== b.tanggal) return (a.tanggal < b.tanggal ? -1 : 1) * (tunggu ? 1 : -1);
    return a.id < b.id ? -1 : 1;
  });
  return e.json(200, { hitung, total: daftar.length, daftar: daftar.slice(0, 150) });
}

function simpanAbsen(e) {
  const { app, st, h } = I.wajib(e, "hrd");
  const kode = e.request.pathValue("kode");
  const d = badan(e);
  const nilai = {
    qc: angkaOpsional(d.qc, "Nilai QC", 12), durasiKoreksi: angkaOpsional(d.durasiKoreksi, "Koreksi durasi", 600),
    jarakKoreksi: angkaOpsional(d.jarakKoreksi, "Koreksi jarak", 500),
    tarifManual: angkaOpsional(d.tarifManual, "Tarif manual", 100000000),
  };
  const status = A.STATUS.indexOf(d.status) >= 0 ? d.status : A.S_TUNGGU;
  const catatan = s(d.catatanHrd, 1000);
  if ((status === A.S_REVISI || status === A.S_TOLAK) && !catatan) {
    throw new BadRequestError("Isi Catatan HRD dulu supaya tentor tahu apa yang harus diperbaiki / alasan ditolak.");
  }
  let ada = true;
  app.runInTransaction((tx) => {
    const r = I.satu(tx, "kpg_absen", "kode = {:k}", { k: kode });
    if (!r) { ada = false; return; }
    // Mengubah angka koreksi membuka kunci nominal impor: dihitung ulang.
    if (Object.keys(nilai).some((k) => r.getString(k) !== nilai[k])) r.set("nominalTerkunci", false);
    Object.keys(nilai).forEach((k) => r.set(k, nilai[k]));
    r.set("status", status);
    r.set("catatanHrd", catatan);
    r.set("diputusOleh", h.nama);
    tx.save(r);
    I.hitungUlang(tx, [kode], st);
    I.tandai(tx, "Absensi");
    I.perbaruiUntuk(tx, st, r.getString("tanggal"));
  });
  if (!ada) throw new NotFoundError("Absen tidak ditemukan (mungkin sudah dihapus).");
  return e.json(200, { absen: absenKeAdmin(I.satu(app, "kpg_absen", "kode = {:k}", { k: kode }),
    I.petaNama(I.daftarTentor(app))) });
}

/** ACC banyak sekaligus, hanya yang masih "Menunggu ACC". */
function setujuiBanyak(e) {
  const { app, st, h } = I.wajib(e, "hrd");
  const ids = [].concat(badan(e).ids || []).slice(0, 300).map(String);
  let jumlah = 0;
  app.runInTransaction((tx) => {
    const kode = [], tanggal = [];
    ids.forEach((id) => {
      const r = I.satu(tx, "kpg_absen", "kode = {:k}", { k: id });
      if (!r || (r.getString("status") || A.S_TUNGGU) !== A.S_TUNGGU) return;
      r.set("status", A.S_OK);
      r.set("diputusOleh", h.nama);
      tx.save(r);
      kode.push(id);
      tanggal.push(r.getString("tanggal"));
    });
    jumlah = kode.length;
    if (!jumlah) return;
    I.hitungUlang(tx, kode, st);
    I.tandai(tx, "Absensi");
    I.perbaruiUntuk(tx, st, ...tanggal);
  });
  return e.json(200, { jumlah });
}

/** Hapus absen; rating siswa untuk sesi itu tidak dihitung lagi. */
function hapusAbsen(e) {
  const { app, st, h } = I.wajib(e, "hrd");
  const kode = e.request.pathValue("kode");
  let ada = true, nEval = 0;
  app.runInTransaction((tx) => {
    const r = I.satu(tx, "kpg_absen", "kode = {:k}", { k: kode });
    if (!r) { ada = false; return; }
    const tanggal = r.getString("tanggal");
    tx.delete(r);
    I.semua(tx, "kpg_evaluasi", "sesi = {:s} && valid != {:t}", "", { s: kode, t: A.TIDAK }).forEach((ev) => {
      ev.set("valid", A.TIDAK);
      ev.set("catHrd", "Absen " + kode + " dihapus HRD");
      tx.save(ev);
      nEval++;
    });
    const lain = I.semua(tx, "kpg_absen", "peringatan ~ {:k}", "", { k: kode }).map((x) => x.getString("kode"));
    if (lain.length) I.hitungUlang(tx, lain, st);
    I.tandai(tx, "Absensi", "Evaluasi");
    I.perbaruiUntuk(tx, st, tanggal);
  });
  if (!ada) throw new NotFoundError("Absen tidak ditemukan (mungkin sudah dihapus).");
  app.logger().info("Absen dihapus", "kode", kode, "oleh", h.nama);
  return e.json(200, { nEval });
}

function rekap(e) {
  const { app, st } = I.wajib(e, "hrd");
  const nama = e.requestInfo().query.periode;
  const p = st.periods.filter((x) => x.nama === nama)[0] || I.periodeAktif(st, I.hariIni());
  if (!p) throw new BadRequestError("Belum ada periode gaji.");
  let rows = [];
  app.runInTransaction((tx) => {
    I.perbaruiRekap(tx, p.semester, st);
    rows = I.semua(tx, "kpg_rekap", "periode = {:p}", "nama", { p: p.nama }).map((r) => I.json(r, "data", {}));
  });
  return e.json(200, { periode: p, rows });
}

// ------------------------------------------------------------- evaluasi ----
function daftarEvaluasi(e) {
  const { app } = I.wajib(e, "hrd");
  const semua = I.semua(app, "kpg_evaluasi", "valid = {:v}", "-waktu,-created", { v: A.PERLU_CEK });
  return e.json(200, {
    total: semua.length,
    daftar: semua.slice(0, 150).map((r) => ({
      id: r.getString("kode"), waktu: r.getString("waktu"), sesi: r.getString("sesi"), tentor: r.getString("nama"),
      kelas: r.getString("dariKelas"), topik: r.getString("topik"), tanggal: r.getString("tanggal"),
      siswa: r.getString("siswa"), rating: A.toNum_(r.getString("rating")) || "", catSistem: r.getString("catSistem"),
      jawaban: I.json(r, "jawaban", {}),
    })),
  });
}

function validEvaluasi(e) {
  const { app, st, h } = I.wajib(e, "hrd");
  const d = badan(e);
  if ([A.YA, A.TIDAK].indexOf(d.valid) < 0) throw new BadRequestError("Pilihan tidak valid.");
  let ada = true;
  app.runInTransaction((tx) => {
    const r = I.satu(tx, "kpg_evaluasi", "kode = {:k}", { k: e.request.pathValue("kode") });
    if (!r) { ada = false; return; }
    r.set("valid", d.valid);
    r.set("catHrd", s(d.catatan, 300) || "Dicek via Panel HRD oleh " + h.nama);
    tx.save(r);
    I.tandai(tx, "Evaluasi");
    I.perbaruiUntuk(tx, st, r.getString("tanggal"));
  });
  if (!ada) throw new NotFoundError("Evaluasi tidak ditemukan.");
  return e.json(200, { ok: true });
}

// ----------------------------------------------------------- pelanggaran ----
function pelanggaranKeJson(r) {
  return { id: r.getString("kode"), tentor: r.getString("tentor"), nama: r.getString("nama"), tanggal: r.getString("tanggal"),
    jenis: r.getString("jenis"), poin: r.getFloat("poin"), denda: r.getFloat("denda"), integritas: r.getBool("integritas"),
    keterangan: r.getString("keterangan") };
}

function daftarPelanggaran(e) {
  const { app } = I.wajib(e, "hrd");
  return e.json(200, { daftar: I.semua(app, "kpg_pelanggaran", "", "-tanggal,-kode").slice(0, 300).map(pelanggaranKeJson) });
}

function tambahPelanggaran(e) {
  const { app, st, h } = I.wajib(e, "hrd");
  const d = badan(e);
  const t = I.satu(app, "kpg_tentor", "kunci = {:k}", { k: s(d.tentor, 200) });
  if (!t) throw new BadRequestError("Pilih tentornya dulu.");
  const jenis = s(d.jenis, 300);
  if (!jenis) throw new BadRequestError("Jenis pelanggaran belum diisi.");
  const ref = A.PELANGGARAN_REF.filter((x) => x[0] === jenis)[0];
  const kosong = (v) => v === undefined || v === null || v === "";
  const poin = Number(kosong(d.poin) && ref ? ref[1] : d.poin || 0);
  const denda = Number(kosong(d.denda) && ref ? ref[2] : d.denda || 0);
  if (!(poin >= 0 && poin <= 12)) throw new BadRequestError("Poin harus 0 sampai 12.");
  if (!(denda >= 0 && denda <= 100000000)) throw new BadRequestError("Denda tidak valid.");
  const tanggal = A.keyTanggal_(s(d.tanggal, 10)) || I.hariIni();
  const kunciKirim = s(d.kunciKirim, 40).replace(/[^A-Za-z0-9-]/g, "");
  let kode = kunciKirim ? "PL-K-" + kunciKirim : "";
  app.runInTransaction((tx) => {
    if (kode && I.satu(tx, "kpg_pelanggaran", "kode = {:k}", { k: kode })) return; // kirim ulang
    if (!kode) kode = I.nomorBaru(tx, "PL-", 4, "kpg_pelanggaran");
    tx.save(I.baru(tx, "kpg_pelanggaran", {
      kode, tentor: t.getString("kunci"), nama: t.getString("nama"), tanggal, jenis, poin, denda,
      integritas: d.integritas === undefined ? !!(ref && ref[3] === A.YA) : d.integritas === true,
      keterangan: s(d.keterangan, 2000), oleh: h.nama,
    }));
    I.tandai(tx, "Pelanggaran");
    I.perbaruiUntuk(tx, st, tanggal);
  });
  return e.json(200, { id: kode });
}

function hapusPelanggaran(e) {
  const { app, st } = I.wajib(e, "hrd");
  app.runInTransaction((tx) => {
    const r = I.satu(tx, "kpg_pelanggaran", "kode = {:k}", { k: e.request.pathValue("kode") });
    if (!r) return;
    const tanggal = r.getString("tanggal");
    tx.delete(r);
    I.tandai(tx, "Pelanggaran");
    I.perbaruiUntuk(tx, st, tanggal);
  });
  return e.json(200, { ok: true });
}

// ----------------------------------------------------------- penghargaan ----
function daftarPenghargaan(e) {
  const { app } = I.wajib(e, "hrd");
  return e.json(200, { daftar: I.semua(app, "kpg_penghargaan", "", "periode,nama").map((r) => ({
    periode: r.getString("periode"), tentor: r.getString("tentor"), nama: r.getString("nama"), awards: r.getFloat("awards"),
    medali: r.getString("medali"), n5: r.getString("n5"), nPertemuan5: r.getString("nPertemuan5"),
    catatan: r.getString("catatan"),
  })) });
}

function simpanPenghargaan(e) {
  const { app, st } = I.wajib(e, "hrd");
  const d = badan(e);
  const p = st.periods.filter((x) => x.nama === d.periode)[0];
  if (!p) throw new BadRequestError("Periode tidak dikenal.");
  const t = I.satu(app, "kpg_tentor", "kunci = {:k}", { k: s(d.tentor, 200) });
  if (!t) throw new BadRequestError("Pilih tentornya dulu.");
  const medali = A.MEDALI.indexOf(d.medali) >= 0 ? d.medali : "";
  const isi = {
    periode: p.nama, tentor: t.getString("kunci"), nama: t.getString("nama"),
    awards: Number(angkaOpsional(d.awards, "Jumlah kategori", 20) || 0), medali,
    n5: angkaOpsional(d.n5, "Koreksi rating", 100000), nPertemuan5: angkaOpsional(d.nPertemuan5, "Koreksi pertemuan", 100000),
    catatan: s(d.catatan, 500),
  };
  app.runInTransaction((tx) => {
    const r = I.satu(tx, "kpg_penghargaan", "periode = {:p} && tentor = {:t}", { p: isi.periode, t: isi.tentor });
    const kosong = !isi.awards && !isi.medali && isi.n5 === "" && isi.nPertemuan5 === "" && !isi.catatan;
    if (kosong) { if (r) tx.delete(r); }
    else {
      const x = r || I.baru(tx, "kpg_penghargaan", {});
      Object.keys(isi).forEach((k) => x.set(k, isi[k]));
      tx.save(x);
    }
    I.perbaruiRekap(tx, p.semester, st);
  });
  return e.json(200, { ok: true });
}

// --------------------------------------------------- tentor & tautan akun ----
function daftarTentor(e) {
  const { app } = I.wajib(e, "hrd");
  const akun = {};
  const daftar = I.semua(app, "kpg_tentor", "", "nama").map((r) => {
    const uid = r.getString("user");
    let tertaut = null, calon = null;
    if (uid) {
      try {
        const u = app.findRecordById("users", uid);
        tertaut = { id: u.id, email: u.email(), nama: u.getString("name") };
      } catch (_) { /* akun sudah dihapus */ }
    } else if (r.getString("email")) {
      try {
        const u = app.findAuthRecordByEmail("users", r.getString("email"));
        calon = { id: u.id, email: u.email(), nama: u.getString("name"), peran: u.getString("role"),
          terverifikasi: u.getBool("verified"), dibuat: u.getString("created"), menunggu: u.getBool("signupPending") };
      } catch (_) { /* belum punya akun */ }
    }
    akun[uid] = true;
    return { kunci: r.getString("kunci"), nama: r.getString("nama"), email: r.getString("email"),
      emailLama: I.json(r, "emailLama", []), mengajarSejak: r.getString("mengajarSejak"),
      semester: A.hitungSemesterAktif_(r.getString("mengajarSejak"), I.hariIni()) || "",
      semesterKoreksi: r.getString("semesterKoreksi"), aktif: r.getBool("aktif"), bank: r.getString("bank"),
      norek: r.getString("norek"), namaRek: r.getString("namaRek"), kodeLink: r.getString("kodeLink"), tertaut, calon };
  });
  return e.json(200, { daftar });
}

/** {tentor: kunci, user: id | email | ""} — "" memutus tautan. */
function tautkan(e) {
  const { app } = I.wajib(e, "hrd");
  const d = badan(e);
  const pasangan = d.banyak ? [].concat(d.banyak) : [d];
  let jumlah = 0;
  app.runInTransaction((tx) => {
    pasangan.slice(0, 500).forEach((x) => {
      const t = I.satu(tx, "kpg_tentor", "kunci = {:k}", { k: s(x.tentor, 200) });
      if (!t) return;
      let uid = "";
      const cari = s(x.user, 200);
      if (cari) {
        let u = null;
        try { u = cari.indexOf("@") > 0 ? tx.findAuthRecordByEmail("users", cari) : tx.findRecordById("users", cari); }
        catch (_) { throw new BadRequestError("Akun " + cari + " tidak ditemukan."); }
        const dipakai = I.satu(tx, "kpg_tentor", "user = {:u} && kunci != {:k}", { u: u.id, k: t.getString("kunci") });
        if (dipakai) throw new BadRequestError("Akun itu sudah ditautkan ke " + dipakai.getString("nama") + ".");
        uid = u.id;
      }
      t.set("user", uid);
      tx.save(t);
      jumlah++;
    });
  });
  return e.json(200, { jumlah });
}

// ----------------------------------------------------------------- akses ----
function daftarAkses(e) {
  const { app } = I.wajib(e, "hrd");
  return e.json(200, { daftar: I.semua(app, "kpg_akses", "", "peran").map((r) => {
    let email = "", nama = "";
    try {
      const u = app.findRecordById("users", r.getString("user"));
      email = u.email(); nama = u.getString("name");
    } catch (_) { nama = "(akun terhapus)"; }
    return { user: r.getString("user"), peran: r.getString("peran"), email, nama };
  }) });
}

/** {email, peran: HRD|INPUT|LIHAT|""} */
function aturAkses(e) {
  const { app, h } = I.wajib(e, "hrd");
  const d = badan(e);
  const peran = s(d.peran, 10);
  if (peran && ["HRD", "INPUT", "LIHAT"].indexOf(peran) < 0) throw new BadRequestError("Peran tidak dikenal.");
  let uid = s(d.user, 30);
  if (!uid) {
    try { uid = app.findAuthRecordByEmail("users", s(d.email, 200)).id; }
    catch (_) { throw new BadRequestError("Belum ada akun PCV dengan email itu."); }
  }
  if (h.user && h.user.id === uid && peran !== "HRD") {
    throw new BadRequestError("Akses HRD milikmu sendiri hanya bisa dicabut oleh HRD lain.");
  }
  app.runInTransaction((tx) => {
    const r = I.satu(tx, "kpg_akses", "user = {:u}", { u: uid });
    if (!peran) { if (r) tx.delete(r); return; }
    const x = r || I.baru(tx, "kpg_akses", { user: uid });
    x.set("peran", peran);
    tx.save(x);
  });
  return e.json(200, { ok: true });
}

// --------------------------------------------------------------- setelan ----
const KUNCI_GOOGLE = ["staffSheetId", "staffTab", "configSheetId", "tabPengaturan", "tabTarif", "tabJenis", "tabPertanyaan",
  "reportSheetId", "awalanTab"];

/** Terima URL spreadsheet utuh maupun ID-nya saja. */
const idSheet = (v) => { const t = s(v, 300); const m = t.match(/\/d\/([\w-]{20,})/); return m ? m[1] : t; };

function ambilSetelan(e) {
  const { app, st } = I.wajib(e, "hrd");
  const G = require(`${__hooks}/kepegawaian-google.js`);
  return e.json(200, {
    aktif: st.aktif, google: G.setelanSumber(st), cfg: st.cfg, tampilan: st.tampilan,
    periode: st.periods.map((p) => [p.nama, p.semester, p.mulai, p.selesai]),
    email: { tentor: st.data.emailTentor !== false, hrd: st.data.emailHrd !== false },
    dashboard: require(`${__hooks}/kepegawaian-dash.js`).aturan(st),
    status: I.json(st.rec, "status", {}),
  });
}

/** Sebagian saja boleh dikirim: {aktif?, google?, cfg?, tampilan?, periode?, email?, dashboard?} */
function simpanSetelan(e) {
  const { app } = I.wajib(e, "hrd");
  const K = require(`${__hooks}/kepegawaian-konfig.js`);
  const d = badan(e);
  app.runInTransaction((tx) => {
    const r = I.recSetelan(tx);
    const data = I.json(r, "data", {});
    const lama = I.setelan(tx);
    if (d.google) {
      data.google = data.google || {};
      KUNCI_GOOGLE.forEach((k) => {
        if (d.google[k] === undefined) return;
        data.google[k] = /SheetId$/.test(k) ? idSheet(d.google[k]) : String(d.google[k]).slice(0, 100);
      });
    }
    if (d.tampilan) {
      data.tampilan = data.tampilan || {};
      A.TAMPILAN_DEFAULT.forEach((t) => {
        if (d.tampilan[t[0]] !== undefined) data.tampilan[t[0]] = String(d.tampilan[t[0]]).slice(0, 500);
      });
    }
    if (d.email) {
      data.emailTentor = d.email.tentor !== false;
      data.emailHrd = d.email.hrd !== false;
    }
    if (d.dashboard) {
      const J = require(`${__hooks}/kepegawaian-jadwal.js`);
      data.dash = data.dash || {};
      [J.K.KAP, J.K.JAM, J.K.P_TELAT, J.K.P_TANPA, J.K.BERLAKU].forEach((k) => {
        const v = d.dashboard[k];
        if (v === undefined || v === "") return;
        if (k === J.K.BERLAKU) {
          if (!J.bacaWaktu_(v)) throw new BadRequestError('"' + k + '" harus yyyy-mm-dd.');
          data.dash[k] = String(v).slice(0, 10);
        } else {
          const n = Number(v);
          if (!(n >= 0 && n <= 1000)) throw new BadRequestError('"' + k + '" harus angka 0 atau lebih.');
          data.dash[k] = n;
        }
      });
    }
    let hitung = false;
    if (d.cfg || d.periode) {
      const rows = [];
      A.CFG_DEFAULT.forEach((x) => {
        if (d.cfg && d.cfg[x[0]] !== undefined) rows.push([x[0], d.cfg[x[0]]]);
      });
      const h = K.bacaPengaturan(rows.concat((d.periode || []).map((p) => ["", "", "", p[0], p[1], p[2], p[3]])));
      const gabung = {
        cfg: Object.assign({}, lama.cfg, h.cfg),
        periode: d.periode ? h.periode : lama.periods.map((p) => [p.nama, p.semester, p.mulai, p.selesai]),
        tarif: lama.tarif.map((t) => [t.kode, "", t.min, t.max, t.nominal]), jenis: data.jenis || A.JENIS_DEFAULT,
        pertanyaan: data.pertanyaan || A.PERTANYAAN_DEFAULT,
      };
      const galat = h.galat.concat(K.periksa(gabung));
      if (galat.length) throw new BadRequestError(galat[0]);
      data.cfg = Object.assign({}, data.cfg || {}, h.cfg);
      if (d.periode) data.periode = h.periode;
      hitung = true;
    }
    if (d.aktif !== undefined) r.set("aktif", d.aktif === true);
    r.set("data", data);
    tx.save(r);
    if (hitung) {
      const st = I.setelan(tx);
      I.hitungUlang(tx, null, st);
      I.perbaruiRekap(tx, null, st);
      I.tandai(tx, "Absensi", "Rekap Gaji");
    }
  });
  return ambilSetelan(e);
}

// ---------------------------------------------------------------- google ----
function google(e) {
  const { app } = I.wajib(e, "hrd");
  const G = require(`${__hooks}/kepegawaian-google.js`);
  const aksi = e.request.pathValue("aksi");
  const d = badan(e);
  if (aksi === "staff") return e.json(200, G.sinkronStaff(app));
  if (aksi === "konfigurasi") return e.json(200, G.tarikKonfigurasi(app, d.terapkan === true, s(d.sidik, 80)));
  if (aksi === "jadwal") return e.json(200, G.sinkronJadwal(app, d.ulang === true));
  if (aksi === "laporan") {
    if (d.semua === true) I.tandai(app, ...I.TAB);
    return e.json(200, G.kirimLaporan(app, true));
  }
  throw new NotFoundError("Aksi tidak dikenal.");
}

// ----------------------------------------------------------------- impor ----
function impor(e) {
  const { app } = I.wajib(e, "hrd");
  const d = badan(e);
  const o = { dari: s(d.dari, 10), periode: s(d.periode, 100), konfigurasi: d.konfigurasi !== false,
    terapkan: d.terapkan === true, sidik: s(d.sidik, 80) };
  ["absensiSheetId", "dashboardSheetId", "formAbsenSheetId", "formEvaluasiSheetId"].forEach((k) => { o[k] = idSheet(d[k]); });
  return e.json(200, require(`${__hooks}/kepegawaian-impor.js`).jalankan(app, o));
}

module.exports = {
  impor, ambilSetelan, simpanSetelan, google,
  boot, daftarAbsen, simpanAbsen, setujuiBanyak, hapusAbsen, rekap, daftarEvaluasi, validEvaluasi, daftarPelanggaran,
  tambahPelanggaran, hapusPelanggaran, daftarPenghargaan, simpanPenghargaan, daftarTentor, tautkan, daftarAkses, aturAkses,
};
