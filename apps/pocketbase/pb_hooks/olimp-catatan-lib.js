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

function pesanTelegram(app, IN, order) {
  const e = IN.esc;
  const dashboard = appUrl(app) + "/olimp/admin?tab=Catatan&pesanan=" + order.id;
  const drive = order.getString("driveUrl");
  return [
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
      "Bukti transfer: " + (drive ? '<a href="' + e(drive) + '">buka di Google Drive</a>' : "lihat di dashboard"),
      '<a href="' + e(dashboard) + '">Periksa dan konfirmasi di dashboard</a>',
    ],
  ).join("\n");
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
        const isi = pesanTelegram(app, IN, order);
        const gagal = IN.daftarId(s, "telegramAllowedChatIds")
          .map((c) => IN.telegram(s, "sendMessage", { chat_id: c, text: isi, parse_mode: "HTML", disable_web_page_preview: true }))
          .filter((r) => !r.ok);
        // Satu chat berhasil = terkirim, supaya chat itu tidak menerima ulang.
        if (gagal.length < IN.daftarId(s, "telegramAllowedChatIds").length) ubah.telegramTerkirim = true;
        if (gagal.length) galat.push("Telegram: " + gagal[0].error);
      }

      // Dibaca ulang: admin bisa saja memproses pesanan ini selama pengiriman.
      app.runInTransaction((tx) => {
        const kini = tx.findRecordById("olimp_note_orders", order.id);
        Object.keys(ubah).forEach((k) => kini.set(k, ubah[k]));
        kini.set("galatSambungan", galat.join(" · ").slice(0, 1000));
        tx.save(kini);
      });
    });
  } finally {
    app.store().remove(kunci);
  }
}

module.exports = {
  superAdmin, adminPcv, pembeli, daftarAkses, cocok, bolehUnduh, json, setelan, daftarHarga, terbuka, cariLomba, hitungHarga, isiKelompok,
  nomor, untukPembeli, identitas, capPdf, sambungan, siap, kirimPemberitahuan, TEMPLATE_WA,
};
