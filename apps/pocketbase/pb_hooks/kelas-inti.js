// DATA KELAS: menyatukan pendaftaran Check Out yang lunas, sheet jadwal privat,
// kalender reguler, dan sesi yang dibuat di menu Kelas. Hanya membaca database;
// rute dan Google ada di kelas-rute.js & kelas-google.js.

const I = require(`${__hooks}/kepegawaian-inti.js`);
const J = require(`${__hooks}/kepegawaian-jadwal.js`);
const L = require(`${__hooks}/les-lib.js`);

const LOC = {
  online: { nama: "Online", ruang: [] },
  w1: { nama: "Offline Wisma Permai 1", ruang: ["Ruang 1", "Ruang 2", "Ruang 3 (Ruang Tengah)"] },
  w2: { nama: "Offline Wisma Permai 2", ruang: ["Ruang 4 (Ruang Tengah)", "Ruang VIP (Kelas Premium)"] },
  siswa: { nama: "Offline Tempat Pilihan Siswa", ruang: [] },
};
// Follow up: sisa 2 sesi, atau 3 hari sebelum sesi terakhir.
const SISA_SESI = 2, HARI_AKHIR = 3;
const BATAS_KM = 8;

const rapi = (v) => String(v || "").toLowerCase().replace(/\s+/g, " ").trim();
const slug = (v) => rapi(v).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120);

function setelanKelas(st) {
  const d = st.data.kelas || {};
  const kal = d.kalender || {};
  return { zoom: d.zoom || "", kalender: { online: kal.online || "", w1: kal.w1 || "", w2: kal.w2 || "", siswa: kal.siswa || "" } };
}

/** "Offline Wisper 19" dkk. di sheet lama. Yang tidak jelas dibiarkan kosong. */
function bacaLokasi(teks) {
  const t = rapi(teks);
  if (!t) return "";
  if (/zoom|online|daring|g ?meet/.test(t)) return "online";
  if (/(wisper|wisma permai)\s*(19|2\b|ii\b)|ruang 4|vip/.test(t)) return "w2";
  if (/wisper|wisma permai|ruang [123]\b/.test(t)) return "w1";
  if (/^(offline|kantor|pcv|kantor pcv)$/.test(t)) return "";
  return /cafe|kafe|kopi|coffee|kos|rumah|apart|jalan|jl\b|cowork|https?:/.test(t) ? "siswa" : "";
}

// ---------------------------------------------------------- sesi portal ----
function sesiKeObj(r) {
  const o = { mulai: r.getFloat("mulai"), selesai: r.getFloat("selesai") };
  ["kode", "kelas", "kelasNama", "paket", "materi", "loc", "ruangan", "alamat", "km", "tentor", "tentorNama", "eventId", "galat"]
    .forEach((k) => { o[k] = r.getString(k); });
  return o;
}
const sesiAktif = (app) => I.semua(app, "kpg_sesi", "status = 'aktif'", "mulai").map(sesiKeObj);

const tempat = (s) => (s.loc === "siswa" ? s.alamat : [s.ruangan, LOC[s.loc] ? LOC[s.loc].nama : ""].filter(String).join(", "));

/** Baris sheet yang sudah diwakili sesi portal dibuang, supaya tidak terhitung dua kali. */
function tanpaKembar(jobs, sesi) {
  const buang = {};
  sesi.forEach((s) => {
    const milik = jobs.map((j, i) => i).filter((i) => !buang[i] && jobs[i].sumber === "Privat" && "sh-" + jobs[i].idSumber === s.kelas);
    const pas = milik.filter((i) => jobs[i].mulai === s.mulai)[0];
    const kosong = milik.filter((i) => !jobs[i].mulai && rapi(jobs[i].topik) === rapi(s.materi) &&
      (!s.paket || !jobs[i].tab || jobs[i].tab === s.paket))[0];
    const i = pas !== undefined ? pas : kosong;
    if (i !== undefined) buang[i] = 1;
  });
  return jobs.filter((_, i) => !buang[i]);
}

/** Semua jadwal (kalender, sheet, portal) dalam bentuk job kepegawaian-jadwal.js. */
function semuaJob(app) {
  let jobs = [];
  I.semua(app, "kpg_sumber").forEach((r) => { if (r.getBool("pakai")) jobs = jobs.concat(I.json(r, "jobs", []).filter((j) => !j.kosong)); });
  const sesi = sesiAktif(app);
  if (!sesi.length) return jobs;
  const email = {};
  I.semua(app, "kpg_tentor").forEach((r) => { email[r.getString("kunci")] = r.getString("email"); });
  return tanpaKembar(jobs, sesi).concat(sesi.map((s) => ({
    sumber: "Portal", idSumber: s.kelas, kode: s.kode, kelas: s.kelasNama, jenis: "By request",
    topik: [s.paket, s.materi].filter(String).join(" – "), mulai: s.mulai, selesai: s.selesai,
    // email lebih pasti daripada nama (nama bisa berkoma)
    tertulis: s.tentor ? email[s.tentor] || s.tentorNama : "", judul: "", lokasi: tempat(s), loc: s.loc, km: s.km, catatan: "",
  })));
}

// ---------------------------------------------------------------- kelas ----
function namaPaket(i) {
  return i.mapel + (i.jenis === "teori" ? "" : i.jenis === "reviewPraktikum" ? ", review ujian praktikum" : ", review ujian teori");
}

/** Pendaftaran yang sudah lunas (diterima admin) -> kelas. Tiap anggota mendaftar sendiri. */
function dariCheckout(app) {
  const kelas = {};
  I.semua(app, "les_orders", "status = 'diterima' && program = 'privat'", "created").forEach((o) => {
    const d = L.json(o, "data", {}), grup = o.getString("groupName"), siswa = o.getString("user") || o.id;
    const id = "co-" + (grup ? slug((d.kampus || "") + "-" + grup) : siswa);
    const k = kelas[id] = kelas[id] || { id, asal: "checkout", nama: grup || o.getString("nama"), kampus: d.kampusNama || "", anggota: [], per: {} };
    if (!k.per[siswa]) {
      k.per[siswa] = {};
      k.anggota.push({ nama: o.getString("nama"), wa: o.getString("wa") });
    }
    Object.assign(k, { mode: d.mode || "", tempat: d.tempat || "", zona: d.zona || k.zona || "", catatan: (d.catatan || {}).mekanisme || "" });
    (d.items || []).forEach((i) => {
      const n = namaPaket(i), p = k.per[siswa][n] = k.per[siswa][n] || { jumlah: 0, bab: {} };
      p.jumlah += Number(i.jumlah) || 0;
      (i.bab || []).forEach((b) => { p.bab[b.judul] = (p.bab[b.judul] || 0) + (Number(b.kali) || 1); });
    });
  });
  return Object.keys(kelas).map((id) => {
    const k = kelas[id], paket = {};
    // satu kelompok belajar bersama: jumlah sesi = anggota yang mengambil paling banyak
    Object.keys(k.per).forEach((u) => Object.keys(k.per[u]).forEach((n) => {
      const a = k.per[u][n], p = paket[n] = paket[n] || { nama: n, total: 0, bab: {} };
      p.total = Math.max(p.total, a.jumlah);
      Object.keys(a.bab).forEach((b) => { p.bab[b] = Math.max(p.bab[b] || 0, a.bab[b]); });
    }));
    delete k.per;
    k.paket = Object.keys(paket).map((n) => ({ nama: n, total: paket[n].total,
      materi: Object.keys(paket[n].bab).map((b) => ({ teks: b, kali: paket[n].bab[b] })) }));
    return k;
  });
}

function tahap(k, now) {
  const sisa = k.terjadwal + k.belum;
  const hari = k.terakhir ? Math.round((J.bacaWaktu_(J.teksWaktu_(k.terakhir).slice(0, 10)) - J.bacaWaktu_(J.teksWaktu_(now).slice(0, 10))) / J.HARI) : -999;
  const tipis = sisa <= SISA_SESI || hari <= HARI_AKHIR;
  if (k.terjadwal && !tipis) return "jalan";
  if (k.belum) return "sisa";
  return k.terjadwal ? "hampir" : "habis";
}

function susun(app, st) {
  const D = require(`${__hooks}/kepegawaian-dash.js`);
  const now = Date.now(), batasLama = now - 180 * J.HARI;
  const tampil = D.tentorTampil(app), kunciDari = {}, wa = {};
  I.semua(app, "kpg_tentor").forEach((r) => { wa[r.getString("kunci")] = I.json(r, "profil", {}).wa || ""; });
  tampil.forEach((t) => { kunciDari[t.nama] = t.kunci; });
  const alias = I.semua(app, "kpg_alias", "", "tulis").map((r) => ({ tulis: r.getString("tulis"), nama: r.getString("nama") }));
  const cocok = J.buatPencocok_(tampil, alias);
  const tentorDari = (j) => {
    const ambil = (a) => a.map(cocok).filter((x) => x.s === "ok").map((x) => x.nama);
    let n = j.judul ? ambil(J.pecahNama_(j.judul)) : [];
    if (!n.length) n = ambil(j.sumber === "Kalender" ? String(j.tertulis || "").split(/[;,\s]+/).filter(String) : J.pecahNama_(j.tertulis));
    return n;
  };

  const portal = sesiAktif(app), sesi = [], kelas = dariCheckout(app);
  const lebih = {};
  I.semua(app, "kpg_kelas").forEach((r) => { lebih[r.getString("kelas")] = r; });
  Object.keys(lebih).filter((id) => id.indexOf("mn-") === 0).forEach((id) => {
    const m = I.json(lebih[id], "manual", {});
    kelas.push({ id, asal: "manual", nama: lebih[id].getString("nama"), kampus: m.kampus || "", anggota: m.anggota || [],
      mode: "", tempat: "", zona: m.zona || "", catatan: "", paket: (m.paket || []).map((p) => ({ nama: p.nama, total: p.total, materi: [] })) });
  });

  const reguler = [];
  I.semua(app, "kpg_sumber", "pakai = true").forEach((r) => {
    const sheet = r.getString("jenis") === "Privat", idSumber = r.getString("idSumber");
    const id = (sheet ? "sh-" : "kl-") + idSumber;
    let jobs = I.json(r, "jobs", []);
    if (sheet) {
      jobs = tanpaKembar(jobs, portal.filter((s) => s.kelas === id));
      const akhir = jobs.reduce((a, j) => Math.max(a, j.selesai || 0), 0);
      const adaPortal = portal.some((s) => s.kelas === id);
      if (!adaPortal && (!jobs.length || Math.max(akhir, jobs.some((j) => !j.mulai) ? Date.parse(r.getString("diedit")) || 0 : 0) < batasLama)) return;
      const info = J.bacaJudulFile_(r.getString("nama")) || { kelas: r.getString("nama"), jenis: "Privat" };
      const paket = {};
      jobs.forEach((j) => {
        const n = j.tab || "Kelas " + info.jenis.toLowerCase(), p = paket[n] = paket[n] || { nama: n, total: 0, materi: [] };
        p.total++;
        if (!j.mulai) p.materi.push({ teks: j.topik, kali: 1, sheet: true });
      });
      portal.filter((s) => s.kelas === id).forEach((s) => {
        const p = paket[s.paket] = paket[s.paket] || { nama: s.paket, total: 0, materi: [] };
        p.total++;
      });
      kelas.push({ id, asal: "sheet", nama: info.kelas, kampus: "", anggota: [], jenis: info.jenis, mode: "", tempat: "", zona: "", catatan: "",
        paket: Object.keys(paket).map((n) => paket[n]), url: "https://docs.google.com/spreadsheets/d/" + idSumber });
    } else {
      jobs = jobs.filter((j) => j.mulai > now - 8 * J.HARI && j.mulai < now + 60 * J.HARI);
      reguler.push({ id, asal: "kalender", nama: r.getString("nama"), jenis: jobs.length ? jobs[0].jenis : "Reguler", mendatang: jobs.filter((j) => j.selesai > now).length });
    }
    jobs.filter((j) => j.mulai).forEach((j) => {
      const nama = tentorDari(j);
      sesi.push({ kode: "", kelas: id, kelasNama: sheet ? "" : r.getString("nama"), paket: sheet ? j.tab || "" : "", materi: j.topik,
        mulai: j.mulai, selesai: j.selesai, loc: bacaLokasi(j.lokasi), ruangan: "", alamat: j.lokasi || "", km: "",
        tentor: kunciDari[nama[0]] || "", tentorNama: nama.join(", ") || (sheet ? j.tertulis : ""), galat: "", catatan: j.catatan || "",
        asal: sheet ? "sheet" : "kalender" });
    });
  });
  portal.forEach((s) => { delete s.eventId; sesi.push(Object.assign(s, { asal: "portal" })); });

  const byId = {};
  kelas.forEach((k) => {
    byId[k.id] = k;
    Object.assign(k, { selesai: 0, terjadwal: 0, terakhir: 0, berikut: 0 });
    k.paket.forEach((p) => { p.selesai = 0; p.terjadwal = 0; });
  });
  sesi.forEach((s) => {
    const k = byId[s.kelas];
    if (!k) return;
    s.kelasNama = k.nama;
    const lewat = s.selesai <= now, p = k.paket.filter((x) => x.nama === s.paket)[0] || (k.paket.length === 1 ? k.paket[0] : null);
    k[lewat ? "selesai" : "terjadwal"]++;
    if (p) p[lewat ? "selesai" : "terjadwal"]++;
    k.terakhir = Math.max(k.terakhir, s.mulai);
    if (!lewat && (!k.berikut || s.mulai < k.berikut)) k.berikut = s.mulai;
  });
  kelas.forEach((k) => {
    k.total = k.paket.reduce((a, p) => a + Math.max(p.total, p.selesai + p.terjadwal), 0);
    k.belum = Math.max(0, k.total - k.selesai - k.terjadwal);
    k.tahap = tahap(k, now);
  });
  // kelompok reguler dari war tentor: supaya link grup WA-nya bisa diisi dan diingatkan
  const periodeWar = {};
  I.semua(app, "kpg_war").forEach((r) => { periodeWar[r.id] = r.getString("nama"); });
  I.semua(app, "kpg_war_kelompok", "", "created").forEach((r) => {
    const id = "war-" + r.id;
    reguler.push({ id, asal: "war", nama: r.getString("nama") + " (" + (periodeWar[r.getString("war")] || "war") + ")", jenis: "Reguler",
      mendatang: portal.filter((s) => s.kelas === id && s.selesai > now).length });
  });
  kelas.concat(reguler).forEach((k) => {
    const r = lebih[k.id];
    k.grupWa = r ? r.getString("grupWa") : "";
    k.catatanAdmin = r ? r.getString("catatan") : "";
  });
  tempelAbsen(app, sesi, now);
  return { now, kelas, reguler, sesi: sesi.sort((a, b) => a.mulai - b.mulai), setelan: setelanKelas(st),
    tentor: tampil.map((t) => ({ kunci: t.kunci, nama: t.nama, email: t.email, wa: wa[t.kunci] || "" })) };
}

/** Absen tentor untuk sesi yang sudah lewat: dicocokkan per tentor, tanggal, lalu jam terdekat. */
function tempelAbsen(app, sesi, now) {
  const A = I.A, dari = J.teksWaktu_(now - 45 * J.HARI).slice(0, 10), per = {};
  I.semua(app, "kpg_absen", "klaim = {:k} && tanggal >= {:d} && status != {:t}", "created", { k: A.KLAIM_SESI, d: dari, t: A.S_TOLAK }).forEach((r) => {
    const i = I.json(r, "isian", {}), k = r.getString("tentor") + "|" + r.getString("tanggal");
    (per[k] = per[k] || []).push({ kode: r.getString("kode"), status: r.getString("status"),
      lokasi: i.lokasi === A.L_SISWA ? "siswa" : i.lokasi === A.L_KANTOR ? "kantor" : "online", alamat: i.alamat || "",
      jarak: String(r.getString("jarakKoreksi") || i.jarak || ""), mulai: J.bacaWaktu_(r.getString("tanggal") + " " + String(i.jamMulai || "00:00").slice(0, 5)) });
  });
  sesi.filter((s) => s.tentor && s.selesai <= now && s.mulai > now - 45 * J.HARI).forEach((s) => {
    const d = per[s.tentor + "|" + J.teksWaktu_(s.mulai).slice(0, 10)] || [];
    let pilih = null;
    d.filter((a) => !a.dipakai).forEach((a) => { if (!pilih || Math.abs(a.mulai - s.mulai) < Math.abs(pilih.mulai - s.mulai)) pilih = a; });
    if (pilih) { pilih.dipakai = true; s.absen = { kode: pilih.kode, status: pilih.status, lokasi: pilih.lokasi, alamat: pilih.alamat, jarak: pilih.jarak }; }
  });
}

module.exports = { LOC, BATAS_KM, rapi, slug, setelanKelas, bacaLokasi, sesiKeObj, sesiAktif, semuaJob, dariCheckout, susun, tempat };
