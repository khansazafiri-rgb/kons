// Aturan catatan Web Olimp: hak unduh, harga bertingkat, dan sambungan
// Telegram/Drive. Dipakai olimp-catatan.pb.js lewat require(), karena handler
// PocketBase jalan terisolasi.

function superAdmin(auth) {
  return !!auth && auth.collection().name === "users" && auth.getString("role") === "super_admin";
}

function adminPcv(auth) {
  return superAdmin(auth) || (!!auth && auth.collection().name === "users" && auth.getString("role") === "admin");
}

// Peserta Olimp yang akunnya tidak dimatikan. Status "pending" atau "expired"
// TIDAK menghalangi: itu urusan langganan soal, bukan catatan yang sudah dibeli.
function pembeli(auth) {
  return (
    !!auth &&
    auth.collection().name === "olimp_users" &&
    !auth.getBool("disabled") &&
    !auth.getString("deletedAt") &&
    auth.getString("status") !== "rejected"
  );
}

function daftarAkses(app, auth) {
  if (!pembeli(auth)) return [];
  return app.findRecordsByFilter("olimp_note_access", "user = {:u}", "", 0, 0, { u: auth.id });
}

// Semua kolom yang terisi harus cocok: `note` = satu catatan, `lomba` = semua
// catatan lomba itu, `lomba` + `subject` = satu bidang di lomba itu.
function cocok(akses, note) {
  return akses.some((a) => {
    if (a.getString("note")) return a.getString("note") === note.id;
    const lomba = a.getString("lomba");
    const bidang = a.getString("subject");
    return !!lomba && lomba === note.getString("lomba") && (!bidang || bidang === note.getString("subject"));
  });
}

function bolehUnduh(app, auth, note) {
  if (adminPcv(auth)) return true;
  if (!note || note.getString("status") !== "PUBLISHED") return false;
  return cocok(daftarAkses(app, auth), note);
}

const json = (record, field, bawaan) => {
  try { return JSON.parse(record.getString(field)) || bawaan; } catch (_) { return bawaan; }
};

const setelan = (app) => app.findRecordsByFilter("olimp_note_settings", "id != ''", "created", 1, 0)[0];

// ---------------------------------------------------------------------------
// Harga
// ---------------------------------------------------------------------------

function daftarHarga(lomba) {
  return json(lomba, "harga", [])
    .map((h) => ({ min: Math.floor(Number(h.min) || 0), total: Math.round(Number(h.total) || 0) }))
    .filter((h) => h.min > 0 && h.total > 0)
    .sort((a, b) => a.min - b.min);
}

// Rekening dan WhatsApp dipakai bersama; tanpa itu tidak ada lomba yang bisa dibeli.
function terbuka(s, lomba) {
  return lomba.getString("status") === "BUKA" && daftarHarga(lomba).length > 0 &&
    !!s.getString("nomorRekening") && !!s.getString("waAdmin");
}

// Lomba berstatus draf hanya terlihat admin.
function cariLomba(app, slug, auth) {
  const l = app.findRecordsByFilter("olimp_note_lomba", "slug = {:s}", "", 1, 0, { s: String(slug || "") })[0];
  return l && (l.getString("status") !== "DRAF" || adminPcv(auth)) ? l : null;
}

// PDF di dalam satu catatan (kelompok). Aman untuk publik: tanpa nama berkas PDF-nya.
function isiKelompok(app, noteId) {
  return app.findRecordsByFilter("olimp_note_files", "note = {:n}", "judul", 0, 0, { n: noteId }).map((f) => ({
    id: f.id,
    collectionId: f.collection().id,
    judul: f.getString("judul"),
    pageCount: f.getInt("pageCount"),
    cover: f.getString("cover"),
  }));
}

function lombaPesanan(app, order) {
  try {
    const l = app.findRecordById("olimp_note_lomba", order.getString("lomba"));
    return { nama: l.getString("nama"), slug: l.getString("slug") };
  } catch (_) {
    return { nama: "Catatan Olimpiade", slug: "" };
  }
}

// Gabungan paket termurah yang isinya PAS `jumlah` (8 = 5 + 3), jadi pembeli
// tidak perlu memecah pesanannya sendiri. null = tidak ada gabungan yang pas.
// Salinan yang sama untuk tampilan ada di web/src/lib/hargaCatatan.js.
function hitungHarga(harga, jumlah) {
  const termurah = [{ total: 0, paket: [] }];
  for (let n = 1; n <= jumlah; n += 1) {
    termurah[n] = null;
    harga.forEach((h) => {
      const sisa = h.min <= n ? termurah[n - h.min] : null;
      if (!sisa) return;
      const total = sisa.total + h.total;
      const kini = termurah[n];
      if (!kini || total < kini.total || (total === kini.total && sisa.paket.length + 1 < kini.paket.length)) {
        termurah[n] = { total, paket: sisa.paket.concat(h.min).sort((a, b) => b - a) };
      }
    });
  }
  return jumlah > 0 ? termurah[jumlah] : null;
}

// ---------------------------------------------------------------------------
// Pesanan
// ---------------------------------------------------------------------------

const nomor = (order) => "CTT-" + ("000" + order.getInt("urutan")).slice(-Math.max(4, String(order.getInt("urutan")).length));
const rupiah = (n) => "Rp" + String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ".");
const appUrl = (app) => String(app.settings().meta.appURL || "https://pcvclassroom.com").replace(/\/+$/, "");

const TEMPLATE_WA =
  "Halo Admin PCV, saya sudah transfer untuk catatan {lomba}. Mohon dikonfirmasi ya.\n\n" +
  "Nomor order: {nomor} (order ke-{urutan})\nNama: {nama}\nCatatan ({jumlah}):\n{catatan}\nTotal: {total}\nLink order: {link}";

function linkWa(app, s, order) {
  const isi = {
    nomor: nomor(order),
    urutan: String(order.getInt("urutan")),
    nama: order.getString("nama"),
    lomba: lombaPesanan(app, order).nama,
    jumlah: String(order.getInt("jumlah")),
    catatan: json(order, "items", []).map((i) => "- " + i.judul).join("\n"),
    total: rupiah(order.getFloat("total")),
    link: appUrl(app) + "/catatan/pesanan/" + order.id,
  };
  const teks = (s.getString("templateWa") || TEMPLATE_WA).replace(/\{(\w+)\}/g, (utuh, k) => (k in isi ? isi[k] : utuh));
  return "https://wa.me/" + s.getString("waAdmin").replace(/\D/g, "").replace(/^0/, "62") + "?text=" + encodeURIComponent(teks);
}

function untukPembeli(app, s, order) {
  return {
    id: order.id,
    nomor: nomor(order),
    lomba: lombaPesanan(app, order),
    urutan: order.getInt("urutan"),
    status: order.getString("status"),
    alasan: order.getString("alasan"),
    items: json(order, "items", []).map((i) => {
      return { id: i.id, judul: i.judul, files: isiKelompok(app, i.id) };
    }),
    rincianHarga: order.getString("rincianHarga"),
    total: order.getFloat("total"),
    dibuat: order.getString("created"),
    wa: linkWa(app, s, order),
  };
}

// ---------------------------------------------------------------------------
// Tanda air
// ---------------------------------------------------------------------------

// Nama di tanda air diambil dari pesanan yang diterima, bukan dari profil:
// profil bisa diubah pemiliknya sebelum mengunduh.
function identitas(app, auth, note) {
  const pesanan = auth.collection().name !== "olimp_users" ? [] : app
    .findRecordsByFilter("olimp_note_orders", "user = {:u} && status = 'diterima'", "-created", 0, 0, { u: auth.id })
    .filter((o) => json(o, "items", []).some((i) => i.id === note.id));
  const o = pesanan[0];
  return {
    nama: o ? o.getString("nama") : auth.getString("name"),
    email: o ? o.getString("email") : auth.email(),
    nomor: o ? nomor(o) : "",
  };
}

// Mencap PDF lewat tools/cap-pdf.mjs. Mengembalikan folder sementara;
// pemanggil wajib menghapusnya.
function capPdf(app, berkas, siapa) {
  const dir = $os.tempDir() + "/catatan-" + $security.randomString(20);
  $os.mkdirAll(dir, 0o700);
  try {
    const fsys = app.newFilesystem();
    let pembaca;
    try {
      pembaca = fsys.getReader(berkas.baseFilesPath() + "/" + berkas.getString("pdf"));
      $os.writeFile(dir + "/asli.pdf", toBytes(pembaca, 60 * 1024 * 1024), 0o600);
    } finally {
      if (pembaca) pembaca.close();
      fsys.close();
    }
    const cmd = $os.cmd(
      $os.getenv("PCV_NODE_BIN") || "node",
      `${__hooks}/../tools/cap-pdf.mjs`, dir + "/asli.pdf", dir + "/hasil.pdf", JSON.stringify(siapa),
    );
    const keluaran = toString(cmd.combinedOutput());
    if (keluaran.indexOf("OK") !== 0) throw new Error(keluaran);
    return dir;
  } catch (err) {
    $os.removeAll(dir);
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Telegram & Google Drive
// ---------------------------------------------------------------------------
//
// Memakai pengirim yang sama dengan modul peminjaman (rental-integrasi.js),
// termasuk akun Google-nya. Yang diatur sendiri: chat tujuan, dan bila perlu
// bot serta folder Drive lain. Chat ID sengaja TIDAK meminjam milik peminjaman,
// supaya biodata pembeli tidak masuk ke grup yang salah.
function sambungan(app) {
  const s = setelan(app);
  const rental = require(`${__hooks}/rental-shared.js`).setelan(app);
  const bawaan = (k) => (rental ? rental.getString(k) : "");
  const teks = {
    telegramBotToken: s.getString("telegramBotToken") || bawaan("telegramBotToken"),
    telegramAllowedChatIds: s.getString("telegramChatIds"),
    googleDriveProofFolderId: s.getString("driveFolderId") || bawaan("googleDriveProofFolderId"),
  };
  return {
    getString: (k) => (k in teks ? teks[k] : bawaan(k)),
    getBool: (k) => (k === "telegramEnabled" ? !!teks.telegramAllowedChatIds : !!rental && rental.getBool(k)),
  };
}

function siap(IN, s) {
  return {
    telegram: IN.telegramSiap(s),
    drive: IN.googleSiap(s) && !!s.getString("googleDriveProofFolderId"),
  };
}

function unggahBukti(app, IN, s, order) {
  const nama = order.getString("bukti");
  const fsys = app.newFilesystem();
  let pembaca;
  try {
    pembaca = fsys.getReader(order.baseFilesPath() + "/" + nama);
    const akhiran = nama.split(".").pop().toLowerCase();
    const mime = { pdf: "application/pdf", png: "image/png", webp: "image/webp" }[akhiran] || "image/jpeg";
    return IN.driveUnggah(s, nomor(order), nomor(order) + " " + order.getString("nama") + "." + akhiran, mime, toBytes(pembaca));
  } catch (err) {
    return { ok: false, error: "Berkas bukti tidak terbaca: " + err };
  } finally {
    if (pembaca) pembaca.close();
    fsys.close();
  }
}

// Isi pesan mengikuti keadaan pesanan saat ini, jadi dipakai juga untuk
// memperbarui pesan lama setelah pesanannya diproses atau diubah.
function pesanTelegram(app, IN, order) {
  const e = IN.esc;
  const dashboard = appUrl(app) + "/olimp/admin?tab=Catatan&pesanan=" + order.id;
  const drive = order.getString("driveUrl");
  const status = order.getString("status");
  const awal = order.getFloat("totalAwal");
  const baris = [
    "<b>Pesanan catatan: " + e(lombaPesanan(app, order).nama) + "</b>",
    "Nomor: <code>" + nomor(order) + "</code> (order ke-" + order.getInt("urutan") + ")",
    "",
    "Nama: " + e(order.getString("nama")),
    "Universitas: " + e(order.getString("kampus") || "-"),
    "WhatsApp: " + e(order.getString("wa") || "-"),
    "Email: " + e(order.getString("email")),
    "Bidang lomba: " + e(order.getString("bidang") || "-"),
    "",
    "<b>Catatan (" + order.getInt("jumlah") + "):</b>",
  ].concat(
    json(order, "items", []).map((i) => "• " + e(i.judul)),
    [
      "",
      "Total: <b>" + rupiah(order.getFloat("total")) + "</b>" +
        (order.getString("rincianHarga") ? " (paket " + e(order.getString("rincianHarga")) + ")" : ""),
    ],
  );
  if (awal && awal !== order.getFloat("total")) baris.push("Total sebelum pilihannya diubah admin: " + rupiah(awal));
  baris.push(
    "Bukti transfer: " + (drive ? '<a href="' + e(drive) + '">buka di Google Drive</a>' : "lihat di dashboard"),
    '<a href="' + e(dashboard) + '">Buka di dashboard</a> (bisa ubah pilihan catatannya)',
  );
  if (status !== "menunggu") {
    const alasan = order.getString("alasan");
    const kabar = status === "diterima"
      ? "Halo " + order.getString("nama") + ", pembayaran " + nomor(order) + " sudah kami terima. Masuk dengan " + order.getString("email") +
        " untuk mengunduh catatannya: " + appUrl(app) + "/catatan/pesanan/" + order.id
      : "Halo " + order.getString("nama") + ", pembayaran " + nomor(order) + " belum bisa kami konfirmasi." + (alasan ? " Alasannya: " + alasan : "");
    baris.push(
      "",
      (status === "diterima" ? "✅ <b>DITERIMA</b>" : "❌ <b>DITOLAK</b>") + " oleh " + e(order.getString("diprosesOleh") || "admin") +
        (alasan ? "\nAlasan: " + e(alasan) : ""),
      '<a href="' + e("https://wa.me/" + order.getString("wa").replace(/\D/g, "").replace(/^0/, "62") + "?text=" + encodeURIComponent(kabar)) + '">Kabari pembeli lewat WhatsApp</a>',
    );
  }
  return baris.join("\n");
}

const ALASAN_TOLAK = ["Bukti transfer tidak terbaca", "Nominal transfer tidak sesuai", "Transfer belum masuk ke rekening"];

function tombolPesanan(order) {
  return [[
    { text: "✅ Terima", callback_data: "ctt:terima:" + order.id },
    { text: "❌ Tolak", callback_data: "ctt:tolak:" + order.id },
  ]];
}

// Tombol hanya berguna kalau Telegram tahu ke mana mengirim tekanannya. Dipasang
// sendiri begitu token botnya baru atau berganti, supaya admin tidak perlu
// langkah tambahan. Bot yang sama dengan Peminjaman memakai webhook milik modul
// itu (rental-telegram.pb.js), jadi di sini tidak boleh ditimpa.
function pasangWebhook(app, IN, s, ulang) {
  const set = setelan(app);
  const rental = require(`${__hooks}/rental-shared.js`).setelan(app);
  const token = set.getString("telegramBotToken");
  if (!token || (rental && token === rental.getString("telegramBotToken"))) {
    return rental && IN.telegramSiap(rental) && rental.getString("telegramWebhookSecret")
      ? { ok: true }
      : { ok: false, error: "webhook bot Peminjaman belum dipasang. Pasang di Peminjaman, menu Pengaturan, atau isi token bot sendiri." };
  }
  const url = appUrl(app) + "/api/olimp/catatan-telegram";
  const tanda = $security.sha256(token + "|" + url);
  if (!ulang && set.getString("telegramWebhookUntuk") === tanda) return { ok: true };
  if (!/^https:/.test(url) && !$os.getenv("PCV_UJI_TELEGRAM")) return { ok: false, error: "alamat aplikasi belum HTTPS." };
  const rahasia = set.getString("telegramWebhookSecret") || $security.randomString(48);
  if (!set.getString("telegramWebhookSecret")) { set.set("telegramWebhookSecret", rahasia); app.save(set); }
  const r = IN.telegram(s, "setWebhook", { url: url, secret_token: rahasia, allowed_updates: ["callback_query"] });
  if (!r.ok) return r;
  const kini = setelan(app);
  kini.set("telegramWebhookUntuk", tanda);
  app.save(kini);
  return { ok: true };
}

// Menyamakan pesan di Telegram dengan keadaan pesanan. Tombolnya hilang begitu
// pesanan diproses, dari mana pun diprosesnya.
function perbaruiTelegram(app, order) {
  const IN = require(`${__hooks}/rental-integrasi.js`);
  const s = sambungan(app);
  const tujuan = json(order, "telegramPesan", []);
  if (!tujuan.length || !IN.telegramSiap(s)) return;
  const isi = {
    text: pesanTelegram(app, IN, order), parse_mode: "HTML", disable_web_page_preview: true,
    reply_markup: { inline_keyboard: order.getString("status") === "menunggu" && pasangWebhook(app, IN, s).ok ? tombolPesanan(order) : [] },
  };
  tujuan.forEach((t) => IN.telegram(s, "editMessageText", Object.assign({ chat_id: t.chat, message_id: t.id }, isi)));
}

// Terima atau tolak. Dipakai dashboard dan Telegram. Mengembalikan pesan galat,
// atau "" kalau berhasil. Semua diperiksa dulu sebelum ada yang ditulis.
function prosesPesanan(app, id, status, alasan, oleh) {
  let galat = "";
  let order;
  app.runInTransaction((tx) => {
    try { order = tx.findRecordById("olimp_note_orders", id); } catch (_) { galat = "Pesanan tidak ditemukan."; return; }
    if (order.getString("status") !== "menunggu") {
      galat = "Pesanan ini sudah " + order.getString("status") + " oleh " + (order.getString("diprosesOleh") || "admin") + ".";
      return;
    }
    if (status === "diterima") {
      galat = bukaAkses(tx, order);
      if (galat) return;
    }
    order.set("status", status);
    order.set("alasan", status === "ditolak" ? String(alasan || "").trim().slice(0, 500) : "");
    order.set("diprosesOleh", String(oleh).slice(0, 120));
    tx.save(order);
  });
  if (!galat) perbaruiTelegram(app, order);
  return galat;
}

function bukaAkses(tx, order) {
  const userId = order.getString("user");
  try { tx.findRecordById("olimp_users", userId); } catch (_) { return "Akun pembeli ini sudah tidak ada."; }
  const items = json(order, "items", []);
  for (let i = 0; i < items.length; i += 1) {
    try { tx.findRecordById("olimp_notes", items[i].id); } catch (_) {
      return "Catatan " + items[i].judul + " sudah dihapus. Ubah dulu pilihan catatannya di dashboard.";
    }
  }
  const punya = tx.findRecordsByFilter("olimp_note_access", "user = {:u}", "", 0, 0, { u: userId });
  items.forEach((i) => {
    if (punya.some((a) => a.getString("note") === i.id)) return;
    const a = new Record(tx.findCollectionByNameOrId("olimp_note_access"));
    a.set("user", userId);
    a.set("note", i.id);
    tx.save(a);
  });
  return "";
}

// Mengganti catatan di dalam pesanan (pembeli salah pilih). Kalau pesanannya
// sudah diterima, aksesnya ikut disesuaikan. Jumlah yang sama tidak mengubah total.
function ubahPesanan(app, id, ids) {
  let galat = "";
  let order;
  app.runInTransaction((tx) => {
    try { order = tx.findRecordById("olimp_note_orders", id); } catch (_) { galat = "Pesanan tidak ditemukan."; return; }
    if (order.getString("status") === "ditolak") { galat = "Pesanan ini sudah ditolak."; return; }
    const lama = json(order, "items", []);
    const items = [];
    ids.filter((x, i, a) => a.indexOf(x) === i).slice(0, 200).forEach((x) => {
      try {
        const n = tx.findRecordById("olimp_notes", x);
        if (n.getString("lomba") === order.getString("lomba")) items.push({ id: n.id, judul: n.getString("title") });
      } catch (_) { /* sudah dihapus */ }
    });
    if (!items.length) { galat = "Pilih minimal satu catatan."; return; }
    if (items.length !== order.getInt("jumlah")) {
      let harga = [];
      try { harga = daftarHarga(tx.findRecordById("olimp_note_lomba", order.getString("lomba"))); } catch (_) { /* tidak ada */ }
      const h = hitungHarga(harga, items.length);
      if (!h) { galat = "Tidak ada paket harga yang pas untuk " + items.length + " catatan."; return; }
      if (!order.getFloat("totalAwal")) order.set("totalAwal", order.getFloat("total"));
      order.set("total", h.total);
      order.set("rincianHarga", h.paket.join(" + "));
      order.set("jumlah", items.length);
    }
    order.set("items", items);
    if (order.getString("status") === "diterima") {
      galat = bukaAkses(tx, order);
      if (galat) return;
      const lain = {};
      tx.findRecordsByFilter("olimp_note_orders", "user = {:u} && status = 'diterima' && id != {:id}", "", 0, 0, { u: order.getString("user"), id: order.id })
        .forEach((o) => json(o, "items", []).forEach((i) => { lain[i.id] = true; }));
      lama.filter((i) => !lain[i.id] && !items.some((x) => x.id === i.id)).forEach((i) => {
        tx.findRecordsByFilter("olimp_note_access", "user = {:u} && note = {:n}", "", 0, 0, { u: order.getString("user"), n: i.id })
          .forEach((a) => tx.delete(a));
      });
    }
    tx.save(order);
  });
  if (!galat) perbaruiTelegram(app, order);
  return galat;
}

// Tekanan tombol di Telegram. Pemanggil sudah memastikan permintaannya dari
// Telegram; di sini diperiksa bahwa tombolnya ditekan di grup admin catatan.
function tombolTelegram(app, cq) {
  const IN = require(`${__hooks}/rental-integrasi.js`);
  const s = sambungan(app);
  const pesan = cq.message || {};
  const chat = String((pesan.chat || {}).id || "");
  const jawab = (teks, tegas) => IN.telegram(s, "answerCallbackQuery", { callback_query_id: cq.id, text: String(teks).slice(0, 190), show_alert: !!tegas });
  if (!IN.chatDiizinkan(s, chat)) return jawab("Grup ini tidak terdaftar sebagai admin catatan.", true);

  const [, aksi, id, pilihan] = String(cq.data || "").split(":");
  let order;
  try { order = app.findRecordById("olimp_note_orders", String(id)); } catch (_) { return jawab("Pesanannya sudah tidak ada.", true); }
  if (order.getString("status") !== "menunggu") {
    perbaruiTelegram(app, order);
    return jawab("Pesanan ini sudah " + order.getString("status") + " oleh " + (order.getString("diprosesOleh") || "admin") + ".", true);
  }
  const tombol = (isi) => IN.telegram(s, "editMessageReplyMarkup", { chat_id: chat, message_id: pesan.message_id, reply_markup: { inline_keyboard: isi } });
  if (aksi === "tolak") {
    tombol(ALASAN_TOLAK.map((a, i) => [{ text: "❌ " + a, callback_data: "ctt:alasan:" + order.id + ":" + i }])
      .concat([[{ text: "Tidak jadi", callback_data: "ctt:urung:" + order.id }]]));
    return jawab("Pilih alasannya. Pembeli akan melihatnya.");
  }
  if (aksi === "urung") {
    tombol(tombolPesanan(order));
    return jawab("Tidak jadi ditolak.");
  }
  const alasan = aksi === "alasan" ? ALASAN_TOLAK[Number(pilihan)] : "";
  if (aksi !== "terima" && !alasan) return jawab("Tombol ini tidak dikenal.");
  const orang = cq.from || {};
  const oleh = (((orang.first_name || "") + " " + (orang.last_name || "")).trim() || "admin") + " (Telegram)";
  const galat = prosesPesanan(app, order.id, aksi === "terima" ? "diterima" : "ditolak", alasan, oleh);
  if (galat) return jawab(galat, true);
  return jawab(nomor(order) + (aksi === "terima" ? " diterima. Pembeli sudah bisa mengunduh." : " ditolak."));
}

// Dipanggil cron tiap menit. Pesanan tidak menunggu Google/Telegram: yang gagal
// dicoba lagi sampai umurnya 3 hari.
function kirimPemberitahuan(app) {
  const IN = require(`${__hooks}/rental-integrasi.js`);
  const s = sambungan(app);
  const ada = siap(IN, s);
  if (!ada.telegram && !ada.drive) return;

  // Satu putaran bisa lebih lama dari semenit; jangan sampai dobel mengirim.
  const kunci = "olimpCatatanKirim";
  if (Date.now() - Number(app.store().get(kunci) || 0) < 10 * 60000) return;
  app.store().set(kunci, Date.now());
  try {
    app.findRecordsByFilter(
      "olimp_note_orders", "created >= {:t} && (telegramTerkirim = false || driveUrl = '')", "created", 20, 0,
      { t: new Date(Date.now() - 3 * 86400000).toISOString().replace("T", " ") },
    ).forEach((order) => {
      const menit = Math.floor((Date.now() - Date.parse(order.getString("created").replace(" ", "T"))) / 60000);
      if (menit > 10 && menit % 15) return; // sudah lama gagal: cukup tiap 15 menit
      const galat = [];
      const ubah = {};

      if (ada.drive && !order.getString("driveUrl")) {
        const naik = unggahBukti(app, IN, s, order);
        if (naik.ok) { ubah.driveUrl = naik.url; order.set("driveUrl", naik.url); } else galat.push("Drive: " + naik.error);
      }
      // Tunggu link Drive sebentar; kalau tetap gagal, pesannya tetap dikirim.
      const tunggu = ada.drive && !order.getString("driveUrl") && menit < 3;
      if (ada.telegram && !order.getBool("telegramTerkirim") && !tunggu) {
        // Dibaca ulang: bisa saja sudah diproses di dashboard selagi mengunggah ke Drive.
        const kini = app.findRecordById("olimp_note_orders", order.id);
        kini.set("driveUrl", order.getString("driveUrl"));
        order = kini;
        const menunggu = order.getString("status") === "menunggu";
        const hook = menunggu ? pasangWebhook(app, IN, s) : { ok: true };
        if (!hook.ok) galat.push("Tombol Telegram: " + hook.error);
        const isi = {
          text: pesanTelegram(app, IN, order), parse_mode: "HTML", disable_web_page_preview: true,
          reply_markup: { inline_keyboard: menunggu && hook.ok ? tombolPesanan(order) : [] },
        };
        const hasil = IN.daftarId(s, "telegramAllowedChatIds")
          .map((c) => Object.assign({ chat: c }, IN.telegram(s, "sendMessage", Object.assign({ chat_id: c }, isi))));
        const gagal = hasil.filter((r) => !r.ok);
        ubah.telegramPesan = hasil.filter((r) => r.ok).map((r) => ({ chat: r.chat, id: r.hasil.message_id }));
        // Satu chat berhasil = terkirim, supaya chat itu tidak menerima ulang.
        if (gagal.length < IN.daftarId(s, "telegramAllowedChatIds").length) ubah.telegramTerkirim = true;
        if (gagal.length) galat.push("Telegram: " + gagal[0].error);
      }

      // Dibaca ulang: admin bisa saja memproses pesanan ini selama pengiriman.
      let akhir;
      app.runInTransaction((tx) => {
        const kini = tx.findRecordById("olimp_note_orders", order.id);
        Object.keys(ubah).forEach((k) => kini.set(k, ubah[k]));
        kini.set("galatSambungan", galat.join(" · ").slice(0, 1000));
        tx.save(kini);
        akhir = kini;
      });
      // Diproses tepat saat pesannya sedang dikirim: hapus tombolnya.
      if (ubah.telegramPesan && akhir.getString("status") !== order.getString("status")) perbaruiTelegram(app, akhir);
    });
  } finally {
    app.store().remove(kunci);
  }
}

module.exports = {
  superAdmin, adminPcv, pembeli, daftarAkses, cocok, bolehUnduh, json, setelan, daftarHarga, terbuka, cariLomba, hitungHarga, isiKelompok,
  nomor, untukPembeli, identitas, capPdf, sambungan, siap, kirimPemberitahuan, TEMPLATE_WA,
  prosesPesanan, ubahPesanan, tombolTelegram, pasangWebhook,
};
