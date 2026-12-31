/// <reference path="../pb_data/types.d.ts" />

// Modul Absensi & Gaji + Dashboard Tentor (pindahan dari Apps Script).
//
// HANYA menambah collection baru. Semua aturan akses null: tidak ada yang bisa
// membacanya lewat API record biasa; satu-satunya pintu adalah rute
// /api/pcv/kpg/* (pb_hooks/kepegawaian.pb.js) yang memeriksa hak tiap orang.
// Modul mati sampai HRD menyalakannya, jadi web yang berjalan tidak berubah.
migrate(
  (app) => {
    const teks = (name, max) => ({ name, type: "text", max: max || 500 });
    const panjang = (name) => ({ name, type: "text", max: 20000 });
    const angka = (name) => ({ name, type: "number" });
    const bool = (name) => ({ name, type: "bool" });
    const data = (name, max) => ({ name, type: "json", maxSize: max || 200000 });
    const tanggal = (name) => ({ name, type: "date" });

    const buat = (name, fields, indexes) => {
      try { app.findCollectionByNameOrId(name); return; } catch (_) { /* belum ada */ }
      app.save(new Collection({
        type: "base", name,
        listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
        fields: fields.concat([
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ]),
        indexes: indexes || [],
      }));
    };
    const unik = (tabel, kolom, syarat) =>
      "CREATE UNIQUE INDEX idx_" + tabel + "_" + kolom.replace(/[^a-zA-Z]+/g, "_") + " ON " + tabel +
      " (" + kolom + ")" + (syarat ? " WHERE " + syarat : "");
    const idx = (tabel, kolom) => "CREATE INDEX idx_" + tabel + "_" + kolom + " ON " + tabel + " (" + kolom + ")";

    buat("kpg_setelan", [teks("kunci", 20), bool("aktif"), data("data", 1000000), data("seq"), data("status")],
      [unik("kpg_setelan", "kunci")]);
    buat("kpg_akses", [teks("user", 30), { name: "peran", type: "select", maxSelect: 1, values: ["HRD", "INPUT", "LIHAT"] }],
      [unik("kpg_akses", "user")]);
    buat("kpg_tentor", [
      teks("kunci", 200), teks("nama", 200), teks("email", 200), data("emailLama"), teks("mengajarSejak", 60),
      teks("semesterKoreksi", 20), bool("aktif"), teks("bank", 100), teks("norek", 60), teks("namaRek", 200),
      teks("kodeLink", 20), teks("user", 30), data("profil"),
    ], [unik("kpg_tentor", "kunci"), unik("kpg_tentor", "kodeLink", "kodeLink != ''"), unik("kpg_tentor", "user", "user != ''")]);

    buat("kpg_absen", [
      teks("kode", 40), teks("kunciKirim", 64), teks("tentor", 200), teks("nama", 200), teks("email", 200),
      teks("klaim", 40), teks("tanggal", 10), teks("status", 20), teks("periode", 100), teks("semester", 60),
      teks("kodeEval", 20), data("isian"), teks("qc", 10), teks("durasiKoreksi", 10), teks("jarakKoreksi", 10),
      teks("tarifManual", 20), teks("catatanHrd", 1000), angka("durasi"), teks("dasar", 200), angka("nominalSistem"),
      angka("nominalFinal"), panjang("peringatan"), bool("nominalTerkunci"), panjang("riwayatEdit"),
      { name: "bukti", type: "file", maxSelect: 5, maxSize: 8388608, protected: true,
        mimeTypes: ["image/jpeg", "image/png", "image/webp", "application/pdf"] },
      panjang("buktiLink"), tanggal("dilaporkan"), teks("diputusOleh", 200),
    ], [unik("kpg_absen", "kode"), unik("kpg_absen", "kunciKirim", "kunciKirim != ''"), idx("kpg_absen", "tentor"),
      idx("kpg_absen", "tanggal"), idx("kpg_absen", "kodeEval")]);

    buat("kpg_evaluasi", [
      teks("kode", 60), teks("kunciKirim", 64), tanggal("waktu"), teks("sesi", 40), teks("tentor", 200), teks("nama", 200),
      teks("dariKelas", 200), teks("topik", 1000), teks("tanggal", 10), teks("siswa", 200), teks("rating", 10),
      teks("valid", 20), teks("catSistem", 300), panjang("catHrd"), teks("perangkat", 80), teks("sumber", 60),
      data("jawaban"),
    ], [unik("kpg_evaluasi", "kode"), unik("kpg_evaluasi", "kunciKirim", "kunciKirim != ''"), idx("kpg_evaluasi", "sesi"),
      idx("kpg_evaluasi", "tanggal")]);

    buat("kpg_pelanggaran", [
      teks("kode", 60), teks("tentor", 200), teks("nama", 200), teks("tanggal", 10), teks("jenis", 300), angka("poin"),
      angka("denda"), bool("integritas"), teks("keterangan", 2000), teks("oleh", 200),
    ], [unik("kpg_pelanggaran", "kode"), idx("kpg_pelanggaran", "tentor")]);

    buat("kpg_penghargaan", [
      teks("periode", 100), teks("tentor", 200), teks("nama", 200), angka("awards"), teks("medali", 20), teks("n5", 10),
      teks("nPertemuan5", 10), teks("catatan", 500),
    ], [unik("kpg_penghargaan", "periode, tentor")]);

    buat("kpg_rekap", [teks("periode", 100), teks("tentor", 200), teks("nama", 200), data("data")],
      [unik("kpg_rekap", "periode, tentor")]);

    buat("kpg_reschedule", [
      teks("kode", 40), teks("kunciSesi", 600), teks("tentor", 200), teks("nama", 200), teks("kelas", 300),
      teks("topik", 300), angka("jadwal"), angka("aju"), angka("selisih"), teks("pihak", 20), teks("alasan", 100),
      teks("jelas", 1000), teks("bukti", 500), bool("lapor"), angka("baru"), teks("pengganti", 200), angka("usul"),
      teks("dasar", 300), teks("status", 20), teks("final", 10), teks("catHrd", 500), teks("dicatatOleh", 200),
      angka("dicatat"), teks("diputus", 200), angka("waktuPutus"),
    ], [unik("kpg_reschedule", "kode"), unik("kpg_reschedule", "kunciSesi", "status != 'Dibatalkan'")]);

    buat("kpg_kapasitas", [teks("tentor", 200), teks("nama", 200), angka("kap"), teks("catatan", 200), teks("oleh", 200)],
      [unik("kpg_kapasitas", "tentor")]);
    buat("kpg_alias", [teks("kunci", 200), teks("tulis", 200), teks("nama", 200), teks("oleh", 200)],
      [unik("kpg_alias", "kunci")]);

    buat("kpg_sumber", [
      teks("jenis", 20), teks("idSumber", 200), teks("nama", 300), bool("pakai"), teks("diedit", 40), teks("dibaca", 40),
      data("jobs", 3000000), teks("kendala", 300),
    ], [unik("kpg_sumber", "idSumber")]);

    buat("kpg_antrean", [
      teks("tab", 40), angka("versi"), angka("terkirim"), angka("percobaan"), angka("berikutnya"), teks("galat", 500),
      tanggal("waktuKirim"),
    ], [unik("kpg_antrean", "tab")]);
  },
  (app) => {
    ["kpg_setelan", "kpg_akses", "kpg_tentor", "kpg_absen", "kpg_evaluasi", "kpg_pelanggaran", "kpg_penghargaan",
      "kpg_rekap", "kpg_reschedule", "kpg_kapasitas", "kpg_alias", "kpg_sumber", "kpg_antrean"].forEach((n) => {
      try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) { /* sudah tidak ada */ }
    });
  },
);
