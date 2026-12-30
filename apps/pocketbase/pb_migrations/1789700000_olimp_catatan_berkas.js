/// <reference path="../pb_data/types.d.ts" />

// CATATAN OLIMPIADE - PDF diunggah dulu, dikelompokkan belakangan.
//
//   olimp_note_files  -> satu baris per PDF: judul, lomba, dan kelompoknya.
//                        `note` kosong = belum dikelompokkan.
//   olimp_notes       -> kelompok yang dijual, isinya berapa pun PDF. Bidang
//                        tidak wajib lagi.
//
// PDF lama (`olimp_notes.pdf` dan `.jawaban`) disalin ke sini. Kolom lamanya
// sengaja dibiarkan supaya deploy/rollback.sh tetap punya datanya.

migrate(
  (app) => {
    const SUPER_ADMIN =
      "@request.auth.collectionName = 'users' && @request.auth.role = 'super_admin'";
    const notes = app.findCollectionByNameOrId("olimp_notes");
    notes.fields.getByName("subject").required = false;
    app.save(notes);

    app.save(new Collection({
      type: "base",
      name: "olimp_note_files",
      listRule: SUPER_ADMIN,
      viewRule: SUPER_ADMIN,
      createRule: SUPER_ADMIN,
      updateRule: SUPER_ADMIN,
      deleteRule: SUPER_ADMIN,
      fields: [
        { name: "lomba", type: "relation", required: true, maxSelect: 1, collectionId: app.findCollectionByNameOrId("olimp_note_lomba").id, cascadeDelete: false },
        { name: "note", type: "relation", maxSelect: 1, collectionId: notes.id, cascadeDelete: false },
        { name: "judul", type: "text", required: true, max: 200 },
        { name: "pdf", type: "file", required: true, protected: true, maxSelect: 1, maxSize: 52428800, mimeTypes: ["application/pdf"] },
        { name: "pageCount", type: "number" },
        // Halaman pertama. Boleh dilihat siapa saja - ini etalasenya.
        { name: "cover", type: "file", maxSelect: 1, maxSize: 2097152, mimeTypes: ["image/jpeg", "image/png", "image/webp"], thumbs: ["480x0"] },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: ["CREATE INDEX `idx_olimp_note_files_note` ON `olimp_note_files` (`note`)"],
    }));
    const berkas = app.findCollectionByNameOrId("olimp_note_files");

    const fsys = app.newFilesystem();
    try {
      app.findRecordsByFilter("olimp_notes", "id != ''", "", 0, 0).forEach((n) => {
        const judul = n.getString("title");
        [["pdf", judul, "pageCount"], ["jawaban", judul + " - Jawaban", "jawabanPageCount"]].forEach(([kolom, nama, halaman]) => {
          if (!n.getString(kolom)) return;
          // Satu berkas yang hilang tidak boleh menggagalkan pemasangan.
          try {
            const r = new Record(berkas);
            r.set("lomba", n.getString("lomba"));
            r.set("note", n.id);
            r.set("judul", nama.slice(0, 200));
            r.set("pageCount", n.getInt(halaman));
            r.set("pdf", fsys.getReuploadableFile(n.baseFilesPath() + "/" + n.getString(kolom), true));
            if (kolom === "pdf" && n.getString("cover")) {
              r.set("cover", fsys.getReuploadableFile(n.baseFilesPath() + "/" + n.getString("cover"), true));
            }
            app.save(r);
          } catch (err) {
            console.log("catatan: PDF", nama, "tidak tersalin, unggah ulang lewat dashboard.", err);
          }
        });
      });
    } finally {
      fsys.close();
    }
  },
  (app) => {
    // `subject` dibiarkan tidak wajib: kelompok baru memang tidak punya bidang.
    app.delete(app.findCollectionByNameOrId("olimp_note_files"));
  },
);
