// HUBUNGAN KE GOOGLE untuk modul kepegawaian. Memakai sambungan Google yang
// sudah ada (rental_settings + rental-integrasi.js); tidak ada Apps Script.
//   (undangan sesi kelas ditulis terpisah di kelas-google.js)
//   dibaca : Staff Database, tab konfigurasi, Google Calendar, file jadwal privat
//   ditulis: HANYA tab laporan di spreadsheet laporan

const I = require(`${__hooks}/kepegawaian-inti.js`);
const K = require(`${__hooks}/kepegawaian-konfig.js`);
const J = require(`${__hooks}/kepegawaian-jadwal.js`);
const BK = require(`${__hooks}/kelas-baca.js`);
const IN = require(`${__hooks}/rental-integrasi.js`);
const SH = require(`${__hooks}/rental-shared.js`);
const A = I.A;

const urlSheets = (id) => ($os.getenv("PCV_UJI_SHEETS") || "https://sheets.googleapis.com") + "/v4/spreadsheets/" + encodeURIComponent(id);
const aturanKutip = (tab) => "'" + String(tab).replace(/'/g, "''") + "'";

function sambungan(app) {
  const s = SH.setelan(app);
  if (!IN.googleSiap(s)) throw new BadRequestError("Google belum disambungkan (menu Peminjaman > Pengaturan > Google).");
  return s;
}

function panggil(s, opts, apa) {
  const r = IN.google(s, Object.assign({ timeout: 60 }, opts));
  if (!r.ok) throw new BadRequestError("Google gagal saat " + apa + " (" + (r.status || "?") + "): " + String(r.error || "").slice(0, 300));
  return r.json || {};
}

/** Daftar nama tab sebuah spreadsheet. */
function daftarTab(s, id) {
  const j = panggil(s, { url: urlSheets(id) + "?fields=sheets(properties(title,gridProperties(rowCount,columnCount)))" }, "membaca spreadsheet");
  return (j.sheets || []).map((x) => x.properties);
}

function bacaNilai(s, id, rentang, mentah) {
  const opsi = mentah ? "valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER" : "valueRenderOption=FORMATTED_VALUE";
  return panggil(s, { url: urlSheets(id) + "/values/" + encodeURIComponent(rentang) + "?" + opsi }, "membaca " + rentang).values || [];
}

function setelanSumber(st) {
  const g = st.data.google || {};
  return {
    staffSheetId: g.staffSheetId || "", staffTab: g.staffTab || "Database Tentor PCV",
    configSheetId: g.configSheetId || "", tabPengaturan: g.tabPengaturan === undefined ? "Pengaturan" : g.tabPengaturan,
    tabTarif: g.tabTarif === undefined ? "Tarif" : g.tabTarif, tabJenis: g.tabJenis === undefined ? "Jenis Kelas" : g.tabJenis,
    tabPertanyaan: g.tabPertanyaan === undefined ? "Pertanyaan Evaluasi" : g.tabPertanyaan,
    reportSheetId: g.reportSheetId || "", awalanTab: g.awalanTab === undefined ? "PCV " : g.awalanTab,
  };
}

function catatStatus(app, kunci, isi) {
  const r = I.recSetelan(app);
  const st = I.json(r, "status", {});
  st[kunci] = Object.assign({ waktu: new Date().toISOString() }, isi);
  r.set("status", st);
  app.save(r);
}

// -------------------------------------------------------- Staff Database ----
/** Baris Staff Database -> data tentor. Judul kolom dicari, posisi lama jadi cadangan. */
function uraiStaff(v) {
  let hr = -1;
  for (let i = 0; i < Math.min(v.length, 10); i++) {
    const low = v[i].map((x) => String(x).trim().toLowerCase());
    if (low.indexOf("nama") >= 0 && low.indexOf("email") >= 0) { hr = i; break; }
  }
  if (hr < 0) throw new BadRequestError("Judul kolom Nama dan Email tidak ditemukan di Staff Database.");
  const judul = v[hr].map((x) => String(x).replace(/\s+/g, " ").trim());
  const cari = (re) => { for (let i = 0; i < judul.length; i++) if (re.test(judul[i])) return i; return -1; };
  const kNama = cari(/^nama$/i), kEmail = cari(/^email$/i);
  const posisiLama = kNama === 1 && kEmail === 6;
  const pilih = (re, cadangan) => { const k = cari(re); return k >= 0 ? k : (posisiLama ? cadangan : -1); };
  const kol = {
    sejak: pilih(/^mengajar sejak/i, 3), bank: pilih(/^(nama )?bank/i, 9), norek: pilih(/^(no\.?|nomor) ?rek/i, 10),
    namaRek: pilih(/^(nama (pemilik )?rekening|atas nama)/i, 11), aktif: cari(/^aktif/i), tahun: cari(/^(tahun|angkatan)/i),
    univ: cari(/^universitas/i), off: cari(/^offline/i), c1: cari(/^cluster 1/i), c2: cari(/^cluster 2/i), c3: cari(/^cluster 3/i),
    bidang: cari(/^bidang/i), wa: cari(/^(no\.?|nomor)? ?(hp|wa|whats ?app|telepon|telp)\b/i),
  };
  const hasil = [], ada = {};
  v.slice(hr + 1).forEach((r) => {
    const g = (i) => (i < 0 ? "" : String(r[i] === undefined ? "" : r[i]).replace(/\s+/g, " ").trim());
    const nama = g(kNama), kunci = A.normNama_(nama);
    if (!kunci || ada[kunci]) return;
    ada[kunci] = 1;
    const email = g(kEmail).toLowerCase();
    const aktif = g(kol.aktif).toLowerCase();
    hasil.push({
      kunci, nama, email: email.indexOf("@") > 0 ? email : "", mengajarSejak: g(kol.sejak), bank: g(kol.bank),
      norek: g(kol.norek).replace(/[^0-9]/g, ""), namaRek: g(kol.namaRek), aktif: aktif === "ya" ? true : aktif === "tidak" ? false : null,
      profil: { tahun: g(kol.tahun), univ: g(kol.univ), offline: g(kol.off),
        cluster: [g(kol.c1), g(kol.c2), g(kol.c3)].filter(String), bidang: g(kol.bidang), wa: g(kol.wa),
        tampil: !/^tidak/i.test(aktif), adaDiStaff: true },
    });
  });
  return hasil;
}

function sinkronStaff(app) {
  const s = sambungan(app);
  const st = I.setelan(app);
  const sumber = setelanSumber(st);
  if (!sumber.staffSheetId) throw new BadRequestError("ID spreadsheet Staff Database belum diisi.");
  const baris = uraiStaff(bacaNilai(s, sumber.staffSheetId, aturanKutip(sumber.staffTab)));
  const hasil = { dibaca: baris.length, baru: 0, berubah: 0, peringatan: [] };

  app.runInTransaction((tx) => {
    const lama = I.semua(tx, "kpg_tentor", "", "nama");
    // Sheet yang rusak / tab salah jangan sampai menimpa data.
    if (!baris.length || (lama.length > 4 && baris.length < lama.length / 2)) {
      throw new BadRequestError("Staff Database hanya terbaca " + baris.length + " tentor (tersimpan " + lama.length +
        "). Sinkron dibatalkan, periksa tab-nya.");
    }
    const byKunci = {}, byEmail = {}, diStaff = {}, emailGanda = {};
    lama.forEach((r) => { byKunci[r.getString("kunci")] = r; if (r.getString("email")) byEmail[r.getString("email")] = r; });
    baris.forEach((b) => { diStaff[b.kunci] = 1; if (b.email) emailGanda[b.email] = (emailGanda[b.email] || 0) + 1; });
    Object.keys(emailGanda).forEach((e) => {
      if (emailGanda[e] > 1) hasil.peringatan.push("Email " + e + " dipakai " + emailGanda[e] + " tentor.");
    });
    const tersentuh = {};
    baris.forEach((b) => {
      let r = byKunci[b.kunci];
      // Nama diperbaiki di Staff Database: tetap orang yang sama (ID tidak berubah).
      if (!r && b.email && emailGanda[b.email] === 1 && byEmail[b.email] && !diStaff[byEmail[b.email].getString("kunci")]) r = byEmail[b.email];
      const isBaru = !r;
      if (isBaru) r = I.baru(tx, "kpg_tentor", { kunci: b.kunci, aktif: true, kodeLink: A.kodeAcak_(6), emailLama: [] });
      const sebelum = isBaru ? "" : JSON.stringify([r.getString("nama"), r.getString("email"), r.getString("mengajarSejak"),
        r.getString("bank"), r.getString("norek"), r.getString("namaRek"), r.getBool("aktif")]);
      const emailDulu = r.getString("email");
      if (b.email && emailDulu && b.email !== emailDulu) {
        const riwayat = I.json(r, "emailLama", []);
        if (riwayat.indexOf(emailDulu) < 0) riwayat.push(emailDulu);
        r.set("emailLama", riwayat);
      }
      r.set("nama", b.nama);
      ["email", "mengajarSejak", "bank", "norek", "namaRek"].forEach((k) => { if (b[k]) r.set(k, b[k]); });
      if (b.aktif !== null) r.set("aktif", b.aktif);
      r.set("profil", b.profil);
      tx.save(r);
      tersentuh[r.id] = 1;
      if (isBaru) hasil.baru++;
      else if (sebelum !== JSON.stringify([r.getString("nama"), r.getString("email"), r.getString("mengajarSejak"),
        r.getString("bank"), r.getString("norek"), r.getString("namaRek"), r.getBool("aktif")])) hasil.berubah++;
    });
    lama.filter((r) => !tersentuh[r.id]).forEach((r) => {
      const p = I.json(r, "profil", {});
      if (p.adaDiStaff === false) return;
      p.adaDiStaff = false;
      r.set("profil", p);
      tx.save(r);
    });
    if (hasil.baru || hasil.berubah) I.perbaruiRekap(tx, null, st);
  });
  // Tiap tentor langsung tampil di kpg_staf, jadi perannya bisa diatur sebelum
  // dia pernah masuk. Di luar transaksi: membuat kata sandi acak itu lambat.
  const aktif = I.semua(app, "kpg_tentor", "aktif = true && email != ''", "nama");
  const jumlah = {};
  aktif.forEach((r) => { jumlah[r.getString("email")] = (jumlah[r.getString("email")] || 0) + 1; });
  aktif.forEach((r) => {
    const email = r.getString("email");
    if (jumlah[email] > 1) return;
    try { I.akunStaf(app, email, r.getString("nama"), "TENTOR"); }
    catch (_) { hasil.peringatan.push("Email " + email + " tidak bisa dibuatkan akun. Periksa penulisannya."); }
  });
  catatStatus(app, "staff", { ok: true, ...hasil });
  return hasil;
}

// ----------------------------------------------------------- konfigurasi ----
function bacaKonfigurasi(app, s, st) {
  const sumber = setelanSumber(st);
  if (!sumber.configSheetId) throw new BadRequestError("ID spreadsheet konfigurasi belum diisi.");
  const tab = {};
  daftarTab(s, sumber.configSheetId).forEach((p) => { tab[p.title] = 1; });
  const galat = [], catatan = [], isi = {};
  const ambil = (nama, wajib) => {
    if (!nama) return null;
    if (!tab[nama]) {
      (wajib ? galat : catatan).push('Tab "' + nama + '" tidak ada' + (wajib ? "." : ", dilewati."));
      return null;
    }
    return bacaNilai(s, sumber.configSheetId, aturanKutip(nama), true);
  };
  const g = st.data.google || {};
  let v = ambil(sumber.tabPengaturan, true);
  if (v) { const h = K.bacaPengaturan(v); galat.push(...h.galat); isi.cfg = h.cfg; if (h.periode.length) isi.periode = h.periode; }
  v = ambil(sumber.tabTarif, true);
  if (v) { const h = K.bacaTarif(v); galat.push(...h.galat); if (h.tarif.length) isi.tarif = h.tarif; else galat.push("Tab tarif kosong."); }
  v = ambil(sumber.tabJenis, g.tabJenis !== undefined);
  if (v) { const h = K.bacaJenis(v); galat.push(...h.galat); if (h.jenis.length) isi.jenis = h.jenis; }
  v = ambil(sumber.tabPertanyaan, g.tabPertanyaan !== undefined);
  if (v) { const h = K.bacaPertanyaan(v); galat.push(...h.galat); if (h.pertanyaan.length) isi.pertanyaan = h.pertanyaan; }
  return { isi, galat, catatan };
}

/**
 * Tarik konfigurasi dari sheet. terapkan=false: hanya periksa dan tunjukkan
 * dampaknya (dijalankan sungguhan dalam transaksi yang lalu dibatalkan).
 */
function tarikKonfigurasi(app, terapkan, sidikDiharap) {
  const s = sambungan(app);
  const st = I.setelan(app);
  const { isi, galat, catatan } = bacaKonfigurasi(app, s, st);
  const d = st.data;
  const gabung = {
    cfg: Object.assign({}, st.cfg, isi.cfg || {}),
    periode: isi.periode || st.periods.map((p) => [p.nama, p.semester, p.mulai, p.selesai]),
    tarif: isi.tarif || st.tarif.map((t) => [t.kode, "", t.min, t.max, t.nominal]),
    jenis: isi.jenis || d.jenis || A.JENIS_DEFAULT,
    pertanyaan: isi.pertanyaan || d.pertanyaan || A.PERTANYAAN_DEFAULT,
  };
  galat.push(...K.periksa(gabung));
  const sidik = $security.sha256(JSON.stringify(isi));
  if (galat.length) return { ok: false, galat, catatan, sidik };
  if (terapkan && sidikDiharap && sidikDiharap !== sidik) {
    throw new BadRequestError("Isi sheet berubah sejak diperiksa. Periksa ulang dulu.");
  }

  const dampak = { absenBerubah: 0, absenDisetujuiBerubah: 0, contoh: [] };
  const BATAL = "kpg-simulasi";
  try {
    app.runInTransaction((tx) => {
      const sebelum = {};
      I.semua(tx, "kpg_absen").forEach((r) => { sebelum[r.getString("kode")] = r.getFloat("nominalFinal"); });
      const rec = I.recSetelan(tx);
      const data = I.json(rec, "data", {});
      Object.assign(data, isi, { cfg: Object.assign({}, data.cfg || {}, isi.cfg || {}) });
      rec.set("data", data);
      tx.save(rec);
      const stBaru = I.setelan(tx);
      I.hitungUlang(tx, null, stBaru);
      I.semua(tx, "kpg_absen").forEach((r) => {
        const kode = r.getString("kode");
        if (sebelum[kode] === r.getFloat("nominalFinal")) return;
        dampak.absenBerubah++;
        if (r.getString("status") === A.S_OK) dampak.absenDisetujuiBerubah++;
        if (dampak.contoh.length < 20) dampak.contoh.push({ id: kode, dari: sebelum[kode], ke: r.getFloat("nominalFinal") });
      });
      if (!terapkan) throw new Error(BATAL);
      I.perbaruiRekap(tx, null, stBaru);
      I.tandai(tx, "Absensi", "Rekap Gaji");
    });
  } catch (err) {
    if (String(err).indexOf(BATAL) < 0) throw err;
  }
  if (terapkan) catatStatus(app, "konfigurasi", { ok: true, ...dampak, contoh: [] });
  const ringkas = { periode: gabung.periode, jumlahTarif: gabung.tarif.length, jumlahJenis: gabung.jenis.length,
    jumlahPertanyaan: gabung.pertanyaan.length };
  return { ok: true, diterapkan: !!terapkan, galat: [], catatan, sidik, dampak, ringkas };
}

// ------------------------------------------------------------ jadwal ----
function ambilSumber(app, jenis, idSumber) {
  return I.satu(app, "kpg_sumber", "idSumber = {:i}", { i: idSumber }) ||
    I.baru(app, "kpg_sumber", { jenis, idSumber, pakai: true, jobs: [] });
}

/** jobKalender_ lama, tapi dari bentuk event Calendar API. */
function jobKalender(ev, idKalender, namaKal) {
  if (!ev.start || !ev.start.dateTime || ev.status === "cancelled") return null;
  // dibuat dari menu Kelas: sudah ada di kpg_sesi, jangan terhitung dua kali
  if (((ev.extendedProperties || {}).private || {}).pcvSesi) return null;
  const judul = String(ev.summary || "").trim();
  if (!judul || /\b(libur|cancel|canceled|cancelled|batal|dibatalkan|rapat)\b/i.test(judul)) return null;
  const tamu = (ev.attendees || []).filter((g) => g.responseStatus !== "declined" && !g.resource)
    .map((g) => String(g.email || "").toLowerCase()).filter((m) => m && !/^pcv\.|calendar\.google\.com$/.test(m));
  return { sumber: "Kalender", idSumber: idKalender, kelas: namaKal.trim(),
    jenis: /olimpiade|privat/i.test(namaKal) ? "Olimpiade / Privat" : "Reguler", topik: judul.slice(0, 160),
    mulai: Date.parse(ev.start.dateTime), selesai: Date.parse((ev.end || ev.start).dateTime), tertulis: tamu.join("; "),
    judul: J.namaDiJudul_(judul), lokasi: String(ev.location || "").slice(0, 80), catatan: "" };
}

function halaman(s, url, apa, kunci) {
  const hasil = [];
  let token = "";
  for (let i = 0; i < 20; i++) {
    const j = panggil(s, { url: url + (token ? "&pageToken=" + encodeURIComponent(token) : "") }, apa);
    hasil.push(...(j[kunci] || []));
    token = j.nextPageToken || "";
    if (!token) return hasil;
  }
  return hasil;
}

function sinkronKalender(app, s, dari, sampai, kendala) {
  const api = IN.URL_API_GOOGLE + "/calendar/v3";
  const kal = {};
  halaman(s, api + "/users/me/calendarList?maxResults=250", "membaca daftar kalender", "items")
    .filter((k) => /group\.calendar\.google\.com$/.test(k.id))
    .forEach((k) => { kal[k.id] = { nama: k.summaryOverride || k.summary || k.id, pakai: /^\s*\[.+\]|semester|olimpiade|privat/i.test(k.summary || "") }; });
  // kalender kelas yang sudah didaftarkan di modul Peminjaman ikut dipakai
  try {
    I.semua(app, "rental_class_calendars", "active = true && source = 'GOOGLE' && googleCalendarId != ''").forEach((r) => {
      const id = r.getString("googleCalendarId");
      kal[id] = { nama: (kal[id] && kal[id].nama) || r.getString("name"), pakai: true };
    });
  } catch (_) { /* modul peminjaman belum ada */ }

  const kelas = require(`${__hooks}/kelas-inti.js`).setelanKelas(I.setelan(app)).kalender;
  const punyaKelas = Object.keys(kelas).map((k) => kelas[k]).filter(String);
  punyaKelas.forEach((id) => { kal[id] = { nama: (kal[id] && kal[id].nama) || "Kalender kelas", pakai: true }; });

  Object.keys(kal).forEach((id) => {
    const r = ambilSumber(app, "Kalender", id);
    if (r.isNew() || punyaKelas.indexOf(id) >= 0) r.set("pakai", kal[id].pakai);
    r.set("nama", kal[id].nama);
    if (!r.getBool("pakai")) {
      r.set("jobs", []);
      app.save(r);
      return;
    }
    try {
      const events = halaman(s, api + "/calendars/" + encodeURIComponent(id) + "/events?singleEvents=true&maxResults=2500&orderBy=startTime" +
        "&timeMin=" + encodeURIComponent(new Date(dari).toISOString()) + "&timeMax=" + encodeURIComponent(new Date(sampai).toISOString()),
      "membaca kalender " + kal[id].nama, "items");
      events.forEach((ev) => require(`${__hooks}/kelas-google.js`).tarikPerubahan(app, ev));
      r.set("jobs", events.map((ev) => jobKalender(ev, id, kal[id].nama)).filter(Boolean));
      r.set("dibaca", new Date().toISOString());
      r.set("kendala", "");
    } catch (err) {
      // jadwal terakhir yang berhasil dibaca tetap dipakai
      r.set("kendala", String(err.message || err).slice(0, 300));
      kendala.push("Kalender " + kal[id].nama + ": " + r.getString("kendala"));
    }
    app.save(r);
  });
}

function sinkronBerkas(app, s, batasLama, tenggat, ulangSemua, kendala) {
  const q = "mimeType = 'application/vnd.google-apps.spreadsheet' and name contains 'Jadwal' and trashed = false";
  const files = halaman(s, IN.URL_API_GOOGLE + "/drive/v3/files?pageSize=200&supportsAllDrives=true&includeItemsFromAllDrives=true" +
    "&fields=nextPageToken,files(id,name,createdTime,modifiedTime)&q=" + encodeURIComponent(q), "mencari file jadwal", "files");
  const ditemukan = {}, antre = [];
  files.forEach((f) => {
    const info = J.bacaJudulFile_(f.name);
    if (!info) return;
    ditemukan[f.id] = 1;
    if (Date.parse(f.modifiedTime) < batasLama) return;
    const r = ambilSumber(app, "Privat", f.id);
    if (ulangSemua || r.isNew() || r.getString("diedit") !== f.modifiedTime || r.getString("nama") !== f.name || r.getString("kendala") ||
      I.json(r, "jobs", []).some((j) => j.tab === undefined)) { // dibaca sebelum nama tab ikut disimpan
      antre.push({ f, info, r });
    }
  });
  antre.sort((a, b) => (a.f.modifiedTime < b.f.modifiedTime ? 1 : -1));
  let sisa = 0;
  antre.forEach((x) => {
    if (Date.now() > tenggat) { sisa++; return; }
    x.r.set("nama", x.f.name);
    x.r.set("diedit", x.f.modifiedTime);
    x.r.set("dibaca", new Date().toISOString());
    try {
      const dibuat = Date.parse(x.f.createdTime), diedit = Date.parse(x.f.modifiedTime);
      const tabs = daftarTab(s, x.f.id).filter((p) => !/kalender/i.test(p.title));
      let jobs = [];
      if (tabs.length) {
        const j = panggil(s, { url: urlSheets(x.f.id) + "/values:batchGet?valueRenderOption=FORMATTED_VALUE&" +
          tabs.map((p) => "ranges=" + encodeURIComponent(aturanKutip(p.title) + "!A1:X500")).join("&") }, "membaca " + x.f.name);
        (j.valueRanges || []).forEach((v, i) => {
          const tab = tabs[i].title.replace("✅", "").trim();
          const info = { id: x.f.id, kelas: x.info.kelas, jenis: x.info.jenis, tab, dibuat, diedit,
            tabSelesai: x.info.selesai || tabs[i].title.indexOf("✅") >= 0 };
          BK.pecahTabel(v.values || []).forEach((tabel) => {
            jobs = jobs.concat(J.bacaTab_(tabel, info).map((j) => Object.assign(j, { tab })));
            // topik tanpa tanggal & tentor: hanya untuk menu Kelas (kelas-inti.js), bukan beban tentor
            if (!info.tabSelesai) {
              jobs = jobs.concat(BK.topikKosong(tabel).map((topik) => ({ sumber: "Privat", idSumber: x.f.id, kelas: info.kelas, jenis: info.jenis,
                topik, mulai: 0, selesai: 0, tertulis: "", judul: "", lokasi: "", catatan: "", tab, kosong: true })));
            }
          });
        });
      }
      x.r.set("jobs", jobs);
      x.r.set("kendala", "");
    } catch (err) {
      x.r.set("kendala", String(err.message || err).slice(0, 300));
      kendala.push(x.f.name + ": " + x.r.getString("kendala"));
    }
    app.save(x.r);
  });
  // file yang dihapus / tidak dibagikan lagi
  if (Object.keys(ditemukan).length) {
    I.semua(app, "kpg_sumber", "jenis = 'Privat'").forEach((r) => { if (!ditemukan[r.getString("idSumber")]) app.delete(r); });
  }
  return sisa;
}

function sinkronJadwal(app, ulangSemua) {
  const s = sambungan(app);
  const kunci = "kpg_sinkron_jadwal";
  if (Date.now() - Number(app.store().get(kunci) || 0) < 300000) {
    return { ok: false, pesan: "Sinkron lain sedang berjalan. Coba lagi sebentar." };
  }
  app.store().set(kunci, Date.now());
  try {
    const now = Date.now();
    const sem = J.semester_(now), lalu = J.semester_(sem.dari - J.HARI), depan = J.semester_(sem.sampai + J.HARI);
    const kendala = [];
    try { sinkronKalender(app, s, lalu.dari, depan.sampai, kendala); } catch (err) { kendala.push(String(err.message || err)); }
    let sisa = 0;
    try { sisa = sinkronBerkas(app, s, lalu.dari, now + 230000, ulangSemua, kendala); } catch (err) { kendala.push(String(err.message || err)); }
    let job = 0;
    const sumber = I.semua(app, "kpg_sumber");
    sumber.forEach((r) => { job += I.json(r, "jobs", []).filter((j) => !j.kosong).length; });
    const info = { job, berkas: sumber.filter((r) => r.getString("jenis") === "Privat").length, sisa, kendala: kendala.slice(0, 10) };
    catatStatus(app, "jadwal", { ok: !kendala.length, ...info });
    return { ok: true, info };
  } finally {
    app.store().set(kunci, 0);
  }
}

// ------------------------------------------------------- laporan Sheet ----
function barisLaporan(app, tab, st) {
  const nama = I.petaNama(I.daftarTentor(app));
  const urlWeb = String(app.settings().meta.appURL || "").replace(/\/$/, "");
  const namaUntuk = (r) => nama[r.getString("tentor")] || r.getString("nama");

  if (tab === "Absensi") {
    const judul = ["ID", "Waktu Lapor", "Email Tentor", "Nama Tentor", "Jenis Klaim", "Tanggal Kegiatan", "Jam Mulai",
      "Jam Selesai", "Durasi (menit)", "Jenis Kelas", "Review Ujian?", "Jumlah Soal", "Media / Lokasi", "Alamat",
      "Jarak (km)", "PPT", "Sendiri / Berpasangan", "Tentor Pasangan", "Nama Kelas / Siswa", "Topik / Uraian",
      "Jumlah Siswa", "Kelas Tambahan?", "Tugas di-ACC oleh", "Bukti", "Link", "Catatan Tentor", "Riwayat Edit",
      "Nilai QC", "Koreksi Durasi", "Koreksi Jarak", "Tarif Manual", "Status ACC", "Catatan HRD", "Periode", "Semester",
      "Dasar Tarif", "Nominal Sistem", "Nominal Final", "Peringatan Sistem"];
    return [judul].concat(I.semua(app, "kpg_absen", "", "tanggal,kode").map((r) => {
      const x = I.absenKeRec(r);
      const bukti = (I.namaBukti(r).length ? [urlWeb + "/tentor/hrd.html?absen=" + x.id] : []).concat(r.getString("buktiLink").split("\n").filter(String));
      return [x.id, r.getString("dilaporkan").slice(0, 19), x.email, namaUntuk(r), x.klaim, x.tanggalKey, x.jamMulai, x.jamSelesai,
        x.durasi, x.jenisKelas, x.review, x.soal, x.lokasi, x.alamat, x.jarak, x.ppt, x.formasi, x.pasangan, x.kelas, x.topik,
        x.jmlSiswa, x.tambahan, x.accTugas, bukti.join("\n"), x.link, x.catatan, r.getString("riwayatEdit"), x.qc,
        x.durasiKoreksi, x.jarakKoreksi, x.tarifManual, x.status, x.catatanHrd, r.getString("periode"), r.getString("semester"),
        r.getString("dasar"), r.getFloat("nominalSistem"), r.getFloat("nominalFinal"), r.getString("peringatan")];
    }));
  }
  if (tab === "Evaluasi") {
    const soal = [], recs = I.semua(app, "kpg_evaluasi", "", "waktu,kode");
    st.pertanyaan.forEach((q) => soal.push(q.teks));
    recs.forEach((r) => Object.keys(I.json(r, "jawaban", {})).forEach((k) => { if (soal.indexOf(k) < 0) soal.push(k); }));
    return [A.EV_COLS.concat(soal)].concat(recs.map((r) => {
      const jwb = I.json(r, "jawaban", {});
      return [r.getString("waktu").slice(0, 19), r.getString("kode"), r.getString("sesi"), namaUntuk(r), r.getString("dariKelas"),
        r.getString("topik"), r.getString("tanggal"), r.getString("siswa"), A.toNum_(r.getString("rating")) || "", r.getString("valid"),
        r.getString("catSistem"), r.getString("catHrd"), r.getString("perangkat"), r.getString("sumber")]
        .concat(soal.map((q) => jwb[q] || ""));
    }));
  }
  if (tab === "Pelanggaran") {
    return [A.PEL_COLS.concat(["ID"])].concat(I.semua(app, "kpg_pelanggaran", "", "tanggal,kode").map((r) =>
      [r.getString("tanggal"), namaUntuk(r), r.getString("jenis"), r.getFloat("poin"), r.getFloat("denda"),
        r.getBool("integritas") ? A.YA : A.TIDAK, r.getString("keterangan"), r.getString("kode")]));
  }
  if (tab === "Reschedule") {
    const t = (ms) => J.teksWaktu_(ms);
    return [J.COL.RS].concat(I.semua(app, "kpg_reschedule", "", "kode").map((r) =>
      [r.getString("kode"), t(r.getFloat("dicatat")), r.getString("dicatatOleh"), namaUntuk(r), r.getString("kelas"),
        r.getString("topik"), t(r.getFloat("jadwal")), t(r.getFloat("aju")), r.getFloat("selisih"), r.getString("pihak"),
        r.getString("alasan"), r.getString("jelas"), r.getString("bukti"), r.getBool("lapor") ? A.YA : A.TIDAK,
        t(r.getFloat("baru")), r.getString("pengganti"), r.getFloat("usul"), r.getString("dasar"), r.getString("status"),
        r.getString("final"), r.getString("catHrd"), r.getString("diputus"), t(r.getFloat("waktuPutus"))]));
  }
  // Rekap Gaji: semua periode, satu baris per tentor per periode + baris TOTAL.
  const kolom = [["Nama Tentor", "nama"], ["Sesi Sah", "sesi"], ["Honor Mengajar", "honorSesi"], ["Tugas Siswa", "tugas"],
    ["Honor Tugas", "honorTugas"], ["Honorarium", "honorarium"], ["Pertemuan Reguler Semester s/d Periode Ini", "kumAkhir"],
    ["Bonus Pertemuan", "bonusPertemuan"], ["Rating Bintang 5 Valid", "rating5"], ["Pertemuan Dirating Bintang 5", "pertemuanRating5"],
    ["Bonus Rating", "bonusRating"], ["Kelas Semester (minimal mengajar)", "kelasSemester"], ["Rata-rata Rating", "ratingAvg"],
    ["Bonus Tentor Awards", "bonusAwards"], ["Bonus Medali", "bonusMedali"], ["Total Bruto", "bruto"],
    ["Poin Pelanggaran (semester)", "poin"], ["Status Disiplin", "disiplin"], ["Denda Periode", "denda"],
    ["Potongan Denda", "potongan"], ["Sisa Denda", "sisaDenda"], ["TOTAL DIBAYAR", "total"], ["Absen Belum di-ACC", "pending"],
    ["Keterangan", "keterangan"], ["Bank", "bank"], ["No. Rekening", "norek"], ["Nama Rekening", "namaRek"]];
  const jumlah = ["sesi", "honorSesi", "tugas", "honorTugas", "honorarium", "bonusPertemuan", "rating5", "bonusRating",
    "bonusAwards", "bonusMedali", "bruto", "denda", "potongan", "sisaDenda", "total", "pending"];
  const hasil = [["Periode"].concat(kolom.map((k) => k[0]))];
  st.periods.forEach((p) => {
    const rows = I.semua(app, "kpg_rekap", "periode = {:p}", "nama", { p: p.nama }).map((r) => I.json(r, "data", {}));
    if (!rows.length) return;
    rows.forEach((x) => hasil.push([p.nama].concat(kolom.map((k) => (x[k[1]] === undefined ? "" : x[k[1]])))));
    hasil.push([p.nama].concat(kolom.map((k) => (k[1] === "nama" ? "TOTAL"
      : jumlah.indexOf(k[1]) >= 0 ? rows.reduce((a, x) => a + (Number(x[k[1]]) || 0), 0) : ""))));
  });
  return hasil;
}

/** Tulis ulang satu tab. Aman diulang: isinya selalu keadaan terkini PocketBase. */
function tulisTab(s, id, judulTab, baris, adaTab) {
  if (!adaTab[judulTab]) {
    panggil(s, { url: urlSheets(id) + ":batchUpdate", method: "POST",
      body: JSON.stringify({ requests: [{ addSheet: { properties: { title: judulTab } } }] }) }, "membuat tab " + judulTab);
    const meta = daftarTab(s, id).filter((x) => x.title === judulTab)[0] || {};
    adaTab[judulTab] = { sheetId: meta.sheetId, rowCount: 1000, columnCount: 26 };
  }
  const lebar = baris.reduce((m, r) => Math.max(m, r.length), 1);
  const p = adaTab[judulTab];
  if (baris.length > p.rowCount || lebar > p.columnCount) {
    p.rowCount = Math.max(p.rowCount, baris.length + 200);
    p.columnCount = Math.max(p.columnCount, lebar);
    panggil(s, { url: urlSheets(id) + ":batchUpdate", method: "POST", body: JSON.stringify({ requests: [{ updateSheetProperties: {
      properties: { sheetId: p.sheetId, gridProperties: { rowCount: p.rowCount, columnCount: p.columnCount } },
      fields: "gridProperties(rowCount,columnCount)" } }] }) }, "memperbesar tab " + judulTab);
  }
  // Baris dilebarkan sama panjang supaya sisa isian lama di kanan ikut tertimpa.
  const rata = baris.map((r) => r.concat(Array(lebar - r.length).fill("")));
  // RAW: isian orang tidak pernah dibaca sebagai rumus.
  panggil(s, { url: urlSheets(id) + "/values/" + encodeURIComponent(aturanKutip(judulTab) + "!A1") + "?valueInputOption=RAW",
    method: "PUT", body: JSON.stringify({ values: rata }) }, "menulis " + judulTab);
  if (p.rowCount > baris.length) {
    panggil(s, { url: urlSheets(id) + "/values/" + encodeURIComponent(aturanKutip(judulTab) + "!A" + (baris.length + 1) + ":ZZ") + ":clear",
      method: "POST", body: "{}" }, "membersihkan " + judulTab);
  }
}

/** Kirim tab yang tertunda. paksa = abaikan jeda percobaan ulang. */
function kirimLaporan(app, paksa) {
  const st = I.setelan(app);
  const sumber = setelanSumber(st);
  const hasil = { terkirim: [], gagal: [], tertunda: 0 };
  const antrean = I.semua(app, "kpg_antrean", "", "tab").filter((r) => r.getInt("versi") > r.getInt("terkirim"));
  if (!antrean.length) return hasil;
  const s = SH.setelan(app);
  if (!sumber.reportSheetId || !IN.googleSiap(s)) {
    hasil.tertunda = antrean.length;
    return hasil;
  }
  const kunci = "kpg_kirim_laporan";
  if (Date.now() - Number(app.store().get(kunci) || 0) < 180000) return hasil;
  app.store().set(kunci, Date.now());
  try {
    let adaTab = null;
    antrean.forEach((r) => {
      if (!paksa && r.getFloat("berikutnya") > Date.now()) { hasil.tertunda++; return; }
      const tab = r.getString("tab"), versi = r.getInt("versi");
      let galat = "";
      try {
        if (!adaTab) {
          const tabs = {};
          const j = panggil(s, { url: urlSheets(sumber.reportSheetId) + "?fields=sheets(properties(sheetId,title,gridProperties(rowCount,columnCount)))" },
            "membaca spreadsheet laporan");
          (j.sheets || []).forEach((x) => {
            const g = x.properties.gridProperties || {};
            tabs[x.properties.title] = { sheetId: x.properties.sheetId, rowCount: g.rowCount || 1000, columnCount: g.columnCount || 26 };
          });
          adaTab = tabs;
        }
        tulisTab(s, sumber.reportSheetId, sumber.awalanTab + tab, barisLaporan(app, tab, st), adaTab);
      } catch (err) {
        galat = String(err.message || err).slice(0, 500);
      }
      // Dibaca ulang: keputusan baru selama pengiriman tidak boleh tertimpa.
      const x = app.findRecordById("kpg_antrean", r.id);
      if (galat) {
        const n = x.getInt("percobaan") + 1;
        x.set("percobaan", n);
        x.set("berikutnya", Date.now() + Math.min(60, Math.pow(2, n - 1)) * 60000);
        x.set("galat", galat);
        hasil.gagal.push({ tab, galat });
      } else {
        x.set("terkirim", versi);
        x.set("percobaan", 0);
        x.set("berikutnya", 0);
        x.set("galat", "");
        x.set("waktuKirim", new DateTime());
        hasil.terkirim.push(tab);
      }
      app.save(x);
    });
  } finally {
    app.store().set(kunci, 0);
  }
  return hasil;
}

module.exports = { sambungan, daftarTab, bacaNilai, aturanKutip, setelanSumber, uraiStaff, sinkronStaff, tarikKonfigurasi, sinkronJadwal, jobKalender, barisLaporan, kirimLaporan };
