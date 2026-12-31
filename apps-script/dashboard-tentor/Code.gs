/**
 * ============================================================================
 *  PCV CLASSROOM — DASHBOARD DATABASE TENTOR (File 1/2: logika + sinkron)
 *
 *  Sumber data (hanya DIBACA):
 *   - PCV Staff Database        : data tentor, dibaca langsung tiap dashboard dibuka
 *   - Google Calendar           : kelas reguler (tamu = tentor, nama dalam kurung di judul = pengganti)
 *   - File "[NAMA] Jadwal ..."  : kelas privat / semi privat
 *  Yang DITULIS di luar spreadsheet ini hanya 1: sheet "Pelanggaran" di sistem
 *  absensi, dan hanya setelah HRD menekan Setujui.
 *
 *  Pertama kali: jalankan fungsi  pasangDashboard
 * ============================================================================
 */

// ID spreadsheet disimpan di Script Properties, bukan di kode (repo ini publik).
const P_STAFF = 'ID_STAFF', P_ABSENSI = 'ID_ABSENSI';
const SH_STAFF = 'Database Tentor PCV';

const SH = { ATUR: 'Pengaturan', AKSES: 'Akses', KAP: 'Kapasitas', ALIAS: 'Alias Nama', KAL: 'Kalender',
  JOB: 'Job', BERKAS: 'Berkas Jadwal', RS: 'Reschedule' };

const COL = {
  AKSES: ['Email', 'Nama', 'Peran', 'Aktif?'],
  KAP: ['Nama Tentor', 'Kapasitas per Minggu', 'Catatan', 'Diubah Oleh', 'Waktu'],
  ALIAS: ['Tertulis di Jadwal', 'Nama Tentor (isi - bila bukan tentor)', 'Diubah Oleh', 'Waktu'],
  KAL: ['Nama Kalender', 'ID Kalender', 'Pakai?'],
  JOB: ['Sumber', 'ID Sumber', 'Kelas', 'Jenis', 'Topik', 'Mulai', 'Selesai', 'Tentor Tertulis', 'Nama di Judul', 'Lokasi', 'Catatan'],
  BERKAS: ['ID File', 'Judul', 'Terakhir Diedit', 'Terakhir Dibaca', 'Jumlah Job', 'Kendala'],
  RS: ['ID', 'Dicatat', 'Dicatat Oleh', 'Tentor', 'Kelas', 'Topik', 'Jadwal Asli', 'Waktu Pengajuan', 'Selisih Jam', 'Diminta Oleh',
    'Alasan', 'Penjelasan', 'Bukti', 'Lapor Segera?', 'Jadwal Baru', 'Tentor Pengganti', 'Poin Usulan', 'Dasar', 'Status', 'Poin Final',
    'Catatan HRD', 'Diputus Oleh', 'Waktu Putusan'],
};

const K = { KAP: 'Kapasitas default (sesi per minggu)', JAM: 'Batas pengajuan reschedule (jam sebelum mengajar)',
  P_TELAT: 'Poin: ada alasan, lewat batas', P_TANPA: 'Poin: tanpa alasan sah', BERLAKU: 'Aturan poin berlaku mulai (yyyy-mm-dd)',
  E_TENTOR: 'Kirim email peringatan ke tentor? (Ya/Tidak)', E_HRD: 'Kirim email ke HRD saat ada yang perlu disetujui? (Ya/Tidak)' };
const ATUR_AWAL = [
  [K.KAP, 3, 'Dipakai untuk tentor yang tidak punya angka khusus di sheet Kapasitas.'],
  [K.JAM, 120, '120 jam = 5 x 24 jam dari jam mulai mengajar.'],
  [K.P_TELAT, 2, 'Reschedule dengan alasan sah, tapi diajukan lewat batas.'],
  [K.P_TANPA, 4, 'Reschedule tanpa alasan sah.'],
  [K.BERLAKU, '2027-01-01', 'Pengajuan sebelum tanggal ini hanya dicatat, 0 poin.'],
  [K.E_TENTOR, 'Ya', 'Email dikirim saat tercatat (usulan poin) dan saat HRD memutuskan.'],
  [K.E_HRD, 'Ya', 'Dikirim ke semua email berperan HRD di sheet Akses.'],
];

const YA = 'Ya', TIDAK = 'Tidak';
const PIHAK = ['Tentor', 'Siswa', 'PCV'];
const A_SAKIT = 'Sakit', A_KELUARGA = 'Acara keluarga mendadak', A_KAMPUS = 'Kegiatan akademik kampus / koas',
  A_LOMBA = 'Lomba / delegasi kampus', A_TANPA = 'Tanpa alasan / alasan lain';
const ALASAN = [A_SAKIT, A_KELUARGA, A_KAMPUS, A_LOMBA, A_TANPA];
const R_TERCATAT = 'Tercatat', R_TUNGGU = 'Menunggu HRD', R_SETUJU = 'Disetujui', R_BATAL = 'Dibatalkan';
const JENIS_TELAT = 'Reschedule dengan alasan, diajukan lewat batas H-5 (5x24 jam)';
const JENIS_TANPA = 'Reschedule tanpa alasan yang sah';

const JAM = 3600000, HARI = 24 * JAM, WIB = 7 * JAM;
const NAMA_BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

// ============================================================================
//  BAGIAN 1 — LOGIKA MURNI (tanpa layanan Google, bisa dites terpisah)
// ============================================================================

// ------------------------------------------------- waktu (selalu WIB) --
function dua_(n) { return (n < 10 ? '0' : '') + n; }
function msWib_(y, m, d, j, mn) { return Date.UTC(y, m - 1, d, j || 0, mn || 0) - WIB; }
function bagian_(ms) {
  const d = new Date(ms + WIB);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), j: d.getUTCHours(), mn: d.getUTCMinutes(), h: d.getUTCDay() };
}
function teksWaktu_(ms) {
  if (!ms) return '';
  const b = bagian_(ms);
  return b.y + '-' + dua_(b.m) + '-' + dua_(b.d) + ' ' + dua_(b.j) + ':' + dua_(b.mn);
}
function bacaWaktu_(v) {
  if (v === null || v === undefined || v === '') return 0;
  if (Object.prototype.toString.call(v) === '[object Date]') return v.getTime() || 0;
  const m = String(v).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2})[:.](\d{2}))?/);
  if (!m || +m[2] < 1 || +m[2] > 12 || +m[3] < 1 || +m[3] > 31 || +(m[4] || 0) > 23 || +(m[5] || 0) > 59) return 0;
  return msWib_(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0));
}
function waktuManusia_(ms) {
  if (!ms) return '-';
  const b = bagian_(ms);
  return NAMA_HARI[b.h] + ', ' + b.d + ' ' + NAMA_BULAN[b.m - 1] + ' ' + b.y + ' ' + dua_(b.j) + '.' + dua_(b.mn);
}
/** Ganjil: 1 Agu - 31 Des. Genap: 1 Jan - 31 Jul. */
function semester_(ms) {
  const b = bagian_(ms), ganjil = b.m >= 8, t = ganjil ? b.y : b.y - 1;
  return { label: (ganjil ? 'Ganjil ' : 'Genap ') + dua_(t % 100) + '/' + dua_((t + 1) % 100),
    dari: ganjil ? msWib_(b.y, 8, 1) : msWib_(b.y, 1, 1), sampai: ganjil ? msWib_(b.y + 1, 1, 1) : msWib_(b.y, 8, 1) };
}
function rentang_(now) {
  const b = bagian_(now);
  const senin = msWib_(b.y, b.m, b.d) - ((b.h + 6) % 7) * HARI;
  const s = semester_(now), lalu = semester_(s.dari - HARI), depan = semester_(s.sampai + HARI);
  const r = function (id, label, dari, sampai) { return { id: id, label: label, dari: dari, sampai: sampai, minggu: (sampai - dari) / (7 * HARI) }; };
  return [
    r('minggu', 'Minggu ini', senin, senin + 7 * HARI),
    r('depan', 'Minggu depan', senin + 7 * HARI, senin + 14 * HARI),
    r('bulan', 'Bulan ini', msWib_(b.y, b.m, 1), b.m === 12 ? msWib_(b.y + 1, 1, 1) : msWib_(b.y, b.m + 1, 1)),
    r('sem', 'Semester ' + s.label, s.dari, s.sampai),
    r('semdepan', 'Semester ' + depan.label, depan.dari, depan.sampai),
    r('semlalu', 'Semester ' + lalu.label, lalu.dari, lalu.sampai),
  ];
}

// ------------------------------------------------- baca teks jadwal --
const BULAN_3 = { jan: 1, feb: 2, peb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, ags: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, nop: 11, des: 12, dec: 12 };

/**
 * "Kamis, 10 Desember (19.00 - 21.00)" -> { mulai, selesai, catatan, adaJam }
 * Tahun yang tidak ditulis ditebak dari tanggal file dibuat & terakhir diedit, lalu dicek dengan nama hari.
 */
function bacaJadwal_(teks, dibuat, diedit) {
  const t = String(teks || '').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  const re = /(\d{1,2})\s*([a-z]{3,9})\.?,?(?:\s+(20\d{2}))?/gi;
  let m, tgl = 0, bln = 0, thn = 0;
  while ((m = re.exec(t))) {
    const b = BULAN_3[m[2].toLowerCase().slice(0, 3)];
    if (b && +m[1] >= 1 && +m[1] <= 31) { tgl = +m[1]; bln = b; thn = +(m[3] || 0); break; }
  }
  if (!tgl) return null;
  const cat = [];
  const hr = t.toLowerCase().replace(/['’`]/g, '').match(/\b(minggu|ahad|senin|selasa|rabu|kamis|jumat|sabtu)\b/);
  const hari = hr ? { minggu: 0, ahad: 0, senin: 1, selasa: 2, rabu: 3, kamis: 4, jumat: 5, sabtu: 6 }[hr[1]] : -1;
  const cocok = function (y) { return hari < 0 || bagian_(msWib_(y, bln, tgl)).h === hari; };
  if (!thn) {
    const y0 = bagian_(dibuat).y;
    // tahun wajar: jadwal jatuh antara 2 bulan sebelum s.d. 10 bulan sesudah file dibuat
    thn = [y0 - 1, y0, y0 + 1].filter(function (y) {
      const x = msWib_(y, bln, tgl); return x >= dibuat - 60 * HARI && x < dibuat + 305 * HARI;
    })[0] || y0;
    if (!cocok(thn)) {
      const lanjut = [thn + 1, thn + 2].filter(function (y) { return cocok(y) && msWib_(y, bln, tgl) <= diedit + 200 * HARI; })[0];
      if (lanjut) thn = lanjut;
    }
  }
  if (!cocok(thn)) cat.push('Nama hari tidak cocok dengan tanggal');
  let j = t.match(/(\d{1,2})[.:](\d{2})\s*(?:wib)?\s*(?:[-–—]|s\/?d|sampai)\s*(\d{1,2})[.:](\d{2})/i);
  if (!j) { const p = t.match(/\((\d{1,2})\s*[-–—]\s*(\d{1,2})\)/); if (p) j = [p[0], p[1], '0', p[2], '0']; }
  const adaJam = !!j;
  if (!j) { j = [0, 19, 0, 21, 0]; cat.push('Jam tidak tertulis, dianggap 19.00'); }
  const mulai = msWib_(thn, bln, tgl, +j[1], +j[2]);
  let selesai = msWib_(thn, bln, tgl, +j[3], +j[4]);
  if (selesai <= mulai) selesai += HARI;
  return { mulai: mulai, selesai: selesai, catatan: cat.join('; '), adaJam: adaJam };
}

/** Satu tab file jadwal (display values) -> daftar job. Judul kolom boleh berulang & pindah posisi. */
function bacaTab_(rows, info) {
  const hasil = [];
  let h = null;
  (rows || []).forEach(function (baris) {
    const r = baris.map(function (x) { return String(x === null || x === undefined ? '' : x).replace(/\s+/g, ' ').trim(); });
    let kt = -1;
    r.forEach(function (x, i) { if (kt < 0 && /^(nama )?(tentor|pengajar|tutor)$/i.test(x)) kt = i; });
    if (kt >= 0) {
      const kj = [];
      r.forEach(function (x, i) { if (/^(jadwal|hari|tanggal|tgl|jam|waktu)\b/i.test(x) && !/penting/i.test(x)) kj.push(i); });
      if (kj.length) {
        let lok = -1; const buang = {};
        r.forEach(function (x, i) {
          if (/^(lokasi|tempat)\b/i.test(x)) lok = i;
          if (/^(ppt|sumber|outline|tujuan|lokasi|tempat)\b/i.test(x)) buang[i] = true;
        });
        h = { t: kt, j: kj, l: lok, buang: buang };
        return;
      }
    }
    if (!h) return;
    const tentor = /^(-+|\?+|tbd|tba|belum.*|kosong)$/i.test(r[h.t] || '') ? '' : (r[h.t] || '');
    let teks = h.j.map(function (i) { return r[i] || ''; }).join(' ').trim();
    let jd = bacaJadwal_(teks, info.dibuat, info.diedit);
    if (!tentor && !jd) return;
    let cat = jd ? jd.catatan : (teks ? 'Jadwal tidak terbaca: ' + teks.slice(0, 60) : '');
    // catatan "resched Kamis 8 okt (18-20)" di sebelah kanan jadwal
    const akhir = Math.max.apply(null, h.j.concat([h.t]));
    for (let i = akhir + 1; i <= akhir + 2 && i < r.length; i++) {
      if (/resch?ed|reschedule|dipindah|pindah ke/i.test(r[i])) {
        const baru = bacaJadwal_(r[i], info.dibuat, info.diedit);
        if (baru && baru.adaJam) { cat = ['Dipindah dari ' + (jd ? teksWaktu_(jd.mulai) : '-'), baru.catatan].filter(String).join('; '); jd = baru; }
        else cat = [cat, 'Catatan: ' + r[i]].filter(String).join('; ');
      }
    }
    const topik = [];
    for (let i = 0; i < h.t; i++) {
      if (h.j.indexOf(i) >= 0 || h.buang[i]) continue;
      const x = r[i].replace(/^[-•*]\s*/, '');
      if (!x || /^\d+[.)]?$/.test(x) || /^https?:/i.test(x) || /^\d* ?ppt\b/i.test(x)) continue;
      if (topik.indexOf(x) < 0) topik.push(x);
    }
    hasil.push({ sumber: 'Privat', idSumber: info.id, kelas: info.kelas, jenis: info.jenis,
      topik: topik.slice(0, 2).join(' – ').slice(0, 160) || info.tab, mulai: jd ? jd.mulai : 0, selesai: jd ? jd.selesai : 0,
      tertulis: tentor, judul: '', lokasi: h.l >= 0 ? r[h.l] : '', catatan: cat, tabSelesai: !!info.tabSelesai });
  });
  // baris tanpa tanggal di tab yang sudah ditandai selesai bukan job lagi
  return hasil.filter(function (x) { return x.mulai || !x.tabSelesai; });
}

/** "[HANA] Jadwal SemiPrivat PCV Semester 1" -> { kelas:'Hana', jenis:'Semi Privat', selesai:false } */
function bacaJudulFile_(judul) {
  const m = String(judul || '').match(/^\s*(✅)?\s*\[([^\]]+)\].*jadwal.*?(semi\s*-?\s*privat|privat)/i);
  if (!m) return null;
  const n = m[2].trim().toLowerCase().replace(/(^|[\s&,+])([a-z])/g, function (a, b, c) { return b + c.toUpperCase(); });
  return { kelas: n, jenis: /semi/i.test(m[3]) ? 'Semi Privat' : 'Privat', selesai: !!m[1] };
}

/** Nama dalam kurung di akhir judul kalender = tentor yang mengajar (pengganti tamu). */
function namaDiJudul_(judul) {
  const m = String(judul || '').match(/\(([^()]*)\)\s*$/);
  if (!m) return '';
  const x = m[1].trim();
  if (!x || /\d/.test(x) || x.split(/\s+/).length > 4) return '';
  return /\b(online|offline|hybrid|part|sesi|kelas|review|ppt|zoom|meet|utb|uab|uts|uas|resched\w*|libur|tambahan|praktikum|tramed|ccs|osce)\b/i.test(x) ? '' : x;
}

// ------------------------------------------------- pencocokan nama --
function norm_(s) {
  return String(s || '').toLowerCase().replace(/s\.?\s?ked\b\.?/g, ' ').replace(/[.,]/g, ' ').replace(/['’`]/g, '')
    .replace(/\b(dr|kak|kakak|mas|mbak|mba|bang|abang|pak|bu|ka|ko|ci|cici)\b/g, ' ').replace(/[^a-z0-9@_\-+ ]/g, ' ').replace(/\s+/g, ' ').trim();
}
function kunciNama_(s) { return String(s).indexOf('@') > 0 ? String(s).toLowerCase().trim() : norm_(s); }
function pecahNama_(s) {
  let t = String(s || '').replace(/\([^)]*\)/g, ' ');
  if (/->|→|=>/.test(t)) t = t.split(/->|→|=>/).pop();
  return t.split(/\s*(?:&|\/|\+|,|;|\n|\bdan\b)\s*/i).map(function (x) { return x.trim(); }).filter(function (x) { return norm_(x); });
}
function jarakHuruf_(a, b) {
  let p = []; for (let j = 0; j <= b.length; j++) p[j] = j;
  for (let i = 1; i <= a.length; i++) {
    const q = [i];
    for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    p = q;
  }
  return p[b.length];
}
/**
 * Yang dicocokkan otomatis hanya yang pasti: alias, email, atau kata yang PERSIS ada di nama tepat 1 tentor.
 * Selain itu (mirip / lebih dari 1 kandidat) masuk daftar Perlu Dicek, tidak ditebak diam-diam.
 */
function buatPencocok_(tentor, alias) {
  const peta = {}, email = {}, al = {}, memo = {};
  const T = tentor.map(function (t) { return { nama: t.nama, n: norm_(t.nama), kata: norm_(t.nama).split(' '), email: String(t.email || '').toLowerCase() }; });
  T.forEach(function (t) { peta[t.n] = t.nama; if (t.email) email[t.email] = t.nama; });
  (alias || []).forEach(function (a) {
    const k = kunciNama_(a.tulis); if (!k) return;
    if (a.nama === '-') al[k] = '-'; else if (peta[norm_(a.nama)]) al[k] = peta[norm_(a.nama)];
  });
  return function (tulis) {
    const k = kunciNama_(tulis);
    if (memo[k]) return memo[k];
    let h;
    if (al[k]) h = al[k] === '-' ? { s: 'abaikan', cara: 'alias' } : { s: 'ok', nama: al[k], cara: 'alias' };
    else if (k.indexOf('@') > 0) h = email[k] ? { s: 'ok', nama: email[k], cara: 'email' } : { s: 'ragu', calon: [] };
    else if (peta[k]) h = { s: 'ok', nama: peta[k], cara: 'nama' };
    else {
      const kata = k.split(' ');
      const pas = T.filter(function (t) { return kata.every(function (w) { return t.kata.indexOf(w) >= 0; }); });
      if (pas.length === 1) h = { s: 'ok', nama: pas[0].nama, cara: 'otomatis' };
      else if (pas.length) h = { s: 'ragu', calon: pas.map(function (t) { return t.nama; }) };
      else {
        const w = kata[0];
        h = { s: 'ragu', calon: T.map(function (t) {
          let v = 9;
          t.kata.forEach(function (x) {
            if (x.length < 3 || w.length < 3) return;
            if (x.indexOf(w) === 0 || w.indexOf(x) === 0) v = Math.min(v, 0);
            else if (x.indexOf(w) >= 0) v = Math.min(v, 1);
            else if (jarakHuruf_(x, w) <= (w.length > 5 ? 2 : 1)) v = Math.min(v, 1);
          });
          if (v > 1 && w.length > 3 && t.email.split('@')[0].indexOf(w) >= 0) v = 1;
          return { nama: t.nama, v: v };
        }).filter(function (x) { return x.v < 9; }).sort(function (a, b) { return a.v - b.v; }).slice(0, 5).map(function (x) { return x.nama; }) };
      }
    }
    return (memo[k] = h);
  };
}

/** Job mentah -> job per tentor (tanpa dobel) + daftar nama yang belum dikenali + job tanpa tentor. */
function petakanJob_(jobs, cocok) {
  const per = {}, ragu = {}, auto = {}, kosong = [];
  const catat = function (wadah, tulis, j, x) {
    const k = kunciNama_(tulis), o = wadah[k] = wadah[k] || { tulis: tulis, n: 0, contoh: [], nama: x.nama || '', calon: x.calon || [] };
    o.n++;
    if (o.contoh.length < 3) o.contoh.push([j.kelas, j.topik, j.mulai]);
  };
  jobs.forEach(function (j) {
    const nama = [];
    let adaRagu = false;
    const proses = function (daftar) {
      let kena = false;
      daftar.forEach(function (tulis) {
        const x = cocok(tulis);
        if (x.s === 'abaikan') return;
        kena = true;
        if (x.s === 'ok') { if (nama.indexOf(x.nama) < 0) nama.push(x.nama); if (x.cara === 'otomatis') catat(auto, tulis, j, x); }
        else { adaRagu = true; catat(ragu, tulis, j, x); }
      });
      return kena;
    };
    // nama di judul kalender menang atas email tamu
    if (!(j.judul && proses(pecahNama_(j.judul)))) {
      proses(j.sumber === 'Kalender' ? String(j.tertulis || '').split(/[;,\s]+/).filter(String) : pecahNama_(j.tertulis));
    }
    if (!nama.length && !adaRagu && j.mulai) kosong.push(j);
    nama.forEach(function (n) {
      const d = per[n] = per[n] || [];
      const sama = j.mulai && d.filter(function (x) { return x.mulai === j.mulai; })[0];
      if (sama) { if (sama.kelas.split(' + ').indexOf(j.kelas) < 0) { sama.kelas += ' + ' + j.kelas; sama.gabung = true; } return; }
      const c = {}; Object.keys(j).forEach(function (k) { c[k] = j[k]; });
      d.push(c);
    });
  });
  Object.keys(per).forEach(function (n) {
    const d = per[n].sort(function (a, b) { return (a.mulai || 9e15) - (b.mulai || 9e15); });
    for (let i = 1; i < d.length; i++) if (d[i].mulai && d[i].mulai < d[i - 1].selesai) { d[i].bentrok = true; d[i - 1].bentrok = true; }
  });
  const urut = function (o) { return Object.keys(o).map(function (k) { return o[k]; }).sort(function (a, b) { return b.n - a.n; }); };
  return { per: per, ragu: urut(ragu), otomatis: urut(auto), kosong: kosong.sort(function (a, b) { return a.mulai - b.mulai; }) };
}

// ------------------------------------------------- poin reschedule --
/** Aturan poin (Peraturan Tambahan Pasal 5, berlaku 1 Jan 2027). */
function nilaiReschedule_(o, cfg) {
  const batas = Number(cfg[K.JAM]) || 120, selisih = (o.jadwal - o.aju) / JAM;
  if (!o.jadwal || !o.aju) return { salah: 'Tanggal dan jam belum lengkap.' };
  if (selisih <= 0) return { salah: 'Waktu pengajuan sudah lewat jam mengajar. Itu bukan reschedule; catat sebagai no-show di sheet Pelanggaran.' };
  const hsl = function (poin, status, dasar) { return { poin: poin, status: status, dasar: dasar, selisih: Math.round(selisih * 10) / 10 }; };
  if (o.pihak !== 'Tentor') return hsl(0, R_TERCATAT, 'Diminta ' + o.pihak + ', bukan tentor');
  if (o.aju < bacaWaktu_(cfg[K.BERLAKU])) return hsl(0, R_TERCATAT, 'Sebelum aturan poin berlaku');
  if (o.alasan === A_TANPA) return hsl(Number(cfg[K.P_TANPA]), R_TUNGGU, 'Tanpa alasan sah');
  if (selisih >= batas) return hsl(0, R_TERCATAT, 'Alasan sah, diajukan minimal ' + batas + ' jam sebelumnya');
  if ((o.alasan === A_SAKIT || o.alasan === A_KELUARGA) && o.lapor) return hsl(0, R_TUNGGU, o.alasan + ', segera lapor. 0 poin bila HRD menerima buktinya');
  return hsl(Number(cfg[K.P_TELAT]), R_TUNGGU, 'Alasan sah, tapi kurang dari ' + batas + ' jam sebelumnya');
}
/** Tingkat disiplin dari total poin. */
function tingkat_(p) {
  if (p >= 12) return { t: 5, label: 'Evaluasi pemutusan' };
  if (p >= 8) return { t: 4, label: 'SP III' };
  if (p >= 6) return { t: 3, label: 'SP II' };
  if (p >= 3) return { t: 2, label: 'SP I' };
  if (p >= 1) return { t: 1, label: 'Teguran' };
  return { t: 0, label: 'Aman' };
}
/** 3 hari kerja setelah ms (Sabtu & Minggu dilewati). */
function batasKlarifikasi_(ms) {
  let n = 0, x = ms;
  while (n < 3) { x += HARI; const h = bagian_(x).h; if (h !== 0 && h !== 6) n++; }
  return x;
}
/** Teks dari luar tidak boleh jadi rumus di spreadsheet. */
function amanSel_(v) { return typeof v === 'string' && /^[=+\-@]/.test(v) && v !== '-' ? "'" + v : v; }

// ============================================================================
//  BAGIAN 2 — SPREADSHEET
// ============================================================================
function ss_() {
  const id = PropertiesService.getScriptProperties().getProperty('SS_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}
function baris_(sh, n) {
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, n).getValues();
}
function bacaAtur_(ss) {
  const o = {};
  ATUR_AWAL.forEach(function (r) { o[r[0]] = r[1]; });
  baris_(ss.getSheetByName(SH.ATUR), 2).forEach(function (r) { if (String(r[0]).trim() in o && r[1] !== '') o[String(r[0]).trim()] = r[1]; });
  return o;
}
function bacaAkses_(ss) {
  return baris_(ss.getSheetByName(SH.AKSES), 4).map(function (r) {
    return { email: String(r[0]).toLowerCase().trim(), nama: String(r[1]).trim(), peran: String(r[2]).trim(), aktif: String(r[3]).trim() !== TIDAK };
  }).filter(function (a) { return a.email && a.aktif && ['HRD', 'Input', 'Lihat'].indexOf(a.peran) >= 0; });
}

function bukaSumber_(kunci) {
  const id = PropertiesService.getScriptProperties().getProperty(kunci);
  if (!id) throw new Error('Script Properties "' + kunci + '" belum diisi. Buka Apps Script > Project Settings > Script Properties.');
  return SpreadsheetApp.openById(id);
}

/** Data tentor langsung dari PCV Staff Database. No HP & rekening sengaja tidak dibaca. */
function bacaTentor_() {
  const sh = bukaSumber_(P_STAFF).getSheetByName(SH_STAFF);
  if (!sh) throw new Error('Sheet "' + SH_STAFF + '" tidak ditemukan di PCV Staff Database.');
  return susunTentor_(sh.getDataRange().getDisplayValues());
}
function susunTentor_(v) {
  let hr = -1;
  for (let i = 0; i < Math.min(v.length, 10); i++) {
    const low = v[i].map(function (x) { return String(x).trim().toLowerCase(); });
    if (low.indexOf('nama') >= 0 && low.indexOf('email') >= 0) { hr = i; break; }
  }
  if (hr < 0) throw new Error('Judul kolom Nama dan Email tidak ditemukan di PCV Staff Database.');
  const c = function (re) { let k = -1; v[hr].forEach(function (x, i) { if (k < 0 && re.test(String(x).trim())) k = i; }); return k; };
  const kol = { nama: c(/^nama$/i), tahun: c(/^(tahun|angkatan)/i), sejak: c(/^mengajar sejak/i), univ: c(/^universitas/i), email: c(/^email$/i),
    off: c(/^offline/i), c1: c(/^cluster 1/i), c2: c(/^cluster 2/i), c3: c(/^cluster 3/i), bidang: c(/^bidang/i), aktif: c(/^aktif/i) };
  const ada = {};
  return v.slice(hr + 1).map(function (r) {
    const g = function (k) { return kol[k] < 0 ? '' : String(r[kol[k]] || '').replace(/\s+/g, ' ').trim(); };
    return { nama: g('nama'), tahun: g('tahun'), sejak: g('sejak'), univ: g('univ'), email: g('email').toLowerCase(), offline: g('off'),
      cluster: [g('c1'), g('c2'), g('c3')].filter(String), bidang: g('bidang'), aktif: !/^tidak/i.test(g('aktif')) };
  }).filter(function (t) { const k = norm_(t.nama); if (!k || !t.aktif || ada[k]) return false; ada[k] = 1; return true; });
}

/** Total poin per tentor semester ini, langsung dari sheet Pelanggaran sistem absensi. */
function bacaPoin_(now) {
  const sh = bukaSumber_(P_ABSENSI).getSheetByName('Pelanggaran'), s = semester_(now), o = {};
  baris_(sh, 7).forEach(function (r) {
    const m = String(r[0]).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    const ms = m ? msWib_(+m[3], +m[2], +m[1]) : bacaWaktu_(r[0]), n = norm_(r[1]);
    if (!n || ms < s.dari || ms >= s.sampai) return;
    const x = o[n] = o[n] || { poin: 0, daftar: [] };
    x.poin += Number(r[3]) || 0;
    x.daftar.push({ tgl: ms, jenis: String(r[2]), poin: Number(r[3]) || 0 });
  });
  return o;
}

function bacaJob_(ss) {
  return baris_(ss.getSheetByName(SH.JOB), COL.JOB.length).map(function (r) {
    return { sumber: String(r[0]), idSumber: String(r[1]), kelas: String(r[2]), jenis: String(r[3]), topik: String(r[4]), mulai: bacaWaktu_(r[5]),
      selesai: bacaWaktu_(r[6]), tertulis: String(r[7]), judul: String(r[8]), lokasi: String(r[9]), catatan: String(r[10]) };
  });
}
function tulisJob_(ss, jobs) {
  const sh = ss.getSheetByName(SH.JOB);
  const v = jobs.map(function (j) {
    return [j.sumber, j.idSumber, j.kelas, j.jenis, j.topik, teksWaktu_(j.mulai), teksWaktu_(j.selesai), j.tertulis, j.judul, j.lokasi, j.catatan].map(amanSel_);
  });
  const lama = sh.getLastRow() - 1;
  if (v.length) {
    if (sh.getMaxRows() < v.length + 1) sh.insertRowsAfter(sh.getMaxRows(), v.length + 1 - sh.getMaxRows());
    sh.getRange(2, 1, v.length, COL.JOB.length).setNumberFormat('@').setValues(v);
  }
  if (lama > v.length) sh.getRange(v.length + 2, 1, lama - v.length, COL.JOB.length).clearContent();
}
function bacaReschedule_(ss) {
  return baris_(ss.getSheetByName(SH.RS), COL.RS.length).map(function (r, i) {
    return { baris: i + 2, id: String(r[0]), dicatat: bacaWaktu_(r[1]), oleh: String(r[2]), tentor: String(r[3]), kelas: String(r[4]), topik: String(r[5]),
      jadwal: bacaWaktu_(r[6]), aju: bacaWaktu_(r[7]), selisih: Number(r[8]) || 0, pihak: String(r[9]), alasan: String(r[10]), jelas: String(r[11]),
      bukti: String(r[12]), lapor: String(r[13]) === YA, baru: bacaWaktu_(r[14]), pengganti: String(r[15]), usul: Number(r[16]) || 0, dasar: String(r[17]),
      status: String(r[18]), final: r[19] === '' ? null : Number(r[19]), catHrd: String(r[20]), diputus: String(r[21]), waktuPutus: bacaWaktu_(r[22]) };
  }).filter(function (x) { return x.id; });
}

// ============================================================================
//  BAGIAN 3 — SINKRON JADWAL
// ============================================================================
/** Dijalankan otomatis tiap 30 menit. File yang tidak berubah dilewati. */
function sinkronJadwal() { return sinkron_(false); }

function sinkron_(ulangSemua) {
  const kunci = LockService.getScriptLock();
  if (!kunci.tryLock(5000)) return { ok: false, pesan: 'Sinkron lain sedang berjalan. Coba lagi sebentar.' };
  try {
    const t0 = Date.now(), ss = ss_(), sem = semester_(t0), lalu = semester_(sem.dari - HARI), depan = semester_(sem.sampai + HARI);
    let jobs = bacaJob_(ss);
    const kendala = [];

    // 1) kalender
    sinkronDaftarKalender_(ss);
    baris_(ss.getSheetByName(SH.KAL), 3).forEach(function (r) {
      const id = String(r[1]).trim(); if (!id) return;
      if (String(r[2]).trim() !== YA) { jobs = jobs.filter(function (j) { return j.idSumber !== id; }); return; }
      try {
        const kal = CalendarApp.getCalendarById(id);
        if (!kal) throw new Error('kalender tidak bisa dibuka');
        const pernah = jobs.some(function (j) { return j.idSumber === id; });
        const dari = pernah ? sem.dari : lalu.dari;
        const baru = kal.getEvents(new Date(dari), new Date(depan.sampai)).map(function (e) { return jobKalender_(e, id, String(r[0])); }).filter(Boolean);
        jobs = jobs.filter(function (j) { return j.idSumber !== id || j.mulai < dari; }).concat(baru);
      } catch (e) { kendala.push('Kalender ' + r[0] + ': ' + e.message); }
    });

    // 2) file jadwal privat / semi privat
    const shB = ss.getSheetByName(SH.BERKAS), berkas = {}, ditemukan = {};
    baris_(shB, 6).forEach(function (r) { berkas[String(r[0])] = r; });
    const it = DriveApp.searchFiles('mimeType = "application/vnd.google-apps.spreadsheet" and title contains "Jadwal" and trashed = false');
    const antre = [];
    while (it.hasNext()) {
      const f = it.next(), info = bacaJudulFile_(f.getName());
      if (!info) continue;
      const id = f.getId(), edit = f.getLastUpdated().getTime();
      ditemukan[id] = 1;
      if (edit < lalu.dari) continue;
      const b = berkas[id];
      if (ulangSemua || !b || String(b[2]) !== teksWaktu_(edit) || String(b[1]) !== f.getName() || b[5]) antre.push({ f: f, id: id, edit: edit, info: info });
    }
    antre.sort(function (a, b) { return b.edit - a.edit; });
    let sisa = 0;
    antre.forEach(function (x) {
      if (Date.now() - t0 > 230000) { sisa++; return; }
      let salah = '', baru = [];
      try { baru = bacaBerkas_(x); } catch (e) { salah = String(e.message || e).slice(0, 200); kendala.push(x.f.getName() + ': ' + salah); }
      if (!salah) jobs = jobs.filter(function (j) { return j.idSumber !== x.id; }).concat(baru);
      berkas[x.id] = [x.id, x.f.getName(), teksWaktu_(x.edit), teksWaktu_(Date.now()), baru.length, salah];
    });
    // file yang dihapus / tidak dibagikan lagi
    if (Object.keys(ditemukan).length) {
      Object.keys(berkas).forEach(function (id) {
        if (ditemukan[id]) return;
        delete berkas[id]; jobs = jobs.filter(function (j) { return j.idSumber !== id; });
      });
    }

    tulisJob_(ss, jobs);
    const vb = Object.keys(berkas).map(function (k) { return berkas[k].map(amanSel_); });
    const lamaB = shB.getLastRow() - 1;
    if (vb.length) shB.getRange(2, 1, vb.length, 6).setNumberFormat('@').setValues(vb);
    if (lamaB > vb.length) shB.getRange(vb.length + 2, 1, lamaB - vb.length, 6).clearContent();
    const ket = { waktu: Date.now(), job: jobs.length, berkas: vb.length, sisa: sisa, kendala: kendala.slice(0, 10) };
    PropertiesService.getScriptProperties().setProperty('SINKRON', JSON.stringify(ket));
    return { ok: true, info: ket };
  } finally { kunci.releaseLock(); }
}

function jobKalender_(e, id, namaKal) {
  if (e.isAllDayEvent()) return null;
  const judul = String(e.getTitle() || '').trim();
  if (!judul || /\b(libur|cancel|canceled|cancelled|batal|dibatalkan|rapat)\b/i.test(judul)) return null;
  const tamu = e.getGuestList().filter(function (g) { return String(g.getGuestStatus()) !== 'NO'; })
    .map(function (g) { return g.getEmail().toLowerCase(); }).filter(function (m) { return !/^pcv\.|calendar\.google\.com$/.test(m); });
  return { sumber: 'Kalender', idSumber: id, kelas: namaKal.trim(), jenis: /olimpiade|privat/i.test(namaKal) ? 'Olimpiade / Privat' : 'Reguler',
    topik: judul.slice(0, 160), mulai: e.getStartTime().getTime(), selesai: e.getEndTime().getTime(), tertulis: tamu.join('; '),
    judul: namaDiJudul_(judul), lokasi: String(e.getLocation() || '').slice(0, 80), catatan: '' };
}

function bacaBerkas_(x) {
  const dibuat = x.f.getDateCreated().getTime();
  let semua = [];
  SpreadsheetApp.openById(x.id).getSheets().forEach(function (sh) {
    const nama = sh.getName(), br = Math.min(sh.getLastRow(), 500), kl = Math.min(sh.getLastColumn(), 24);
    if (br < 2 || kl < 2 || /kalender/i.test(nama)) return;
    semua = semua.concat(bacaTab_(sh.getRange(1, 1, br, kl).getDisplayValues(), { id: x.id, kelas: x.info.kelas, jenis: x.info.jenis,
      tab: nama.replace('✅', '').trim(), tabSelesai: x.info.selesai || nama.indexOf('✅') >= 0, dibuat: dibuat, diedit: x.edit }));
  });
  return semua;
}

/** Kalender kelas baru (mis. semester depan) otomatis masuk daftar. */
function sinkronDaftarKalender_(ss) {
  const sh = ss.getSheetByName(SH.KAL), ada = {};
  baris_(sh, 3).forEach(function (r) { ada[String(r[1]).trim()] = 1; });
  const baru = CalendarApp.getAllCalendars().filter(function (k) { return !ada[k.getId()] && /group\.calendar\.google\.com$/.test(k.getId()); })
    .map(function (k) { return [k.getName(), k.getId(), /^\s*\[.+\]|semester|olimpiade|privat/i.test(k.getName()) ? YA : TIDAK].map(amanSel_); });
  if (baru.length) sh.getRange(sh.getLastRow() + 1, 1, baru.length, 3).setValues(baru);
}

// ============================================================================
//  BAGIAN 4 — PASANG & MENU
// ============================================================================
function pasangDashboard() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  PropertiesService.getScriptProperties().setProperty('SS_ID', ss.getId());
  ss.setSpreadsheetTimeZone('Asia/Jakarta');
  const buat = function (nama, kolom, isi, teks) {
    let sh = ss.getSheetByName(nama);
    if (sh) return sh;
    sh = ss.insertSheet(nama);
    sh.getRange(1, 1, 1, kolom.length).setValues([kolom]).setFontWeight('bold').setBackground('#8B0000').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    if (teks) sh.getRange(2, 1, sh.getMaxRows() - 1, kolom.length).setNumberFormat('@');
    if (isi && isi.length) sh.getRange(2, 1, isi.length, kolom.length).setValues(isi);
    return sh;
  };
  const pilih = function (sh, a1, daftar) {
    sh.getRange(a1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(daftar, true).setAllowInvalid(false).build());
  };
  const atur = buat(SH.ATUR, ['Pengaturan', 'Nilai', 'Keterangan'], null);
  if (atur.getLastRow() < 2) { atur.getRange('B2:B').setNumberFormat('@'); atur.getRange(2, 1, ATUR_AWAL.length, 3).setValues(ATUR_AWAL); }
  atur.setColumnWidth(1, 380).setColumnWidth(3, 420);
  const ak = buat(SH.AKSES, COL.AKSES, [[Session.getEffectiveUser().getEmail(), 'Pemilik', 'HRD', YA]]); // akun lain ditambah di sheet Akses
  pilih(ak, 'C2:C', ['HRD', 'Input', 'Lihat']); pilih(ak, 'D2:D', [YA, TIDAK]);
  ak.setColumnWidth(1, 320).setColumnWidth(2, 220);
  buat(SH.KAP, COL.KAP); buat(SH.ALIAS, COL.ALIAS).setColumnWidth(2, 280);
  pilih(buat(SH.KAL, COL.KAL), 'C2:C', [YA, TIDAK]);
  buat(SH.JOB, COL.JOB, null, true); buat(SH.BERKAS, COL.BERKAS, null, true); buat(SH.RS, COL.RS, null, true);
  const kosong = ss.getSheetByName('Sheet1') || ss.getSheetByName('Sheet 1');
  if (kosong && kosong.getLastRow() === 0) ss.deleteSheet(kosong);

  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'sinkronJadwal') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('sinkronJadwal').timeBased().everyMinutes(30).create();

  const tentor = bacaTentor_().length;   // sekaligus memastikan akses ke Staff Database
  bacaPoin_(Date.now());                 // dan ke sistem absensi
  MailApp.getRemainingDailyQuota();
  const h = sinkron_(true);
  console.log('SELESAI. Tentor terbaca: ' + tentor + '. ' + (h.ok ? 'Job terbaca: ' + h.info.job + ' dari ' + h.info.berkas + ' file jadwal.' +
    (h.info.sisa ? ' Sisa ' + h.info.sisa + ' file dilanjutkan otomatis.' : '') + (h.info.kendala.length ? ' Kendala: ' + h.info.kendala.join(' | ') : '') : h.pesan));
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('PCV Tentor').addItem('Sinkron jadwal sekarang', 'menuSinkron').addItem('Baca ulang semua file jadwal', 'menuUlang').addToUi();
}
function menuSinkron() { menuHasil_(sinkron_(false)); }
function menuUlang() { menuHasil_(sinkron_(true)); }
function menuHasil_(h) {
  SpreadsheetApp.getActiveSpreadsheet().toast(h.ok ? h.info.job + ' job terbaca.' + (h.info.sisa ? ' Sisa ' + h.info.sisa + ' file menyusul.' : '') : h.pesan, 'PCV Tentor', 8);
}
