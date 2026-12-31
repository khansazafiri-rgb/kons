// Sesi portal <-> Google Calendar. Undangan dikirim Google ke email tentor.
// Kalender dipilih per lokasi di menu Kelas > Setelan.

const I = require(`${__hooks}/kepegawaian-inti.js`);
const K = require(`${__hooks}/kelas-inti.js`);
const IN = require(`${__hooks}/rental-integrasi.js`);
const SH = require(`${__hooks}/rental-shared.js`);

const dasar = (kal) => IN.URL_API_GOOGLE + "/calendar/v3/calendars/" + encodeURIComponent(kal) + "/events";

function hapusEvent(s, kal, id) {
  if (!kal || !id) return { ok: true };
  const r = IN.google(s, { url: dasar(kal) + "/" + encodeURIComponent(id) + "?sendUpdates=all", method: "DELETE" });
  return r.ok || r.status === 404 || r.status === 410 ? { ok: true } : r;
}

function acara(app, r, st) {
  const o = K.sesiKeObj(r), t = o.tentor ? I.satu(app, "kpg_tentor", "kunci = {:k}", { k: o.tentor }) : null;
  const zoom = K.setelanKelas(st).zoom, email = t ? t.getString("email") : "";
  return {
    summary: o.kelasNama + (o.paket ? " - " + o.paket : ""),
    description: ["Materi: " + o.materi, "Tentor: " + (o.tentorNama || "menyusul"), "Tempat: " + K.tempat(o),
      o.loc === "online" && zoom ? "Zoom: " + zoom : ""].filter(String).join("\n"),
    location: o.loc === "online" ? zoom || "Online" : K.tempat(o),
    start: { dateTime: new Date(o.mulai).toISOString(), timeZone: "Asia/Jakarta" },
    end: { dateTime: new Date(o.selesai).toISOString(), timeZone: "Asia/Jakarta" },
    attendees: email ? [{ email }] : [],
    // tentor hanya melihat jadwalnya sendiri
    guestsCanSeeOtherGuests: false,
    guestsCanInviteOthers: false,
    extendedProperties: { private: { pcvSesi: o.kode } },
  };
}

/**
 * Samakan acara di Google dengan isi sesi. Gagal tidak membatalkan sesinya:
 * alasannya disimpan di kolom galat dan bisa dikirim ulang dari layar.
 */
function samakan(app, kode) {
  const r = I.satu(app, "kpg_sesi", "kode = {:k}", { k: kode });
  const st = I.setelan(app), loc = r.getString("loc");
  const selesai = (galat) => {
    r.set("galat", galat || "");
    if (!galat) r.set("terkirim", Date.now());
    app.save(r);
    return { ok: !galat, pesan: galat || "" };
  };
  const batal = r.getString("status") === "batal";
  if (batal && !r.getString("eventId")) return selesai("");
  const s = SH.setelan(app);
  if (!IN.googleSiap(s)) return selesai("Google belum disambungkan (Dashboard Admin, Peminjaman, Pengaturan).");
  const kal = batal ? "" : K.setelanKelas(st).kalender[loc];
  const lama = r.getString("kalenderId");

  if (lama && lama !== kal) {
    const h = hapusEvent(s, lama, r.getString("eventId"));
    if (!h.ok) return selesai("Acara lama belum terhapus: " + String(h.error).slice(0, 300));
    r.set("eventId", "");
    r.set("kalenderId", "");
    app.save(r);
  }
  if (batal) return selesai("");
  if (!kal) return selesai("Kalender " + K.LOC[loc].nama + " belum diisi di Setelan kelas.");
  // sesi yang sudah lewat cukup dicatat; tidak perlu undangan
  if (!r.getString("eventId") && r.getFloat("selesai") < Date.now()) return selesai("");

  const isi = acara(app, r, st);
  if (r.getString("eventId")) {
    const u = IN.google(s, { url: dasar(kal) + "/" + encodeURIComponent(r.getString("eventId")) + "?sendUpdates=all", method: "PATCH", body: JSON.stringify(isi) });
    if (u.ok) return selesai("");
    if (u.status !== 404 && u.status !== 410) return selesai("Google menolak: " + String(u.error).slice(0, 300));
  }
  // ID dibuat dan disimpan dulu: kalau jawaban Google hilang di jalan, kirim ulang tidak membuat acara kembar
  isi.id = $security.randomStringWithAlphabet(24, "abcdefghijklmnopqrstuv0123456789");
  r.set("eventId", isi.id);
  r.set("kalenderId", kal);
  app.save(r);
  const b = IN.google(s, { url: dasar(kal) + "?sendUpdates=all", method: "POST", body: JSON.stringify(isi) });
  if (!b.ok && b.status !== 409) return selesai("Google menolak: " + String(b.error).slice(0, 300));
  return selesai("");
}

/** Jam yang digeser langsung di Google Calendar ikut mengubah sesinya. */
function tarikPerubahan(app, ev) {
  const kode = ((ev.extendedProperties || {}).private || {}).pcvSesi;
  if (!kode || !ev.start || !ev.start.dateTime || ev.status === "cancelled") return;
  const r = I.satu(app, "kpg_sesi", "kode = {:k} && status = 'aktif'", { k: kode });
  if (!r || r.getString("eventId") !== ev.id || r.getString("galat")) return;
  if (!(Date.parse(ev.updated) > r.getFloat("terkirim") + 5000)) return;
  const mulai = Date.parse(ev.start.dateTime), selesai = Date.parse((ev.end || ev.start).dateTime);
  if (mulai === r.getFloat("mulai") && selesai === r.getFloat("selesai")) return;
  r.set("mulai", mulai);
  r.set("selesai", selesai);
  r.set("oleh", "Google Calendar");
  app.save(r);
}

module.exports = { samakan, tarikPerubahan };
