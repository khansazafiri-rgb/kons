/// <reference path="../pb_data/types.d.ts" />

// CATATAN WEB OLIMP
//
//   GET  /api/olimp/catatan-lomba                 daftar lomba (publik)
//   GET  /api/olimp/catatan-katalog?lomba=<slug>  etalase + harga satu lomba (publik)
//   POST /api/olimp/catatan-pesan                 checkout (multipart), sekaligus membuat akun
//   GET  /api/olimp/catatan-pesanan               pesanan milik akun ini
//   POST /api/olimp/catatan-pesanan/{id}/proses   terima atau tolak (super admin)
//   GET  /api/olimp/catatan-unduh/{id}            PDF bertanda air, hanya yang berhak
//   GET  /api/olimp/catatan-sambungan             status Telegram & Drive (super admin)
//   POST /api/olimp/catatan-sambungan             kirim pesan tes (super admin)

routerAdd("GET", "/api/olimp/catatan-lomba", (e) => {
  const lib = require(`${__hooks}/olimp-catatan-lib.js`);
  const s = lib.setelan(e.app);
  const terbit = {};
  e.app.findRecordsByFilter("olimp_notes", "status = 'PUBLISHED' && pdf != ''", "", 0, 0)
    .forEach((n) => { terbit[n.getString("lomba")] = (terbit[n.getString("lomba")] || 0) + 1; });
  return e.json(200, {
    lomba: e.app.findRecordsByFilter("olimp_note_lomba", "status != 'DRAF'", "-created", 0, 0).map((l) => ({
      slug: l.getString("slug"),
      nama: l.getString("nama"),
      deskripsi: l.getString("deskripsi"),
      buka: lib.terbuka(s, l),
      jumlah: terbit[l.id] || 0,
      mulai: lib.daftarHarga(l).reduce((a, h) => (!a || h.total < a ? h.total : a), 0),
    })),
  });
});

routerAdd("GET", "/api/olimp/catatan-katalog", (e) => {
  const lib = require(`${__hooks}/olimp-catatan-lib.js`);
  const s = lib.setelan(e.app);
  const lomba = lib.cariLomba(e.app, e.requestInfo().query.lomba, e.auth);
  if (!lomba) return e.json(404, { message: "Catatan lomba ini tidak ditemukan." });
  const notes = e.app.findRecordsByFilter("olimp_notes", "lomba = {:l} && status = 'PUBLISHED' && pdf != ''", "title", 0, 0, { l: lomba.id });
  const akses = lib.daftarAkses(e.app, e.auth);
  const semua = lib.adminPcv(e.auth);
  const menunggu = {};
  if (lib.pembeli(e.auth)) {
    e.app.findRecordsByFilter("olimp_note_orders", "user = {:u} && status = 'menunggu'", "", 0, 0, { u: e.auth.id })
      .forEach((o) => lib.json(o, "items", []).forEach((i) => { menunggu[i.id] = true; }));
  }

  const bidang = e.app.findRecordsByFilter("olimp_subjects", "id != ''", "order,name", 0, 0)
    .map((b) => ({ id: b.id, name: b.getString("name"), notes: [] }));
  notes.forEach((n) => {
    const b = bidang.filter((x) => x.id === n.getString("subject"))[0];
    if (!b) return;
    b.notes.push({
      id: n.id,
      collectionId: n.collection().id,
      title: n.getString("title"),
      description: n.getString("description"),
      pageCount: n.getInt("pageCount"),
      jawaban: !!n.getString("jawaban"),
      jawabanPageCount: n.getInt("jawabanPageCount"),
      cover: n.getString("cover"),
      owned: semua || lib.cocok(akses, n),
      menunggu: !!menunggu[n.id],
    });
  });

  return e.json(200, {
    nama: lomba.getString("nama"),
    deskripsi: lomba.getString("deskripsi"),
    buka: lib.terbuka(s, lomba),
    harga: lib.daftarHarga(lomba),
    rekening: { bank: s.getString("bank"), nomor: s.getString("nomorRekening"), atasNama: s.getString("atasNama") },
    bidang: bidang.map((b) => b.name),
    subjects: bidang.filter((b) => b.notes.length),
  });
});

routerAdd("POST", "/api/olimp/catatan-pesan", (e) => {
  const lib = require(`${__hooks}/olimp-catatan-lib.js`);
  const s = lib.setelan(e.app);
  const salah = (pesan) => { throw new BadRequestError(pesan); };
  const teks = (v, n) => String(v || "").trim().slice(0, n);

  if (e.auth && !lib.pembeli(e.auth)) salah("Akun ini tidak bisa dipakai membeli catatan. Masuk dengan akun Web Olimp.");

  let p;
  try { p = JSON.parse(e.requestInfo().body.data); } catch (_) { salah("Data pesanan tidak terbaca."); }
  const lomba = lib.cariLomba(e.app, p.lomba, e.auth);
  if (!lomba || !lib.terbuka(s, lomba)) salah("Pembelian catatan lomba ini sedang ditutup. Hubungi admin PCV.");

  // Selalu dihitung di sini, bukan dipercaya dari browser.
  const akses = lib.daftarAkses(e.app, e.auth);
  const ids = (Array.isArray(p.catatan) ? p.catatan : []).map(String).filter((x, i, a) => a.indexOf(x) === i).slice(0, 200);
  const notes = ids.map((id) => {
    let n;
    try { n = e.app.findRecordById("olimp_notes", id); } catch (_) { n = null; }
    if (!n || n.getString("lomba") !== lomba.id || n.getString("status") !== "PUBLISHED" || !n.getString("pdf")) salah("Ada catatan yang sudah tidak dijual. Muat ulang halaman ini.");
    if (lib.cocok(akses, n)) salah("Kamu sudah punya catatan " + n.getString("title") + ".");
    return n;
  });
  if (!notes.length) salah("Pilih minimal satu catatan.");
  const hitungan = lib.hitungHarga(lib.daftarHarga(lomba), notes.length);
  if (!hitungan) salah("Tidak ada paket yang pas untuk " + notes.length + " catatan. Tambah atau kurangi pilihannya.");

  const nama = teks(p.nama, 120);
  const wa = teks(p.wa, 40);
  const kampus = teks(p.kampus, 160);
  const bidang = teks(p.bidang, 160);
  const angka = wa.replace(/\D/g, "");
  if (!nama) salah("Isi nama lengkap.");
  if (!kampus) salah("Isi asal universitas.");
  if (angka.length < 10 || angka.length > 15) salah("Nomor WhatsApp tidak valid.");
  if (!bidang) salah("Isi bidang lomba yang ditekuni.");

  const email = e.auth ? e.auth.email() : teks(p.email, 200).toLowerCase();
  if (!e.auth) {
    if (!/^\S+@\S+\.\S+$/.test(email)) salah("Email tidak valid.");
    if (String(p.password || "").length < 8) salah("Password minimal 8 karakter.");
    if (e.app.findRecordsByFilter("olimp_users", "email:lower = {:e}", "", 1, 0, { e: email }).length) {
      salah("Email itu sudah punya akun Web Olimp. Masuk dulu, lalu kirim lagi pesanannya.");
    }
  }

  let bukti = [];
  try { bukti = e.findUploadedFiles("bukti"); } catch (_) { bukti = []; }
  if (!bukti.length) salah("Unggah bukti transfer dulu.");

  let order;
  e.app.runInTransaction((tx) => {
    let userId = e.auth ? e.auth.id : "";
    if (!userId) {
      const u = new Record(tx.findCollectionByNameOrId("olimp_users"));
      u.setEmail(email);
      u.setPassword(String(p.password));
      u.setEmailVisibility(true); // tanpa ini admin tidak bisa melihat emailnya
      u.set("name", nama);
      u.set("whatsapp", wa);
      u.set("asalKampus", kampus);
      u.set("status", "catatan"); // di luar antrean ACC, dan bank soal tetap tertutup
      tx.save(u);
      userId = u.id;
    } else {
      // Klik dobel atau dua tab: catatan yang sama tidak boleh dipesan lagi.
      tx.findRecordsByFilter("olimp_note_orders", "user = {:u} && status = 'menunggu'", "", 0, 0, { u: userId }).forEach((o) => {
        lib.json(o, "items", []).forEach((i) => {
          if (ids.indexOf(i.id) >= 0) salah(i.judul + " sudah kamu pesan dan sedang menunggu konfirmasi admin.");
        });
      });
    }
    const akhir = tx.findRecordsByFilter("olimp_note_orders", "id != ''", "-urutan", 1, 0)[0];
    order = new Record(tx.findCollectionByNameOrId("olimp_note_orders"));
    order.set("urutan", (akhir ? akhir.getInt("urutan") : 0) + 1);
    order.set("user", userId);
    order.set("lomba", lomba.id);
    order.set("nama", nama);
    order.set("email", email);
    order.set("wa", wa);
    order.set("kampus", kampus);
    order.set("bidang", bidang);
    order.set("items", notes.map((n) => ({ id: n.id, judul: n.getString("title") })));
    order.set("jumlah", notes.length);
    order.set("total", hitungan.total);
    order.set("rincianHarga", hitungan.paket.join(" + "));
    order.set("bukti", bukti[0]);
    order.set("status", "menunggu");
    tx.save(order);
  });
  return e.json(200, lib.untukPembeli(e.app, s, order));
}, $apis.bodyLimit(10 * 1024 * 1024));

routerAdd("GET", "/api/olimp/catatan-pesanan", (e) => {
  const lib = require(`${__hooks}/olimp-catatan-lib.js`);
  if (!lib.pembeli(e.auth)) return e.json(401, { message: "Masuk dulu dengan akun Web Olimp." });
  const s = lib.setelan(e.app);
  return e.json(200, {
    orders: e.app
      .findRecordsByFilter("olimp_note_orders", "user = {:u}", "-created", 0, 0, { u: e.auth.id })
      .map((o) => lib.untukPembeli(e.app, s, o)),
  });
});

routerAdd("POST", "/api/olimp/catatan-pesanan/{id}/proses", (e) => {
  const lib = require(`${__hooks}/olimp-catatan-lib.js`);
  if (!lib.superAdmin(e.auth)) return e.json(403, { message: "Khusus super admin." });
  const body = e.requestInfo().body || {};
  const status = { terima: "diterima", tolak: "ditolak" }[String(body.aksi)];
  if (!status) return e.json(400, { message: "Aksi tidak dikenal." });

  e.app.runInTransaction((tx) => {
    let order;
    try { order = tx.findRecordById("olimp_note_orders", e.request.pathValue("id")); } catch (_) {
      throw new NotFoundError("Pesanan tidak ditemukan.");
    }
    if (order.getString("status") !== "menunggu") throw new BadRequestError("Pesanan ini sudah diproses.");
    if (status === "diterima") {
      let user;
      try { user = tx.findRecordById("olimp_users", order.getString("user")); } catch (_) {
        throw new BadRequestError("Akun pembeli ini sudah tidak ada.");
      }
      const punya = tx.findRecordsByFilter("olimp_note_access", "user = {:u}", "", 0, 0, { u: user.id });
      lib.json(order, "items", []).forEach((i) => {
        let note;
        try { note = tx.findRecordById("olimp_notes", i.id); } catch (_) {
          throw new BadRequestError("Catatan " + i.judul + " sudah dihapus, jadi pesanan ini tidak bisa dibuka aksesnya.");
        }
        if (punya.some((a) => a.getString("note") === note.id)) return;
        const a = new Record(tx.findCollectionByNameOrId("olimp_note_access"));
        a.set("user", user.id);
        a.set("note", note.id);
        tx.save(a);
      });
    }
    order.set("status", status);
    order.set("alasan", status === "ditolak" ? String(body.alasan || "").trim().slice(0, 500) : "");
    order.set("diprosesOleh", e.auth.getString("name") || e.auth.email());
    tx.save(order);
  });
  return e.json(200, { ok: true });
});

// ?bagian=jawaban untuk PDF kedua. ?uji=1 hanya memeriksa apakah PDF-nya bisa dicap (dipakai sebelum terbit).
routerAdd("GET", "/api/olimp/catatan-unduh/{id}", (e) => {
  const lib = require(`${__hooks}/olimp-catatan-lib.js`);
  if (!e.auth) return e.json(401, { message: "Masuk dulu untuk mengunduh catatan." });
  let note;
  try { note = e.app.findRecordById("olimp_notes", e.request.pathValue("id")); } catch (_) {
    return e.json(404, { message: "Catatan tidak ditemukan." });
  }
  if (!lib.bolehUnduh(e.app, e.auth, note)) return e.json(403, { message: "Catatan ini belum terbuka untuk akunmu." });
  const query = e.requestInfo().query;
  const field = query.bagian === "jawaban" ? "jawaban" : "pdf";
  if (!note.getString(field)) return e.json(404, { message: "PDF ini belum diunggah admin." });

  let dir;
  try { dir = lib.capPdf(e.app, note, field, lib.identitas(e.app, e.auth, note)); } catch (err) {
    console.log("olimp/catatan-unduh:", note.id, err);
    return e.json(500, {
      message: lib.adminPcv(e.auth)
        ? "PDF ini tidak bisa diberi watermark: " + String(err).slice(0, 300)
        : "PDF gagal disiapkan. Coba lagi, atau hubungi admin PCV.",
    });
  }
  try {
    if (query.uji) return e.json(200, { ok: true });
    e.response.header().set("Cache-Control", "private, no-store");
    return e.blob(200, "application/pdf", $os.readFile(dir + "/hasil.pdf"));
  } finally {
    $os.removeAll(dir);
  }
});

routerAdd("GET", "/api/olimp/catatan-sambungan", (e) => {
  const lib = require(`${__hooks}/olimp-catatan-lib.js`);
  if (!lib.superAdmin(e.auth)) return e.json(403, { message: "Khusus super admin." });
  const siap = lib.siap(require(`${__hooks}/rental-integrasi.js`), lib.sambungan(e.app));
  return e.json(200, Object.assign(siap, { templateBawaan: lib.TEMPLATE_WA }));
});

routerAdd("POST", "/api/olimp/catatan-sambungan", (e) => {
  const lib = require(`${__hooks}/olimp-catatan-lib.js`);
  const IN = require(`${__hooks}/rental-integrasi.js`);
  if (!lib.superAdmin(e.auth)) return e.json(403, { message: "Khusus super admin." });
  const s = lib.sambungan(e.app);
  const siap = lib.siap(IN, s);

  let telegram = "Belum diisi.";
  if (siap.telegram) {
    const gagal = IN.daftarId(s, "telegramAllowedChatIds")
      .map((c) => ({ c: c, r: IN.telegram(s, "sendMessage", { chat_id: c, text: "Tes dari Web Olimp: pesanan catatan akan masuk ke sini." }) }))
      .filter((x) => !x.r.ok);
    telegram = gagal.length ? gagal.map((x) => "Chat " + x.c + ": " + x.r.error).join(" · ") : "Pesan tes terkirim.";
  }
  let drive = "Belum diisi.";
  if (siap.drive) {
    const r = IN.google(s, {
      url: IN.URL_API_GOOGLE + "/drive/v3/files/" + encodeURIComponent(s.getString("googleDriveProofFolderId")) +
        "?supportsAllDrives=true&fields=name,capabilities(canAddChildren)",
    });
    if (!r.ok) drive = r.error;
    else drive = r.json.capabilities && r.json.capabilities.canAddChildren
      ? "Folder \"" + r.json.name + "\" siap dipakai."
      : "Folder \"" + r.json.name + "\" terbaca, tapi akun Google-nya tidak punya izin menulis.";
  }
  return e.json(200, { telegram: telegram, drive: drive });
});

cronAdd("olimpCatatanKirim", "* * * * *", () => {
  require(`${__hooks}/olimp-catatan-lib.js`).kirimPemberitahuan($app);
});
