/// <reference path="../pb_data/types.d.ts" />

// PENDAFTARAN LES: formulir les sekaligus pendaftaran akun web
//
//   les_config  -> satu baris: isi formulir, harga, rekening, aturan akses web
//   les_orders  -> satu baris per pendaftaran/pembelian, dengan bukti transfer
//   users       -> webAccess (hasil hitungan), aksesKhusus (pengecualian per
//                  siswa), dariLes (akun dibuat dari formulir les)
//
// Formulir TIDAK langsung tayang: `buka` bernilai false sampai admin mengisi
// harga, rekening, dan syarat, lalu menyalakannya.

migrate(
  (app) => {
    const ADMIN = "@request.auth.collectionName = 'users' && (@request.auth.role = 'admin' || @request.auth.role = 'super_admin')";

    const users = app.findCollectionByNameOrId("users");
    if (!users.fields.getByName("webAccess")) users.fields.add(new JSONField({ name: "webAccess", maxSize: 500000 }));
    if (!users.fields.getByName("aksesKhusus")) users.fields.add(new JSONField({ name: "aksesKhusus", maxSize: 200000 }));
    if (!users.fields.getByName("dariLes")) users.fields.add(new BoolField({ name: "dariLes" }));
    app.save(users);

    const tanggal = [
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ];
    const bukti = { type: "file", protected: true, maxSelect: 1, maxSize: 5242880, mimeTypes: ["image/jpeg", "image/png", "image/webp", "application/pdf"] };

    app.save(new Collection({
      type: "base",
      name: "les_config",
      listRule: ADMIN, viewRule: ADMIN, createRule: null, updateRule: ADMIN, deleteRule: null,
      fields: [{ name: "data", type: "json", maxSize: 500000 }, ...tanggal],
    }));

    app.save(new Collection({
      type: "base",
      name: "les_orders",
      // Dibuat hanya lewat /api/les/daftar (server yang menghitung harganya).
      listRule: ADMIN, viewRule: ADMIN, createRule: null, updateRule: null, deleteRule: ADMIN,
      fields: [
        { name: "user", type: "relation", maxSelect: 1, collectionId: users.id, cascadeDelete: false },
        { name: "nama", type: "text", max: 200 },
        { name: "loginId", type: "text", max: 100 },
        { name: "email", type: "text", max: 200 },
        { name: "wa", type: "text", max: 40 },
        { name: "program", type: "select", required: true, maxSelect: 1, values: ["reguler", "privat"] },
        { name: "data", type: "json", maxSize: 200000 },
        { name: "total", type: "number" },
        { name: "groupName", type: "text", max: 100 },
        { name: "bukti", ...bukti },
        { name: "follow", ...bukti },
        { name: "status", type: "select", required: true, maxSelect: 1, values: ["menunggu", "diterima", "ditolak"] },
        { name: "diprosesOleh", type: "text", max: 200 },
        ...tanggal,
      ],
      indexes: ["CREATE INDEX `idx_les_orders_user` ON `les_orders` (`user`)"],
    }));

    // ---- isi awal (contoh, silakan diganti admin) ----
    const idMapel = (pola) => {
      const s = app.findRecordsByFilter("subjects", "id != ''", "order", 0, 0).find((r) => pola.test(r.getString("name")));
      return s ? s.id : "";
    };
    const histo = idMapel(/^histologi/i), anat = idMapel(/^anatomi/i), faal = idMapel(/^(fisiologi|faal)/i);
    const bio = idMapel(/^biokimia/i), mikro = idMapel(/^mikrobiologi/i);
    const ada = (a) => a.filter(Boolean);
    const matkul = {};
    [[histo, 9, 4], [anat, 6, 0], [faal, 5, 0], [bio, 6, 0], [mikro, 7, 0]].forEach((m) => {
      if (m[0]) matkul[m[0]] = { reviewTeori: m[1], reviewPraktikum: m[2], maksTeori: 20 };
    });
    const sesi = (pairs) => pairs.reduce((o, p) => { if (p[0]) o[p[0]] = p[1]; return o; }, {});
    const semuaFitur = { ppt: true, latihan: true, tahunan: true };

    const cfg = new Record(app.findCollectionByNameOrId("les_config"));
    cfg.set("data", {
      buka: false,
      wa: "6282342831513",
      rekening: { bank: "", nomor: "", atasNama: "" },
      tnc: "",
      kampus: [{ id: "unair", nama: "FK Universitas Airlangga (Surabaya)", semester: { 1: ada([histo, anat, faal]), 2: ada([bio, mikro]) } }],
      matkul: matkul,
      harga: {
        1: [200000, 225000, 225000, 250000], 2: [145000, 175000, 170000, 225000], 3: [100000, 150000, 150000, 200000],
        4: [80000, 125000, 120000, 175000], 5: [75000, 110000, 115000, 150000], 6: [70000, 90000, 105000, 130000],
      },
      reguler: [
        { id: "reg1", kampus: "unair", semester: 1, nama: "Reguler semester 1", perMinggu: "3x seminggu", asli: 3000000, promo: 1800000, sesi: sesi([[histo, 20], [anat, 16], [faal, 12]]) },
        { id: "reg2", kampus: "unair", semester: 2, nama: "Reguler semester 2", perMinggu: "2x seminggu", asli: 2500000, promo: 1500000, sesi: sesi([[bio, 14], [mikro, 12]]) },
      ],
      aturan: {
        minimal: 5,
        hitung: { teori: true, reviewTeori: true, reviewPraktikum: true },
        akumulasi: true,
        kurang: "tidak",
        matkul: {},
        program: {
          reguler: { fitur: semuaFitur, tahunan: {} },
          privat: { fitur: semuaFitur, tahunan: {} },
        },
      },
    });
    app.save(cfg);
  },
  (app) => {
    ["les_orders", "les_config"].forEach((n) => {
      try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) { /* sudah tidak ada */ }
    });
    try {
      const users = app.findCollectionByNameOrId("users");
      ["webAccess", "aksesKhusus", "dariLes"].forEach((f) => users.fields.removeByName(f));
      app.save(users);
    } catch (_) { /* biarkan */ }
  },
);
