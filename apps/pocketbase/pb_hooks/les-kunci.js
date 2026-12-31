// Sistem kunci dan akhir semester. Dipakai lewat require().
//
// Saldo kunci per mata kuliah:
//   kunci gratis teori  = tiap materi teori yang dipesan mencapai kelipatan 25%
//   kunci gratis review = 1 per sesi review ujian yang diambil
//   + kunci yang dibeli + bawaan semester lalu (hasil beli) + penyesuaian admin
//   - paket soal yang sudah dibuka
// Hitungannya selalu dari pesanan yang diterima, jadi menerima/menolak pesanan
// langsung tercermin tanpa ada angka yang disimpan terpisah.

const lib = require(`${__hooks}/les-lib.js`);

const HARGA_BAWAAN = 100000;

function hargaKunci(cfg, sid) {
  const khusus = Number(((cfg.matkul || {})[sid] || {}).hargaKunci) || 0;
  return khusus > 0 ? khusus : Number(cfg.hargaKunci) || HARGA_BAWAAN;
}

function hitung(app, cfg, pesanan) {
  const persen = Number(((cfg.aturan || {}).kunci || {}).persen) || 25;
  const per = {};
  const satu = (sid) => per[sid] || (per[sid] = { bab: {}, bebas: 0, review: 0, beli: 0 });
  pesanan.forEach((o) => {
    if (o.program === "kunci") {
      (o.items || []).forEach((i) => { satu(i.subjectId).beli += Number(i.jumlah) || 0; });
    } else if (o.program === "reguler") {
      (o.paket || []).forEach((r) => {
        const sesi = r.sesi || ((cfg.reguler || []).find((x) => x.id === r.id) || {}).sesi || {};
        Object.keys(sesi).forEach((sid) => { satu(sid).bebas += Number(sesi[sid]) || 0; });
      });
    } else {
      (o.items || []).forEach((i) => {
        const a = satu(i.subjectId);
        const jumlah = Number(i.jumlah) || 0;
        if (i.jenis !== "teori") { a.review += jumlah; return; }
        let terinci = 0;
        (i.bab || []).forEach((b) => { a.bab[b.id] = true; terinci += Number(b.kali) || 0; });
        a.bebas += Math.max(0, jumlah - terinci);
      });
    }
  });

  const hasil = {};
  Object.keys(per).forEach((sid) => {
    const a = per[sid];
    const total = lib.babTeori(app, sid).length;
    const topik = Math.min(total, Object.keys(a.bab).length + a.bebas);
    hasil[sid] = {
      total: total,
      topik: topik,
      gratisTeori: total ? Math.floor((topik * 100) / (total * persen)) : 0,
      gratisReview: a.review,
      beli: a.beli,
    };
  });
  return hasil;
}

const namaMapel = (app, sid) => {
  try { return app.findRecordById("subjects", sid).getString("name"); } catch (_) { return "Mata kuliah"; }
};

function saldo(app, user, cfg) {
  const k = lib.dataKunci(user);
  const h = hitung(app, cfg, lib.pesananPeriode(app, user));
  const terpakai = {};
  Object.keys(k.buka).forEach((cid) => { terpakai[k.buka[cid].sid] = (terpakai[k.buka[cid].sid] || 0) + 1; });
  const hasil = {};
  [h, k.bawaan, k.tambahan, terpakai].forEach((sumber) => Object.keys(sumber).forEach((sid) => {
    if (hasil[sid]) return;
    const a = h[sid] || { total: 0, topik: 0, gratisTeori: 0, gratisReview: 0, beli: 0 };
    const bawaan = Number(k.bawaan[sid]) || 0;
    const tambahan = Number(k.tambahan[sid]) || 0;
    const jumlah = a.gratisTeori + a.gratisReview + a.beli + bawaan + tambahan;
    hasil[sid] = Object.assign({}, a, {
      mapel: namaMapel(app, sid),
      bawaan: bawaan,
      tambahan: tambahan,
      terpakai: terpakai[sid] || 0,
      sisa: Math.max(0, jumlah - (terpakai[sid] || 0)),
      harga: hargaKunci(cfg, sid),
    });
  }));
  return hasil;
}

// Kunci gratis yang ditambahkan oleh satu rencana pesanan (untuk rincian tagihan).
function tambahanKunci(app, cfg, p, user) {
  if (!lib.modeKunci(cfg)) return [];
  const rencana = lib.hitungPesanan(app, cfg, p);
  const baru = { program: p.program, items: rencana.items, paket: rencana.paket };
  // "Sebelumnya" hanya pesanan yang sudah DITERIMA pada semester ini.
  const dulu = user ? lib.pesananPeriode(app, user) : [];
  const sebelum = hitung(app, cfg, dulu);
  const sesudah = hitung(app, cfg, dulu.concat([baru]));
  return Object.keys(hitung(app, cfg, [baru])).map((sid) => {
    const a = sebelum[sid] || { topik: 0, gratisTeori: 0, gratisReview: 0 };
    const b = sesudah[sid];
    return {
      subjectId: sid,
      mapel: namaMapel(app, sid),
      topik: b.topik,
      total: b.total,
      dariTeori: b.gratisTeori - a.gratisTeori,
      dariReview: b.gratisReview - a.gratisReview,
    };
  });
}

function bukaPaket(app, userId, cfg, chapterId) {
  let galat = "";
  app.runInTransaction((tx) => {
    const user = tx.findRecordById("users", userId);
    let bab;
    try { bab = tx.findRecordById("chapters", chapterId); } catch (_) { galat = "Paket soal tidak ditemukan."; return; }
    if (bab.getString("kind") !== "cbt") { galat = "Kunci hanya untuk soal tahun sebelumnya."; return; }
    const sid = bab.getString("subject");
    const akses = ((lib.json(user, "webAccess", {}) || {}).mapel || {})[sid];
    if (!akses || !akses.kunci) { galat = "Mata kuliah ini belum termasuk kelasmu."; return; }
    if (akses.tahunan === null || (akses.tahunan || []).indexOf(chapterId) >= 0) return; // sudah terbuka
    const s = saldo(tx, user, cfg)[sid];
    if (!s || s.sisa < 1) { galat = "Kuncimu untuk mata kuliah ini sudah habis."; return; }
    // Jangan sampai kunci terpakai untuk paket kosong.
    if (!tx.findRecordsByFilter("questions", "chapter = {:c} && type = 'cbt'", "", 1, 0, { c: chapterId }).length) {
      galat = "Paket ini belum ada soalnya.";
      return;
    }
    const k = lib.dataKunci(user);
    k.buka[chapterId] = { sid: sid, at: new Date().toISOString() };
    user.set("kunci", k);
    tx.save(user);
    lib.terapkanAkses(tx, tx.findRecordById("users", userId), cfg);
  });
  return galat;
}

// ---------------------------------------------------------------------------
// Akhir semester
// ---------------------------------------------------------------------------
//
// Akun siswa TIDAK dihapus. Masa aktifnya ditandai habis (tidak bisa login),
// aksesnya dikosongkan, dan keadaan lamanya disimpan supaya bisa dipulihkan.
// Siswa yang sudah mendaftar untuk semester baru (sejak `batas`) dibiarkan
// aktif; hanya hitungan semester lamanya yang ditutup.

const sudahDaftarBaru = (app, userId, batas) =>
  app.findRecordsByFilter("les_orders", "user = {:u} && status != 'ditolak' && program != 'kunci' && created >= {:t}", "", 1, 0, { u: userId, t: batas }).length > 0;

function siswaAktif(app) {
  return app.findRecordsByFilter(
    "users", "role = 'student' && semesterBerakhir = '' && deletedAt = '' && signupPending != true", "name", 0, 0,
  );
}

function calon(app, batas) {
  const habis = [];
  let lanjut = 0;
  siswaAktif(app).forEach((u) => {
    if (sudahDaftarBaru(app, u.id, batas)) { lanjut += 1; return; }
    habis.push({
      id: u.id,
      nama: u.getString("name"),
      loginId: u.getString("userId"),
      tipe: u.getString("studentType"),
      mapel: u.getStringSlice("teachingSubjects").length,
    });
  });
  return { habis: habis, lanjut: lanjut };
}

// Kunci hasil beli yang belum dipakai ikut ke semester berikutnya.
function sisaBeli(app, user, cfg) {
  const s = saldo(app, user, cfg);
  const bawaan = {};
  Object.keys(s).forEach((sid) => {
    const n = Math.min(s[sid].sisa, s[sid].beli + s[sid].bawaan);
    if (n > 0) bawaan[sid] = n;
  });
  return bawaan;
}

function akhiri(app, cfg, ids, batas, oleh) {
  const batch = new Date().toISOString();
  const boleh = {};
  calon(app, batas).habis.forEach((c) => { boleh[c.id] = true; });
  let habis = 0, lanjut = 0;
  app.runInTransaction((tx) => {
    siswaAktif(tx).forEach((u) => {
      const tetap = sudahDaftarBaru(tx, u.id, batas);
      if (!tetap && !(boleh[u.id] && ids.indexOf(u.id) >= 0)) return;
      const arsip = {
        batch: batch,
        oleh: oleh,
        teachingSubjects: u.getStringSlice("teachingSubjects"),
        webAccess: lib.json(u, "webAccess", null),
        aksesKhusus: lib.json(u, "aksesKhusus", null),
        kunci: lib.json(u, "kunci", null),
      };
      const kunci = { periode: batas, bawaan: sisaBeli(tx, u, cfg), tambahan: {}, buka: {} };
      u.set("arsipSemester", arsip);
      u.set("kunci", kunci);
      u.set("aksesKhusus", null);
      if (tetap) {
        lanjut += 1;
        tx.save(u);
        lib.terapkanAkses(tx, tx.findRecordById("users", u.id), cfg);
        return;
      }
      habis += 1;
      u.set("semesterBerakhir", batch.replace("T", " "));
      u.set("teachingSubjects", []);
      u.set("webAccess", { otomatis: [], mapel: {}, ketat: true });
      tx.save(u);
    });
  });
  return { batch: batch, habis: habis, lanjut: lanjut };
}

function diarsipkan(app) {
  return app
    .findRecordsByFilter("users", "semesterBerakhir != ''", "name", 0, 0)
    .map((u) => ({
      id: u.id,
      nama: u.getString("name"),
      loginId: u.getString("userId"),
      sejak: u.getString("semesterBerakhir"),
      batch: (lib.json(u, "arsipSemester", {}) || {}).batch || "",
    }));
}

// Mengembalikan akun yang dihabiskan ke keadaan sebelumnya (per orang atau per gelombang).
function pulihkan(app, pilih) {
  let n = 0;
  app.runInTransaction((tx) => {
    tx.findRecordsByFilter("users", "semesterBerakhir != ''", "", 0, 0).forEach((u) => {
      const a = lib.json(u, "arsipSemester", null);
      if (!a || !(pilih.userId === u.id || (pilih.batch && pilih.batch === a.batch))) return;
      u.set("semesterBerakhir", "");
      u.set("teachingSubjects", a.teachingSubjects || []);
      u.set("webAccess", a.webAccess);
      u.set("aksesKhusus", a.aksesKhusus);
      u.set("kunci", a.kunci);
      u.set("arsipSemester", null);
      tx.save(u);
      n += 1;
    });
  });
  return n;
}

module.exports = { hargaKunci, hitung, saldo, tambahanKunci, bukaPaket, calon, akhiri, diarsipkan, pulihkan };
