// ATURAN DASHBOARD TENTOR: baca teks jadwal, cocokkan nama, poin reschedule
// (berkas murni). DISALIN APA ADANYA dari apps-script/dashboard-tentor/Code.gs;
// test/kepegawaian-aturan.test.mjs memeriksa hasilnya tetap sama.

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

// ------------------------------------------------- Staff Database --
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

module.exports = {
  SH_STAFF: SH_STAFF,
  SH: SH,
  COL: COL,
  K: K,
  ATUR_AWAL: ATUR_AWAL,
  YA: YA,
  TIDAK: TIDAK,
  PIHAK: PIHAK,
  A_SAKIT: A_SAKIT,
  A_KELUARGA: A_KELUARGA,
  A_KAMPUS: A_KAMPUS,
  ALASAN: ALASAN,
  R_TERCATAT: R_TERCATAT,
  R_TUNGGU: R_TUNGGU,
  R_SETUJU: R_SETUJU,
  R_BATAL: R_BATAL,
  JENIS_TELAT: JENIS_TELAT,
  JENIS_TANPA: JENIS_TANPA,
  JAM: JAM,
  HARI: HARI,
  WIB: WIB,
  NAMA_BULAN: NAMA_BULAN,
  NAMA_HARI: NAMA_HARI,
  BULAN_3: BULAN_3,
  A_LOMBA: A_LOMBA,
  A_TANPA: A_TANPA,
  dua_: dua_,
  msWib_: msWib_,
  bagian_: bagian_,
  teksWaktu_: teksWaktu_,
  bacaWaktu_: bacaWaktu_,
  waktuManusia_: waktuManusia_,
  semester_: semester_,
  rentang_: rentang_,
  bacaJadwal_: bacaJadwal_,
  bacaTab_: bacaTab_,
  bacaJudulFile_: bacaJudulFile_,
  namaDiJudul_: namaDiJudul_,
  norm_: norm_,
  kunciNama_: kunciNama_,
  pecahNama_: pecahNama_,
  jarakHuruf_: jarakHuruf_,
  buatPencocok_: buatPencocok_,
  petakanJob_: petakanJob_,
  nilaiReschedule_: nilaiReschedule_,
  tingkat_: tingkat_,
  batasKlarifikasi_: batasKlarifikasi_,
  amanSel_: amanSel_,
  susunTentor_: susunTentor_,
};
