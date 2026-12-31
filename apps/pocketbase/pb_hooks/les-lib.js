// Logika pendaftaran les. Dipakai lewat require() oleh les.pb.js, karena
// handler PocketBase jalan terisolasi.

const JENIS = ["teori", "reviewTeori", "reviewPraktikum"];
const NAMA_JENIS = { teori: "Kelas teori", reviewTeori: "Review ujian teori", reviewPraktikum: "Review ujian praktikum" };

const json = (record, field, bawaan) => {
  try { return JSON.parse(record.getString(field)) || bawaan; } catch (_) { return bawaan; }
};

function config(app) {
  const rec = app.findRecordsByFilter("les_config", "id != ''", "", 1, 0)[0];
  return json(rec, "data", {});
}

const bulat = (v, min, maks) => Math.max(min, Math.min(maks, Math.floor(Number(v) || 0)));

// Materi teori = BAB latihan yang materinya tidak disembunyikan.
function babTeori(app, subjectId) {
  return app
    .findRecordsByFilter("chapters", "subject = {:s} && (kind = '' || kind = 'latihan') && hiddenMateri != true", "order,title", 0, 0, { s: subjectId })
    .map((c) => ({ id: c.id, judul: c.getString("title") }))
    // "REVIEW ..." bukan materi teori: tidak bisa dipesan dan tidak ikut hitungan kunci.
    .filter((b) => !/^\s*review\b/i.test(b.judul));
}

const maksJenis = (cfg, sid, jenis, jumlahBab) => {
  const m = (cfg.matkul || {})[sid] || {};
  if (jenis === "teori") return m.tanpaTeori ? 0 : jumlahBab || bulat(m.maksTeori || 20, 0, 100);
  return bulat(m[jenis], 0, 10);
};

// Harga dan jumlah pertemuan SELALU dihitung di sini, bukan dipercaya dari browser.
function hitungPesanan(app, cfg, p) {
  const salah = (pesan) => { throw new BadRequestError(pesan); };
  const kampus = (cfg.kampus || []).find((k) => k.id === p.kampus);
  if (!kampus) salah("Kampus belum tersedia.");

  if (p.program === "reguler") {
    const paket = (cfg.reguler || []).filter((r) => r.kampus === kampus.id && (p.paket || []).indexOf(r.id) >= 0);
    if (!paket.length) salah("Pilih paket reguler dulu.");
    return {
      kampus: kampus,
      total: paket.reduce((a, r) => a + (Number(r.promo) || 0), 0),
      paket: paket.map((r) => ({ id: r.id, nama: r.nama, semester: r.semester, harga: r.promo, mapel: Object.keys(r.sesi || {}), sesi: r.sesi || {} })),
      items: [],
    };
  }
  if (p.program !== "privat") salah("Pilih program dulu.");

  const orang = bulat(p.jumlahOrang, 1, 50);
  const tarif = (cfg.harga || {})[Math.min(orang, 6)];
  if (!tarif) salah("Harga kelas belum diatur admin.");
  const offline = p.mode === "offline";
  const ditawarkan = {};
  Object.keys(kampus.semester || {}).forEach((s) => (kampus.semester[s] || []).forEach((id) => { ditawarkan[id] = Number(s); }));

  const items = [];
  const dipakai = {};
  (p.items || []).forEach((it) => {
    const sid = String(it.subjectId || "");
    const jenis = String(it.jenis || "");
    if (!(sid in ditawarkan) || JENIS.indexOf(jenis) < 0 || dipakai[sid + jenis]) return;
    dipakai[sid + jenis] = true;
    let nama;
    try { nama = app.findRecordById("subjects", sid).getString("name"); } catch (_) { return; }
    const bab = jenis === "teori" ? babTeori(app, sid) : [];
    const pilih = [];
    let jumlah = 0;
    if (jenis === "teori") {
      bab.forEach((b) => {
        const kali = bulat((it.bab || {})[b.id], 0, 100);
        if (kali) { pilih.push({ id: b.id, judul: b.judul, kali: kali }); jumlah += kali; }
      });
      jumlah += bulat(it.bebas, 0, 100);
    } else {
      jumlah = bulat(it.jumlah, 0, 100);
    }
    const maks = maksJenis(cfg, sid, jenis, bab.length);
    if (jumlah > maks) salah(NAMA_JENIS[jenis] + " " + nama + " paling banyak " + maks + " pertemuan sekali daftar.");
    if (!jumlah) return;
    const harga = Number(tarif[(jenis === "teori" ? 0 : 1) + (offline ? 2 : 0)]) || 0;
    items.push({ subjectId: sid, mapel: nama, semester: ditawarkan[sid], jenis: jenis, jumlah: jumlah, harga: harga, sub: harga * jumlah, bab: pilih });
  });
  if (!items.length) salah("Pilih minimal satu kelas.");
  return { kampus: kampus, orang: orang, total: items.reduce((a, i) => a + i.sub, 0), paket: [], items: items };
}

// ---------------------------------------------------------------------------
// Akses web
// ---------------------------------------------------------------------------

const gabungTahunan = (a, b) => (a === null || b === null ? null : a.concat(b.filter((x) => a.indexOf(x) < 0)));

// Data kunci dan periode semester milik satu akun.
function dataKunci(user) {
  const k = json(user, "kunci", {}) || {};
  return { periode: k.periode || "", bawaan: k.bawaan || {}, tambahan: k.tambahan || {}, buka: k.buka || {} };
}

// Pesanan diterima yang berlaku untuk semester berjalan.
function pesananPeriode(app, user) {
  const periode = dataKunci(user).periode;
  return app
    .findRecordsByFilter("les_orders", "user = {:u} && status = 'diterima'" + (periode ? " && created >= {:p}" : ""), "created", 0, 0, { u: user.id, p: periode })
    .map((o) => Object.assign({ program: o.getString("program") }, json(o, "data", {})));
}

const modeKunci = (cfg) => (cfg.aturan || {}).mode === "kunci";

// Sistem kunci: cicil bab dan PPT mengikuti materi teori yang diambil, soal
// tahun sebelumnya hanya yang sudah dibuka dengan kunci.
function susunAksesKunci(cfg, pesanan, khusus, buka) {
  const aturan = cfg.aturan || {};
  const program = aturan.program || {};
  const pakai = (aturan.kunci || {}).program || {};
  const ambil = {};
  const satu = (sid) => ambil[sid] || (ambil[sid] = { reguler: false, teori: false, review: false, bab: [] });
  pesanan.forEach((o) => {
    if (o.program === "reguler") {
      (o.paket || []).forEach((r) => (r.mapel || []).forEach((sid) => { satu(sid).reguler = true; }));
    } else if (o.program === "privat") {
      (o.items || []).forEach((i) => {
        const a = satu(i.subjectId);
        if (i.jenis !== "teori") { a.review = true; return; }
        a.teori = true;
        (i.bab || []).forEach((b) => { if (a.bab.indexOf(b.id) < 0) a.bab.push(b.id); });
      });
    }
  });

  const mapel = {};
  Object.keys(ambil).forEach((sid) => {
    const a = ambil[sid];
    const prog = a.reguler ? "reguler" : "privat";
    const pr = program[prog] || {};
    const fitur = Object.assign({ ppt: true, latihan: true, tahunan: true }, pr.fitur || {});
    const materi = a.reguler || a.teori;
    const pakaiKunci = pakai[prog] !== false;
    const batas = (pr.tahunan || {})[sid];
    mapel[sid] = {
      fitur: { ppt: materi && !!fitur.ppt, latihan: materi && !!fitur.latihan, tahunan: !!fitur.tahunan },
      tahunan: pakaiKunci ? (buka[sid] || []).slice() : Array.isArray(batas) ? batas : null,
      // Teori tanpa daftar materi (mata kuliah tanpa BAB) tidak bisa dibatasi per materi.
      bab: a.reguler || (a.teori && !a.bab.length) ? null : a.bab,
      kunci: pakaiKunci && !!fitur.tahunan,
      sebab: a.reguler ? "reguler" : [a.teori ? a.bab.length + " materi teori" : "", a.review ? "review ujian" : ""].filter(Boolean).join(" + "),
    };
  });

  const tutup = [];
  Object.keys(khusus || {}).forEach((sid) => {
    const k = khusus[sid] || {};
    if (k.mode === "tutup") { tutup.push(sid); delete mapel[sid]; return; }
    if (k.mode === "buka") mapel[sid] = { fitur: { ppt: true, latihan: true, tahunan: true }, tahunan: null, bab: null, sebab: "dibuka admin" };
    if (mapel[sid] && k.tahunan !== undefined) {
      mapel[sid].fitur.tahunan = true;
      if (Array.isArray(k.tahunan)) mapel[sid].tahunan = gabungTahunan(k.tahunan, mapel[sid].tahunan || []);
      else { mapel[sid].tahunan = null; mapel[sid].kunci = false; }
    }
  });
  return { mapel: mapel, tutup: tutup };
}

// Dari pesanan yang DITERIMA + aturan + pengecualian per siswa menjadi:
//   { mapel: { subjectId: {fitur, tahunan, bab, sebab} }, tutup: [subjectId] }
// `bab`/`tahunan` bernilai null = semua. `buka` = paket soal yang sudah dibuka
// dengan kunci, per mata kuliah.
function susunAkses(cfg, pesanan, khusus, buka) {
  if (modeKunci(cfg)) return susunAksesKunci(cfg, pesanan, khusus, buka || {});
  pesanan = pesanan.filter((o) => o.program !== "kunci");
  const aturan = cfg.aturan || {};
  const program = aturan.program || {};
  const mapel = {};
  const penuh = (prog, sid, sebab) => {
    const pr = program[prog] || {};
    const batas = (pr.tahunan || {})[sid];
    const baru = {
      fitur: Object.assign({ ppt: true, latihan: true, tahunan: true }, pr.fitur || {}),
      tahunan: Array.isArray(batas) ? batas : null,
      bab: null,
      sebab: sebab,
    };
    const lama = mapel[sid];
    if (!lama || lama.bab !== null) { mapel[sid] = baru; return; }
    ["ppt", "latihan", "tahunan"].forEach((f) => { baru.fitur[f] = baru.fitur[f] || lama.fitur[f]; });
    baru.tahunan = gabungTahunan(lama.tahunan, baru.tahunan);
    baru.sebab = lama.sebab + " + " + sebab;
    mapel[sid] = baru;
  };

  // Privat: kumpulkan pertemuan per mata kuliah.
  const privat = {};
  pesanan.forEach((o) => {
    if (o.program === "reguler") {
      (o.paket || []).forEach((r) => (r.mapel || []).forEach((sid) => penuh("reguler", sid, "reguler")));
      return;
    }
    const per = {};
    (o.items || []).forEach((i) => {
      const s = per[i.subjectId] || (per[i.subjectId] = { hitung: 0, bab: [] });
      const h = Object.assign({ teori: true, reviewTeori: true, reviewPraktikum: true }, aturan.hitung || {});
      if (h[i.jenis]) s.hitung += Number(i.jumlah) || 0;
      (i.bab || []).forEach((b) => { if (s.bab.indexOf(b.id) < 0) s.bab.push(b.id); });
    });
    Object.keys(per).forEach((sid) => {
      const s = privat[sid] || (privat[sid] = { total: 0, terbanyak: 0, bab: [] });
      s.total += per[sid].hitung;
      s.terbanyak = Math.max(s.terbanyak, per[sid].hitung);
      per[sid].bab.forEach((b) => { if (s.bab.indexOf(b) < 0) s.bab.push(b); });
    });
  });

  Object.keys(privat).forEach((sid) => {
    const khas = (aturan.matkul || {})[sid] || {};
    const minimal = khas.minimal !== undefined && khas.minimal !== "" ? Number(khas.minimal) : Number(aturan.minimal || 0);
    const kurang = khas.kurang || aturan.kurang || "tidak";
    const jumlah = aturan.akumulasi === false ? privat[sid].terbanyak : privat[sid].total;
    if (jumlah >= minimal) { penuh("privat", sid, "privat " + jumlah + " pertemuan"); return; }
    if (kurang === "materi" && privat[sid].bab.length && !mapel[sid]) {
      const fitur = Object.assign({ ppt: true, latihan: true }, ((program.privat || {}).fitur) || {});
      mapel[sid] = {
        fitur: { ppt: !!fitur.ppt, latihan: !!fitur.latihan, tahunan: false },
        tahunan: [],
        bab: privat[sid].bab,
        sebab: "hanya materi yang diambil (" + jumlah + " dari " + minimal + ")",
      };
    }
  });

  const tutup = [];
  Object.keys(khusus || {}).forEach((sid) => {
    const k = khusus[sid] || {};
    if (k.mode === "tutup") { tutup.push(sid); delete mapel[sid]; return; }
    if (k.mode === "buka") mapel[sid] = { fitur: { ppt: true, latihan: true, tahunan: true }, tahunan: null, bab: null, sebab: "dibuka admin" };
    if (mapel[sid] && k.tahunan !== undefined) {
      mapel[sid].tahunan = Array.isArray(k.tahunan) ? k.tahunan : null;
      mapel[sid].fitur.tahunan = true;
    }
  });
  return { mapel: mapel, tutup: tutup };
}

// Hitung ulang satu akun lalu simpan. Mata kuliah yang dipilihkan admin secara
// manual (tab Siswa) tetap utuh; yang diberikan otomatis boleh naik-turun
// mengikuti aturan.
function terapkanAkses(app, user, cfg) {
  const pesanan = pesananPeriode(app, user);
  const khusus = json(user, "aksesKhusus", {}) || {};
  const lama = json(user, "webAccess", null);
  if (!pesanan.length && !Object.keys(khusus).length && !lama) return null;

  const dibuka = {};
  const semuaBuka = dataKunci(user).buka;
  Object.keys(semuaBuka).forEach((cid) => { (dibuka[semuaBuka[cid].sid] || (dibuka[semuaBuka[cid].sid] = [])).push(cid); });

  const hasil = susunAkses(cfg, pesanan, khusus, dibuka);
  const sekarang = user.getStringSlice("teachingSubjects");
  const otomatisLama = (lama && lama.otomatis) || [];
  const manual = sekarang.filter((s) => otomatisLama.indexOf(s) < 0);
  const diberi = Object.keys(hasil.mapel);
  const akhir = manual.concat(diberi.filter((s) => manual.indexOf(s) < 0)).filter((s) => hasil.tutup.indexOf(s) < 0);
  const otomatis = diberi.filter((s) => manual.indexOf(s) < 0);

  // Batasan tidak boleh mengurangi mata kuliah yang sudah dipilihkan admin,
  // kecuali admin memang menulis pengecualian untuk mata kuliah itu.
  const mapel = {};
  diberi.forEach((s) => { if (manual.indexOf(s) < 0 || khusus[s]) mapel[s] = hasil.mapel[s]; });

  user.set("teachingSubjects", akhir);
  // ketat = mata kuliah di luar daftar ikut dikunci (lihat les-batas.js).
  user.set("webAccess", { otomatis: otomatis, mapel: mapel, ketat: modeKunci(cfg) || !!user.getString("semesterBerakhir") });
  app.save(user);
  return mapel;
}

// Terima atau tolak satu pesanan (dashboard maupun tombol Telegram).
// Mengembalikan "" bila berhasil, atau pesan galat.
function prosesPesanan(app, orderId, aksi, oleh) {
  let order;
  try { order = app.findRecordById("les_orders", orderId); } catch (_) { return "Pendaftaran tidak ditemukan."; }

  let user = null;
  let aktifkan = false;
  let galat = "";
  app.runInTransaction((tx) => {
    // Dibaca ulang di dalam transaksi: dua admin bisa menekan bersamaan.
    order = tx.findRecordById("les_orders", orderId);
    if (order.getString("status") !== "menunggu") { galat = "Pendaftaran ini sudah diproses."; return; }
    try { user = tx.findRecordById("users", order.getString("user")); } catch (_) { user = null; }
    order.set("status", aksi === "terima" ? "diterima" : "ditolak");
    order.set("diprosesOleh", oleh);

    if (aksi === "tolak") {
      tx.save(order);
      // Akun yang belum pernah aktif dihapus, supaya Login ID-nya bisa dipakai lagi.
      if (user && user.getBool("signupPending") && user.getBool("dariLes")) {
        const sisa = tx.findRecordsByFilter("les_orders", "user = {:u} && status != 'ditolak'", "", 1, 0, { u: user.id });
        if (!sisa.length) tx.delete(user);
      }
      return;
    }

    if (!user) { galat = "Akun untuk pendaftaran ini sudah tidak ada."; return; }
    tx.save(order);
    if (order.getString("program") !== "kunci") {
      aktifkan = user.getBool("signupPending") || !!user.getString("semesterBerakhir");
      if (user.getBool("signupPending")) {
        user.set("signupPending", false);
        user.set("disabled", false);
      }
      // Murid lama yang daftar ulang: aktif lagi, perangkatnya boleh baru.
      if (user.getString("semesterBerakhir")) {
        user.set("semesterBerakhir", "");
        user.set("deviceIds", []);
      }
      tx.save(user);
    }
    terapkanAkses(tx, tx.findRecordById("users", user.id), config(tx));
  });
  if (galat) return galat;

  if (aksi === "terima" && aktifkan) {
    try { require(`${__hooks}/pcv-shared.js`).sendStudentApprovedEmail(app, user); } catch (err) {
      console.log("les/proses: gagal kirim email siswa:", err);
    }
  }
  return "";
}

module.exports = {
  JENIS, NAMA_JENIS, json, config, babTeori, maksJenis, hitungPesanan, dataKunci, pesananPeriode, modeKunci,
  susunAkses, terapkanAkses, prosesPesanan,
};
