/// <reference path="../pb_data/types.d.ts" />

// Menu "Kelas" di portal pengajar: sesi kelas by request, data tambahan tiap
// kelompok (link grup WA), dan catatan reminder.
//
// HANYA menambah collection baru. Aturan akses null seperti kpg_* lainnya: satu-
// satunya pintu adalah /api/pcv/kpg/kelas/* (pb_hooks/kelas.pb.js).
migrate(
  (app) => {
    const teks = (name, max) => ({ name, type: "text", max: max || 500 });
    const angka = (name) => ({ name, type: "number" });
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

    // kelas: "co-…" (Check Out), "sh-…" (sheet jadwal), "mn-…" (ditambah manajer), "kl-…" (kalender reguler)
    buat("kpg_kelas", [
      teks("kelas", 200), teks("nama", 200), teks("grupWa", 300), teks("catatan", 1000),
      { name: "manual", type: "json", maxSize: 100000 }, teks("oleh", 200),
    ], ["CREATE UNIQUE INDEX idx_kpg_kelas_kelas ON kpg_kelas (kelas)"]);

    buat("kpg_sesi", [
      teks("kode", 40), teks("kunciKirim", 64), teks("kelas", 200), teks("kelasNama", 200), teks("paket", 200), teks("materi", 500),
      angka("mulai"), angka("selesai"),
      { name: "loc", type: "select", maxSelect: 1, values: ["online", "w1", "w2", "siswa"] },
      teks("ruangan", 100), teks("alamat", 500), teks("km", 10), teks("tentor", 200), teks("tentorNama", 200),
      { name: "status", type: "select", maxSelect: 1, values: ["aktif", "batal"] },
      teks("eventId", 200), teks("kalenderId", 300), angka("terkirim"), teks("galat", 500), teks("oleh", 200),
    ], [
      "CREATE UNIQUE INDEX idx_kpg_sesi_kode ON kpg_sesi (kode)",
      "CREATE UNIQUE INDEX idx_kpg_sesi_kunciKirim ON kpg_sesi (kunciKirim) WHERE kunciKirim != ''",
      "CREATE INDEX idx_kpg_sesi_kelas ON kpg_sesi (kelas)",
      "CREATE INDEX idx_kpg_sesi_mulai ON kpg_sesi (mulai)",
    ]);

    buat("kpg_ingat", [teks("kunci", 400), teks("oleh", 200)],
      ["CREATE UNIQUE INDEX idx_kpg_ingat_kunci ON kpg_ingat (kunci)"]);
  },
  (app) => {
    ["kpg_ingat", "kpg_sesi", "kpg_kelas"].forEach((n) => {
      try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) { /* sudah tidak ada */ }
    });
  },
);
