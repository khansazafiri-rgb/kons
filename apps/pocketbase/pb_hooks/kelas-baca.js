// PELENGKAP bacaTab_ (kepegawaian-jadwal.js), yang isinya salinan kode lama dan
// tidak diubah. Berkas murni.
//
// 1. pecahTabel: satu tab bisa memuat dua tabel berdampingan (Teori | Praktikum);
//    bacaTab_ hanya membaca yang kiri.
// 2. topikKosong: baris sheet jadwal privat yang topiknya sudah ada tetapi tanggal DAN tentornya
//    belum. bacaTab_ melewatinya karena bukan beban mengajar siapa pun; di menu
//    Kelas baris itu adalah sesi yang belum dijadwalkan.

const teks = (x) => String(x === null || x === undefined ? "" : x).replace(/\s+/g, " ").trim();
const kosong = (x) => !x || /^(-+|\?+|tbd|tba|belum.*|kosong)$/i.test(x);

const adalahTentor = (x) => /^(nama )?(tentor|pengajar|tutor)$/i.test(x);
const adalahJadwal = (x) => /^(jadwal|hari|tanggal|tgl|jam|waktu)\b/i.test(x) && !/penting/i.test(x);

/** [[...]] -> satu atau dua tabel, dipotong di kolom awal tabel kanan. */
function pecahTabel(rows) {
  for (let n = 0; n < (rows || []).length; n++) {
    const r = rows[n].map(teks), t = [];
    r.forEach((x, i) => { if (adalahTentor(x)) t.push(i); });
    if (t.length < 2 || !r.slice(t[1]).some(adalahJadwal)) continue;
    let potong = -1, jadwal = -1;
    for (let i = t[0] + 1; i < t[1]; i++) {
      if (adalahJadwal(r[i])) { jadwal = i; potong = -1; } else if (jadwal >= 0 && r[i] && potong < 0) potong = i;
    }
    if (potong > 0) return [rows.map((x) => x.slice(0, potong)), rows.map((x) => x.slice(potong))];
  }
  return [rows || []];
}

/** -> ["Pelvis", ...] topik yang belum punya tanggal maupun tentor */
function topikKosong(rows) {
  let h = null, bernomor = false;
  const hasil = [];
  (rows || []).forEach((baris) => {
    const r = baris.map(teks);
    const t = r.findIndex(adalahTentor);
    const j = r.map((x, i) => (adalahJadwal(x) ? i : -1)).filter((i) => i >= 0);
    if (t >= 0 && j.length) {
      const buang = {};
      r.forEach((x, i) => { if (/^(ppt|sumber|outline|tujuan|lokasi|tempat)\b/i.test(x)) buang[i] = true; });
      h = { t, j, buang };
      return;
    }
    if (!h) return;
    const nomor = r.slice(0, h.t).some((x) => /^\d+[.)]?$/.test(x));
    if (!kosong(r[h.t]) || !h.j.every((i) => kosong(r[i]))) { if (nomor) bernomor = true; return; }
    const topik = [];
    for (let i = 0; i < h.t; i++) {
      const x = r[i].replace(/^[-•*]\s*/, "");
      if (h.j.indexOf(i) >= 0 || h.buang[i] || !x || /^\d+[.)]?$/.test(x) || /^https?:/i.test(x) || /^\d* ?ppt\b/i.test(x)) continue;
      if (topik.indexOf(x) < 0) topik.push(x);
    }
    if (topik.length) hasil.push({ nomor, topik: topik.slice(0, 2).join(" – ").slice(0, 160) });
  });
  // sheet bernomor: baris tanpa nomor adalah catatan atau judul bagian
  return hasil.filter((x) => x.nomor || !bernomor).map((x) => x.topik);
}

module.exports = { pecahTabel, topikKosong };
