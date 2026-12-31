// Jadwal kelompok war tentor. "input" = tim jadwal.
//
// Rencana (kpg_war_jadwal) disimpan dulu; "Terbitkan" membuatnya jadi sesi menu Kelas
// (kpg_sesi), sehingga undangan Calendar, cek bentrok, "kelas berikutnya" tentor, dan
// pengingat absen memakai jalur yang sama. Setelah terbit, sesi itulah sumber
// kebenarannya (jam yang digeser di Google Calendar ikut terlihat di sini).

const I = require(`${__hooks}/kepegawaian-inti.js`);
const J = require(`${__hooks}/kepegawaian-jadwal.js`);
const K = require(`${__hooks}/kelas-inti.js`);
const W = require(`${__hooks}/war-rute.js`);

const s = I.s;
const badan = (e) => e.requestInfo().body || {};
const salah = (p) => { throw new BadRequestError(p); };
const ISI = ["tanggal", "jamMulai", "jamSelesai", "tentor"];

const sesiAktif = (app, kode) => (kode ? I.satu(app, "kpg_sesi", "kode = {:k} && status = 'aktif'", { k: kode }) : null);
const barisKelompok = (app, kel) => I.semua(app, "kpg_war_jadwal", "kelompok = {:k}", "created", { k: kel });

/** Isian baris menurut sesinya yang sudah terbit. */
function dariSesi(ses) {
  const mulai = J.teksWaktu_(ses.getFloat("mulai"));
  return { tanggal: mulai.slice(0, 10), jamMulai: mulai.slice(11, 16), jamSelesai: J.teksWaktu_(ses.getFloat("selesai")).slice(11, 16),
    tentor: ses.getString("tentor") };
}
/** Yang berlaku sekarang: perubahan yang belum terbit, kalau tidak ada ya isi sesinya. */
function isiKini(r, ses) {
  if (ses && !r.getBool("ubah")) return dariSesi(ses);
  const o = {};
  ISI.forEach((k) => { o[k] = r.getString(k); });
  return o;
}
/** Tandai baris terbit perlu diterbitkan ulang (tempat atau judulnya berubah). */
function tandaiUbah(app, rows) {
  rows.forEach((r) => {
    const ses = sesiAktif(app, r.getString("sesi"));
    if (!ses) return;
    const kini = isiKini(r, ses);
    ISI.forEach((k) => r.set(k, kini[k]));
    r.set("ubah", true);
    app.save(r);
  });
}

const kelompokKeObj = (r) => {
  const o = { id: r.id };
  ["nama", "mode", "loc", "ruangan", "alamat", "km"].forEach((k) => { o[k] = r.getString(k); });
  return o;
};
function cariKelompok(app, war, id) {
  const r = I.satu(app, "kpg_war_kelompok", "id = {:i} && war = {:w}", { i: s(id, 40), w: war });
  if (!r) throw new NotFoundError("Kelompok tidak ditemukan. Muat ulang halamannya.");
  return r;
}
function babMap(war) {
  const hasil = {};
  W.matkulDari(war).forEach((m) => m.bab.forEach((b) => { hasil[b.id] = { judul: b.judul, matkul: m.nama }; }));
  return hasil;
}

function ambil(e) {
  const { app, st } = I.wajib(e, "input");
  const war = W.cariWar(app, e.request.pathValue("id"));
  const baris = I.semua(app, "kpg_war_jadwal", "war = {:w}", "created", { w: war.id }).map((r) => {
    const ses = sesiAktif(app, r.getString("sesi"));
    return Object.assign({ id: r.id, kelompok: r.getString("kelompok"), bab: r.getString("bab"), sesi: ses ? ses.getString("kode") : "",
      ubah: !!ses && r.getBool("ubah"), galat: ses ? ses.getString("galat") : "" }, isiKini(r, ses));
  });
  return e.json(200, {
    kelompok: I.semua(app, "kpg_war_kelompok", "war = {:w}", "created", { w: war.id }).map(kelompokKeObj),
    baris, lokasi: K.LOC, kalender: K.setelanKelas(st).kalender, hariIni: I.hariIni(),
  });
}

function simpanKelompok(e) {
  const { app, h } = I.wajib(e, "input");
  const war = W.cariWar(app, e.request.pathValue("id")), d = badan(e), id = s(d.id, 40);
  const o = { nama: s(d.nama, 200), mode: s(d.mode, 10), loc: s(d.loc, 10), ruangan: "", alamat: "", km: "" };
  if (!o.nama) salah("Isi nama kelompoknya, misalnya Reguler A.");
  if (o.mode !== "online" && o.mode !== "offline") salah("Pilih online atau offline.");
  if (o.mode === "online") o.loc = "online";
  const L = K.LOC[o.loc];
  if (!L || (o.mode === "offline" && o.loc === "online")) salah("Pilih tempatnya.");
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
  let hasil = id;
  app.runInTransaction((tx) => {
    if (I.semua(tx, "kpg_war_kelompok", "war = {:w}", "", { w: war.id })
      .some((x) => x.id !== id && x.getString("nama").toLowerCase() === o.nama.toLowerCase())) salah("Nama kelompok itu sudah dipakai.");
    const r = id ? cariKelompok(tx, war.id, id) : I.baru(tx, "kpg_war_kelompok", { war: war.id });
    const berubah = id && ["nama", "loc", "ruangan", "alamat", "km"].some((k) => r.getString(k) !== o[k]);
    Object.keys(o).forEach((k) => r.set(k, o[k]));
    r.set("oleh", h.nama);
    tx.save(r);
    hasil = r.id;
    if (berubah) tandaiUbah(tx, barisKelompok(tx, r.id));
  });
  return e.json(200, { ok: true, id: hasil });
}

/** Batalkan sesi (bila ada) di PocketBase & Google; isinya tetap tersimpan di baris. */
function batalkan(app, r, oleh) {
  const ses = sesiAktif(app, r.getString("sesi"));
  if (!ses) return "";
  const kini = dariSesi(ses);
  ses.set("status", "batal");
  ses.set("oleh", oleh);
  app.save(ses);
  ISI.forEach((k) => r.set(k, kini[k]));
  r.set("sesi", "");
  r.set("ubah", false);
  app.save(r);
  const g = require(`${__hooks}/kelas-google.js`).samakan(app, ses.getString("kode"));
  return g.ok ? "" : g.pesan;
}

/** ?paksa=1 membatalkan sesi yang sudah terbit; tanpa itu ditolak dengan jumlahnya. */
function hapusKelompok(e) {
  const { app, h } = I.wajib(e, "input");
  const war = W.cariWar(app, e.request.pathValue("id")), kel = cariKelompok(app, war.id, e.request.pathValue("kelompok"));
  const rows = barisKelompok(app, kel.id), terbit = rows.filter((r) => sesiAktif(app, r.getString("sesi"))).length;
  if (terbit && s((e.requestInfo().query || {}).paksa, 1) !== "1") return e.json(200, { ok: false, terbit });
  const galat = rows.map((r) => batalkan(app, r, h.nama)).filter(String);
  app.runInTransaction((tx) => {
    barisKelompok(tx, kel.id).forEach((r) => tx.delete(r));
    tx.delete(cariKelompok(tx, war.id, kel.id));
  });
  return e.json(200, { ok: true, galat });
}

/** {kelompok, baris:[{id?, bab, tanggal, jamMulai, jamSelesai, tentor}]} : seluruh rencana satu kelompok. */
function simpan(e) {
  const { app } = I.wajib(e, "input");
  const war = W.cariWar(app, e.request.pathValue("id")), d = badan(e);
  const kel = cariKelompok(app, war.id, d.kelompok), bab = babMap(war), mode = kel.getString("mode");
  if (!Array.isArray(d.baris) || d.baris.length > 1000) salah("Daftar jadwalnya tidak terbaca.");
  const menang = {};
  I.semua(app, "kpg_war_pilih", "war = {:w}", "", { w: war.id }).forEach((r) => {
    if (r.getBool(mode === "online" ? "menangOnline" : "menangOffline")) menang[r.getString("bab") + "|" + r.getString("tentor")] = 1;
  });

  app.runInTransaction((tx) => {
    const ada = {}, dipakai = {};
    barisKelompok(tx, kel.id).forEach((r) => { ada[r.id] = r; });
    const disebut = {};
    d.baris.forEach((x) => { disebut[s(x.id, 40)] = 1; });
    // baris tanpa id yang isinya sama dengan sesi terbit (layar belum dimuat ulang) = baris itu juga
    const kembaran = (x) => Object.keys(ada).map((id) => ada[id]).filter((r) => {
      if (disebut[r.id] || dipakai[r.id] || r.getString("bab") !== s(x.bab, 40)) return false;
      const ses = sesiAktif(tx, r.getString("sesi"));
      return !!ses && ISI.every((k) => isiKini(r, ses)[k] === s(x[k], 200));
    })[0];
    d.baris.forEach((x) => {
      const b = bab[s(x.bab, 40)];
      if (!b) salah("Ada bab yang sudah tidak ada. Muat ulang halamannya.");
      const r = ada[s(x.id, 40)] || (!x.id && kembaran(x)) || I.baru(tx, "kpg_war_jadwal", { war: war.id, kelompok: kel.id, bab: s(x.bab, 40) });
      const v = { tanggal: s(x.tanggal, 10), jamMulai: s(x.jamMulai, 5), jamSelesai: s(x.jamSelesai, 5), tentor: s(x.tentor, 200) };
      if (v.tanggal && !/^\d{4}-\d\d-\d\d$/.test(v.tanggal)) salah("Tanggal " + b.judul + " tidak dikenali.");
      if ([v.jamMulai, v.jamSelesai].some((j) => j && !/^([01]\d|2[0-3]):[0-5]\d$/.test(j))) salah("Jam " + b.judul + " tidak dikenali.");
      if (v.jamMulai && v.jamSelesai && v.jamSelesai <= v.jamMulai) salah("Jam selesai " + b.judul + " harus setelah jam mulai.");
      const ses = sesiAktif(tx, r.getString("sesi")), kini = isiKini(r, ses);
      if (v.tentor && v.tentor !== kini.tentor && !menang[s(x.bab, 40) + "|" + v.tentor]) {
        salah("Tentor yang dipilih untuk " + b.judul + " bukan pemenang war " + mode + " bab itu.");
      }
      if (ses) {
        const beda = ISI.some((k) => v[k] !== kini[k]);
        if (beda && ISI.some((k) => !v[k])) salah(b.judul + " sudah terbit, jadi tidak boleh dikosongkan. Batalkan sesinya dulu.");
        r.set("ubah", beda || r.getBool("ubah"));
      } else {
        if (ISI.every((k) => !v[k])) return; // baris kosong tidak disimpan
        r.set("sesi", "");
        r.set("ubah", false);
      }
      ISI.forEach((k) => r.set(k, v[k]));
      tx.save(r);
      dipakai[r.id] = 1;
    });
    // baris yang belum terbit dan tidak dikirim lagi berarti dihapus
    Object.keys(ada).forEach((id) => { if (!dipakai[id] && !sesiAktif(tx, ada[id].getString("sesi"))) tx.delete(ada[id]); });
  });
  return e.json(200, { ok: true });
}

/** {kelompok, paksa?} : buat / perbarui sesi dari baris yang lengkap, lalu samakan ke Google. */
function terbitkan(e) {
  const { app, h } = I.wajib(e, "input");
  const war = W.cariWar(app, e.request.pathValue("id")), d = badan(e);
  const kel = cariKelompok(app, war.id, d.kelompok), bab = babMap(war), k = kelompokKeObj(kel);
  const bentrok = require(`${__hooks}/kelas-rute.js`).bentrok, google = require(`${__hooks}/kelas-google.js`);
  const hasil = { ok: true, terbit: 0, belumLengkap: 0, bentrok: [], google: [] };

  barisKelompok(app, kel.id)
    .sort((a, b) => (a.getString("tanggal") + a.getString("jamMulai") < b.getString("tanggal") + b.getString("jamMulai") ? -1 : 1))
    .forEach((r) => {
      const ses = sesiAktif(app, r.getString("sesi")), b = bab[r.getString("bab")];
      if ((ses && !r.getBool("ubah")) || !b) return;
      const v = isiKini(r, ses);
      if (ISI.some((x) => !v[x])) { hasil.belumLengkap++; return; }
      const t = I.satu(app, "kpg_tentor", "kunci = {:k}", { k: v.tentor });
      if (!t) { hasil.bentrok.push({ bab: b.judul, alasan: "Tentornya tidak ditemukan di Staff Database." }); return; }
      const o = { kelas: "war-" + kel.id, kelasNama: k.nama, paket: b.matkul, materi: b.judul,
        mulai: J.bacaWaktu_(v.tanggal + " " + v.jamMulai), selesai: J.bacaWaktu_(v.tanggal + " " + v.jamSelesai),
        loc: k.loc, ruangan: k.ruangan, alamat: k.alamat, km: k.km, tentor: v.tentor, tentorNama: t.getString("nama") };
      if (d.paksa !== true) {
        const kena = bentrok(app, o, ses ? ses.getString("kode") : "");
        if (kena.length) { hasil.bentrok.push({ bab: b.judul, alasan: kena.join(" ") }); return; }
      }
      let kode = "";
      app.runInTransaction((tx) => {
        // dibaca ulang: kalau orang lain baru saja menerbitkannya, sesinya diperbarui, bukan digandakan
        const baris = I.satu(tx, "kpg_war_jadwal", "id = {:i}", { i: r.id });
        if (!baris) return;
        const x = sesiAktif(tx, baris.getString("sesi")) || I.baru(tx, "kpg_sesi", { kode: I.nomorBaru(tx, "SS-", 5, "kpg_sesi"), status: "aktif" });
        Object.keys(o).forEach((f) => x.set(f, o[f]));
        x.set("oleh", h.nama);
        tx.save(x);
        kode = x.getString("kode");
        ISI.forEach((f) => baris.set(f, v[f]));
        baris.set("sesi", kode);
        baris.set("ubah", false);
        tx.save(baris);
      });
      if (!kode) return;
      hasil.terbit++;
      const g = google.samakan(app, kode);
      if (!g.ok) hasil.google.push({ bab: b.judul, alasan: g.pesan });
    });
  return e.json(200, hasil);
}

function batalBaris(e) {
  const { app, h } = I.wajib(e, "input");
  const r = I.satu(app, "kpg_war_jadwal", "id = {:i} && war = {:w}", { i: e.request.pathValue("baris"), w: e.request.pathValue("id") });
  if (!r) throw new NotFoundError("Jadwal tidak ditemukan. Muat ulang halamannya.");
  return e.json(200, { ok: true, galat: batalkan(app, r, h.nama) });
}

/** Dipanggil saat kurikulum periode berubah: bab yang dibuang atau diganti judulnya. */
function sesuaikanBab(tx, war, lama, baru) {
  const judul = {}, kini = {};
  lama.forEach((m) => m.bab.forEach((b) => { judul[b.id] = m.nama + " " + b.judul; }));
  baru.forEach((m) => m.bab.forEach((b) => { kini[b.id] = m.nama + " " + b.judul; }));
  const rows = I.semua(tx, "kpg_war_jadwal", "war = {:w}", "", { w: war });
  rows.filter((r) => !kini[r.getString("bab")]).forEach((r) => {
    if (sesiAktif(tx, r.getString("sesi"))) salah("Ada bab yang dibuang tapi sudah terbit di Calendar. Batalkan sesinya dulu di tab Jadwal kelompok.");
    tx.delete(r);
  });
  tandaiUbah(tx, rows.filter((r) => kini[r.getString("bab")] && kini[r.getString("bab")] !== judul[r.getString("bab")]));
}

/** Untuk hapus periode: tidak boleh ada sesi terbit; kelompok & rencananya ikut dibuang. */
function buangPeriode(tx, war) {
  const rows = I.semua(tx, "kpg_war_jadwal", "war = {:w}", "", { w: war });
  if (rows.some((r) => sesiAktif(tx, r.getString("sesi")))) salah("Periode ini punya jadwal yang sudah terbit di Calendar. Batalkan dulu.");
  rows.concat(I.semua(tx, "kpg_war_kelompok", "war = {:w}", "", { w: war })).forEach((r) => tx.delete(r));
}

module.exports = { ambil, simpanKelompok, hapusKelompok, simpan, terbitkan, batalBaris, sesuaikanBab, buangPeriode };
