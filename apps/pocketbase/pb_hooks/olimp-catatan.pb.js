/// <reference path="../pb_data/types.d.ts" />

// CATATAN WEB OLIMP
//
//   GET /api/olimp/catatan-katalog        etalase (boleh tanpa login)
//   GET /api/olimp/catatan/{id}           daftar halaman, hanya yang berhak
//   GET /api/olimp/catatan-halaman/{id}   gambar satu halaman, hanya yang berhak
//
// Catatan tidak butuh Safe Exam Browser - dibaca di browser biasa.

routerAdd("GET", "/api/olimp/catatan-katalog", (e) => {
  const lib = require(`${__hooks}/olimp-catatan-lib.js`);
  const notes = e.app.findRecordsByFilter("olimp_notes", "status = 'PUBLISHED'", "title", 0, 0);
  const akses = lib.daftarAkses(e.app, e.auth);
  const semua = lib.adminPcv(e.auth);

  const bidang = {};
  e.app.findRecordsByFilter("olimp_subjects", "id != ''", "order,name", 0, 0).forEach((s) => {
    bidang[s.id] = { id: s.id, name: s.getString("name"), bundlePrice: s.getString("notesBundlePrice"), notes: [] };
  });

  notes.forEach((n) => {
    const b = bidang[n.getString("subject")];
    if (!b) return;
    b.notes.push({
      id: n.id,
      collectionId: n.collection().id,
      title: n.getString("title"),
      description: n.getString("description"),
      priceLabel: n.getString("priceLabel"),
      pageCount: n.getInt("pageCount"),
      cover: n.getString("cover"),
      owned: semua || lib.cocok(akses, n),
    });
  });

  return e.json(200, { subjects: Object.keys(bidang).map((k) => bidang[k]).filter((b) => b.notes.length) });
});

routerAdd("GET", "/api/olimp/catatan/{id}", (e) => {
  const lib = require(`${__hooks}/olimp-catatan-lib.js`);
  if (!e.auth) return e.json(401, { message: "Masuk dulu untuk membaca catatan." });

  let note;
  try { note = e.app.findRecordById("olimp_notes", e.request.pathValue("id")); } catch (_) {
    return e.json(404, { message: "Catatan tidak ditemukan." });
  }
  if (!lib.bolehBaca(e.app, e.auth, note)) {
    return e.json(403, { message: "Catatan ini belum terbuka untuk akunmu. Kalau sudah bayar, hubungi admin PCV." });
  }

  const pages = e.app
    .findRecordsByFilter("olimp_note_pages", "note = {:n}", "page", 0, 0, { n: note.id })
    .map((p) => ({ id: p.id, page: p.getInt("page") }));

  return e.json(200, { title: note.getString("title"), description: note.getString("description"), pages });
});

routerAdd("GET", "/api/olimp/catatan-halaman/{id}", (e) => {
  const lib = require(`${__hooks}/olimp-catatan-lib.js`);
  if (!e.auth) return e.json(401, { message: "Masuk dulu untuk membaca catatan." });

  let halaman;
  let note;
  try {
    halaman = e.app.findRecordById("olimp_note_pages", e.request.pathValue("id"));
    note = e.app.findRecordById("olimp_notes", halaman.getString("note"));
  } catch (_) {
    return e.json(404, { message: "Halaman tidak ditemukan." });
  }
  if (!lib.bolehBaca(e.app, e.auth, note)) return e.json(403, { message: "Tidak punya akses ke catatan ini." });

  const nama = halaman.getString("image");
  const fsys = e.app.newFilesystem();
  try {
    e.response.header().set("Cache-Control", "private, no-store");
    fsys.serve(e.response, e.request, halaman.baseFilesPath() + "/" + nama, nama);
  } finally {
    fsys.close();
  }
});
