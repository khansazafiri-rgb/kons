/// <reference path="../pb_data/types.d.ts" />

// War tentor: periode per semester (daftar mata kuliah & bab) dan pilihan tentor per bab.
//
// HANYA menambah collection baru. Aturan akses null seperti kpg_* lainnya: satu-
// satunya pintu adalah /api/pcv/kpg/war/* (pb_hooks/war.pb.js).
migrate(
  (app) => {
    const teks = (name, max) => ({ name, type: "text", max: max || 200 });
    const centang = (name) => ({ name, type: "bool" });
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

    buat("kpg_war", [
      teks("nama"),
      { name: "status", type: "select", maxSelect: 1, values: ["draft", "buka", "tutup", "umum"] },
      { name: "batas", type: "number" }, // ms; 0 = tanpa batas waktu
      { name: "matkul", type: "json", maxSize: 500000 }, // [{id, nama, bab: [{id, judul}]}]
      teks("oleh"),
    ]);

    // satu baris per tentor per bab: yang didaftari dan yang terpilih
    buat("kpg_war_pilih", [
      teks("war", 40), teks("bab", 40), teks("tentor"),
      centang("online"), centang("offline"), centang("menangOnline"), centang("menangOffline"),
    ], [
      "CREATE UNIQUE INDEX idx_kpg_war_pilih ON kpg_war_pilih (war, bab, tentor)",
    ]);
  },
  (app) => {
    ["kpg_war_pilih", "kpg_war"].forEach((n) => {
      try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) { /* sudah tidak ada */ }
    });
  },
);
