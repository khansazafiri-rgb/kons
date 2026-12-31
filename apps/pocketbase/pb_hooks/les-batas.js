// Kosongkan isi record yang tidak termasuk akses siswa.
const TETAP = ["id", "subject", "chapter", "type", "order", "year", "created", "updated"];

function sembunyikan(app, auth, records) {
  let web = null;
  try { web = JSON.parse(auth.getString("webAccess")); } catch (_) { web = null; }
  const mapel = (web && web.mapel) || {};
  // ketat (sistem kunci / semester habis): mata kuliah di luar daftar ikut
  // dikunci, kecuali yang dipilihkan admin secara manual.
  const ketat = !!(web && web.ketat);
  if (!ketat && !Object.keys(mapel).length) return;
  const manual = ketat ? auth.getStringSlice("teachingSubjects") : [];
  const tamu = {};
  const bolehTamu = (cid) => {
    if (!cid) return false;
    if (!(cid in tamu)) {
      try { tamu[cid] = app.findRecordById("chapters", cid).getBool("guestAccessible"); } catch (_) { tamu[cid] = false; }
    }
    return tamu[cid];
  };

  records.forEach((r) => {
    if (!r) return;
    const sid = r.getString("subject");
    const a = mapel[sid];
    const jenis = r.collection().name === "ppt_files" ? "ppt" : r.getString("type") === "cbt" ? "tahunan" : "latihan";
    const bab = r.getString("chapter");
    if (a) {
      const daftar = jenis === "tahunan" ? a.tahunan : a.bab;
      if (a.fitur && a.fitur[jenis] && (daftar === null || daftar === undefined || daftar.indexOf(bab) >= 0)) return;
    } else {
      if (!ketat || manual.indexOf(sid) >= 0) return;
      // BAB contoh yang terbuka untuk tamu tetap terbuka.
      if (jenis !== "tahunan" && bolehTamu(bab)) return;
    }
    r.collection().fields.fieldNames().forEach((f) => { if (TETAP.indexOf(f) < 0) r.hide(f); });
  });
}

module.exports = { sembunyikan };
