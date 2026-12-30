/// <reference path="../pb_data/types.d.ts" />

// CATATAN WEB OLIMP - pemesanan mandiri dan PDF bertanda air
//
//   olimp_notes.pdf       -> PDF asli. Terlindung: pembeli hanya menerima salinan
//                            yang sudah dicap lewat /api/olimp/catatan-unduh.
//   olimp_note_settings   -> satu baris: harga bertingkat, rekening, WA, Telegram,
//                            Drive. Memuat token bot, jadi hanya super admin.
//   olimp_note_orders     -> pesanan. Dibuat dan diproses lewat hook saja.
//
// `olimp_note_pages` (gambar per halaman untuk pembaca web) tidak dipakai lagi.
// Dihapus hanya kalau kosong, supaya isi yang terlanjur diunggah tidak hilang.

migrate(
  (app) => {
    const SUPER_ADMIN =
      "@request.auth.collectionName = 'users' && @request.auth.role = 'super_admin'";
    const has = (name) => {
      try { app.findCollectionByNameOrId(name); return true; } catch (_) { return false; }
    };
    const tanggal = [
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ];

    const notes = app.findCollectionByNameOrId("olimp_notes");
    if (!notes.fields.getByName("pdf")) {
      notes.fields.add(new FileField({
        name: "pdf", protected: true, maxSelect: 1, maxSize: 52428800, mimeTypes: ["application/pdf"],
      }));
      app.save(notes);
    }

    if (!has("olimp_note_settings")) {
      const c = new Collection({
        type: "base",
        name: "olimp_note_settings",
        listRule: SUPER_ADMIN,
        viewRule: SUPER_ADMIN,
        createRule: null,
        updateRule: SUPER_ADMIN,
        deleteRule: null,
        fields: [
          { name: "buka", type: "bool" },
          // [{min: 1, total: 25000}, {min: 3, total: 60000}, ...]
          { name: "harga", type: "json", maxSize: 20000 },
          { name: "bank", type: "text", max: 60 },
          { name: "nomorRekening", type: "text", max: 60 },
          { name: "atasNama", type: "text", max: 120 },
          { name: "waAdmin", type: "text", max: 40 },
          { name: "templateWa", type: "text", max: 2000 },
          { name: "telegramBotToken", type: "text", max: 200 },
          { name: "telegramChatIds", type: "text", max: 500 },
          { name: "driveFolderId", type: "text", max: 200 },
          ...tanggal,
        ],
      });
      app.save(c);
      const awal = new Record(c);
      awal.set("buka", false);
      awal.set("harga", []);
      awal.set("waAdmin", "6282342831513");
      app.save(awal);
    }

    // Akun yang dibuat saat memesan catatan: bukan pendaftar bank soal, jadi
    // tidak boleh muncul di antrean "menunggu ACC" (sama seperti "lomba").
    const akun = app.findCollectionByNameOrId("olimp_users");
    const status = akun.fields.getByName("status");
    const nilai = JSON.parse(JSON.stringify(status.values));
    if (nilai.indexOf("catatan") === -1) {
      status.values = nilai.concat(["catatan"]);
      app.save(akun);
    }

    if (!has("olimp_note_orders")) {
      const olimpUsers = app.findCollectionByNameOrId("olimp_users");
      app.save(new Collection({
        type: "base",
        name: "olimp_note_orders",
        listRule: SUPER_ADMIN,
        viewRule: SUPER_ADMIN,
        createRule: null,
        updateRule: null,
        deleteRule: SUPER_ADMIN,
        fields: [
          { name: "urutan", type: "number", required: true, onlyInt: true },
          { name: "user", type: "relation", maxSelect: 1, collectionId: olimpUsers.id, cascadeDelete: false },
          { name: "nama", type: "text", required: true, max: 120 },
          { name: "email", type: "text", required: true, max: 200 },
          { name: "wa", type: "text", max: 40 },
          { name: "kampus", type: "text", max: 160 },
          { name: "bidang", type: "text", max: 160 },
          // [{id, judul}] - salinan saat memesan.
          { name: "items", type: "json", maxSize: 50000 },
          { name: "jumlah", type: "number", onlyInt: true },
          { name: "total", type: "number" },
          {
            name: "bukti", type: "file", required: true, protected: true, maxSelect: 1, maxSize: 8388608,
            mimeTypes: ["image/jpeg", "image/png", "image/webp", "application/pdf"],
          },
          { name: "status", type: "select", required: true, maxSelect: 1, values: ["menunggu", "diterima", "ditolak"] },
          { name: "alasan", type: "text", max: 500 },
          { name: "diprosesOleh", type: "text", max: 120 },
          { name: "driveUrl", type: "text", max: 600 },
          { name: "telegramTerkirim", type: "bool" },
          { name: "galatSambungan", type: "text", max: 1000 },
          ...tanggal,
        ],
        indexes: [
          "CREATE UNIQUE INDEX `idx_olimp_note_orders_urutan` ON `olimp_note_orders` (`urutan`)",
          "CREATE INDEX `idx_olimp_note_orders_user` ON `olimp_note_orders` (`user`)",
        ],
      }));
    }

    if (has("olimp_note_pages") && !app.findRecordsByFilter("olimp_note_pages", "id != ''", "", 1, 0).length) {
      app.delete(app.findCollectionByNameOrId("olimp_note_pages"));
    }
  },
  (app) => {
    ["olimp_note_orders", "olimp_note_settings"].forEach((name) => {
      try { app.delete(app.findCollectionByNameOrId(name)); } catch (_) { /* sudah tidak ada */ }
    });
    try {
      const notes = app.findCollectionByNameOrId("olimp_notes");
      notes.fields.removeByName("pdf");
      app.save(notes);
    } catch (_) { /* sudah tidak ada */ }
  },
);
