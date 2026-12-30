/// <reference path="../pb_data/types.d.ts" />

// CATATAN OLIMPIADE - dipisah per lomba (mis. Lomba Aorta), seperti Event & Lomba.
//
//   olimp_note_lomba          -> satu etalase: nama, alamat, buka/tutup, paket harga
//   olimp_notes.lomba         -> catatan milik lomba mana
//   olimp_note_orders.lomba   -> satu pesanan hanya untuk satu lomba
//   olimp_note_access.lomba   -> akses "semua catatan lomba ini"
//
// Rekening, WhatsApp, Telegram, dan Drive tetap satu untuk semua lomba
// (`olimp_note_settings`). `harga` dan `buka` pindah dari sana ke tiap lomba;
// catatan yang sudah terlanjur ada dikumpulkan ke satu lomba awal.

migrate(
  (app) => {
    const SUPER_ADMIN =
      "@request.auth.collectionName = 'users' && @request.auth.role = 'super_admin'";
    const semua = (nama) => app.findRecordsByFilter(nama, "id != ''", "", 0, 0);

    app.save(new Collection({
      type: "base",
      name: "olimp_note_lomba",
      listRule: SUPER_ADMIN,
      viewRule: SUPER_ADMIN,
      createRule: SUPER_ADMIN,
      updateRule: SUPER_ADMIN,
      deleteRule: SUPER_ADMIN,
      fields: [
        { name: "nama", type: "text", required: true, max: 120 },
        { name: "slug", type: "text", required: true, max: 80, pattern: "^[a-z0-9]+(-[a-z0-9]+)*$" },
        { name: "deskripsi", type: "text", max: 1000 },
        // DRAF = tidak tampil. TUTUP = tampil, tidak bisa dibeli. Yang sudah
        // dibeli tetap bisa diunduh di status mana pun.
        { name: "status", type: "select", required: true, maxSelect: 1, values: ["DRAF", "BUKA", "TUTUP"] },
        // [{min: 1, total: 25000}, {min: 3, total: 60000}, ...]
        { name: "harga", type: "json", maxSize: 20000 },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: ["CREATE UNIQUE INDEX `idx_olimp_note_lomba_slug` ON `olimp_note_lomba` (`slug`)"],
    }));
    const lomba = app.findCollectionByNameOrId("olimp_note_lomba");

    const tambah = (nama, cascadeDelete) => {
      const c = app.findCollectionByNameOrId(nama);
      c.fields.add(new RelationField({ name: "lomba", maxSelect: 1, collectionId: lomba.id, cascadeDelete: cascadeDelete }));
      app.save(c);
    };
    tambah("olimp_notes", false);
    tambah("olimp_note_orders", false);
    tambah("olimp_note_access", true);

    const setelan = semua("olimp_note_settings")[0];
    let harga = [];
    try { harga = JSON.parse(setelan.getString("harga")) || []; } catch (_) { /* belum diisi */ }
    const notes = semua("olimp_notes");
    const orders = semua("olimp_note_orders");
    const paketBidang = semua("olimp_note_access").filter((a) => !a.getString("note"));
    if (harga.length || notes.length || orders.length || paketBidang.length) {
      const awal = new Record(lomba);
      awal.set("nama", "Catatan Olimpiade");
      awal.set("slug", "catatan-olimpiade");
      awal.set("status", setelan && setelan.getBool("buka") ? "BUKA" : "TUTUP");
      awal.set("harga", harga);
      app.save(awal);
      // Tanpa validasi: satu data lama yang janggal tidak boleh menggagalkan pemasangan.
      notes.concat(orders, paketBidang).forEach((r) => { r.set("lomba", awal.id); app.saveNoValidate(r); });
    }

    // Wajib, supaya lomba yang masih punya catatan atau pesanan tidak bisa dihapus.
    ["olimp_notes", "olimp_note_orders"].forEach((nama) => {
      const c = app.findCollectionByNameOrId(nama);
      c.fields.getByName("lomba").required = true;
      app.save(c);
    });

    const s = app.findCollectionByNameOrId("olimp_note_settings");
    s.fields.removeByName("buka");
    s.fields.removeByName("harga");
    app.save(s);
  },
  (app) => {
    const s = app.findCollectionByNameOrId("olimp_note_settings");
    s.fields.add(new BoolField({ name: "buka" }));
    s.fields.add(new JSONField({ name: "harga", maxSize: 20000 }));
    app.save(s);
    ["olimp_notes", "olimp_note_orders", "olimp_note_access"].forEach((nama) => {
      const c = app.findCollectionByNameOrId(nama);
      c.fields.removeByName("lomba");
      app.save(c);
    });
    app.delete(app.findCollectionByNameOrId("olimp_note_lomba"));
  },
);
