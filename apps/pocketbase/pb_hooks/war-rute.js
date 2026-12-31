// Rute war tentor. "input" = CEO, Web Developer, HRD, Manager (tim jadwal).
//
// Tentor tidak pernah menerima nama pendaftar lain: hanya jumlahnya, pilihannya
// sendiri, dan (setelah diumumkan) bab yang ia menangkan.

const I = require(`${__hooks}/kepegawaian-inti.js`);

const s = I.s;
const badan = (e) => e.requestInfo().body || {};
const salah = (p) => { throw new BadRequestError(p); };
const idBaru = () => $security.randomStringWithAlphabet(8, "abcdefghjkmnpqrstuvwxyz23456789");
const MODE = { online: "menangOnline", offline: "menangOffline" };
const STATUS = ["draft", "buka", "tutup", "umum"];

/** Pendaftaran yang lewat batas waktunya dianggap sudah ditutup. */
function statusKini(r) {
  const st = r.getString("status"), batas = r.getFloat("batas");
  return st === "buka" && batas && Date.now() > batas ? "tutup" : st;
}
const ringkas = (r) => ({ id: r.id, nama: r.getString("nama"), status: statusKini(r), batas: r.getFloat("batas") });
const matkulDari = (r) => I.json(r, "matkul", []);
const semuaBab = (matkul) => matkul.reduce((a, m) => a.concat(m.bab), []);

function cariWar(app, id) {
  const r = I.satu(app, "kpg_war", "id = {:i}", { i: s(id, 40) });
  if (!r) throw new NotFoundError("Periode war tidak ditemukan. Muat ulang halamannya.");
  return r;
}
const periksaBab = (war, bab) => { if (!semuaBab(matkulDari(war)).some((b) => b.id === bab)) salah("Bab ini sudah tidak ada. Muat ulang halamannya."); };

/** Rating dari evaluasi siswa yang sah, per tentor. */
function rating(app) {
  const A = I.A, per = {};
  I.semua(app, "kpg_evaluasi").map(I.evaluasiKeRec).forEach((x) => {
    const n = A.toNum_(x.rating);
    if (x.valid !== A.YA || !(n >= 1 && n <= 5)) return;
    const p = per[x.tentorKunci] = per[x.tentorKunci] || { jumlah: 0, n: 0 };
    p.jumlah += n;
    p.n++;
  });
  return per;
}

function daftarTentor(app) {
  const D = require(`${__hooks}/kepegawaian-dash.js`), nilai = rating(app), aktif = {};
  D.tentorTampil(app).forEach((t) => { aktif[t.kunci] = t; });
  return I.semua(app, "kpg_tentor", "", "nama").map((r) => {
    const kunci = r.getString("kunci"), t = aktif[kunci], n = nilai[kunci];
    return { kunci, nama: r.getString("nama"), aktif: !!t, offline: t ? t.offline : "",
      rating: n ? Math.round((n.jumlah / n.n) * 10) / 10 : null, nRating: n ? n.n : 0 };
  });
}

/** Bab materi web per mata kuliah, sebagai bahan mengisi periode. */
function bahan(app) {
  const bab = {};
  I.semua(app, "chapters", "(kind = '' || kind = 'latihan') && hiddenMateri != true", "order,title")
    .forEach((c) => { const m = c.getString("subject"); (bab[m] = bab[m] || []).push(c.getString("title")); });
  return I.semua(app, "subjects", "", "order").filter((m) => bab[m.id]).map((m) => ({ mapel: m.getString("name"), judul: bab[m.id] }));
}

const barisKeObj = (r) => ({ bab: r.getString("bab"), tentor: r.getString("tentor"), online: r.getBool("online"), offline: r.getBool("offline"),
  menangOnline: r.getBool("menangOnline"), menangOffline: r.getBool("menangOffline") });

function masuk(e) {
  const x = I.wajib(e);
  if (!x.h.tentor && !x.h.input) throw new ForbiddenError("War tentor hanya untuk tentor dan tim jadwal.");
  return x;
}

/** ?id=<periode>. Tanpa id: periode terbaru. */
function data(e) {
  const { app, h } = masuk(e);
  const tim = h.input;
  const periode = I.semua(app, "kpg_war", tim ? "" : "status != 'draft'", "-created");
  const id = s((e.requestInfo().query || {}).id, 40);
  const war = periode.filter((r) => r.id === id)[0] || periode[0] || null;
  const hasil = { periode: periode.map(ringkas), war: war ? Object.assign(ringkas(war), { matkul: matkulDari(war) }) : null };
  const baris = war ? I.semua(app, "kpg_war_pilih", "war = {:w}", "created", { w: war.id }).map(barisKeObj) : [];

  if (h.tentor) {
    const saya = h.tentor.getString("kunci"), diumumkan = war && hasil.war.status === "umum";
    hasil.saya = {};
    hasil.pendaftar = {};
    baris.forEach((b) => {
      if (b.online || b.offline) hasil.pendaftar[b.bab] = (hasil.pendaftar[b.bab] || 0) + 1;
      if (b.tentor !== saya) return;
      hasil.saya[b.bab] = { online: b.online, offline: b.offline,
        menangOnline: diumumkan && b.menangOnline, menangOffline: diumumkan && b.menangOffline };
    });
  }
  if (tim) {
    hasil.pilihan = baris;
    hasil.tentor = daftarTentor(app);
    hasil.bahan = bahan(app);
  }
  return e.json(200, hasil);
}

/** Rapikan isian matkul; id lama dipertahankan supaya pendaftarannya tidak hilang. */
function rapikanMatkul(masukan, lama) {
  const idSah = {};
  lama.forEach((m) => { idSah[m.id] = 1; m.bab.forEach((b) => { idSah[b.id] = 1; }); });
  const dipakai = {};
  const id = (v) => {
    const x = s(v, 40);
    const hasil = idSah[x] && !dipakai[x] ? x : idBaru();
    dipakai[hasil] = 1;
    return hasil;
  };
  const sama = (a) => a.toLowerCase().replace(/\s+/g, " ");
  if (!Array.isArray(masukan)) salah("Daftar mata kuliah tidak terbaca.");
  if (masukan.length > 40) salah("Paling banyak 40 mata kuliah dalam satu periode.");
  const namaAda = {};
  return masukan.map((m) => {
    const nama = s(m && m.nama, 200);
    if (!nama) salah("Ada mata kuliah tanpa nama.");
    if (namaAda[sama(nama)]) salah("Mata kuliah " + nama + " ditulis dua kali.");
    namaAda[sama(nama)] = 1;
    const bab = Array.isArray(m.bab) ? m.bab : [], judulAda = {};
    if (bab.length > 100) salah("Paling banyak 100 bab per mata kuliah.");
    return { id: id(m.id), nama, bab: bab.map((b) => {
      const judul = s(b && b.judul, 300);
      if (!judul) salah("Ada bab tanpa judul di " + nama + ".");
      if (judulAda[sama(judul)]) salah("Bab " + judul + " ditulis dua kali di " + nama + ".");
      judulAda[sama(judul)] = 1;
      return { id: id(b.id), judul };
    }) };
  });
}

/**
 * Buat periode {nama, salinDari?} atau ubah {id, nama, batas, matkul, paksa?}.
 * Menghapus bab yang sudah ada pendaftarnya minta persetujuan dulu (paksa).
 */
function simpanPeriode(e) {
  const { app, h } = I.wajib(e, "input");
  const d = badan(e), id = s(d.id, 40), nama = s(d.nama, 200);
  if (!nama) salah("Isi nama periodenya, misalnya Semester Ganjil 2027.");

  if (!id) {
    const asal = d.salinDari ? cariWar(app, d.salinDari) : null;
    const matkul = asal ? rapikanMatkul(matkulDari(asal), []) : [];
    const r = I.baru(app, "kpg_war", { nama, status: "draft", batas: 0, matkul, oleh: h.nama });
    app.save(r);
    return e.json(200, { ok: true, id: r.id });
  }

  let hilang = [];
  app.runInTransaction((tx) => {
    const r = cariWar(tx, id), lama = matkulDari(r), matkul = rapikanMatkul(d.matkul, lama);
    const tetap = {};
    semuaBab(matkul).forEach((b) => { tetap[b.id] = 1; });
    const dibuang = I.semua(tx, "kpg_war_pilih", "war = {:w}", "", { w: r.id }).filter((x) => !tetap[x.getString("bab")]);
    if (dibuang.length && d.paksa !== true) {
      const judul = {};
      semuaBab(lama).forEach((b) => { judul[b.id] = b.judul; });
      hilang = dibuang.map((x) => judul[x.getString("bab")]).filter((x, i, a) => a.indexOf(x) === i);
      return;
    }
    require(`${__hooks}/war-jadwal.js`).sesuaikanBab(tx, r.id, lama, matkul);
    dibuang.forEach((x) => tx.delete(x));
    const batas = Number(d.batas) || 0;
    r.set("nama", nama);
    r.set("batas", batas > 0 ? batas : 0);
    r.set("matkul", matkul);
    r.set("oleh", h.nama);
    tx.save(r);
  });
  return e.json(200, hilang.length ? { ok: false, hilang } : { ok: true, id });
}

function ubahStatus(e) {
  const { app, h } = I.wajib(e, "input");
  const r = cariWar(app, e.request.pathValue("id")), status = s(badan(e).status, 10);
  if (STATUS.indexOf(status) < 0) salah("Status tidak dikenal.");
  if (status === "buka") {
    if (!semuaBab(matkulDari(r)).length) salah("Isi mata kuliah dan babnya dulu.");
    // batas yang sudah lewat akan langsung menutup lagi
    if (r.getFloat("batas") && r.getFloat("batas") < Date.now()) r.set("batas", 0);
  }
  r.set("status", status);
  r.set("oleh", h.nama);
  app.save(r);
  return e.json(200, { ok: true });
}

function hapusPeriode(e) {
  const { app } = I.wajib(e, "input");
  const r = cariWar(app, e.request.pathValue("id"));
  if (r.getString("status") !== "draft") salah("Hanya periode yang masih draft yang bisa dihapus.");
  app.runInTransaction((tx) => {
    require(`${__hooks}/war-jadwal.js`).buangPeriode(tx, r.id);
    I.semua(tx, "kpg_war_pilih", "war = {:w}", "", { w: r.id }).forEach((x) => tx.delete(x));
    tx.delete(r);
  });
  return e.json(200, { ok: true });
}

/** Ubah satu baris (war, bab, tentor); baris tanpa centang apa pun dibuang. */
function ubahBaris(tx, war, bab, tentor, isi) {
  const r = I.satu(tx, "kpg_war_pilih", "war = {:w} && bab = {:b} && tentor = {:t}", { w: war, b: bab, t: tentor }) ||
    I.baru(tx, "kpg_war_pilih", { war, bab, tentor });
  Object.keys(isi).forEach((k) => r.set(k, isi[k]));
  if (["online", "offline", "menangOnline", "menangOffline"].some((k) => r.getBool(k))) tx.save(r);
  else if (!r.isNew()) tx.delete(r);
}

/** Tentor: {bab, online, offline}. Dua-duanya false = batal daftar. */
function daftar(e) {
  const { app, h } = I.wajib(e, "tentor");
  const d = badan(e), bab = s(d.bab, 40), id = e.request.pathValue("id");
  app.runInTransaction((tx) => {
    const war = cariWar(tx, id);
    if (statusKini(war) !== "buka") salah("Pendaftaran sedang tidak dibuka.");
    periksaBab(war, bab);
    ubahBaris(tx, war.id, bab, h.tentor.getString("kunci"), { online: d.online === true, offline: d.offline === true });
  });
  return e.json(200, { ok: true });
}

/** Tim: {bab, tentor, mode: online|offline, menang}. Tentor yang tidak mendaftar juga boleh dipilih. */
function menang(e) {
  const { app } = I.wajib(e, "input");
  const d = badan(e), bab = s(d.bab, 40), kunci = s(d.tentor, 200), kolom = MODE[s(d.mode, 10)], id = e.request.pathValue("id");
  if (!kolom) salah("Pilih online atau offline.");
  if (d.menang === true && !daftarTentor(app).some((t) => t.kunci === kunci && t.aktif)) salah("Tentor tidak ditemukan atau sudah tidak aktif.");
  app.runInTransaction((tx) => {
    const war = cariWar(tx, id);
    periksaBab(war, bab);
    ubahBaris(tx, war.id, bab, kunci, { [kolom]: d.menang === true });
  });
  return e.json(200, { ok: true });
}

module.exports = { data, simpanPeriode, ubahStatus, hapusPeriode, daftar, menang, cariWar, matkulDari };
