// Kosongkan isi record yang tidak termasuk akses siswa.
const TETAP = ["id", "subject", "chapter", "type", "order", "year", "created", "updated"];

function sembunyikan(app, auth, records) {
  let mapel = null;
  try { mapel = (JSON.parse(auth.getString("webAccess")) || {}).mapel; } catch (_) { mapel = null; }
  if (!mapel || !Object.keys(mapel).length) return;

  records.forEach((r) => {
    if (!r) return;
    const a = mapel[r.getString("subject")];
    if (!a) return;
    const jenis = r.collection().name === "ppt_files" ? "ppt" : r.getString("type") === "cbt" ? "tahunan" : "latihan";
    const bab = r.getString("chapter");
    const daftar = jenis === "tahunan" ? a.tahunan : a.bab;
    const boleh = a.fitur && a.fitur[jenis] && (daftar === null || daftar === undefined || daftar.indexOf(bab) >= 0);
    if (boleh) return;
    r.collection().fields.fieldNames().forEach((f) => { if (TETAP.indexOf(f) < 0) r.hide(f); });
  });
}

module.exports = { sembunyikan };
