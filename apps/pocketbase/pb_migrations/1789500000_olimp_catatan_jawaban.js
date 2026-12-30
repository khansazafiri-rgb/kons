/// <reference path="../pb_data/types.d.ts" />

// CATATAN WEB OLIMP - satu catatan bisa berisi dua PDF: catatan + jawaban.
//
//   olimp_notes.jawaban           -> PDF kedua, opsional dan terlindung
//   olimp_note_orders.rincianHarga -> paket yang dipakai menghitung total, mis. "5 + 3"

migrate(
  (app) => {
    const notes = app.findCollectionByNameOrId("olimp_notes");
    if (!notes.fields.getByName("jawaban")) {
      notes.fields.add(new FileField({
        name: "jawaban", protected: true, maxSelect: 1, maxSize: 52428800, mimeTypes: ["application/pdf"],
      }));
      notes.fields.add(new NumberField({ name: "jawabanPageCount" }));
      app.save(notes);
    }
    const orders = app.findCollectionByNameOrId("olimp_note_orders");
    if (!orders.fields.getByName("rincianHarga")) {
      orders.fields.add(new TextField({ name: "rincianHarga", max: 1000 }));
      app.save(orders);
    }
  },
  (app) => {
    const notes = app.findCollectionByNameOrId("olimp_notes");
    notes.fields.removeByName("jawaban");
    notes.fields.removeByName("jawabanPageCount");
    app.save(notes);
    const orders = app.findCollectionByNameOrId("olimp_note_orders");
    orders.fields.removeByName("rincianHarga");
    app.save(orders);
  },
);
