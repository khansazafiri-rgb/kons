// ALUR TENTOR (absen, edit, riwayat, bukti) DAN SISWA (evaluasi).
// Port dari apps-script/absensi-gaji/Web.gs.

const I = require(`${__hooks}/kepegawaian-inti.js`);
const A = I.A;
const s = I.s;

const FIELD_TENTOR = ["tanggal", "jamMulai", "jamSelesai", "jenisKelas", "review", "soal", "lokasi", "alamat", "jarak", "ppt",
  "formasi", "pasangan", "kelas", "topik", "jmlSiswa", "tambahan", "accTugas", "link", "catatan"];
const LABEL_FIELD = { tanggal: "Tanggal", jamMulai: "Jam mulai", jamSelesai: "Jam selesai", jenisKelas: "Jenis kelas",
  review: "Review ujian", soal: "Jumlah soal", lokasi: "Lokasi", alamat: "Alamat", jarak: "Jarak (km)", ppt: "PPT", formasi: "Formasi",
  pasangan: "Pasangan", kelas: "Kelas/siswa", topik: "Topik", jmlSiswa: "Siswa hadir", tambahan: "Kelas tambahan",
  accTugas: "ACC tugas oleh", link: "Link", catatan: "Catatan" };
const FIELD_SESI_SAJA = ["jamMulai", "jamSelesai", "jenisKelas", "review", "soal", "lokasi", "alamat", "jarak", "ppt", "formasi",
  "pasangan", "jmlSiswa", "tambahan"];

/** Isi permintaan: JSON biasa, atau multipart dengan kolom "data" + berkas "bukti". */
function isiPermintaan(e) {
  const body = e.requestInfo().body || {};
  if (typeof body.data === "string") {
    try { return JSON.parse(body.data); } catch (_) { throw new BadRequestError("Isian tidak terbaca."); }
  }
  return body;
}
function berkas(e, nama) {
  const ct = String(e.request.header.get("Content-Type") || "");
  if (ct.indexOf("multipart/") !== 0) return [];
  try {
    return [].concat(e.findUploadedFiles(nama)).filter(Boolean);
  } catch (_) {
    return [];
  }
}

function bersihkanInput(d) {
  d = d || {};
  return {
    klaim: s(d.klaim, 40), tanggal: s(d.tanggal, 10), jamMulai: s(d.jamMulai, 5), jamSelesai: s(d.jamSelesai, 5),
    jenisKelas: s(d.jenisKelas, 120), review: d.review === A.YA ? A.YA : A.TIDAK, soal: A.SOAL.indexOf(d.soal) >= 0 ? d.soal : "",
    lokasi: s(d.lokasi, 120), alamat: s(d.alamat, 300), jarak: s(d.jarak, 8).replace(",", "."),
    ppt: s(d.ppt, 120), formasi: d.formasi === A.F_PASANG ? A.F_PASANG : A.F_SENDIRI, pasangan: s(d.pasangan, 120),
    kelas: s(d.kelas, 200), topik: s(d.topik, 1000), jmlSiswa: s(d.jmlSiswa, 4),
    tambahan: d.tambahan === A.YA ? A.YA : A.TIDAK,
    accTugas: s(d.accTugas, 200), link: s(d.link, 500), catatan: s(d.catatan, 1000),
    buktiLama: Array.isArray(d.buktiLama) ? d.buktiLama.map((x) => s(x, 500)).filter(String).slice(0, 6) : [],
  };
}

/** Kosongkan kolom yang tidak relevan dengan jenis klaim (rapikanRec_ lama). */
function rapikan(d, jenisAktif) {
  const rec = {};
  FIELD_TENTOR.forEach((k) => { rec[k] = d[k]; });
  rec.tanggal = A.keyTanggal_(d.tanggal);
  rec.jarak = A.toNum_(d.jarak) >= 0 ? A.toNum_(d.jarak) : "";
  rec.jmlSiswa = A.toNum_(d.jmlSiswa) >= 0 ? A.toNum_(d.jmlSiswa) : "";
  if (d.klaim === A.KLAIM_TUGAS) {
    FIELD_SESI_SAJA.forEach((k) => { rec[k] = ""; });
  } else {
    rec.accTugas = "";
    const jenis = jenisAktif[d.jenisKelas];
    if (!(jenis && (jenis.aturan === A.A_TRAMED || d.review === A.YA))) { rec.formasi = A.F_SENDIRI; rec.pasangan = ""; }
    if (d.lokasi !== A.L_SISWA) { rec.alamat = ""; rec.jarak = ""; }
  }
  return rec;
}

function jenisAktif(st) {
  const m = {};
  st.jenisList.forEach((j) => { if (j.aktif) m[j.nama] = j; });
  return m;
}

/** Link Google Drive -> link gambar langsung (urlGambar_ lama). */
function urlGambar(v) {
  const u = String(v || "").trim();
  const m = u.match(/\/d\/([\w-]{20,})/) || u.match(/[?&]id=([\w-]{20,})/);
  if (m && /drive\.google|docs\.google/.test(u)) return "https://lh3.googleusercontent.com/d/" + m[1];
  return /^https:\/\//.test(u) ? u : "";
}
const warna = (v, cadangan) => (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(String(v || "").trim()) ? String(v).trim() : cadangan);

function tampilanPublik(st) {
  const t = st.tampilan;
  const tema = String(t["Tema Default"] || "").trim();
  return {
    logo: urlGambar(t["URL Logo"]), warnaUtama: warna(t["Warna Utama"], "#8B0000"), warnaAksen: warna(t["Warna Aksen"], "#FFB547"),
    temaDefault: ["Gelap", "Terang"].indexOf(tema) >= 0 ? tema : "Ikuti Perangkat",
    brand: t["Nama Brand"], judulTentor: t["Judul Web Tentor"], sapaan: t["Sapaan Tentor"],
    pengumumanTentor: t["Pengumuman Tentor"], tampilNominal: t["Tampilkan Nominal ke Tentor"] !== A.TIDAK,
    pesanSukses: t["Pesan Sukses Absen"],
    waHrd: String(t["No. WA HRD (format 628...)"] || "").replace(/[^0-9]/g, ""),
    judulEval: t["Judul Web Evaluasi"], subjudulEval: t["Subjudul Web Evaluasi"],
    pengumumanSiswa: t["Pengumuman Siswa"], terimaKasih: t["Pesan Terima Kasih Siswa"],
  };
}

// ----------------------------------------------------------------- tentor ----
/** Label & pilihan formulir. Tidak memuat data orang, jadi boleh dibaca sebelum login. */
function isiHalaman(st) {
  return {
    tampilan: tampilanPublik(st),
    jenisKelas: st.jenisList.filter((j) => j.aktif).map((j) => ({ nama: j.nama, aturan: j.aturan, ket: j.ket })),
    lokasi: A.LOKASI, ppt: A.PPT, soal: A.SOAL,
    konst: { L_SISWA: A.L_SISWA, L_ONLINE: A.L_ONLINE, P_BARU: A.P_BARU, P_LAMA: A.P_LAMA, P_STD: A.P_STD, YA: A.YA, TIDAK: A.TIDAK,
      KLAIM_SESI: A.KLAIM_SESI, KLAIM_TUGAS: A.KLAIM_TUGAS, F_PASANG: A.F_PASANG, F_SENDIRI: A.F_SENDIRI },
    hariIni: I.hariIni(), batasHari: Number(st.cfg[A.K.MUNDUR]) || 10,
  };
}

/** Data awal halaman web tentor (/tentor/*.html), sebelum login. */
function halaman(e) {
  return e.json(200, isiHalaman(I.setelan(e.app)));
}

function boot(e) {
  const { app, st, h } = I.wajib(e, "tentor");
  const nama = h.tentor.getString("nama");
  return e.json(200, Object.assign({
    profil: { nama, namaDepan: A.namaDepan_(nama), email: h.tentor.getString("email") },
    tentorLain: I.daftarTentor(app).filter((t) => t.aktif && t.nama !== nama).map((t) => t.nama).sort(),
  }, isiHalaman(st)));
}

/** Jawaban setelah absen tersimpan. Nominal sengaja TIDAK dikirim. */
function hasilKirim(e, r) {
  const isian = I.json(r, "isian", {});
  return e.json(200, {
    id: r.getString("kode"),
    kodeEvaluasi: r.getString("klaim") === A.KLAIM_SESI ? r.getString("kodeEval") : "",
    topik: isian.topik || "",
  });
}

function kirim(e) {
  const { app, st, h } = I.wajib(e, "tentor");
  const body = isiPermintaan(e);
  const kunciKirim = s(body.kunciKirim, 64);
  const tentor = h.tentor.getString("kunci");
  // Kirim ulang (sinyal putus, tombol ditekan dua kali) mengembalikan absen yang sama.
  const sudah = () => kunciKirim && I.satu(app, "kpg_absen", "kunciKirim = {:k}", { k: kunciKirim });
  const lama = sudah();
  if (lama) {
    if (lama.getString("tentor") !== tentor) throw new BadRequestError("Kunci kirim tidak berlaku.");
    return hasilKirim(e, lama);
  }

  const d = bersihkanInput(body);
  const files = berkas(e, "bukti");
  d.files = files;
  const aktif = jenisAktif(st);
  const err = A.validasiInputAbsen_(d, aktif, I.hariIni(), st.cfg);
  if (err.length) throw new BadRequestError(err[0]);

  const rec = rapikan(d, aktif);
  const tanggal = rec.tanggal;
  delete rec.tanggal;
  let kode = "";
  app.runInTransaction((tx) => {
    const ulang = kunciKirim && I.satu(tx, "kpg_absen", "kunciKirim = {:k}", { k: kunciKirim });
    if (ulang) { kode = ulang.getString("kode"); return; }
    kode = I.nomorBaru(tx, "ABS-", 5, "kpg_absen");
    const r = I.baru(tx, "kpg_absen", {
      kode, kunciKirim, tentor, nama: h.tentor.getString("nama"), email: h.tentor.getString("email"),
      klaim: d.klaim, tanggal, status: A.S_TUNGGU, isian: rec, dilaporkan: new DateTime(),
    });
    if (files.length) r.set("bukti", files);
    tx.save(r);
    I.hitungUlang(tx, [kode], st);
    I.tandai(tx, "Absensi");
    I.perbaruiUntuk(tx, st, tanggal);
  });
  return hasilKirim(e, I.satu(app, "kpg_absen", "kode = {:k}", { k: kode }));
}

const bolehEdit = (status) => status === A.S_TUNGGU || status === A.S_REVISI || A.kosong_(status);

function milik(app, h, kode) {
  const r = I.satu(app, "kpg_absen", "kode = {:k} && tentor = {:t}", { k: kode, t: h.tentor.getString("kunci") });
  if (!r) throw new NotFoundError("Absen tidak ditemukan.");
  return r;
}

function ambil(e) {
  const { app, h } = I.wajib(e, "tentor");
  const r = milik(app, h, e.request.pathValue("kode"));
  if (!bolehEdit(r.getString("status"))) {
    throw new BadRequestError("Absen yang sudah " + r.getString("status") + " tidak bisa diedit. Hubungi HRD bila perlu koreksi.");
  }
  const rec = I.absenKeRec(r);
  const data = { id: rec.id, pbId: r.id, klaim: rec.klaim, status: rec.status || A.S_TUNGGU, catatanHrd: rec.catatanHrd };
  FIELD_TENTOR.forEach((k) => { data[k] = String(rec[k] === undefined ? "" : rec[k]); });
  data.bukti = I.namaBukti(r);
  return e.json(200, data);
}

function ringkasNilai(v) {
  const t = String(v === undefined || v === null ? "" : v).replace(/\s+/g, " ").trim();
  return t.length > 40 ? t.slice(0, 37) + "..." : t;
}
function jamWib() {
  const w = new Date(Date.now() + 7 * 3600000).toISOString(); // 2026-12-01T09:05
  return w.slice(8, 10) + "/" + w.slice(5, 7) + " " + w.slice(11, 16);
}

function edit(e) {
  const { app, st, h } = I.wajib(e, "tentor");
  const kode = e.request.pathValue("kode");
  const d = bersihkanInput(isiPermintaan(e));
  const files = berkas(e, "bukti");
  const aktif = jenisAktif(st);
  app.runInTransaction((tx) => {
    const r = milik(tx, h, kode);
    const status = r.getString("status");
    if (!bolehEdit(status)) throw new BadRequestError("Absen ini sudah " + status + " sehingga tidak bisa diedit.");
    d.klaim = r.getString("klaim"); // jenis klaim tidak boleh berubah
    const ada = I.namaBukti(r);
    const tetap = d.buktiLama.filter((x) => ada.indexOf(x) >= 0);
    d.files = files;
    const linkLama = r.getString("buktiLink").split("\n").filter(String);
    const err = A.validasiInputAbsen_(d, aktif, I.hariIni(), st.cfg,
      { tanggalLama: r.getString("tanggal"), jumlahBuktiLama: tetap.length + linkLama.length });
    if (err.length) throw new BadRequestError(err[0]);

    const lama = I.absenKeRec(r);
    const rec = rapikan(d, aktif);
    const ubah = [];
    FIELD_TENTOR.forEach((k) => {
      const a = ringkasNilai(lama[k]), b = ringkasNilai(rec[k]);
      if (a !== b) ubah.push((LABEL_FIELD[k] || k) + ": " + (a || "-") + " → " + (b || "-"));
    });
    if (files.length) ubah.push("foto bukti +" + files.length);
    if (ada.length - tetap.length) ubah.push("foto bukti -" + (ada.length - tetap.length));
    const log = jamWib() + " — " + (ubah.length ? ubah.join("; ") : "disimpan tanpa perubahan");
    const tanggal = rec.tanggal;
    delete rec.tanggal;
    r.set("isian", rec);
    r.set("tanggal", tanggal);
    const riwayatLama = r.getString("riwayatEdit");
    r.set("riwayatEdit", (riwayatLama ? riwayatLama + "\n" + log : log).slice(-3000));
    if (status === A.S_REVISI || A.kosong_(status)) r.set("status", A.S_TUNGGU);
    r.set("nominalTerkunci", false);
    if (files.length || tetap.length !== ada.length) r.set("bukti", tetap.concat(files));
    tx.save(r);
    I.hitungUlang(tx, [kode], st);
    I.tandai(tx, "Absensi");
    I.perbaruiUntuk(tx, st, lama.tanggalKey, tanggal);
  });
  return e.json(200, { id: kode, diedit: true });
}

function riwayat(e) {
  const { app, st, h } = I.wajib(e, "tentor");
  const d = olahRiwayat(app, st, h);
  return e.json(200, { ringkas: d.ringkas, daftar: d.daftar.slice(0, 60), kodeLink: h.tentor.getString("kodeLink") });
}

/** Semua absen milik tentor + ringkasan periode berjalan (dipakai juga oleh dashboard kinerja). */
function olahRiwayat(app, st, h) {
  const tampil = st.tampilan["Tampilkan Nominal ke Tentor"] !== A.TIDAK;
  const tentor = h.tentor.getString("kunci");
  const p = I.periodeAktif(st, I.hariIni());
  const semDari = (k) => { const x = A.cariPeriode_(st.periods, k); return x ? x.semester : ""; };
  const regulerSesi = {};
  const milikku = I.semua(app, "kpg_absen", "tentor = {:t}", "-tanggal,-kode", { t: tentor }).map((r) => {
    const rec = I.absenKeRec(r);
    const j = rec.klaim === A.KLAIM_SESI ? st.jenisMap[String(rec.jenisKelas)] : null;
    if (j && j.reguler) regulerSesi[rec.id] = true;
    const status = rec.status || A.S_TUNGGU;
    return { id: rec.id, pbId: r.id, klaim: rec.klaim, reguler: !!(j && j.reguler), minimal: !!(j && j.minimal),
      tanggal: rec.tanggalKey, jenis: String(rec.jenisKelas), kelas: String(rec.kelas), topik: String(rec.topik),
      durasi: A.toNum_(rec.durasi) || "", status,
      // honor hanya ditampilkan setelah benar-benar di-ACC HRD
      nominal: tampil && status === A.S_OK ? r.getFloat("nominalFinal") : null,
      catatanHrd: rec.catatanHrd, bisaEdit: bolehEdit(rec.status), diedit: !A.kosong_(r.getString("riwayatEdit")),
      kodeEvaluasi: rec.klaim === A.KLAIM_SESI ? r.getString("kodeEval") : "" };
  });

  const ringkas = { periode: p ? p.nama : "-", rentang: p ? p.mulai + " s/d " + p.selesai : "", sesiOk: 0, menunggu: 0,
    honorOk: 0, kumSemester: 0, kelipatan: st.cfg[A.K.BP_N], bonusPertemuan: st.cfg[A.K.BP], kelasSemester: 0,
    minimal: st.cfg[A.K.MIN_K], rating: null, nRating: 0, rating5: 0, kelipatanRating: st.cfg[A.K.BR_N],
    bonusRating: st.cfg[A.K.BR], tampilNominal: tampil, poin: 0 };
  if (p) {
    milikku.forEach((a) => {
      if (a.status === A.S_OK && a.klaim === A.KLAIM_SESI && semDari(a.tanggal) === p.semester && a.tanggal <= p.selesai) {
        if (a.reguler) ringkas.kumSemester++;
        if (a.minimal) ringkas.kelasSemester++;
      }
      if (a.tanggal < p.mulai || a.tanggal > p.selesai) return;
      if (a.status === A.S_OK) { if (a.klaim === A.KLAIM_SESI) ringkas.sesiOk++; ringkas.honorOk += a.nominal || 0; }
      if (a.status === A.S_TUNGGU || a.status === A.S_REVISI) ringkas.menunggu++;
    });
    const eva = I.semua(app, "kpg_evaluasi", "tentor = {:t}", "", { t: tentor }).map(I.evaluasiKeRec);
    eva.forEach((x) => { x.tentor = tentor; });
    const rt = A.ringkasRating_(eva, p, regulerSesi)[tentor];
    if (rt) { ringkas.rating = rt.avg; ringkas.nRating = rt.nRating; ringkas.rating5 = rt.n5; }
    const rk = I.satu(app, "kpg_rekap", "periode = {:p} && tentor = {:t}", { p: p.nama, t: tentor });
    if (rk) ringkas.poin = I.json(rk, "data", {}).poin || 0;
    if (!tampil) ringkas.honorOk = null;
  }
  return { ringkas, daftar: milikku };
}

/** File bukti hanya untuk pemiliknya, HRD/CEO, dan Manager. */
function bukti(e) {
  const { app, h } = I.wajib(e, "");
  const r = I.satu(app, "kpg_absen", "kode = {:k}", { k: e.request.pathValue("kode") });
  const nama = e.request.pathValue("nama");
  const punya = r && h.tentor && r.getString("tentor") === h.tentor.getString("kunci");
  if (!r || !(h.acc || punya) || I.namaBukti(r).indexOf(nama) < 0) throw new NotFoundError("File tidak ditemukan.");
  const fsys = app.newFilesystem();
  try {
    e.response.header().set("Cache-Control", "private, no-store");
    fsys.serve(e.response, e.request, r.baseFilesPath() + "/" + nama, nama);
  } finally {
    fsys.close();
  }
}

// ---------------------------------------------------------------- siswa ----
function wajibNyala(app) {
  const st = I.setelan(app);
  if (!st.aktif) throw new NotFoundError("Halaman evaluasi belum dibuka.");
  return st;
}

function sesiDariKode(app, kode) {
  if (!/^[a-z0-9]{6,12}$/.test(kode)) return null;
  const r = I.semua(app, "kpg_absen", "kodeEval = {:k} && status != {:x}", "-created", { k: kode, x: A.S_TOLAK })[0];
  if (!r) return null;
  const isian = I.json(r, "isian", {});
  const t = I.satu(app, "kpg_tentor", "kunci = {:k}", { k: r.getString("tentor") });
  return { kode, id: r.getString("kode"), tentorKunci: r.getString("tentor"),
    tentor: t ? t.getString("nama") : r.getString("nama"), jenis: String(isian.jenisKelas || ""),
    kelas: String(isian.kelas || ""), topik: String(isian.topik || ""), tanggal: r.getString("tanggal") };
}

function bootEvaluasi(e) {
  const app = e.app;
  const st = wajibNyala(app);
  const q = e.requestInfo().query;
  const hasil = {
    tampilan: tampilanPublik(st), pertanyaan: st.pertanyaan,
    kelasOpsi: String(st.tampilan['Pilihan "Dari Kelas Apa?"'] || "").split(";").map((x) => x.trim()).filter(String),
    hariIni: I.hariIni(), sesi: null, tentorTetap: "", tentorList: [],
  };
  if (q.s) {
    const info = sesiDariKode(app, String(q.s));
    if (info) hasil.sesi = { kode: info.kode, tentor: info.tentor, topik: info.topik, tanggal: info.tanggal, jenis: info.jenis };
  }
  if (!hasil.sesi) {
    const tentor = I.daftarTentor(app).filter((t) => t.aktif);
    if (q.t) {
      const t = tentor.filter((x) => x.kodeEval && x.kodeEval === String(q.t).trim())[0];
      if (t) hasil.tentorTetap = t.nama;
    }
    hasil.tentorList = tentor.map((t) => t.nama).sort();
  }
  return e.json(200, hasil);
}

function kirimEvaluasi(e) {
  const app = e.app;
  const st = wajibNyala(app);
  const data = e.requestInfo().body || {};
  const perangkat = s(data.perangkat, 64);
  const kunciKirim = s(data.kunciKirim, 64);
  if (kunciKirim && I.satu(app, "kpg_evaluasi", "kunciKirim = {:k}", { k: kunciKirim })) return e.json(200, { ok: true });

  // Rem spam: per perangkat (seperti dulu) dan per alamat IP, karena penanda
  // perangkat dikirim dari peramban dan bisa diganti-ganti.
  const jam = Math.floor(Date.now() / 3600000);
  const remIp = "kpg_ev_" + e.realIP() + "_" + jam;
  const nIp = Number(app.store().get(remIp) || 0);
  if (nIp >= 120) throw new TooManyRequestsError("Terlalu banyak pengiriman. Coba lagi nanti ya.");
  const sejam = new Date(Date.now() - 3600000).toISOString().replace("T", " ");
  if (I.semua(app, "kpg_evaluasi", "perangkat = {:p} && created >= {:w}", "", { p: perangkat || "anon", w: sejam }).length >= 15) {
    throw new TooManyRequestsError("Terlalu banyak pengiriman. Coba lagi nanti ya.");
  }

  const jawaban = data.jawaban || {};
  const siswa = s(data.namaSiswa, 120);
  if (siswa.length < 2) throw new BadRequestError("Isi nama kamu dulu ya (minimal 2 huruf).");
  let rating = "", email = "";
  const isiJawaban = {};
  st.pertanyaan.forEach((q) => {
    const v = jawaban[String(q.no)];
    const isi = !(v === undefined || v === null || String(v).trim() === "");
    if (q.wajib && !isi) throw new BadRequestError('Pertanyaan "' + q.teks + '" wajib diisi.');
    if (!isi) return;
    if ((q.tipe === "BINTANG" || q.tipe === "SKALA") && !(A.toNum_(v) >= 1 && A.toNum_(v) <= 5)) {
      throw new BadRequestError('Nilai untuk "' + q.teks + '" harus 1-5.');
    }
    if (q.tipe === "PILIHAN" && q.pilihan.indexOf(String(v)) < 0) throw new BadRequestError("Pilihan tidak valid.");
    if (q.tipe === "EMAIL") {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(v).trim())) {
        throw new BadRequestError("Format email belum benar. Kosongkan saja kalau tidak mau mengisi.");
      }
      email = s(v, 200);
    }
    if (q.utama) rating = String(A.toNum_(v));
    isiJawaban[q.teks] = s(v, 2000);
  });

  let tentor = "", nama = "", sesi = "", tanggal = "", topik = s(data.topik, 300), kelas = s(data.kelas, 100), sumber = "";
  const daftar = I.daftarTentor(app);
  if (data.kodeSesi) {
    const info = sesiDariKode(app, s(data.kodeSesi, 12));
    if (!info) throw new BadRequestError("Link sesi tidak ditemukan. Coba minta link baru ke tentor.");
    tentor = info.tentorKunci; nama = info.tentor; sesi = info.id; tanggal = info.tanggal;
    topik = info.topik || topik; kelas = kelas || info.jenis; sumber = "Link sesi";
  } else {
    const t = daftar.filter((x) => x.aktif && x.nama === s(data.tentor, 200))[0];
    if (!t) throw new BadRequestError("Pilih nama tentor dari daftar ya.");
    tentor = t.kunci; nama = t.nama;
    tanggal = A.keyTanggal_(s(data.tanggal, 10));
    const hari = I.hariIni();
    if (!tanggal || tanggal > hari) throw new BadRequestError("Tanggal kelas belum benar.");
    if (A.selisihHari_(tanggal, hari) > 14) throw new BadRequestError("Evaluasi hanya untuk kelas maksimal 14 hari terakhir.");
    if (!topik) throw new BadRequestError("Isi topik kelasnya ya.");
    const abs = I.semua(app, "kpg_absen", "tentor = {:t}", "created,kode", { t: tentor }).map((r) => ({
      id: r.getString("kode"), nama, klaim: r.getString("klaim"), status: r.getString("status"), tanggalKey: r.getString("tanggal"),
    }));
    const a = A.cariSesiUntukEvaluasi_(abs, nama, tanggal, 1);
    if (a) { sesi = a.id; tanggal = a.tanggalKey; }
    sumber = data.kodeTentor ? "Link tentor" : "Link umum";
  }

  let sudah = false;
  app.runInTransaction((tx) => {
    const nSiswa = A.normNama_(siswa);
    const sama = (sesi
      ? I.semua(tx, "kpg_evaluasi", "sesi = {:s}", "", { s: sesi })
      : I.semua(tx, "kpg_evaluasi", "tentor = {:t} && tanggal = {:d}", "", { t: tentor, d: tanggal })).map(I.evaluasiKeRec);
    if (sama.some((x) => A.normNama_(x.siswa) === nSiswa && x.valid !== A.TIDAK)) { sudah = true; return; }
    const ganda = !!perangkat && sama.some((x) => x.perangkat === perangkat && A.normNama_(x.siswa) !== nSiswa);
    const hasil = A.statusEvaluasi_(siswa, sesi, ganda, A.anonimSah_(st.cfg, st.periods, tanggal));
    const stempel = new Date(Date.now() + 7 * 3600000).toISOString().replace(/\D/g, "").slice(2, 14);
    tx.save(I.baru(tx, "kpg_evaluasi", {
      kode: "EV-" + stempel + "-" + A.kodeAcak_(5), kunciKirim, waktu: new DateTime(), sesi, tentor, nama,
      dariKelas: kelas, topik, tanggal, siswa, rating, valid: hasil[0], catSistem: hasil[1],
      perangkat: perangkat || "anon", sumber, jawaban: isiJawaban,
    }));
    I.tandai(tx, "Evaluasi");
    I.perbaruiUntuk(tx, st, tanggal);
  });
  if (sudah) throw new BadRequestError("Kamu sudah mengisi evaluasi untuk kelas ini. Makasih! 💛");
  app.store().set(remIp, nIp + 1);
  return e.json(200, { ok: true });
}

module.exports = { halaman, olahRiwayat, boot, kirim, ambil, edit, riwayat, bukti, bootEvaluasi, kirimEvaluasi };
