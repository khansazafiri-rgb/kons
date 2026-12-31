// Dashboard kinerja seorang tentor: hanya data miliknya sendiri.

const I = require(`${__hooks}/kepegawaian-inti.js`);
const J = require(`${__hooks}/kepegawaian-jadwal.js`);
const A = I.A;

/** 12 bulan sampai bulan ini, "yyyy-mm". */
function bulanTerakhir(hariIni) {
  const [y, m] = hariIni.split("-").map(Number);
  const hasil = [];
  for (let i = 11; i >= 0; i--) hasil.push(new Date(Date.UTC(y, m - 1 - i, 1)).toISOString().slice(0, 7));
  return hasil;
}

/** Jadwal atas nama tentor ini dari semua sumber (kalender kelas, sheet privat, menu Kelas). */
function jadwalSaya(app, st, kunci) {
  const D = require(`${__hooks}/kepegawaian-dash.js`), K = require(`${__hooks}/kelas-inti.js`);
  const tentor = D.tentorTampil(app);
  const saya = tentor.filter((t) => t.kunci === kunci)[0];
  if (!saya) return { mendatang: [], belumAbsen: [] };
  const alias = I.semua(app, "kpg_alias", "", "tulis").map((r) => ({ tulis: r.getString("tulis"), nama: r.getString("nama") }));
  const now = Date.now(), zoom = K.setelanKelas(st).zoom;
  const jobs = K.semuaJob(app).filter((j) => j.selesai > now - 7 * J.HARI);
  const milik = (J.petakanJob_(jobs, J.buatPencocok_(tentor, alias)).per[saya.nama] || []).sort((a, b) => a.mulai - b.mulai);
  const isi = (j) => {
    const loc = j.loc || K.bacaLokasi(j.lokasi);
    return { mulai: j.mulai, selesai: j.selesai, kelas: j.kelas, topik: j.topik, jenis: j.jenis, lokasi: j.lokasi, loc, km: j.km || "",
      zoom: loc === "online" ? zoom : "" };
  };
  // Per tanggal: sesi yang lewat dikurangi absen yang sudah masuk (yang ditolak tidak dihitung).
  const hari = (ms) => J.teksWaktu_(ms).slice(0, 10), sudah = {};
  I.semua(app, "kpg_absen", "tentor = {:t} && klaim = {:k} && status != {:s} && tanggal >= {:d}", "",
    { t: kunci, k: A.KLAIM_SESI, s: A.S_TOLAK, d: hari(now - 7 * J.HARI) })
    .forEach((r) => { sudah[r.getString("tanggal")] = (sudah[r.getString("tanggal")] || 0) + 1; });
  const belumAbsen = milik.filter((j) => j.selesai <= now).filter((j) => {
    if (!sudah[hari(j.mulai)]) return true;
    sudah[hari(j.mulai)]--;
    return false;
  });
  return { mendatang: milik.filter((j) => j.selesai > now).slice(0, 10).map(isi), belumAbsen: belumAbsen.map(isi) };
}

function kinerja(e) {
  const { app, st, h } = I.wajib(e, "tentor");
  const kunci = h.tentor.getString("kunci");
  const { ringkas, daftar } = require(`${__hooks}/kepegawaian-tentor.js`).olahRiwayat(app, st, h);
  const tampil = ringkas.tampilNominal;

  const bulan = bulanTerakhir(I.hariIni()).map((b) => ({ bulan: b, sesi: 0, menit: 0, tugas: 0, honor: tampil ? 0 : null }));
  const perBulan = {};
  bulan.forEach((b) => { perBulan[b.bulan] = b; });
  const total = { absen: daftar.length, sesi: 0, tugas: 0, menit: 0, menunggu: 0, ditolak: 0, honor: tampil ? 0 : null, sejak: "" };
  const jenis = {};
  const semester = (tgl) => { const p = A.cariPeriode_(st.periods, tgl); return p ? p.semester : ""; };
  const semIni = I.periodeAktif(st, I.hariIni());

  daftar.forEach((a) => {
    if (a.tanggal && (!total.sejak || a.tanggal < total.sejak)) total.sejak = a.tanggal;
    if (a.status === A.S_TUNGGU || a.status === A.S_REVISI) total.menunggu++;
    if (a.status === A.S_TOLAK) total.ditolak++;
    if (a.status !== A.S_OK) return; // angka kinerja hanya dari yang sudah di-ACC
    const sesi = a.klaim === A.KLAIM_SESI;
    const menit = sesi ? Number(a.durasi) || 0 : 0;
    total[sesi ? "sesi" : "tugas"]++;
    total.menit += menit;
    if (tampil) total.honor += a.nominal || 0;
    const b = perBulan[a.tanggal.slice(0, 7)];
    if (b) {
      b[sesi ? "sesi" : "tugas"]++;
      b.menit += menit;
      if (tampil) b.honor += a.nominal || 0;
    }
    if (sesi && semIni && semester(a.tanggal) === semIni.semester) jenis[a.jenis] = (jenis[a.jenis] || 0) + 1;
  });

  let jumlahRating = 0, nRating = 0;
  I.semua(app, "kpg_evaluasi", "tentor = {:t}", "", { t: kunci }).map(I.evaluasiKeRec).forEach((x) => {
    const r = A.toNum_(x.rating);
    if (x.valid === A.YA && r >= 1 && r <= 5) { jumlahRating += r; nRating++; }
  });

  const jadwal = jadwalSaya(app, st, kunci);
  return e.json(200, {
    profil: { nama: h.tentor.getString("nama"),
      mengajarSejak: h.tentor.getString("mengajarSejak"),
      semester: A.hitungSemesterAktif_(h.tentor.getString("mengajarSejak"), I.hariIni()) || "" },
    ringkas, total, bulan,
    jenis: Object.keys(jenis).map((nama) => ({ nama, sesi: jenis[nama] })).sort((a, b) => b.sesi - a.sesi),
    rating: { rata: nRating ? Math.round((jumlahRating / nRating) * 100) / 100 : null, n: nRating },
    jadwal: jadwal.mendatang, belumAbsen: jadwal.belumAbsen,
  });
}

module.exports = { kinerja };
