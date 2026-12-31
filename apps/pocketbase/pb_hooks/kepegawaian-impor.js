// IMPOR RIWAYAT dari spreadsheet sistem lama (Apps Script) dan form lama.
// SIMULASI = impor sungguhan di dalam transaksi yang lalu dibatalkan, jadi
// laporan selisihnya melewati jalur hitung yang sama persis dengan impor nyata.
// Aman diulang: baris yang sudah ada dikenali lewat ID-nya dan tidak digandakan.

const I = require(`${__hooks}/kepegawaian-inti.js`);
const K = require(`${__hooks}/kepegawaian-konfig.js`);
const J = require(`${__hooks}/kepegawaian-jadwal.js`);
const G = require(`${__hooks}/kepegawaian-google.js`);
const A = I.A;

const teks = (v, max) => I.s(v, max || 2000);
const norm = (v) => A.normNama_(v);
const angka = (v) => { const n = A.toNum_(v); return n >= 0 ? n : 0; };
const WIB = 7 * 3600000;

const tanggal = (v) => {
  const t = K.tanggalSel(v);
  if (t) return t;
  const m = teks(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); // dd/mm/yyyy
  return m ? K.tanggalSel(m[3] + "-" + A.pad2_(+m[2]) + "-" + A.pad2_(+m[1])) : "";
};
const jamSel = (v) => {
  if (typeof v !== "number") return teks(v, 10).replace(".", ":");
  const menit = Math.round((v % 1) * 1440) % 1440;
  return A.pad2_(Math.floor(menit / 60)) + ":" + A.pad2_(menit % 60);
};
const waktuIso = (v) => {
  if (typeof v === "number" && v > 20000) return new Date(Date.UTC(1899, 11, 30) + Math.round(v * 86400000) - WIB).toISOString();
  const t = tanggal(v);
  return t ? t + " 05:00:00.000Z" : "";
};

// --------------------------------------------------------------- membaca ----
function bacaBuku(s, id, daftar) {
  const ada = {};
  G.daftarTab(s, id).forEach((p) => { ada[p.title] = 1; });
  const hasil = {};
  daftar.forEach((d) => {
    const nama = [].concat(d.tab).filter((t) => ada[t])[0] || (d.pertama ? Object.keys(ada)[0] : "");
    hasil[d.kunci] = nama ? G.bacaNilai(s, id, G.aturanKutip(nama), d.mentah !== false) : null;
  });
  return hasil;
}

function baca(s, o) {
  const hasil = {};
  if (o.absensiSheetId) {
    hasil.lama = bacaBuku(s, o.absensiSheetId, [
      { kunci: "absensi", tab: "Absensi" }, { kunci: "tentor", tab: "Tentor", mentah: false },
      { kunci: "evaluasi", tab: "Evaluasi Siswa" }, { kunci: "pelanggaran", tab: "Pelanggaran" },
      { kunci: "penghargaan", tab: "Penghargaan" }, { kunci: "rekap", tab: "Rekap Gaji" },
      { kunci: "pengaturan", tab: "Pengaturan" }, { kunci: "tarif", tab: "Tarif" }, { kunci: "jenis", tab: "Jenis Kelas", mentah: false },
      { kunci: "pertanyaan", tab: "Pertanyaan Evaluasi", mentah: false }, { kunci: "tampilan", tab: "Tampilan Web", mentah: false },
    ]);
  }
  if (o.dashboardSheetId) {
    hasil.dash = bacaBuku(s, o.dashboardSheetId, ["Reschedule", "Kapasitas", "Alias Nama", "Akses"]
      .map((t) => ({ kunci: t, tab: t, mentah: false })));
  }
  if (o.formAbsenSheetId) hasil.formAbsen = bacaBuku(s, o.formAbsenSheetId, [{ kunci: "v", tab: "Form Responses 1", pertama: true }]).v;
  if (o.formEvaluasiSheetId) hasil.formEval = bacaBuku(s, o.formEvaluasiSheetId, [{ kunci: "v", tab: "Form Responses 1", pertama: true }]).v;
  return hasil;
}

/** Baris data (tanpa judul), dilewati bila kolom kunci kosong. */
const isiTab = (v, kolom) => (v || []).slice(1).filter((r) => teks(r[kolom || 0]) !== "");

// ------------------------------------------------------------ alat tulis ----
function konteks(tx, lap) {
  const byNorm = {}, byEmail = {};
  const daftar = I.semua(tx, "kpg_tentor", "", "nama");
  const catat = (r) => {
    byNorm[r.getString("kunci")] = r;
    byNorm[norm(r.getString("nama"))] = r;
    [r.getString("email")].concat(I.json(r, "emailLama", [])).filter(String).forEach((e) => { byEmail[e] = r; });
  };
  daftar.forEach(catat);
  /** Tentor menurut nama, lalu email. Yang tidak dikenal dibuat nonaktif dan dilaporkan. */
  const tentor = (nama, email) => {
    let r = byNorm[norm(nama)] || (email ? byEmail[String(email).toLowerCase()] : null);
    if (r) return r;
    r = I.baru(tx, "kpg_tentor", { kunci: norm(nama) || "tanpa-nama", nama: teks(nama, 200) || "(tanpa nama)", aktif: false,
      kodeLink: A.kodeAcak_(6), emailLama: [], profil: { adaDiStaff: false } });
    tx.save(r);
    catat(r);
    lap.peringatan.push('Tentor "' + r.getString("nama") + '" ada di riwayat tapi tidak di daftar tentor: dibuat nonaktif.');
    return r;
  };
  return { tentor, catat, byNorm };
}

function hitung(lap, jenis, apa) {
  const x = lap.jumlah[jenis] = lap.jumlah[jenis] || { baru: 0, sudahAda: 0, dilewati: 0 };
  x[apa] += 1;
}

/**
 * Cari ID yang aman: bila ID lama sudah dipakai catatan LAIN (dibuat di sistem
 * baru), dipakai "<id>-L". Mengembalikan {kode, ada}.
 */
function idAman(tx, koleksi, kode, sidikBaru, sidikAda) {
  for (let i = 0; i < 3; i++) {
    const k = i === 0 ? kode : kode + "-L" + (i > 1 ? i : "");
    const r = I.satu(tx, koleksi, "kode = {:k}", { k });
    if (!r) return { kode: k, ada: null };
    if (sidikAda(r) === sidikBaru) return { kode: k, ada: r };
  }
  throw new BadRequestError("ID " + kode + " bentrok berulang. Impor dibatalkan.");
}

// ----------------------------------------------------------------- tentor ----
function imporTentor(tx, ctx, v, lap) {
  isiTab(v).forEach((r) => {
    const nama = teks(r[0], 200), kunci = norm(nama);
    if (!kunci) return;
    let t = ctx.byNorm[kunci];
    const isBaru = !t;
    if (isBaru) t = I.baru(tx, "kpg_tentor", { kunci, nama, aktif: teks(r[6]) !== A.TIDAK, emailLama: [], profil: {} });
    const email = teks(r[1], 200).toLowerCase();
    const lama = teks(r[2]).toLowerCase().split(/[,;\s]+/).filter((e) => e.indexOf("@") > 0);
    const gabung = I.json(t, "emailLama", []);
    lama.forEach((e) => { if (gabung.indexOf(e) < 0) gabung.push(e); });
    t.set("emailLama", gabung);
    if (!t.getString("email") && email.indexOf("@") > 0) t.set("email", email);
    [["mengajarSejak", r[3]], ["semesterKoreksi", r[5]], ["bank", r[7]], ["norek", teks(r[8]).replace(/[^0-9]/g, "")], ["namaRek", r[9]]]
      .forEach((x) => { if (!t.getString(x[0]) && teks(x[1])) t.set(x[0], teks(x[1], 200)); });
    // link evaluasi lama sudah disebar ke siswa: pertahankan kodenya
    const kode = teks(r[10], 40);
    if (kode && !I.satu(tx, "kpg_tentor", "kodeLink = {:k} && kunci != {:u}", { k: kode, u: t.getString("kunci") })) t.set("kodeLink", kode);
    if (!t.getString("kodeLink")) t.set("kodeLink", A.kodeAcak_(6));
    tx.save(t);
    ctx.catat(t);
    hitung(lap, "tentor", isBaru ? "baru" : "sudahAda");
  });
}

// ------------------------------------------------------------------ absen ----
function sidikAbsen(tentorKunci, tanggalKey, jam, klaim) { return [tentorKunci, tanggalKey, jam, klaim].join("|"); }

function simpanAbsen(tx, ctx, rec, lap, peta, jenisImpor) {
  const t = ctx.tentor(rec.nama, rec.email);
  const sidik = sidikAbsen(t.getString("kunci"), rec.tanggal, rec.jamMulai || "", rec.klaim);
  const x = idAman(tx, "kpg_absen", rec.id, sidik,
    (r) => sidikAbsen(r.getString("tentor"), r.getString("tanggal"), I.json(r, "isian", {}).jamMulai || "", r.getString("klaim")));
  peta[rec.id] = x.kode;
  if (x.ada) {
    hitung(lap, jenisImpor, "sudahAda");
    if (rec.status && x.ada.getString("status") !== rec.status) {
      lap.berbeda.push({ id: x.kode, lama: rec.status, baru: x.ada.getString("status"), apa: "status" });
    }
    return;
  }
  if (x.kode !== rec.id) lap.peringatan.push("ID " + rec.id + " sudah dipakai di sistem baru; yang lama disimpan sebagai " + x.kode + ".");
  const isian = {};
  I.ISIAN.forEach((k) => { isian[k] = rec[k] === undefined || rec[k] === null ? "" : String(rec[k]); });
  const kunciDisetujui = rec.status === A.S_OK && teks(rec.nominalFinal) !== "";
  const r = I.baru(tx, "kpg_absen", {
    kode: x.kode, tentor: t.getString("kunci"), nama: t.getString("nama"), email: teks(rec.email, 200).toLowerCase(),
    klaim: rec.klaim, tanggal: rec.tanggal, status: A.STATUS.indexOf(rec.status) >= 0 ? rec.status : A.S_TUNGGU,
    isian, qc: teks(rec.qc, 20), durasiKoreksi: teks(rec.durasiKoreksi, 20), jarakKoreksi: teks(rec.jarakKoreksi, 20),
    tarifManual: teks(rec.tarifManual, 20), catatanHrd: teks(rec.catatanHrd, 1000), kodeEval: teks(rec.kodeEval, 40),
    durasi: angka(rec.durasi), riwayatEdit: teks(rec.riwayatEdit, 4000), buktiLink: teks(rec.bukti, 4000),
    dilaporkan: rec.dilaporkan || "", nominalTerkunci: kunciDisetujui, diputusOleh: "impor",
  });
  if (kunciDisetujui) {
    r.set("dasar", teks(rec.dasar, 300));
    r.set("nominalSistem", angka(rec.nominalSistem));
    r.set("nominalFinal", angka(rec.nominalFinal));
  }
  tx.save(r);
  hitung(lap, jenisImpor, "baru");
}

function imporAbsen(tx, ctx, v, lap, peta) {
  if (!v || !v.length) return;
  const judul = v[0].map((x) => teks(x));
  const kol = {};
  A.ABS.forEach((c, i) => { const k = judul.indexOf(c[1]); kol[c[0]] = k >= 0 ? k : i; });
  if (judul[0] !== "ID" || judul.indexOf("Nama Tentor") < 0) throw new BadRequestError('Tab "Absensi" tidak dikenali (judul kolom berbeda).');
  isiTab(v).forEach((row) => {
    const rec = {};
    A.ABS.forEach((c) => { rec[c[0]] = row[kol[c[0]]] === undefined ? "" : row[kol[c[0]]]; });
    rec.id = teks(rec.id, 40);
    rec.dilaporkan = waktuIso(rec.waktuLapor);
    rec.tanggal = tanggal(rec.tanggal);
    rec.jamMulai = jamSel(rec.jamMulai);
    rec.jamSelesai = jamSel(rec.jamSelesai);
    rec.status = teks(rec.status, 40);
    rec.klaim = teks(rec.klaim, 40);
    if (!rec.tanggal || !rec.klaim) {
      hitung(lap, "absen", "dilewati");
      lap.peringatan.push("Absen " + rec.id + ": tanggal atau jenis klaim kosong, dilewati.");
      return;
    }
    simpanAbsen(tx, ctx, rec, lap, peta, "absen");
  });
}

/** Sama dengan menuImporAbsenLama: jawaban Google Form lama. */
function imporFormAbsen(tx, ctx, v, dari, lap, peta) {
  const jn = A.JENIS_DEFAULT.map((j) => j[0]);
  const jenis = { kelompok: jn[0], privat: jn[1], ilmiah: jn[2], olim: jn[3], tramed: jn[4], kebut: jn[5], lain: jn[6] };
  (v || []).slice(1).forEach((r, i) => {
    const tKey = tanggal(r[5]);
    if (!tKey || tKey < dari) return;
    const nama = [r[2], r[3], r[4], r[17]].map((x) => teks(x, 200)).filter(String)[0] || "";
    const m = A.petakanBarisLama_({ jenis: r[6], topik: r[7], ppt: r[8], durasi: r[9], tipe: r[14], alamat: r[16] }, jenis);
    const rec = Object.assign({}, m, {
      id: "LAMA-" + (i + 2), dilaporkan: waktuIso(r[0]), email: teks(r[1], 200).toLowerCase(), nama, klaim: A.KLAIM_SESI, tanggal: tKey,
      durasi: isNaN(m.durasi) ? "" : m.durasi, topik: teks(r[7]), jmlSiswa: r[15] === undefined ? "" : r[15],
      bukti: [r[10], r[11], r[12]].map((x) => teks(x)).filter(String).join("\n"),
      catatan: "Durasi asli: " + teks(r[9]) + " | Jenis asli: " + teks(r[6]) + " | PPT asli: " + teks(r[8]),
      status: A.S_TUNGGU,
    });
    simpanAbsen(tx, ctx, rec, lap, peta, "formAbsen");
  });
}

// --------------------------------------------------------------- evaluasi ----
function simpanEvaluasi(tx, ctx, rec, lap, jenisImpor) {
  const t = ctx.tentor(rec.tentor, "");
  const sidik = [t.getString("kunci"), rec.tanggal, norm(rec.siswa)].join("|");
  const x = idAman(tx, "kpg_evaluasi", rec.kode, sidik,
    (r) => [r.getString("tentor"), r.getString("tanggal"), norm(r.getString("siswa"))].join("|"));
  if (x.ada) return hitung(lap, jenisImpor, "sudahAda");
  tx.save(I.baru(tx, "kpg_evaluasi", Object.assign({}, rec, { kode: x.kode, tentor: t.getString("kunci"), nama: t.getString("nama") })));
  hitung(lap, jenisImpor, "baru");
}

function imporEvaluasi(tx, ctx, v, lap, peta) {
  if (!v || !v.length) return;
  const judul = v[0].map((x) => teks(x, 500));
  isiTab(v, 1).forEach((r) => {
    const jawaban = {};
    for (let i = A.EV_COLS.length; i < judul.length; i++) if (judul[i] && teks(r[i])) jawaban[judul[i]] = teks(r[i]);
    const sesi = teks(r[2], 40);
    simpanEvaluasi(tx, ctx, {
      kode: teks(r[1], 60), waktu: waktuIso(r[0]), sesi: peta[sesi] || sesi, tentor: teks(r[3], 200), dariKelas: teks(r[4], 200),
      topik: teks(r[5], 300), tanggal: tanggal(r[6]), siswa: teks(r[7], 200), rating: teks(r[8], 10), valid: teks(r[9], 20),
      catSistem: teks(r[10], 300), catHrd: teks(r[11], 1000), perangkat: teks(r[12], 80), sumber: teks(r[13], 80), jawaban,
    }, lap, "evaluasi");
  });
}

/** Sama dengan menuImporEvaluasiLama. */
function imporFormEvaluasi(tx, ctx, v, dari, lap, st) {
  if (!v || !v.length) return;
  const head = v[0].map((x) => teks(x, 500));
  const col = (re) => { for (let i = head.length - 1; i >= 0; i--) if (re.test(head[i])) return i; return -1; };
  const cTentor = col(/^Nama Tentor$/i), cTentor2 = col(/^Tentor yang mengajar/i), cRating = col(/rating/i);
  const cSiswa = col(/^Nama Siswa/i), cSiswa2 = head.indexOf("Nama"), cKelas = col(/Dari Kelas/i);
  const cTopik = col(/^Apa Topik/i), cTopik2 = col(/^Topik \(/i), cEval = col(/^Bagaimana Evaluasi/i), cSaran = col(/^Kritik/i);
  const nama = I.petaNama(I.daftarTentor(tx));
  const abs = I.semua(tx, "kpg_absen", "", "created,kode").map((r) => ({
    id: r.getString("kode"), nama: nama[r.getString("tentor")] || r.getString("nama"), klaim: r.getString("klaim"),
    status: r.getString("status"), tanggalKey: r.getString("tanggal"),
  }));
  const g = (r, i) => (i >= 0 ? teks(r[i]) : "");
  v.slice(1).forEach((r, i) => {
    const tKey = tanggal(r[0]);
    if (!tKey || tKey < dari) return;
    const mentah = g(r, cTentor) || g(r, cTentor2);
    if (!mentah) return;
    const t = ctx.tentor(mentah, "");
    const siswa = g(r, cSiswa) || g(r, cSiswa2);
    const rating = cRating >= 0 ? A.toNum_(r[cRating]) : NaN;
    const a = A.cariSesiUntukEvaluasi_(abs, t.getString("nama"), tKey, 2);
    const hasil = A.statusEvaluasi_(siswa, a ? a.id : "", false, A.anonimSah_(st.cfg, st.periods, a ? a.tanggalKey : tKey));
    simpanEvaluasi(tx, ctx, {
      kode: "EVLAMA-" + (i + 2), waktu: waktuIso(r[0]), sesi: a ? a.id : "", tentor: t.getString("nama"), dariKelas: g(r, cKelas),
      topik: g(r, cTopik) || g(r, cTopik2), tanggal: a ? a.tanggalKey : tKey, siswa, rating: isNaN(rating) ? "" : String(rating),
      valid: isNaN(rating) ? A.PERLU_CEK : hasil[0], catSistem: isNaN(rating) ? "Tidak ada rating" : hasil[1],
      catHrd: [g(r, cEval) ? "Evaluasi: " + g(r, cEval) : "", g(r, cSaran) ? "Saran: " + g(r, cSaran) : ""].filter(String).join(" | "),
      perangkat: "", sumber: "Impor form lama", jawaban: {},
    }, lap, "formEvaluasi");
  });
}

// ------------------------------------------------ pelanggaran, penghargaan ----
function imporPelanggaran(tx, ctx, v, lap) {
  const ke = {};
  isiTab(v, 1).forEach((r) => {
    const t = ctx.tentor(teks(r[1], 200), "");
    const isi = {
      tentor: t.getString("kunci"), nama: t.getString("nama"), tanggal: tanggal(r[0]), jenis: teks(r[2], 300), poin: angka(r[3]),
      denda: angka(r[4]), integritas: teks(r[5]) === A.YA, keterangan: teks(r[6], 1000), oleh: "impor",
    };
    const tag = isi.keterangan.match(/^\[(RS-\d+)\]/);
    const sidik = [isi.tentor, isi.tanggal, isi.jenis, isi.poin, isi.denda, isi.keterangan].join("|");
    let dasar = tag ? tag[1] : "PL-H-" + $security.sha256(sidik).slice(0, 16);
    // dua baris yang isinya sama persis memang dua pelanggaran
    ke[dasar] = (ke[dasar] || 0) + 1;
    if (ke[dasar] > 1) dasar += "-" + ke[dasar];
    const x = idAman(tx, "kpg_pelanggaran", dasar, sidik, (p) => [p.getString("tentor"), p.getString("tanggal"), p.getString("jenis"),
      p.getFloat("poin"), p.getFloat("denda"), p.getString("keterangan")].join("|"));
    if (x.ada) return hitung(lap, "pelanggaran", "sudahAda");
    if (!isi.tanggal) {
      lap.peringatan.push("Pelanggaran " + t.getString("nama") + ": tanggal kosong, dilewati.");
      return hitung(lap, "pelanggaran", "dilewati");
    }
    tx.save(I.baru(tx, "kpg_pelanggaran", Object.assign({ kode: x.kode }, isi)));
    hitung(lap, "pelanggaran", "baru");
  });
}

function imporPenghargaan(tx, ctx, v, lap) {
  if (!v || !v.length) return;
  isiTab(v).forEach((r) => {
    if (!teks(r[1])) return;
    const periode = teks(r[0], 100), t = ctx.tentor(teks(r[1], 200), "");
    if (I.satu(tx, "kpg_penghargaan", "periode = {:p} && tentor = {:t}", { p: periode, t: t.getString("kunci") })) {
      return hitung(lap, "penghargaan", "sudahAda");
    }
    tx.save(I.baru(tx, "kpg_penghargaan", {
      periode, tentor: t.getString("kunci"), nama: t.getString("nama"), awards: angka(r[2]), medali: teks(r[3], 20),
      n5: teks(r[4], 10), nPertemuan5: teks(r[5], 10), catatan: teks(r[6], 500),
    }));
    hitung(lap, "penghargaan", "baru");
  });
}

// -------------------------------------------------------------- dashboard ----
function imporDashboard(tx, ctx, d, lap) {
  isiTab(d.Reschedule).forEach((r) => {
    const t = ctx.tentor(teks(r[3], 200), "");
    const w = (i) => J.bacaWaktu_(teks(r[i], 16));
    const sidik = [t.getString("kunci"), w(6), J.norm_(r[4])].join("|");
    const x = idAman(tx, "kpg_reschedule", teks(r[0], 40), sidik,
      (p) => [p.getString("tentor"), p.getFloat("jadwal"), J.norm_(p.getString("kelas"))].join("|"));
    if (x.ada) return hitung(lap, "reschedule", "sudahAda");
    const status = teks(r[18], 20);
    let kunciSesi = sidik;
    if (status !== J.R_BATAL && I.satu(tx, "kpg_reschedule", "kunciSesi = {:k} && status != {:b}", { k: sidik, b: J.R_BATAL })) {
      lap.peringatan.push("Reschedule " + x.kode + " tercatat dua kali untuk sesi yang sama di sheet lama. Periksa.");
      kunciSesi = sidik + "|" + x.kode;
    }
    tx.save(I.baru(tx, "kpg_reschedule", {
      kode: x.kode, kunciSesi, tentor: t.getString("kunci"), nama: t.getString("nama"), kelas: teks(r[4], 300), topik: teks(r[5], 300),
      jadwal: w(6), aju: w(7), selisih: A.toNum_(r[8]) || 0, pihak: teks(r[9], 20), alasan: teks(r[10], 100), jelas: teks(r[11], 1000),
      bukti: teks(r[12], 500), lapor: teks(r[13]) === A.YA, baru: w(14), pengganti: teks(r[15], 200), usul: angka(r[16]),
      dasar: teks(r[17], 300), status, final: teks(r[19], 10), catHrd: teks(r[20], 500), dicatatOleh: teks(r[2], 200), dicatat: w(1),
      diputus: teks(r[21], 200), waktuPutus: w(22),
    }));
    hitung(lap, "reschedule", "baru");
    if (status === J.R_SETUJU && angka(r[19]) > 0 &&
      !I.satu(tx, "kpg_pelanggaran", "keterangan ~ {:t} && tentor = {:u}", { t: "[" + teks(r[0], 40) + "]", u: t.getString("kunci") })) {
      lap.peringatan.push("Reschedule " + x.kode + " disetujui " + r[19] + " poin, tapi tidak ada di sheet Pelanggaran. Poinnya TIDAK ditambahkan.");
    }
  });
  isiTab(d.Kapasitas).forEach((r) => {
    const t = ctx.tentor(teks(r[0], 200), ""), n = A.toNum_(r[1]);
    if (!(n >= 0) || I.satu(tx, "kpg_kapasitas", "tentor = {:t}", { t: t.getString("kunci") })) return hitung(lap, "kapasitas", "sudahAda");
    tx.save(I.baru(tx, "kpg_kapasitas", { tentor: t.getString("kunci"), nama: t.getString("nama"), kap: n, catatan: teks(r[2], 200), oleh: teks(r[3], 200) }));
    hitung(lap, "kapasitas", "baru");
  });
  isiTab(d["Alias Nama"]).forEach((r) => {
    const kunci = J.kunciNama_(r[0]);
    if (!kunci || I.satu(tx, "kpg_alias", "kunci = {:k}", { k: kunci })) return hitung(lap, "alias", "sudahAda");
    tx.save(I.baru(tx, "kpg_alias", { kunci, tulis: teks(r[0], 120), nama: teks(r[1], 200) || "-", oleh: teks(r[2], 200) }));
    hitung(lap, "alias", "baru");
  });
  // Hak akses TIDAK diberikan otomatis: akun web bisa memakai email apa saja.
  lap.akses = isiTab(d.Akses).filter((r) => teks(r[3]) !== A.TIDAK)
    .map((r) => ({ email: teks(r[0], 200).toLowerCase(), nama: teks(r[1], 200), peran: teks(r[2], 20) }));
}

// ------------------------------------------------------------ konfigurasi ----
function imporKonfigurasi(tx, lama, lap) {
  const galat = [], isi = {};
  if (lama.pengaturan) { const h = K.bacaPengaturan(lama.pengaturan); galat.push(...h.galat); isi.cfg = h.cfg; if (h.periode.length) isi.periode = h.periode; }
  if (lama.tarif) { const h = K.bacaTarif(lama.tarif); galat.push(...h.galat); if (h.tarif.length) isi.tarif = h.tarif; }
  if (lama.jenis) { const h = K.bacaJenis(lama.jenis); galat.push(...h.galat); if (h.jenis.length) isi.jenis = h.jenis; }
  if (lama.pertanyaan) { const h = K.bacaPertanyaan(lama.pertanyaan); galat.push(...h.galat); if (h.pertanyaan.length) isi.pertanyaan = h.pertanyaan; }
  const st = I.setelan(tx);
  const gabung = {
    cfg: Object.assign({}, st.cfg, isi.cfg || {}),
    periode: isi.periode || st.periods.map((p) => [p.nama, p.semester, p.mulai, p.selesai]),
    tarif: isi.tarif || st.tarif.map((t) => [t.kode, "", t.min, t.max, t.nominal]),
    jenis: isi.jenis || st.data.jenis || A.JENIS_DEFAULT, pertanyaan: isi.pertanyaan || st.data.pertanyaan || A.PERTANYAAN_DEFAULT,
  };
  galat.push(...K.periksa(gabung));
  if (galat.length) throw new BadRequestError("Konfigurasi di spreadsheet lama belum valid: " + galat.slice(0, 5).join(" "));
  const rec = I.recSetelan(tx);
  const data = I.json(rec, "data", {});
  if (lama.tampilan) {
    data.tampilan = data.tampilan || {};
    const boleh = {};
    A.TAMPILAN_DEFAULT.forEach((p) => { boleh[p[0]] = 1; });
    isiTab(lama.tampilan).forEach((r) => { if (boleh[teks(r[0])]) data.tampilan[teks(r[0])] = teks(r[1], 500); });
  }
  Object.assign(data, isi, { cfg: Object.assign({}, data.cfg || {}, isi.cfg || {}) });
  rec.set("data", data);
  tx.save(rec);
  lap.konfigurasi = true;
}

// --------------------------------------------------------- selisih rekap ----
const BANDING = [["Sesi Sah", "sesi"], ["Honor Mengajar", "honorSesi"], ["Tugas Siswa", "tugas"], ["Honor Tugas", "honorTugas"],
  ["Honorarium", "honorarium"], ["Bonus Pertemuan", "bonusPertemuan"], ["Rating Bintang 5 Valid (Kelas Reguler)", "rating5"],
  ["Bonus Rating", "bonusRating"], ["Bonus Tentor Awards", "bonusAwards"], ["Bonus Golden/Silver/Bronze", "bonusMedali"],
  ["Total Bruto", "bruto"], ["Poin Pelanggaran (semester)", "poin"], ["Denda Periode", "denda"], ["Potongan Denda", "potongan"],
  ["Sisa Denda", "sisaDenda"], ["TOTAL DIBAYAR", "total"], ["Absen Belum di-ACC", "pending"]];

/** Tab "Rekap Gaji" lama: B2 = periode, judul di baris 5, data mulai baris 6. */
function bacaRekapLama(v) {
  if (!v || v.length < 5) return null;
  const judul = v[4].map((x) => teks(x));
  if (judul[0] !== "Nama Tentor") return null;
  const baris = {};
  for (let i = 5; i < v.length; i++) {
    const nama = teks(v[i][0], 200);
    if (!nama || nama === "TOTAL") continue;
    const x = { nama };
    BANDING.forEach((b) => { const k = judul.indexOf(b[0]); if (k >= 0) x[b[1]] = Number(v[i][k]) || 0; });
    baris[norm(nama)] = x;
  }
  return { periode: teks((v[1] || [])[1], 100), baris };
}

function selisihRekap(tx, st, lamaTab, periodeDiminta, lap) {
  const lama = bacaRekapLama(lamaTab);
  const nama = periodeDiminta || (lama && lama.periode);
  const p = st.periods.filter((x) => x.nama === nama)[0];
  if (!p) {
    lap.peringatan.push(nama ? 'Periode "' + nama + '" tidak ada di konfigurasi: laporan selisih tidak dibuat.'
      : "Tidak ada periode untuk dibandingkan.");
    return null;
  }
  const lamaCocok = lama && lama.periode === p.nama ? lama.baris : null;
  if (!lamaCocok) {
    lap.peringatan.push('Tab "Rekap Gaji" lama berisi periode "' + (lama ? lama.periode : "-") + '". Untuk membandingkan "' +
      p.nama + '", hitung dulu rekap periode itu di spreadsheet lama.');
  }
  const baru = {};
  I.hitungRekap(tx, p, st).forEach((x) => { baru[norm(x.nama)] = x; });
  const semuaNama = {};
  Object.keys(baru).concat(Object.keys(lamaCocok || {})).forEach((k) => { semuaNama[k] = 1; });
  const rows = Object.keys(semuaNama).sort().map((k) => {
    const l = lamaCocok ? lamaCocok[k] : null, b = baru[k] || null;
    const beda = {};
    if (lamaCocok) {
      BANDING.forEach((f) => {
        const d = (Number(b && b[f[1]]) || 0) - (Number(l && l[f[1]]) || 0);
        if (Math.abs(d) > 0.5) beda[f[0]] = Math.round(d);
      });
    }
    return { nama: (b || l).nama, lama: l ? l.total || 0 : null, baru: b ? b.total || 0 : null, beda };
  });
  const jumlah = (k) => rows.reduce((a, x) => a + (x[k] || 0), 0);
  const csv = [["Nama Tentor", "Total Lama", "Total Baru", "Selisih", "Rincian Selisih"].join(",")].concat(rows.map((x) =>
    [x.nama, x.lama === null ? "" : x.lama, x.baru === null ? "" : x.baru, lamaCocok ? (x.baru || 0) - (x.lama || 0) : "",
      Object.keys(x.beda).map((k) => k + " " + (x.beda[k] > 0 ? "+" : "") + x.beda[k]).join("; ")]
      // awalan ' mencegah isian dibaca sebagai rumus saat CSV dibuka
      .map((c) => '"' + String(c).replace(/^([=+@]|-(?!\d))/, "'$1").replace(/"/g, '""') + '"').join(","))).join("\n");
  return { periode: p.nama, adaPembanding: !!lamaCocok, baris: rows, totalLama: lamaCocok ? jumlah("lama") : null,
    totalBaru: jumlah("baru"), jumlahBeda: rows.filter((x) => Object.keys(x.beda).length).length, csv };
}

// ------------------------------------------------------------------ utama ----
/**
 * o = {absensiSheetId, dashboardSheetId, formAbsenSheetId, formEvaluasiSheetId,
 *      dari (yyyy-mm-dd, wajib untuk form lama), periode, konfigurasi, terapkan, sidik}
 */
function jalankan(app, o) {
  const s = G.sambungan(app);
  if (!o.absensiSheetId && !o.dashboardSheetId && !o.formAbsenSheetId && !o.formEvaluasiSheetId) {
    throw new BadRequestError("Isi minimal satu ID spreadsheet lama.");
  }
  if ((o.formAbsenSheetId || o.formEvaluasiSheetId) && !K.tanggalSel(o.dari || "")) {
    throw new BadRequestError('Untuk form lama, isi "dari" (yyyy-mm-dd).');
  }
  const sumber = baca(s, o);
  const sidik = $security.sha256(JSON.stringify([sumber, o.dari || "", o.konfigurasi !== false]));
  if (o.terapkan) {
    if (!o.sidik) throw new BadRequestError("Jalankan simulasi dulu, lalu terapkan dengan sidiknya.");
    if (o.sidik !== sidik) throw new BadRequestError("Isi spreadsheet lama berubah sejak simulasi. Simulasikan ulang.");
  }

  const lap = { jumlah: {}, peringatan: [], berbeda: [], akses: [], konfigurasi: false };
  let selisih = null;
  const BATAL = "kpg-simulasi";
  try {
    app.runInTransaction((tx) => {
      const lama = sumber.lama || {};
      if (sumber.lama && o.konfigurasi !== false) imporKonfigurasi(tx, lama, lap);
      const st = I.setelan(tx);
      const ctx = konteks(tx, lap);
      const peta = {};
      if (sumber.lama) {
        imporTentor(tx, ctx, lama.tentor, lap);
        imporAbsen(tx, ctx, lama.absensi, lap, peta);
      }
      if (sumber.formAbsen) imporFormAbsen(tx, ctx, sumber.formAbsen, o.dari, lap, peta);
      if (sumber.lama) {
        imporEvaluasi(tx, ctx, lama.evaluasi, lap, peta);
        imporPelanggaran(tx, ctx, lama.pelanggaran, lap);
        imporPenghargaan(tx, ctx, lama.penghargaan, lap);
      }
      if (sumber.formEval) imporFormEvaluasi(tx, ctx, sumber.formEval, o.dari, lap, st);
      if (sumber.dash) imporDashboard(tx, ctx, sumber.dash, lap);
      I.hitungUlang(tx, null, st);
      I.perbaruiRekap(tx, null, st);
      if (sumber.lama) selisih = selisihRekap(tx, st, lama.rekap, o.periode, lap);
      if (!o.terapkan) throw new Error(BATAL);
      I.tandai(tx, ...I.TAB);
    });
  } catch (err) {
    if (String(err).indexOf(BATAL) < 0) throw err;
  }
  lap.peringatan = lap.peringatan.slice(0, 200);
  lap.berbeda = lap.berbeda.slice(0, 200);
  return Object.assign({ ok: true, diterapkan: !!o.terapkan, sidik, selisih }, lap);
}

module.exports = { jalankan, bacaRekapLama };
