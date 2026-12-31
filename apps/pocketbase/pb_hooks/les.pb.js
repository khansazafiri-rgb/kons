/// <reference path="../pb_data/types.d.ts" />

// PENDAFTARAN LES
//
//   GET  /api/les/config                 isi formulir (publik)
//   POST /api/les/daftar                 kirim pendaftaran (multipart)
//   POST /api/les/pesanan/{id}/proses    terima atau tolak (admin)
//   POST /api/les/hitung-ulang           hitung ulang akses web (admin)

routerAdd("GET", "/api/les/config", (e) => {
  const lib = require(`${__hooks}/les-lib.js`);
  const cfg = lib.config(e.app);

  const ids = {};
  (cfg.kampus || []).forEach((k) => Object.keys(k.semester || {}).forEach((s) => (k.semester[s] || []).forEach((id) => { ids[id] = true; })));
  const mapel = {};
  Object.keys(ids).forEach((id) => {
    try {
      const s = e.app.findRecordById("subjects", id);
      const bab = lib.babTeori(e.app, id);
      mapel[id] = {
        nama: s.getString("name"),
        bab: bab,
        maks: {
          teori: lib.maksJenis(cfg, id, "teori", bab.length),
          reviewTeori: lib.maksJenis(cfg, id, "reviewTeori"),
          reviewPraktikum: lib.maksJenis(cfg, id, "reviewPraktikum"),
        },
      };
    } catch (_) { /* mata kuliah sudah dihapus */ }
  });

  // Nama ketua kelompok yang sudah ada, untuk dipilih anggotanya.
  const grup = {};
  e.app
    .findRecordsByFilter("les_orders", "groupName != '' && status != 'ditolak' && created >= {:t}", "-created", 500, 0, {
      t: new Date(Date.now() - 200 * 86400000).toISOString().replace("T", " "),
    })
    .forEach((o) => {
      const d = lib.json(o, "data", {});
      const kunci = d.kampus + "|" + o.getString("groupName").toLowerCase();
      const g = grup[kunci] || (grup[kunci] = { nama: o.getString("groupName"), kampus: d.kampus, anggota: d.jumlahOrang, terdaftar: 0 });
      g.terdaftar += 1;
    });

  return e.json(200, {
    buka: !!cfg.buka,
    wa: cfg.wa || "",
    rekening: cfg.rekening || {},
    tnc: cfg.tnc || "",
    kampus: cfg.kampus || [],
    harga: cfg.harga || {},
    reguler: cfg.reguler || [],
    mapel: mapel,
    grup: Object.keys(grup).map((k) => grup[k]),
  });
});

routerAdd("POST", "/api/les/daftar", (e) => {
  const lib = require(`${__hooks}/les-lib.js`);
  const cfg = lib.config(e.app);
  const salah = (pesan) => { throw new BadRequestError(pesan); };

  const siswa = e.auth && e.auth.collection().name === "users" && e.auth.getString("role") === "student" ? e.auth : null;
  if (!cfg.buka) salah("Pendaftaran les belum dibuka. Hubungi admin PCV.");

  let p;
  try { p = JSON.parse(e.requestInfo().body.data); } catch (_) { salah("Data pendaftaran tidak terbaca."); }
  const teks = (v, n) => String(v || "").trim().slice(0, n || 200);

  const hasil = lib.hitungPesanan(e.app, cfg, p);
  if (!p.setuju) salah("Centang persetujuan syarat dan ketentuan dulu.");
  const wajib = { "angkatan": p.angkatan, "tahu PCV dari mana": p.tahuDari, "nama pemilik rekening": p.pemilik, "bank asal": p.bankAsal };
  Object.keys(wajib).forEach((k) => { if (!teks(wajib[k])) salah("Isi dulu: " + k + "."); });
  const grup = p.program === "privat" && hasil.orang > 1 ? teks(p.grup, 100) : "";
  if (p.program === "privat" && hasil.orang > 1 && !grup) salah("Isi nama kelompok (nama ketua).");

  const berkas = (nama, label) => {
    let f = [];
    try { f = e.findUploadedFiles(nama); } catch (_) { f = []; }
    if (!f.length) salah("Unggah " + label + " dulu.");
    return f[0];
  };
  const bukti = berkas("bukti", "bukti transfer");
  const follow = berkas("follow", "bukti follow PCV");

  let nama, loginId, email, wa;
  if (!siswa) {
    nama = teks(p.nama);
    loginId = teks(p.loginId, 30);
    email = teks(p.email).toLowerCase();
    wa = teks(p.wa, 40);
    const angka = wa.replace(/\D/g, "");
    if (!nama) salah("Isi nama lengkap.");
    if (!/^[A-Za-z0-9._-]{3,30}$/.test(loginId)) salah("Login ID 3-30 karakter: huruf, angka, titik, strip, atau garis bawah. Tanpa spasi.");
    if (!/^\S+@\S+\.\S+$/.test(email)) salah("Email tidak valid.");
    if (angka.length < 10 || angka.length > 15) salah("Nomor WhatsApp tidak valid.");
    if (String(p.password || "").length < 8) salah("Password minimal 8 karakter.");
    const dipakai = e.app.findRecordsByFilter("users", "userId:lower = {:l} || email = {:e}", "", 1, 0, { l: loginId.toLowerCase(), e: email });
    if (dipakai.length) salah("Login ID atau email itu sudah terdaftar. Kalau itu akunmu, masuk dulu lalu isi formulir ini lagi.");
  } else {
    nama = siswa.getString("name");
    loginId = siswa.getString("userId");
    email = siswa.email();
    wa = siswa.getString("phone");
  }

  let orderId = "";
  e.app.runInTransaction((tx) => {
    let userId = siswa ? siswa.id : "";
    if (!siswa) {
      const u = new Record(tx.findCollectionByNameOrId("users"));
      u.setEmail(email);
      u.setPassword(String(p.password));
      u.setEmailVisibility(true);
      u.set("userId", loginId);
      u.set("name", nama);
      u.set("phone", wa);
      u.set("semester", Number(p.semesterSekarang) || 0);
      u.set("asalKuliah", hasil.kampus.nama);
      u.set("studentType", p.program === "reguler" ? "reguler" : "private");
      u.set("role", "student");
      // Belum bisa login sampai pembayarannya diperiksa admin.
      u.set("disabled", true);
      u.set("signupPending", true);
      u.set("dariLes", true);
      u.set("deviceIds", []);
      u.set("teachingSubjects", []);
      tx.save(u);
      userId = u.id;
    }
    const o = new Record(tx.findCollectionByNameOrId("les_orders"));
    o.set("user", userId);
    o.set("nama", nama);
    o.set("loginId", loginId);
    o.set("email", email);
    o.set("wa", wa);
    o.set("program", p.program);
    o.set("total", hasil.total);
    o.set("groupName", grup);
    o.set("status", "menunggu");
    o.set("bukti", bukti);
    o.set("follow", follow);
    o.set("data", {
      kampus: hasil.kampus.id,
      kampusNama: hasil.kampus.nama,
      semesterSekarang: Number(p.semesterSekarang) || 0,
      angkatan: teks(p.angkatan, 10),
      tahuDari: teks(p.tahuDari),
      catatan: { tentor: teks(p.tentor, 1000), mekanisme: teks(p.mekanisme, 1000), harapan: teks(p.harapan, 1000) },
      mode: p.program === "privat" ? (p.mode === "offline" ? "offline" : "online") : "",
      tempat: p.program === "privat" && p.mode === "offline" ? (p.tempat === "sendiri" ? teks(p.alamat, 500) : "Kantor PCV") : "",
      // jarak tempat pilihan siswa dari FK UNAIR, dicocokkan lagi di menu Kelas
      zona: p.program === "privat" && p.mode === "offline" && p.tempat === "sendiri" ? (["dekat", "jauh"].indexOf(p.zona) >= 0 ? p.zona : "") : "",
      jumlahOrang: hasil.orang || 0,
      pemilik: teks(p.pemilik),
      bankAsal: teks(p.bankAsal),
      paket: hasil.paket,
      items: hasil.items,
    });
    tx.save(o);
    orderId = o.id;
  });

  try {
    const settings = e.app.settings();
    // Penerima: env PCV_ADMIN_EMAIL, kalau kosong dikirim ke alamat pengirim.
    const tujuan = $os.getenv("PCV_ADMIN_EMAIL") || settings.meta.senderAddress;
    if (settings.smtp && settings.smtp.enabled && tujuan) {
      const aman = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
      e.app.newMailClient().send(new MailerMessage({
        from: { address: settings.meta.senderAddress, name: settings.meta.senderName },
        to: [{ address: tujuan }],
        subject: "Pendaftaran les baru: " + nama,
        html: "<p>" + aman(nama) + " (" + aman(wa) + ") mendaftar les. Total Rp" + hasil.total +
          ".</p><p>Cek buktinya di Dashboard Admin, menu Pendaftaran Les.</p>",
      }));
    }
  } catch (err) {
    console.log("les/daftar: gagal kirim email admin:", err);
  }

  return e.json(200, { id: orderId, nomor: "PCV-" + orderId.slice(0, 6).toUpperCase(), total: hasil.total, nama: nama });
}, $apis.bodyLimit(15 * 1024 * 1024));

routerAdd("POST", "/api/les/pesanan/{id}/proses", (e) => {
  const lib = require(`${__hooks}/les-lib.js`);
  const role = e.auth && e.auth.collection().name === "users" ? e.auth.getString("role") : "";
  if (role !== "admin" && role !== "super_admin") return e.json(403, { message: "Khusus admin." });
  const aksi = String((e.requestInfo().body || {}).aksi || "");
  if (aksi !== "terima" && aksi !== "tolak") return e.json(400, { message: "Aksi tidak dikenal." });

  let order;
  try { order = e.app.findRecordById("les_orders", e.request.pathValue("id")); } catch (_) {
    return e.json(404, { message: "Pendaftaran tidak ditemukan." });
  }
  if (order.getString("status") !== "menunggu") return e.json(400, { message: "Pendaftaran ini sudah diproses." });

  let user = null;
  try { user = e.app.findRecordById("users", order.getString("user")); } catch (_) { user = null; }
  order.set("status", aksi === "terima" ? "diterima" : "ditolak");
  order.set("diprosesOleh", e.auth.getString("name") || e.auth.email());

  if (aksi === "tolak") {
    e.app.save(order);
    // Akun yang belum pernah aktif dihapus, supaya Login ID-nya bisa dipakai lagi.
    if (user && user.getBool("signupPending") && user.getBool("dariLes")) {
      const lain = e.app.findRecordsByFilter("les_orders", "user = {:u} && status != 'ditolak'", "", 1, 0, { u: user.id });
      if (!lain.length) e.app.delete(user);
    }
    return e.json(200, { ok: true });
  }

  if (!user) return e.json(400, { message: "Akun untuk pendaftaran ini sudah tidak ada." });
  const baru = user.getBool("signupPending");
  if (baru) {
    user.set("signupPending", false);
    user.set("disabled", false);
  }
  e.app.runInTransaction((tx) => {
    tx.save(order);
    tx.save(user);
    lib.terapkanAkses(tx, tx.findRecordById("users", user.id), lib.config(tx));
  });
  if (baru) {
    try { require(`${__hooks}/pcv-shared.js`).sendStudentApprovedEmail(e.app, user); } catch (err) {
      console.log("les/proses: gagal kirim email siswa:", err);
    }
  }
  return e.json(200, { ok: true });
});

routerAdd("POST", "/api/les/hitung-ulang", (e) => {
  const lib = require(`${__hooks}/les-lib.js`);
  const role = e.auth && e.auth.collection().name === "users" ? e.auth.getString("role") : "";
  if (role !== "admin" && role !== "super_admin") return e.json(403, { message: "Khusus admin." });

  const satu = String((e.requestInfo().body || {}).userId || "");
  const cfg = lib.config(e.app);
  const ids = {};
  if (satu) ids[satu] = true;
  else {
    e.app.findRecordsByFilter("les_orders", "status = 'diterima'", "", 0, 0).forEach((o) => { ids[o.getString("user")] = true; });
    e.app.findRecordsByFilter("users", "webAccess != null && webAccess != ''", "", 0, 0).forEach((u) => { ids[u.id] = true; });
  }
  let n = 0;
  Object.keys(ids).forEach((id) => {
    if (!id) return;
    let user;
    try { user = e.app.findRecordById("users", id); } catch (_) { return; }
    if (user.getString("role") !== "student") return;
    lib.terapkanAkses(e.app, user, cfg);
    n += 1;
  });
  return e.json(200, { ok: true, jumlah: n });
});

// ---------------------------------------------------------------------------
// Batasan akses ditegakkan di server
// ---------------------------------------------------------------------------
//
// Untuk siswa yang punya batasan (users.webAccess), isi soal dan PPT yang tidak
// boleh dibuka dikosongkan. Barisnya sendiri tetap dikirim supaya penomoran
// halaman (pagination) tidak rusak.

onRecordsListRequest((e) => {
  const auth = e.auth;
  if (auth && auth.collection().name === "users" && auth.getString("role") === "student") {
    require(`${__hooks}/les-batas.js`).sembunyikan(e.app, auth, e.records);
  }
  return e.next();
}, "questions", "ppt_files");

onRecordViewRequest((e) => {
  const auth = e.auth;
  if (auth && auth.collection().name === "users" && auth.getString("role") === "student") {
    require(`${__hooks}/les-batas.js`).sembunyikan(e.app, auth, [e.record]);
  }
  return e.next();
}, "questions", "ppt_files");
