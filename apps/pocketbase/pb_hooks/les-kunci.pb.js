/// <reference path="../pb_data/types.d.ts" />

// KUNCI, AKHIR SEMESTER, DAN TELEGRAM PENDAFTARAN LES
//
//   siswa
//     GET  /api/les/kunci                  saldo kunci per mata kuliah
//     POST /api/les/kunci/buka             pakai 1 kunci untuk 1 paket soal
//     POST /api/les/kunci/beli             beli kunci (multipart, bukti transfer)
//     POST /api/les/pratinjau              kunci gratis yang didapat dari sebuah pesanan
//   admin
//     GET  /api/les/kunci/siswa?userId=    saldo seorang siswa
//     POST /api/les/kunci/atur             tambah/kurangi kunci seorang siswa
//     GET  /api/les/semester?batas=        calon akun yang masa aktifnya habis
//     POST /api/les/semester/akhiri        habiskan masa aktif akun terpilih
//     POST /api/les/semester/pulihkan      batalkan
//     POST /api/les/telegram/tes           kirim pesan uji
//   Telegram
//     POST /api/les/telegram               tombol Terima/Tolak (bot les sendiri)

routerAdd("GET", "/api/les/kunci", (e) => {
  const lib = require(`${__hooks}/les-lib.js`);
  const kunci = require(`${__hooks}/les-kunci.js`);
  if (!e.auth || e.auth.collection().name !== "users") return e.json(401, { message: "Masuk dulu." });
  const cfg = lib.config(e.app);
  const user = e.app.findRecordById("users", e.auth.id);
  const menunggu = e.app
    .findRecordsByFilter("les_orders", "user = {:u} && program = 'kunci' && status = 'menunggu'", "-created", 0, 0, { u: user.id })
    .map((o) => ({ id: o.id, total: o.getFloat("total"), items: lib.json(o, "data", {}).items || [] }));
  return e.json(200, {
    aktif: lib.modeKunci(cfg),
    saldo: kunci.saldo(e.app, user, cfg),
    buka: Object.keys(lib.dataKunci(user).buka),
    harga: Number(cfg.hargaKunci) || 100000,
    hargaMapel: Object.keys(cfg.matkul || {}).reduce((o, sid) => { o[sid] = kunci.hargaKunci(cfg, sid); return o; }, {}),
    menunggu: menunggu,
    rekening: cfg.rekening || {},
    wa: cfg.wa || "",
    bukaDaftar: !!cfg.buka,
  });
});

routerAdd("POST", "/api/les/kunci/buka", (e) => {
  const lib = require(`${__hooks}/les-lib.js`);
  if (!e.auth || e.auth.collection().name !== "users" || e.auth.getString("role") !== "student") {
    return e.json(403, { message: "Khusus akun siswa." });
  }
  const chapterId = String((e.requestInfo().body || {}).chapterId || "");
  const galat = require(`${__hooks}/les-kunci.js`).bukaPaket(e.app, e.auth.id, lib.config(e.app), chapterId);
  if (galat) return e.json(400, { message: galat });
  return e.json(200, { ok: true });
});

routerAdd("POST", "/api/les/kunci/beli", (e) => {
  const lib = require(`${__hooks}/les-lib.js`);
  const kunci = require(`${__hooks}/les-kunci.js`);
  const salah = (pesan) => { throw new BadRequestError(pesan); };
  if (!e.auth || e.auth.collection().name !== "users" || e.auth.getString("role") !== "student") {
    return e.json(403, { message: "Khusus akun siswa." });
  }
  const cfg = lib.config(e.app);
  if (!lib.modeKunci(cfg)) salah("Pembelian kunci belum dibuka.");
  let p;
  try { p = JSON.parse(e.requestInfo().body.data); } catch (_) { salah("Data pembelian tidak terbaca."); }
  const teks = (v, n) => String(v || "").trim().slice(0, n || 100);
  const sid = teks(p.subjectId, 40);
  if (e.auth.getStringSlice("teachingSubjects").indexOf(sid) < 0) salah("Mata kuliah ini belum termasuk kelasmu.");
  const jumlah = Math.floor(Number(p.jumlah) || 0);
  if (jumlah < 1 || jumlah > 50) salah("Jumlah kunci 1 sampai 50.");
  if (!teks(p.bankAsal) || !teks(p.pemilik)) salah("Isi bank asal dan nama pemilik rekening.");
  let berkas = [];
  try { berkas = e.findUploadedFiles("bukti"); } catch (_) { berkas = []; }
  if (!berkas.length) salah("Unggah bukti transfer dulu.");
  if (e.app.findRecordsByFilter("les_orders", "user = {:u} && program = 'kunci' && status = 'menunggu'", "", 3, 0, { u: e.auth.id }).length >= 3) {
    salah("Masih ada 3 pembelian yang menunggu konfirmasi. Tunggu admin dulu, ya.");
  }

  let nama;
  try { nama = e.app.findRecordById("subjects", sid).getString("name"); } catch (_) { salah("Mata kuliah tidak ditemukan."); }
  const harga = kunci.hargaKunci(cfg, sid);
  const o = new Record(e.app.findCollectionByNameOrId("les_orders"));
  o.set("user", e.auth.id);
  o.set("nama", e.auth.getString("name"));
  o.set("loginId", e.auth.getString("userId"));
  o.set("email", e.auth.email());
  o.set("wa", e.auth.getString("phone"));
  o.set("program", "kunci");
  o.set("total", harga * jumlah);
  o.set("status", "menunggu");
  o.set("bukti", berkas[0]);
  o.set("data", {
    items: [{ subjectId: sid, mapel: nama, jumlah: jumlah, harga: harga, sub: harga * jumlah }],
    pemilik: teks(p.pemilik),
    bankAsal: teks(p.bankAsal),
  });
  e.app.save(o);
  return e.json(200, { id: o.id, nomor: "PCV-" + o.id.slice(0, 6).toUpperCase(), total: harga * jumlah });
}, $apis.bodyLimit(10 * 1024 * 1024));

routerAdd("POST", "/api/les/pratinjau", (e) => {
  const lib = require(`${__hooks}/les-lib.js`);
  const siswa = e.auth && e.auth.collection().name === "users" && e.auth.getString("role") === "student" ? e.auth : null;
  let p;
  try { p = JSON.parse(String((e.requestInfo().body || {}).data || "")); } catch (_) { return e.json(400, { message: "Data tidak terbaca." }); }
  return e.json(200, { kunci: require(`${__hooks}/les-kunci.js`).tambahanKunci(e.app, lib.config(e.app), p, siswa) });
});

routerAdd("GET", "/api/les/kunci/siswa", (e) => {
  const lib = require(`${__hooks}/les-lib.js`);
  const role = e.auth && e.auth.collection().name === "users" ? e.auth.getString("role") : "";
  if (role !== "admin" && role !== "super_admin") return e.json(403, { message: "Khusus admin." });
  let user;
  try { user = e.app.findRecordById("users", String(e.request.url.query().get("userId"))); } catch (_) {
    return e.json(404, { message: "Siswa tidak ditemukan." });
  }
  return e.json(200, { saldo: require(`${__hooks}/les-kunci.js`).saldo(e.app, user, lib.config(e.app)) });
});

routerAdd("POST", "/api/les/kunci/atur", (e) => {
  const lib = require(`${__hooks}/les-lib.js`);
  const role = e.auth && e.auth.collection().name === "users" ? e.auth.getString("role") : "";
  if (role !== "admin" && role !== "super_admin") return e.json(403, { message: "Khusus admin." });
  const b = e.requestInfo().body || {};
  const sid = String(b.subjectId || "");
  const delta = Math.floor(Number(b.tambah) || 0);
  if (!sid || !delta || Math.abs(delta) > 100) return e.json(400, { message: "Isi mata kuliah dan jumlah kunci." });
  let ada = true;
  e.app.runInTransaction((tx) => {
    let user;
    try { user = tx.findRecordById("users", String(b.userId || "")); } catch (_) { ada = false; return; }
    const k = lib.dataKunci(user);
    k.tambahan[sid] = (Number(k.tambahan[sid]) || 0) + delta;
    user.set("kunci", k);
    tx.save(user);
  });
  if (!ada) return e.json(404, { message: "Siswa tidak ditemukan." });
  return e.json(200, { ok: true });
});

routerAdd("GET", "/api/les/semester", (e) => {
  const role = e.auth && e.auth.collection().name === "users" ? e.auth.getString("role") : "";
  if (role !== "admin" && role !== "super_admin") return e.json(403, { message: "Khusus admin." });
  const kunci = require(`${__hooks}/les-kunci.js`);
  const tgl = String(e.request.url.query().get("batas") || "");
  const hasil = { diarsipkan: kunci.diarsipkan(e.app), habis: [], lanjut: 0 };
  if (/^\d{4}-\d{2}-\d{2}$/.test(tgl)) {
    Object.assign(hasil, kunci.calon(e.app, new Date(tgl + "T00:00:00+07:00").toISOString().replace("T", " ")));
  }
  return e.json(200, hasil);
});

routerAdd("POST", "/api/les/semester/akhiri", (e) => {
  const lib = require(`${__hooks}/les-lib.js`);
  const role = e.auth && e.auth.collection().name === "users" ? e.auth.getString("role") : "";
  if (role !== "admin" && role !== "super_admin") return e.json(403, { message: "Khusus admin." });
  const b = e.requestInfo().body || {};
  const tgl = String(b.batas || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) return e.json(400, { message: "Isi tanggal mulai semester baru." });
  const awal = new Date(tgl + "T00:00:00+07:00");
  if (!(awal.getTime() <= Date.now())) return e.json(400, { message: "Tanggalnya tidak boleh di masa depan." });
  const ids = Array.isArray(b.ids) ? b.ids.map(String) : [];
  return e.json(200, require(`${__hooks}/les-kunci.js`).akhiri(
    e.app, lib.config(e.app), ids, awal.toISOString().replace("T", " "), e.auth.getString("name") || e.auth.email(),
  ));
});

routerAdd("POST", "/api/les/semester/pulihkan", (e) => {
  const role = e.auth && e.auth.collection().name === "users" ? e.auth.getString("role") : "";
  if (role !== "admin" && role !== "super_admin") return e.json(403, { message: "Khusus admin." });
  const b = e.requestInfo().body || {};
  const n = require(`${__hooks}/les-kunci.js`).pulihkan(e.app, { userId: String(b.userId || ""), batch: String(b.batch || "") });
  return e.json(200, { jumlah: n });
});

routerAdd("POST", "/api/les/telegram/tes", (e) => {
  const role = e.auth && e.auth.collection().name === "users" ? e.auth.getString("role") : "";
  if (role !== "admin" && role !== "super_admin") return e.json(403, { message: "Khusus admin." });
  const IN = require(`${__hooks}/rental-integrasi.js`);
  const tg = require(`${__hooks}/les-telegram.js`);
  const s = tg.sambungan(e.app);
  const token = s.getString("telegramBotToken");
  if (!token) return e.json(400, { message: "Token Bot masih kosong. Isi dulu, lalu coba lagi." });
  if (!s.getString("telegramAllowedChatIds")) return e.json(400, { message: "Chat ID grup masih kosong. Isi dulu, lalu coba lagi." });
  // Galat jaringan bisa memuat alamat lengkap: tokennya jangan ikut tampil.
  const aman = (t) => String(t || "").split(token).join("***");
  const gagal = IN.daftarId(s, "telegramAllowedChatIds")
    .map((c) => IN.telegram(s, "sendMessage", { chat_id: c, text: "Tes notifikasi pendaftaran les PCV ✅" }))
    .filter((r) => !r.ok);
  if (gagal.length) {
    const sebab = aman(gagal[0].error);
    const arti = /unauthorized|not found$/i.test(sebab)
      ? "Token Bot salah. Salin ulang dari @BotFather."
      : /chat not found|not a member|kicked/i.test(sebab)
        ? "Grupnya tidak ditemukan. Cek Chat ID, dan pastikan bot sudah dimasukkan ke grup."
        : "Telegram menolak: " + sebab;
    return e.json(400, { message: arti });
  }
  const hook = tg.pasang(e.app, IN, s);
  return e.json(200, { ok: true, tombol: hook.ok, catatan: hook.ok ? "" : aman(hook.error) });
});

// Tombol Terima/Tolak dari bot les sendiri.
routerAdd("POST", "/api/les/telegram", (e) => {
  const tg = require(`${__hooks}/les-telegram.js`);
  const rahasia = tg.rahasia(tg.sambungan(e.app).getString("telegramBotToken"));
  const dikirim = e.request.header.get("X-Telegram-Bot-Api-Secret-Token") || "";
  const cq = (e.requestInfo().body || {}).callback_query;
  if (cq && rahasia && $security.equal(rahasia, dikirim) && String(cq.data || "").indexOf("les:") === 0) {
    try { tg.tombol(e.app, cq); } catch (err) { console.log("les/telegram:", err); }
  }
  return e.json(200, { ok: true });
});

// Akun yang masa aktifnya habis tidak bisa masuk (maupun memperpanjang sesi).
onRecordAuthRequest((e) => {
  if (e.record.getString("role") === "student" && e.record.getString("semesterBerakhir")) {
    throw new ForbiddenError("Masa aktif semester lalu sudah habis. Silakan daftar ulang di halaman pendaftaran.");
  }
  return e.next();
}, "users");

cronAdd("lesTelegram", "* * * * *", () => {
  try { require(`${__hooks}/les-telegram.js`).kirim($app); } catch (err) { console.log("les/telegram:", err); }
});
