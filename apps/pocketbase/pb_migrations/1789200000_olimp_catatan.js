/// <reference path="../pb_data/types.d.ts" />

// CATATAN WEB OLIMP - dijual satuan atau per bidang, dibaca di web
//
//   olimp_notes        -> katalog: judul, bidang, harga, sampul, status terbit
//   olimp_note_pages   -> satu baris per halaman (gambar). PDF aslinya TIDAK
//                         disimpan di server: browser admin yang memecahnya.
//   olimp_note_access  -> siapa boleh membaca apa. Satu baris berisi `note`
//                         (beli satuan) ATAU `subject` (paket satu bidang).
//
// Hak baca catatan sengaja dipisah dari langganan soal (`olimp_users.status`,
// `packageIds`), supaya membeli catatan tidak ikut membuka bank soal.
//
// Pembeli tidak pernah membaca collection halaman secara langsung: semuanya
// lewat pb_hooks/olimp-catatan.pb.js.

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
    const hanyaAdmin = {
      listRule: SUPER_ADMIN,
      viewRule: SUPER_ADMIN,
      createRule: SUPER_ADMIN,
      updateRule: SUPER_ADMIN,
      deleteRule: SUPER_ADMIN,
    };
    const gambar = ["image/jpeg", "image/png", "image/webp"];

    const subjects = app.findCollectionByNameOrId("olimp_subjects");
    if (!subjects.fields.getByName("notesBundlePrice")) {
      subjects.fields.add(new TextField({ name: "notesBundlePrice", max: 60 }));
      app.save(subjects);
    }

    if (!has("olimp_notes")) {
      app.save(new Collection({
        type: "base",
        name: "olimp_notes",
        ...hanyaAdmin,
        fields: [
          { name: "subject", type: "relation", required: true, maxSelect: 1, collectionId: subjects.id, cascadeDelete: false },
          { name: "title", type: "text", required: true, max: 200 },
          { name: "description", type: "text", max: 1000 },
          { name: "priceLabel", type: "text", max: 60 },
          // Sampul boleh dilihat siapa saja - ini etalasenya.
          { name: "cover", type: "file", maxSelect: 1, maxSize: 2097152, mimeTypes: gambar, thumbs: ["480x0"] },
          { name: "status", type: "select", required: true, maxSelect: 1, values: ["DRAFT", "PUBLISHED"] },
          { name: "pageCount", type: "number" },
          ...tanggal,
        ],
      }));
    }
    const notes = app.findCollectionByNameOrId("olimp_notes");

    if (!has("olimp_note_pages")) {
      app.save(new Collection({
        type: "base",
        name: "olimp_note_pages",
        ...hanyaAdmin,
        fields: [
          { name: "note", type: "relation", required: true, maxSelect: 1, collectionId: notes.id, cascadeDelete: true },
          { name: "page", type: "number", required: true },
          { name: "image", type: "file", required: true, protected: true, maxSelect: 1, maxSize: 5242880, mimeTypes: gambar },
          ...tanggal,
        ],
        indexes: ["CREATE INDEX `idx_olimp_note_pages_note` ON `olimp_note_pages` (`note`, `page`)"],
      }));
    }

    if (!has("olimp_note_access")) {
      const olimpUsers = app.findCollectionByNameOrId("olimp_users");
      const MILIK = "(@request.auth.collectionName = 'olimp_users' && user = @request.auth.id) || (" + SUPER_ADMIN + ")";
      app.save(new Collection({
        type: "base",
        name: "olimp_note_access",
        ...hanyaAdmin,
        listRule: MILIK,
        viewRule: MILIK,
        fields: [
          { name: "user", type: "relation", required: true, maxSelect: 1, collectionId: olimpUsers.id, cascadeDelete: true },
          { name: "note", type: "relation", maxSelect: 1, collectionId: notes.id, cascadeDelete: true },
          { name: "subject", type: "relation", maxSelect: 1, collectionId: subjects.id, cascadeDelete: true },
          ...tanggal,
        ],
        indexes: ["CREATE INDEX `idx_olimp_note_access_user` ON `olimp_note_access` (`user`)"],
      }));
    }
  },
  (app) => {
    ["olimp_note_access", "olimp_note_pages", "olimp_notes"].forEach((name) => {
      try { app.delete(app.findCollectionByNameOrId(name)); } catch (_) { /* sudah tidak ada */ }
    });
    try {
      const subjects = app.findCollectionByNameOrId("olimp_subjects");
      subjects.fields.removeByName("notesBundlePrice");
      app.save(subjects);
    } catch (_) { /* sudah tidak ada */ }
  },
);
