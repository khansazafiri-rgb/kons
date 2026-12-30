/// <reference path="../pb_data/types.d.ts" />

// CATATAN OLIMPIADE - tombol Terima/Tolak di Telegram, ubah pesanan, dan
// pengumuman di halaman Olympiad Program.
//
//   olimp_note_orders.telegramPesan  -> [{chat, id}] pesan yang harus diperbarui
//                                       begitu pesanannya diproses
//   olimp_note_orders.totalAwal      -> total sebelum pilihannya diubah admin
//   olimp_note_settings.telegramWebhook*  -> dipasang server sendiri, tidak
//                                       pernah dikirim ke browser
//   olimp_note_lomba.promo/poster/caption -> pengumuman

migrate(
  (app) => {
    const tambah = (nama, fields) => {
      const c = app.findCollectionByNameOrId(nama);
      fields.forEach((f) => c.fields.add(f));
      app.save(c);
    };
    tambah("olimp_note_orders", [
      new JSONField({ name: "telegramPesan", maxSize: 5000 }),
      new NumberField({ name: "totalAwal" }),
    ]);
    tambah("olimp_note_settings", [
      new TextField({ name: "telegramWebhookSecret", max: 100, hidden: true }),
      new TextField({ name: "telegramWebhookUntuk", max: 100, hidden: true }),
    ]);
    tambah("olimp_note_lomba", [
      new BoolField({ name: "promo" }),
      new FileField({ name: "poster", maxSelect: 1, maxSize: 8388608, mimeTypes: ["image/jpeg", "image/png", "image/webp"], thumbs: ["900x0"] }),
      new TextField({ name: "caption", max: 3000 }),
    ]);
  },
  (app) => {
    [
      ["olimp_note_orders", ["telegramPesan", "totalAwal"]],
      ["olimp_note_settings", ["telegramWebhookSecret", "telegramWebhookUntuk"]],
      ["olimp_note_lomba", ["promo", "poster", "caption"]],
    ].forEach(([nama, kolom]) => {
      const c = app.findCollectionByNameOrId(nama);
      kolom.forEach((k) => c.fields.removeByName(k));
      app.save(c);
    });
  },
);
