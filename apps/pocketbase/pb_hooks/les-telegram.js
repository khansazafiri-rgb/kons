// Notifikasi pesanan les/kunci ke Telegram, lengkap dengan tombol Terima/Tolak.
//
// Botnya sama dengan Web Olimp/Peminjaman; grupnya diatur sendiri di Dashboard
// Admin > Pendaftaran Les (les_config.data.telegramChatIds), supaya data siswa
// tidak masuk ke grup yang salah. Kosong = notifikasi mati.

const lib = require(`${__hooks}/les-lib.js`);

function sambungan(app) {
  const olimp = require(`${__hooks}/olimp-catatan-lib.js`).sambungan(app);
  const chat = String(lib.config(app).telegramChatIds || "");
  return {
    getString: (k) => (k === "telegramAllowedChatIds" ? chat : olimp.getString(k)),
    getBool: (k) => (k === "telegramEnabled" ? !!chat.trim() : olimp.getBool(k)),
  };
}

const alamat = (app) => String(app.settings().meta.appURL || "https://pcvclassroom.com").replace(/\/+$/, "");
const rupiah = (n) => "Rp" + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

function pesan(app, IN, order) {
  const e = IN.esc;
  const d = lib.json(order, "data", {});
  const kunci = order.getString("program") === "kunci";
  const baris = [
    kunci ? "<b>Pembelian kunci</b>" : "<b>Pendaftaran les " + e(order.getString("program")) + "</b>",
    "Nomor: <code>PCV-" + order.id.slice(0, 6).toUpperCase() + "</code>",
    "Nama: " + e(order.getString("nama")),
    "Login ID: " + e(order.getString("loginId")),
    "WhatsApp: " + e(order.getString("wa") || "-"),
    "",
  ];
  (d.paket || []).forEach((r) => baris.push("• Paket " + e(r.nama)));
  (d.items || []).forEach((i) => baris.push("• " + e(i.mapel) + " — " + e(kunci ? "kunci" : lib.NAMA_JENIS[i.jenis] || i.jenis) + " × " + Number(i.jumlah)));
  baris.push(
    "",
    "Total: <b>" + rupiah(order.getFloat("total")) + "</b>",
    "Transfer dari: " + e(d.bankAsal || "-") + " a.n. " + e(d.pemilik || "-"),
    '<a href="' + e(alamat(app) + "/admin?tab=Pendaftaran+Les") + '">Lihat bukti transfer di dashboard</a>',
  );
  const status = order.getString("status");
  if (status !== "menunggu") {
    baris.push("", (status === "diterima" ? "✅ <b>DITERIMA</b>" : "❌ <b>DITOLAK</b>") + " oleh " + e(order.getString("diprosesOleh") || "admin"));
  }
  return baris.join("\n");
}

const tombolAwal = (id) => [[
  { text: "✅ Terima", callback_data: "les:terima:" + id },
  { text: "❌ Tolak", callback_data: "les:tolak:" + id },
]];

// Tombol hanya dipasang kalau Telegram tahu ke mana mengirim tekanannya.
function pasang(app, IN, s) {
  return require(`${__hooks}/olimp-catatan-lib.js`).pasangWebhook(app, IN, s);
}

function perbarui(app, id) {
  const IN = require(`${__hooks}/rental-integrasi.js`);
  const s = sambungan(app);
  if (!IN.telegramSiap(s)) return;
  let order;
  try { order = app.findRecordById("les_orders", id); } catch (_) { return; }
  const tujuan = lib.json(order, "telegramPesan", []);
  if (!tujuan.length) return;
  const isi = {
    text: pesan(app, IN, order), parse_mode: "HTML", disable_web_page_preview: true,
    reply_markup: { inline_keyboard: order.getString("status") === "menunggu" ? tombolAwal(order.id) : [] },
  };
  tujuan.forEach((t) => IN.telegram(s, "editMessageText", Object.assign({ chat_id: t.chat, message_id: t.id }, isi)));
}

// Dipanggil cron tiap menit; yang gagal dicoba lagi sampai umurnya 3 hari.
function kirim(app) {
  const IN = require(`${__hooks}/rental-integrasi.js`);
  const s = sambungan(app);
  if (!IN.telegramSiap(s)) return;
  const antre = app.findRecordsByFilter(
    "les_orders", "status = 'menunggu' && telegramTerkirim != true && created >= {:t}", "created", 20, 0,
    { t: new Date(Date.now() - 3 * 86400000).toISOString().replace("T", " ") },
  );
  if (!antre.length) return;
  const hook = pasang(app, IN, s);
  antre.forEach((order) => {
    const isi = {
      text: pesan(app, IN, order), parse_mode: "HTML", disable_web_page_preview: true,
      reply_markup: { inline_keyboard: hook.ok ? tombolAwal(order.id) : [] },
    };
    const terkirim = IN.daftarId(s, "telegramAllowedChatIds")
      .map((c) => Object.assign({ chat: c }, IN.telegram(s, "sendMessage", Object.assign({ chat_id: c }, isi))))
      .filter((r) => r.ok)
      .map((r) => ({ chat: r.chat, id: r.hasil.message_id }));
    if (!terkirim.length) return;
    app.runInTransaction((tx) => {
      const kini = tx.findRecordById("les_orders", order.id);
      kini.set("telegramPesan", terkirim);
      kini.set("telegramTerkirim", true);
      tx.save(kini);
    });
  });
}

// Tekanan tombol. Pemanggil (webhook) sudah memastikan asalnya dari Telegram.
function tombol(app, cq) {
  const IN = require(`${__hooks}/rental-integrasi.js`);
  const s = sambungan(app);
  const m = cq.message || {};
  const chat = String((m.chat || {}).id || "");
  const jawab = (teks, tegas) => IN.telegram(s, "answerCallbackQuery", { callback_query_id: cq.id, text: String(teks).slice(0, 190), show_alert: !!tegas });
  if (!IN.chatDiizinkan(s, chat)) return jawab("Grup ini tidak terdaftar sebagai admin les.", true);

  const [, aksi, id] = String(cq.data || "").split(":");
  let order;
  try { order = app.findRecordById("les_orders", String(id)); } catch (_) { return jawab("Pesanannya sudah tidak ada.", true); }
  if (order.getString("status") !== "menunggu") {
    perbarui(app, order.id);
    return jawab("Pesanan ini sudah " + order.getString("status") + ".", true);
  }
  const ganti = (isi) => IN.telegram(s, "editMessageReplyMarkup", { chat_id: chat, message_id: m.message_id, reply_markup: { inline_keyboard: isi } });
  if (aksi === "tolak") {
    ganti([[{ text: "⚠️ Ya, tolak", callback_data: "les:tolakya:" + order.id }, { text: "Tidak jadi", callback_data: "les:urung:" + order.id }]]);
    return jawab("Tekan sekali lagi untuk menolak.");
  }
  if (aksi === "urung") {
    ganti(tombolAwal(order.id));
    return jawab("Tidak jadi ditolak.");
  }
  if (aksi !== "terima" && aksi !== "tolakya") return jawab("Tombol ini tidak dikenal.");
  const orang = cq.from || {};
  const oleh = (((orang.first_name || "") + " " + (orang.last_name || "")).trim() || "admin") + " (Telegram)";
  const galat = lib.prosesPesanan(app, order.id, aksi === "terima" ? "terima" : "tolak", oleh);
  if (galat) return jawab(galat, true);
  perbarui(app, order.id);
  return jawab(aksi === "terima" ? "Diterima." : "Ditolak.");
}

module.exports = { sambungan, kirim, perbarui, tombol };
