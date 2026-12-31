// Rute menu Kelas. "input" = CEO, HRD, Manager.

const I = require(`${__hooks}/kepegawaian-inti.js`);
const J = require(`${__hooks}/kepegawaian-jadwal.js`);
const K = require(`${__hooks}/kelas-inti.js`);

const s = I.s;
const badan = (e) => e.requestInfo().body || {};
const salah = (p) => { throw new BadRequestError(p); };

function data(e) {
  const { app, st } = I.wajib(e, "input");
  const isi = K.susun(app, st);
  isi.lokasi = K.LOC;
  isi.batasKm = K.BATAS_KM;
  isi.sinkron = I.json(st.rec, "status", {}).jadwal || null;
  isi.ingat = {};
  I.semua(app, "kpg_ingat", "created >= {:d}", "", { d: new Date(isi.now - 180 * J.HARI).toISOString().replace("T", " ") })
    .forEach((r) => { isi.ingat[r.getString("kunci")] = { oleh: r.getString("oleh"), waktu: Date.parse(r.getString("created").replace(" ", "T")) }; });
  // bab per mata kuliah untuk pilihan materi
  isi.bab = [];
  const bab = {};
  I.semua(app, "chapters", "(kind = '' || kind = 'latihan') && hiddenMateri != true", "order,title")
    .forEach((c) => { const m = c.getString("subject"); (bab[m] = bab[m] || []).push(c.getString("title")); });
  I.semua(app, "subjects", "", "order").forEach((m) => { if (bab[m.id]) isi.bab.push({ mapel: m.getString("name"), judul: bab[m.id] }); });
  return e.json(200, isi);
}

const teksJam = (ms) => J.teksWaktu_(ms).slice(11).replace(":", ".");

/** Tentor, ruangan, atau kelompok yang sama di jam yang bertumpuk. */
function bentrok(app, o, kode) {
  const D = require(`${__hooks}/kepegawaian-dash.js`);
  const kena = (x) => x.kode !== kode && x.mulai && x.mulai < o.selesai && x.selesai > o.mulai;
  const hasil = [];
  const sesi = K.sesiAktif(app).filter(kena);
  if (o.ruangan) {
    sesi.filter((x) => x.loc === o.loc && x.ruangan === o.ruangan)
      .forEach((x) => hasil.push(o.ruangan + " dipakai " + x.kelasNama + " jam " + teksJam(x.mulai) + "."));
  }
  const jobs = K.semuaJob(app).filter(kena)
    // baris sheet yang justru sedang diwakili sesi ini
    .filter((j) => !(j.sumber === "Privat" && "sh-" + j.idSumber === o.kelas && j.mulai === o.mulai));
  jobs.filter((j) => (j.sumber === "Portal" ? j.idSumber : "sh-" + j.idSumber) === o.kelas)
    .forEach((j) => hasil.push(o.kelasNama + " sudah ada kelas " + j.topik + " jam " + teksJam(j.mulai) + "."));
  if (o.tentor) {
    const tampil = D.tentorTampil(app), saya = tampil.filter((t) => t.kunci === o.tentor)[0];
    const alias = I.semua(app, "kpg_alias").map((r) => ({ tulis: r.getString("tulis"), nama: r.getString("nama") }));
    (saya ? J.petakanJob_(jobs, J.buatPencocok_(tampil, alias)).per[saya.nama] || [] : [])
      .forEach((j) => hasil.push(o.tentorNama + " mengajar " + j.kelas + " jam " + teksJam(j.mulai) + "."));
  }
  return hasil.filter((x, i) => hasil.indexOf(x) === i);
}

/** Buat atau ubah sesi. {kode?, kelas, paket, materi, tanggal, jamMulai, jamSelesai, loc, ruangan, alamat, km, tentor, paksa?} */
function simpan(e) {
  const { app, st, h } = I.wajib(e, "input");
  const d = badan(e), kode0 = s(d.kode, 40), kunciKirim = s(d.kunciKirim, 64);
  const ulang = !kode0 && kunciKirim && I.satu(app, "kpg_sesi", "kunciKirim = {:k}", { k: kunciKirim });
  if (ulang) return e.json(200, { ok: true, kode: ulang.getString("kode"), google: { ok: !ulang.getString("galat"), pesan: ulang.getString("galat") } });
  const lama = kode0 ? I.satu(app, "kpg_sesi", "kode = {:k} && status = 'aktif'", { k: kode0 }) : null;
  if (kode0 && !lama) salah("Sesi ini sudah dihapus. Muat ulang halamannya.");

  const kelasId = lama ? lama.getString("kelas") : s(d.kelas, 200);
  const kelas = K.susun(app, st).kelas.filter((k) => k.id === kelasId)[0];
  if (!kelas && !lama) salah("Pilih siswa atau kelompok dari daftar.");
  const o = { kelas: kelasId, kelasNama: kelas ? kelas.nama : lama.getString("kelasNama"), paket: s(d.paket, 200), materi: s(d.materi, 500),
    mulai: J.bacaWaktu_(s(d.tanggal, 10) + " " + s(d.jamMulai, 5)), selesai: J.bacaWaktu_(s(d.tanggal, 10) + " " + s(d.jamSelesai, 5)),
    loc: s(d.loc, 10), ruangan: "", alamat: "", km: "", tentor: s(d.tentor, 200), tentorNama: "" };
  const L = K.LOC[o.loc];
  if (kelas && !kelas.paket.some((p) => p.nama === o.paket) && !(lama && lama.getString("paket") === o.paket)) salah("Pilih kelasnya dulu.");
  if (!o.materi) salah("Isi materinya dulu.");
  if (!/^\d{4}-\d\d-\d\d$/.test(s(d.tanggal, 20)) || !/^\d\d:\d\d$/.test(s(d.jamMulai, 9)) || !/^\d\d:\d\d$/.test(s(d.jamSelesai, 9)) || !o.mulai || !o.selesai) salah("Lengkapi tanggal dan jamnya.");
  if (o.selesai <= o.mulai) salah("Jam selesai harus setelah jam mulai.");
  if (!L) salah("Pilih lokasinya.");
  if (L.ruang.length) {
    o.ruangan = s(d.ruangan, 100);
    if (L.ruang.indexOf(o.ruangan) < 0) salah("Pilih ruangannya.");
  }
  if (o.loc === "siswa") {
    o.alamat = s(d.alamat, 500);
    const km = Number(String(d.km === undefined ? "" : d.km).replace(",", "."));
    if (!o.alamat) salah("Isi lokasinya dulu.");
    if (s(d.km, 10) === "" || !(km >= 0 && km <= 300)) salah("Isi jarak dari FK UNAIR dalam km.");
    o.km = String(Math.round(km * 10) / 10);
  }
  if (o.tentor) {
    const t = I.satu(app, "kpg_tentor", "kunci = {:k}", { k: o.tentor });
    if (!t) salah("Tentor tidak ditemukan. Pilih dari daftar.");
    o.tentorNama = t.getString("nama");
  }
  if (d.paksa !== true) {
    const b = bentrok(app, o, kode0);
    if (b.length) return e.json(200, { ok: false, bentrok: b });
  }
  let kode = kode0;
  app.runInTransaction((tx) => {
    const r = lama || I.baru(tx, "kpg_sesi", { kode: I.nomorBaru(tx, "SS-", 5, "kpg_sesi"), status: "aktif", kunciKirim });
    Object.keys(o).forEach((k) => r.set(k, o[k]));
    r.set("oleh", h.nama);
    tx.save(r);
    kode = r.getString("kode");
  });
  return e.json(200, { ok: true, kode, google: require(`${__hooks}/kelas-google.js`).samakan(app, kode) });
}

function cariSesi(e, app) {
  const r = I.satu(app, "kpg_sesi", "kode = {:k}", { k: e.request.pathValue("kode") });
  if (!r) throw new NotFoundError("Sesi tidak ditemukan.");
  return r;
}
function batal(e) {
  const { app, h } = I.wajib(e, "input");
  const r = cariSesi(e, app);
  r.set("status", "batal");
  r.set("oleh", h.nama);
  app.save(r);
  return e.json(200, { ok: true, google: require(`${__hooks}/kelas-google.js`).samakan(app, r.getString("kode")) });
}
function kirimUlang(e) {
  const { app } = I.wajib(e, "input");
  return e.json(200, { ok: true, google: require(`${__hooks}/kelas-google.js`).samakan(app, cariSesi(e, app).getString("kode")) });
}

/** Link grup WA & catatan admin untuk satu kelompok. */
function kelompok(e) {
  const { app, st, h } = I.wajib(e, "input");
  const d = badan(e), id = s(d.kelas, 200), wa = s(d.grupWa, 300);
  if (wa && !/^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]{10,}/.test(wa)) salah("Link grup harus diawali https://chat.whatsapp.com/");
  const x = K.susun(app, st);
  if (!x.kelas.concat(x.reguler).some((k) => k.id === id)) salah("Kelompok tidak ditemukan.");
  const r = I.satu(app, "kpg_kelas", "kelas = {:k}", { k: id }) || I.baru(app, "kpg_kelas", { kelas: id });
  r.set("grupWa", wa);
  if (d.catatan !== undefined) r.set("catatan", s(d.catatan, 1000));
  r.set("oleh", h.nama);
  app.save(r);
  return e.json(200, { ok: true });
}

/** Siswa lama yang belum lewat Check Out. {nama, kampus, anggota:[teks], paket:[{nama,total}]} */
function baru(e) {
  const { app, h } = I.wajib(e, "input");
  const d = badan(e), nama = s(d.nama, 200);
  const anggota = (Array.isArray(d.anggota) ? d.anggota : []).map((x) => ({ nama: s(x, 200), wa: "" })).filter((x) => x.nama).slice(0, 50);
  const paket = (Array.isArray(d.paket) ? d.paket : []).map((p) => ({ nama: s(p.nama, 200), total: Math.floor(Number(p.total) || 0) }))
    .filter((p) => p.nama && p.total > 0 && p.total <= 200).slice(0, 30);
  if (!nama) salah("Isi nama siswa atau kelompoknya.");
  if (!paket.length) salah("Isi minimal satu mata kuliah dan jumlah pertemuannya.");
  if (paket.some((p, i) => paket.findIndex((q) => q.nama === p.nama) !== i)) salah("Ada mata kuliah yang ditulis dua kali.");
  const id = "mn-" + $security.randomString(12);
  app.save(I.baru(app, "kpg_kelas", { kelas: id, nama, manual: { kampus: s(d.kampus, 200), anggota: anggota.length ? anggota : [{ nama, wa: "" }], paket }, oleh: h.nama }));
  return e.json(200, { ok: true, id });
}

/** Tandai sudah diingatkan / dihubungi. batal=true menghapus tandanya. */
function ingat(e) {
  const { app, h } = I.wajib(e, "input");
  const d = badan(e), kunci = s(d.kunci, 400);
  if (!/^(tentor|grup|followup)\|/.test(kunci)) salah("Penanda tidak dikenal.");
  const r = I.satu(app, "kpg_ingat", "kunci = {:k}", { k: kunci });
  if (d.batal === true) { if (r) app.delete(r); } else if (!r) app.save(I.baru(app, "kpg_ingat", { kunci, oleh: h.nama }));
  return e.json(200, { ok: true });
}

function ambilSetelan(e) {
  const { st } = I.wajib(e, "hrd");
  return e.json(200, K.setelanKelas(st));
}
function simpanSetelan(e) {
  const { app } = I.wajib(e, "hrd");
  const d = badan(e), zoom = s(d.zoom, 500), kal = {};
  if (zoom && !/^https:\/\/\S+$/.test(zoom)) salah("Link Zoom harus diawali https://");
  Object.keys(K.LOC).forEach((k) => {
    const v = s((d.kalender || {})[k], 300);
    if (v && !/^[^\s@]+@[^\s@]+$/.test(v)) salah("ID kalender " + K.LOC[k].nama + " tidak dikenali. Contohnya ...@group.calendar.google.com");
    kal[k] = v;
  });
  app.runInTransaction((tx) => {
    const r = I.recSetelan(tx), isi = I.json(r, "data", {});
    isi.kelas = { zoom, kalender: kal };
    r.set("data", isi);
    tx.save(r);
  });
  return e.json(200, K.setelanKelas(I.setelan(app)));
}

module.exports = { bentrok, data, simpan, batal, kirimUlang, kelompok, baru, ingat, ambilSetelan, simpanSetelan };
