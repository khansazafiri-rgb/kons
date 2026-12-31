// BACA & PERIKSA KONFIGURASI DARI SPREADSHEET (berkas murni, tanpa PocketBase).
// Masukan: nilai tab sebagai larik 2D dari Sheets API
// (valueRenderOption=UNFORMATTED_VALUE, jadi tanggal berupa nomor seri).
// Tata letak tab sama dengan spreadsheet lama "PCV - Absensi & Gaji Tentor".

const A = require(`${__hooks}/kepegawaian-aturan.js`);

const teks = (v) => String(v === undefined || v === null ? "" : v).trim();
const sel = (baris, i) => teks(baris[i]);

/** Sel tanggal -> "yyyy-mm-dd". Teks seperti 1/8/2026 ditolak: hari/bulannya ambigu. */
function tanggalSel(v) {
  if (typeof v === "number" && v > 20000 && v < 80000) {
    return new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86400000).toISOString().slice(0, 10);
  }
  const m = teks(v).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return "";
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCDate() === +m[3] && d.getUTCMonth() === +m[2] - 1 ? m[0] : "";
}

/** Tab "Pengaturan": kolom A:B = aturan, kolom D:G = periode gaji. */
function bacaPengaturan(rows) {
  const galat = [], cfg = {}, periode = [];
  const dikenal = {};
  A.CFG_DEFAULT.forEach((d) => { dikenal[d[0]] = d[1]; });
  (rows || []).forEach((r, i) => {
    const k = sel(r, 0);
    if (k && Object.prototype.hasOwnProperty.call(dikenal, k) && k.indexOf("ID ") !== 0 && teks(r[1]) !== "") {
      if (typeof dikenal[k] === "number") {
        const n = A.toNum_(r[1]);
        if (!(n >= 0)) galat.push('Pengaturan baris ' + (i + 1) + ': "' + k + '" harus angka 0 atau lebih.');
        else cfg[k] = n;
      } else cfg[k] = teks(r[1]);
    }
    const nama = sel(r, 3);
    if (!nama || (teks(r[5]) === "" && teks(r[6]) === "")) return; // judul bagian / baris kosong
    if (/^nama periode$/i.test(nama)) return;
    const mulai = tanggalSel(r[5]), selesai = tanggalSel(r[6]);
    if (!sel(r, 4) || !mulai || !selesai) {
      galat.push('Periode "' + nama + '" (baris ' + (i + 1) + "): semester, tanggal mulai, dan tanggal selesai wajib (tanggal sheet atau yyyy-mm-dd).");
      return;
    }
    periode.push([nama, sel(r, 4), mulai, selesai]);
  });
  return { galat, cfg, periode };
}

function bacaTarif(rows) {
  const galat = [], tarif = [];
  (rows || []).forEach((r, i) => {
    const kode = sel(r, 0);
    if (!kode || /^kode$/i.test(kode)) return;
    const min = teks(r[2]) === "" ? 0 : A.toNum_(r[2]);
    const max = teks(r[3]) === "" ? A.MAXD : A.toNum_(r[3]);
    const nominal = A.toNum_(r[4]);
    if (!/^[A-Z0-9_]+$/.test(kode) || !(min >= 0) || !(max > min) || !(nominal >= 0 && nominal <= 100000000 && Math.floor(nominal) === nominal)) {
      galat.push("Tarif baris " + (i + 1) + " (" + kode + "): kode huruf besar, durasi mulai < sampai, nominal rupiah bulat.");
      return;
    }
    tarif.push([kode, sel(r, 1), min, max, nominal]);
  });
  return { galat, tarif };
}

function yaTidak(v, bawaan) {
  const t = teks(v).toLowerCase();
  return t === "ya" || v === true ? "Ya" : t === "tidak" || v === false ? "Tidak" : bawaan;
}

function bacaJenis(rows) {
  const galat = [], jenis = [];
  const bawaan = {};
  A.JENIS_DEFAULT.forEach((j) => { bawaan[j[0]] = j; });
  (rows || []).forEach((r, i) => {
    const nama = sel(r, 0), aturan = sel(r, 1).toUpperCase();
    if (!nama || (i === 0 && A.ATURAN.indexOf(aturan) < 0)) return;
    if (A.ATURAN.indexOf(aturan) < 0) {
      galat.push('Jenis Kelas "' + nama + '": aturan hitung harus salah satu dari ' + A.ATURAN.join(", ") + ".");
      return;
    }
    const d = bawaan[nama] || [];
    jenis.push([nama, aturan, sel(r, 2), yaTidak(r[3], "Tidak"), yaTidak(r[4], "Ya"), sel(r, 5),
      yaTidak(r[6], d[6] || "Tidak"), yaTidak(r[7], d[7] || "Tidak")]);
  });
  return { galat, jenis };
}

function bacaPertanyaan(rows) {
  const galat = [], pertanyaan = [];
  (rows || []).forEach((r, i) => {
    const tanya = sel(r, 1), tipe = sel(r, 2).toUpperCase();
    if (!tanya || i === 0 && A.TIPE_PERTANYAAN.indexOf(tipe) < 0) return;
    if (A.TIPE_PERTANYAAN.indexOf(tipe) < 0) {
      galat.push('Pertanyaan "' + tanya + '": tipe harus salah satu dari ' + A.TIPE_PERTANYAAN.join(", ") + ".");
      return;
    }
    const pilihan = sel(r, 3);
    if (tipe === "PILIHAN" && !pilihan) galat.push('Pertanyaan "' + tanya + '": tipe PILIHAN butuh daftar pilihan.');
    pertanyaan.push([A.toNum_(r[0]) || i + 1, tanya, tipe, pilihan, yaTidak(r[4], "Tidak"), yaTidak(r[5], "Ya"), yaTidak(r[6], "Tidak")]);
  });
  return { galat, pertanyaan };
}

/**
 * Periksa gabungan hasil (konfigurasi yang AKAN berlaku).
 * k = {cfg, periode, tarif, jenis, pertanyaan} dalam format bawaan.
 */
function periksa(k) {
  const galat = [];
  const unik = (daftar, kunci, label) => {
    const ada = {};
    daftar.forEach((x) => {
      const n = kunci(x);
      if (ada[n]) galat.push(label + ' "' + n + '" ditulis lebih dari sekali.');
      ada[n] = 1;
    });
  };
  if (!k.periode.length) galat.push("Tidak ada periode gaji.");
  unik(k.periode, (p) => p[0], "Periode");
  const urut = k.periode.slice().sort((a, b) => (a[2] < b[2] ? -1 : 1));
  urut.forEach((p, i) => {
    if (p[2] > p[3]) galat.push('Periode "' + p[0] + '": mulai setelah selesai.');
    if (i && p[2] <= urut[i - 1][3]) galat.push('Periode "' + p[0] + '" bertumpuk dengan "' + urut[i - 1][0] + '".');
  });

  const perKode = {};
  k.tarif.forEach((t) => { (perKode[t[0]] = perKode[t[0]] || []).push(t); });
  Object.keys(perKode).forEach((kode) => {
    const d = perKode[kode].slice().sort((a, b) => a[2] - b[2]);
    for (let i = 1; i < d.length; i++) {
      if (d[i][2] < d[i - 1][3]) galat.push("Tarif " + kode + ": rentang durasi bertumpuk.");
    }
  });
  // Semua kode yang dipakai rumus bawaan harus tetap ada.
  const wajib = {};
  A.TARIF_DEFAULT.forEach((t) => { wajib[t[0]] = 1; });
  k.jenis.forEach((j) => {
    if (j[1] === A.A_DURASI || j[1] === A.A_FLAT) {
      if (!j[2]) galat.push('Jenis Kelas "' + j[0] + '": kode tarif wajib untuk ' + j[1] + ".");
      else wajib[j[2]] = 1;
    }
  });
  const dipakaiJenis = {};
  k.jenis.forEach((j) => { dipakaiJenis[j[2]] = 1; });
  ["ILMIAH", "OLIMPIADE", "KEBUT_CCS"].forEach((x) => { if (!dipakaiJenis[x]) delete wajib[x]; });
  Object.keys(wajib).forEach((kode) => { if (!perKode[kode]) galat.push("Tarif " + kode + " tidak ada."); });

  if (!k.jenis.length) galat.push("Tidak ada jenis kelas.");
  unik(k.jenis, (j) => j[0], "Jenis kelas");
  const maks = k.cfg[A.K.MAXPOT];
  if (maks !== undefined && !(maks <= 100)) galat.push('"' + A.K.MAXPOT + '" paling besar 100.');
  [A.K.BP_N, A.K.BR_N].forEach((n) => {
    if (k.cfg[n] !== undefined && !(k.cfg[n] >= 1)) galat.push('"' + n + '" minimal 1.');
  });
  const integ = k.cfg[A.K.INTEG];
  if (integ !== undefined && !/^(ya|tidak)$/i.test(integ)) galat.push('"' + A.K.INTEG + '" diisi Ya atau Tidak.');
  if (!k.pertanyaan.some((q) => q[2] === "BINTANG" && q[5] !== "Tidak")) {
    galat.push("Harus ada minimal 1 pertanyaan BINTANG yang aktif (dasar bonus rating).");
  }
  unik(k.pertanyaan.filter((q) => q[5] !== "Tidak"), (q) => q[1], "Pertanyaan");
  return galat;
}

module.exports = { tanggalSel, bacaPengaturan, bacaTarif, bacaJenis, bacaPertanyaan, periksa };
