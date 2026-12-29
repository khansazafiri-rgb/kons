// Aturan hak baca catatan Web Olimp. Dipakai oleh olimp-catatan.pb.js lewat
// require(), karena handler PocketBase jalan terisolasi.

function adminPcv(auth) {
  if (!auth || auth.collection().name !== "users") return false;
  const role = auth.getString("role");
  return role === "admin" || role === "super_admin";
}

// Peserta Olimp yang akunnya tidak dimatikan. Status "pending" atau "expired"
// TIDAK menghalangi: itu urusan langganan soal, bukan catatan yang sudah dibeli.
function pembeli(auth) {
  return (
    !!auth &&
    auth.collection().name === "olimp_users" &&
    !auth.getBool("disabled") &&
    !auth.getString("deletedAt") &&
    auth.getString("status") !== "rejected"
  );
}

function daftarAkses(app, auth) {
  if (!pembeli(auth)) return [];
  return app.findRecordsByFilter("olimp_note_access", "user = {:u}", "", 0, 0, { u: auth.id });
}

function cocok(akses, note) {
  return akses.some(
    (a) =>
      a.getString("note") === note.id ||
      (!a.getString("note") && a.getString("subject") === note.getString("subject")),
  );
}

function bolehBaca(app, auth, note) {
  if (adminPcv(auth)) return true;
  if (note.getString("status") !== "PUBLISHED") return false;
  return cocok(daftarAkses(app, auth), note);
}

module.exports = { adminPcv, daftarAkses, cocok, bolehBaca };
