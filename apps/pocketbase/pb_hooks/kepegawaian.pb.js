/// <reference path="../pb_data/types.d.ts" />

// Rute modul Absensi & Gaji + Dashboard Tentor (/api/pcv/kpg/*).
// Hak tiap orang diperiksa di modul masing-masing (kepegawaian-inti.wajib).
// require() sengaja di dalam tiap handler: handler PocketBase terisolasi.

// Dipakai menu web: modul nyala atau tidak, dan orang ini boleh apa.
routerAdd("GET", "/api/pcv/kpg/saya", (e) => {
  const I = require(`${__hooks}/kepegawaian-inti.js`);
  const st = I.setelan(e.app);
  const h = I.hak(e.app, e);
  return e.json(200, {
    aktif: st.aktif, aturPeran: h.aturPeran, hrd: h.hrd, acc: h.acc, input: h.input, lihat: h.lihat, peran: h.peran,
    tentor: h.tentor ? { nama: h.tentor.getString("nama") } : null, email: h.email,
  });
});

// --------------------------------------------------------------- tentor ----
routerAdd("GET", "/api/pcv/kpg/halaman", (e) => require(`${__hooks}/kepegawaian-tentor.js`).halaman(e));
routerAdd("GET", "/api/pcv/kpg/tentor/kinerja", (e) => require(`${__hooks}/kepegawaian-kinerja.js`).kinerja(e));
routerAdd("GET", "/api/pcv/kpg/tentor/boot", (e) => require(`${__hooks}/kepegawaian-tentor.js`).boot(e));
routerAdd("POST", "/api/pcv/kpg/tentor/absen", (e) => require(`${__hooks}/kepegawaian-tentor.js`).kirim(e),
  $apis.bodyLimit(45 * 1024 * 1024));
routerAdd("GET", "/api/pcv/kpg/tentor/absen/{kode}", (e) => require(`${__hooks}/kepegawaian-tentor.js`).ambil(e));
routerAdd("POST", "/api/pcv/kpg/tentor/absen/{kode}", (e) => require(`${__hooks}/kepegawaian-tentor.js`).edit(e),
  $apis.bodyLimit(45 * 1024 * 1024));
routerAdd("GET", "/api/pcv/kpg/tentor/riwayat", (e) => require(`${__hooks}/kepegawaian-tentor.js`).riwayat(e));
routerAdd("GET", "/api/pcv/kpg/bukti/{kode}/{nama}", (e) => require(`${__hooks}/kepegawaian-tentor.js`).bukti(e));

// ---------------------------------------------------------------- siswa ----
routerAdd("GET", "/api/pcv/kpg/evaluasi", (e) => require(`${__hooks}/kepegawaian-tentor.js`).bootEvaluasi(e));
routerAdd("POST", "/api/pcv/kpg/evaluasi", (e) => require(`${__hooks}/kepegawaian-tentor.js`).kirimEvaluasi(e));

// ------------------------------------------------------------------ HRD ----
routerAdd("GET", "/api/pcv/kpg/hrd/boot", (e) => require(`${__hooks}/kepegawaian-hrd.js`).boot(e));
routerAdd("GET", "/api/pcv/kpg/hrd/absen", (e) => require(`${__hooks}/kepegawaian-hrd.js`).daftarAbsen(e));
routerAdd("POST", "/api/pcv/kpg/hrd/absen/{kode}", (e) => require(`${__hooks}/kepegawaian-hrd.js`).simpanAbsen(e));
routerAdd("DELETE", "/api/pcv/kpg/hrd/absen/{kode}", (e) => require(`${__hooks}/kepegawaian-hrd.js`).hapusAbsen(e));
routerAdd("POST", "/api/pcv/kpg/hrd/setujui", (e) => require(`${__hooks}/kepegawaian-hrd.js`).setujuiBanyak(e));
routerAdd("GET", "/api/pcv/kpg/hrd/rekap", (e) => require(`${__hooks}/kepegawaian-hrd.js`).rekap(e));
routerAdd("GET", "/api/pcv/kpg/hrd/evaluasi", (e) => require(`${__hooks}/kepegawaian-hrd.js`).daftarEvaluasi(e));
routerAdd("POST", "/api/pcv/kpg/hrd/evaluasi/{kode}", (e) => require(`${__hooks}/kepegawaian-hrd.js`).validEvaluasi(e));
routerAdd("GET", "/api/pcv/kpg/hrd/pelanggaran", (e) => require(`${__hooks}/kepegawaian-hrd.js`).daftarPelanggaran(e));
routerAdd("POST", "/api/pcv/kpg/hrd/pelanggaran", (e) => require(`${__hooks}/kepegawaian-hrd.js`).tambahPelanggaran(e));
routerAdd("DELETE", "/api/pcv/kpg/hrd/pelanggaran/{kode}", (e) => require(`${__hooks}/kepegawaian-hrd.js`).hapusPelanggaran(e));
routerAdd("GET", "/api/pcv/kpg/hrd/penghargaan", (e) => require(`${__hooks}/kepegawaian-hrd.js`).daftarPenghargaan(e));
routerAdd("POST", "/api/pcv/kpg/hrd/penghargaan", (e) => require(`${__hooks}/kepegawaian-hrd.js`).simpanPenghargaan(e));
routerAdd("GET", "/api/pcv/kpg/hrd/tentor", (e) => require(`${__hooks}/kepegawaian-hrd.js`).daftarTentor(e));
routerAdd("GET", "/api/pcv/kpg/hrd/akses", (e) => require(`${__hooks}/kepegawaian-hrd.js`).daftarAkses(e));
routerAdd("POST", "/api/pcv/kpg/hrd/akses", (e) => require(`${__hooks}/kepegawaian-hrd.js`).aturAkses(e));
routerAdd("GET", "/api/pcv/kpg/hrd/setelan", (e) => require(`${__hooks}/kepegawaian-hrd.js`).ambilSetelan(e));
routerAdd("POST", "/api/pcv/kpg/hrd/setelan", (e) => require(`${__hooks}/kepegawaian-hrd.js`).simpanSetelan(e));
routerAdd("POST", "/api/pcv/kpg/hrd/impor", (e) => require(`${__hooks}/kepegawaian-hrd.js`).impor(e));
routerAdd("POST", "/api/pcv/kpg/hrd/google/{aksi}", (e) => require(`${__hooks}/kepegawaian-hrd.js`).google(e));

// ------------------------------------------------------- dashboard tentor ----
routerAdd("GET", "/api/pcv/kpg/dash", (e) => require(`${__hooks}/kepegawaian-dash.js`).data(e));
routerAdd("POST", "/api/pcv/kpg/dash/kapasitas", (e) => require(`${__hooks}/kepegawaian-dash.js`).kapasitas(e));
routerAdd("POST", "/api/pcv/kpg/dash/alias", (e) => require(`${__hooks}/kepegawaian-dash.js`).alias(e));
routerAdd("POST", "/api/pcv/kpg/dash/nilai", (e) => require(`${__hooks}/kepegawaian-dash.js`).nilai(e));
routerAdd("POST", "/api/pcv/kpg/dash/sinkron", (e) => require(`${__hooks}/kepegawaian-dash.js`).sinkron(e));
routerAdd("POST", "/api/pcv/kpg/dash/reschedule", (e) => require(`${__hooks}/kepegawaian-dash.js`).catat(e));
routerAdd("POST", "/api/pcv/kpg/dash/reschedule/{kode}/batal", (e) => require(`${__hooks}/kepegawaian-dash.js`).batal(e));
routerAdd("POST", "/api/pcv/kpg/dash/reschedule/{kode}/putuskan", (e) => require(`${__hooks}/kepegawaian-dash.js`).putuskan(e));

// --------------------------------------------------------- jadwal otomatis ----
// Semuanya berhenti di awal selama modul belum dinyalakan.
cronAdd("kpg_laporan", "* * * * *", () => {
  const I = require(`${__hooks}/kepegawaian-inti.js`);
  if (!I.setelan($app).aktif) return;
  try { require(`${__hooks}/kepegawaian-google.js`).kirimLaporan($app, false); }
  catch (err) { console.log("kpg_laporan:", err); }
});
cronAdd("kpg_jadwal", "7,37 * * * *", () => {
  const I = require(`${__hooks}/kepegawaian-inti.js`);
  if (!I.setelan($app).aktif) return;
  try { require(`${__hooks}/kepegawaian-google.js`).sinkronJadwal($app, false); }
  catch (err) { console.log("kpg_jadwal:", err); }
});
cronAdd("kpg_staff", "41 18 * * *", () => { // 01.41 WIB
  const I = require(`${__hooks}/kepegawaian-inti.js`);
  if (!I.setelan($app).aktif) return;
  const G = require(`${__hooks}/kepegawaian-google.js`);
  try { G.sinkronStaff($app); }
  catch (err) { console.log("kpg_staff:", err); }
});
