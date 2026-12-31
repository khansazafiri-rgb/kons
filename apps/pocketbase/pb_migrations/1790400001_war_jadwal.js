/// <reference path="../pb_data/types.d.ts" />

// War tentor tahap 2: kelompok belajar per periode dan rencana jadwalnya. Sesi yang
// diterbitkan disimpan di kpg_sesi (menu Kelas), baris di sini hanya menunjuk kodenya.
//
// HANYA menambah collection baru, aturan akses null seperti kpg_* lainnya.
migrate(
  (app) => {
    const teks = (name, max) => ({ name, type: "text", max: max || 200 });
    const buat = (name, fields, indexes) => {
      try { app.findCollectionByNameOrId(name); return; } catch (_) { /* belum ada */ }
      app.save(new Collection({
        type: "base", name,
        listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
        fields: fields.concat([
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ]),
        indexes,
      }));
    };

    buat("kpg_war_kelompok", [
      teks("war", 40), teks("nama"),
      { name: "mode", type: "select", maxSelect: 1, values: ["online", "offline"] },
      { name: "loc", type: "select", maxSelect: 1, values: ["online", "w1", "w2", "siswa"] },
      teks("ruangan", 100), teks("alamat", 500), teks("km", 10), teks("oleh"),
    ], ["CREATE INDEX idx_kpg_war_kelompok_war ON kpg_war_kelompok (war)"]);

    buat("kpg_war_jadwal", [
      teks("war", 40), teks("kelompok", 40), teks("bab", 40),
      teks("tanggal", 10), teks("jamMulai", 5), teks("jamSelesai", 5), teks("tentor"),
      teks("sesi", 40), // kode kpg_sesi bila sudah diterbitkan
      { name: "ubah", type: "bool" }, // ada perubahan yang belum diterbitkan
    ], ["CREATE INDEX idx_kpg_war_jadwal ON kpg_war_jadwal (war, kelompok)"]);
  },
  (app) => {
    ["kpg_war_jadwal", "kpg_war_kelompok"].forEach((n) => {
      try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) { /* sudah tidak ada */ }
    });
  },
);
