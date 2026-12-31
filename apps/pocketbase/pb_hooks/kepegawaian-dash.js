// DASHBOARD TENTOR: beban mengajar, kapasitas, nama alias, dan reschedule.
// Aturan poin & pencocokan nama ada di kepegawaian-jadwal.js (salinan kode lama).

const I = require(`${__hooks}/kepegawaian-inti.js`);
const J = require(`${__hooks}/kepegawaian-jadwal.js`);

const s = I.s;
const badan = (e) => e.requestInfo().body || {};

/** Aturan dashboard = bawaan, ditimpa yang disimpan HRD. */
function aturan(st) {
  const o = {};
  J.ATUR_AWAL.forEach((r) => { o[r[0]] = r[1]; });
  const d = st.data.dash || {};
  Object.keys(d).forEach((k) => { if (k in o && d[k] !== "") o[k] = d[k]; });
  return o;
}

function tentorTampil(app) {
  return I.semua(app, "kpg_tentor", "aktif = true", "nama").map((r) => ({ r, p: I.json(r, "profil", {}) }))
    .filter((x) => x.p.tampil !== false && x.p.adaDiStaff !== false)
    .map((x) => ({ kunci: x.r.getString("kunci"), nama: x.r.getString("nama"), email: x.r.getString("email"),
      sejak: x.r.getString("mengajarSejak"), tahun: x.p.tahun || "", univ: x.p.univ || "", offline: x.p.offline || "",
      cluster: x.p.cluster || [], bidang: x.p.bidang || "" }));
}

function cariTentor(app, kunci) {
  const r = I.satu(app, "kpg_tentor", "kunci = {:k}", { k: s(kunci) });
  if (!r) throw new BadRequestError("Tentor tidak ditemukan di Staff Database.");
  return r;
}

function rsKeObj(r, nama) {
  const o = { id: r.getString("kode"), dicatat: r.getFloat("dicatat"), oleh: r.getString("dicatatOleh"),
    tentorKunci: r.getString("tentor"), tentor: nama[r.getString("tentor")] || r.getString("nama") };
  ["kelas", "topik", "pihak", "alasan", "jelas", "bukti", "pengganti", "dasar", "status", "catHrd", "diputus"]
    .forEach((k) => { o[k] = r.getString(k); });
  ["jadwal", "aju", "selisih", "baru", "usul", "waktuPutus"].forEach((k) => { o[k] = r.getFloat(k); });
  o.lapor = r.getBool("lapor");
  o.final = r.getString("final") === "" ? null : Number(r.getString("final"));
  return o;
}

/** Total poin per tentor pada semester kalender berjalan, dari kpg_pelanggaran. */
function poinSemester(app, sem) {
  const o = {};
  I.semua(app, "kpg_pelanggaran", "", "tanggal,kode").forEach((r) => {
    const ms = J.bacaWaktu_(r.getString("tanggal"));
    if (!ms || ms < sem.dari || ms >= sem.sampai) return;
    const x = o[r.getString("tentor")] = o[r.getString("tentor")] || { poin: 0, daftar: [] };
    x.poin += r.getFloat("poin");
    x.daftar.push({ tgl: ms, jenis: r.getString("jenis"), poin: r.getFloat("poin") });
  });
  return o;
}

function data(e) {
  const { app, st, h } = I.wajib(e, "lihat");
  const now = Date.now(), cfg = aturan(st), tentor = tentorTampil(app);
  const alias = I.semua(app, "kpg_alias", "", "tulis").map((r) => ({ tulis: r.getString("tulis"), nama: r.getString("nama") }));
  const rentang = J.rentang_(now), awal = rentang[5].dari, akhir = rentang[4].sampai, sem = rentang[3];
  const editBerkas = {};
  let semuaJob = [];
  I.semua(app, "kpg_sumber").forEach((r) => {
    editBerkas[r.getString("idSumber")] = Date.parse(r.getString("diedit")) || 0;
    if (r.getBool("pakai")) semuaJob = semuaJob.concat(I.json(r, "jobs", []));
  });
  // job tanpa tanggal hanya dihitung bila file jadwalnya masih dipakai semester ini
  const jobs = semuaJob.filter((j) => (j.mulai ? j.mulai >= awal && j.mulai < akhir : (editBerkas[j.idSumber] || 0) >= sem.dari - 45 * J.HARI));
  const peta = J.petakanJob_(jobs, J.buatPencocok_(tentor, alias));
  const kap = {};
  I.semua(app, "kpg_kapasitas").forEach((r) => { kap[r.getString("tentor")] = { n: r.getFloat("kap"), c: r.getString("catatan") }; });
  const nama = I.petaNama(I.daftarTentor(app));
  const rs = I.semua(app, "kpg_reschedule").map((r) => rsKeObj(r, nama));
  const poin = poinSemester(app, sem);
  const tunggu = {}, jmlRs = {};
  rs.forEach((r) => {
    const k = r.tentorKunci;
    if (r.status === J.R_TUNGGU) tunggu[k] = (tunggu[k] || 0) + r.usul;
    if (r.status !== J.R_BATAL && r.pihak === "Tentor" && r.aju >= sem.dari && r.aju < sem.sampai) jmlRs[k] = (jmlRs[k] || 0) + 1;
  });
  const ringkas = (j) => [j.mulai, j.selesai, j.kelas, j.topik, j.jenis, j.lokasi,
    j.sumber === "Privat" ? "https://docs.google.com/spreadsheets/d/" + j.idSumber : "",
    [j.catatan, j.gabung ? "Tercatat di 2 jadwal pada jam yang sama" : ""].filter(String).join("; "), j.bentrok ? 1 : 0];
  const kapDefault = Number(cfg[J.K.KAP]) || 3;

  return e.json(200, {
    // peran: dipakai halaman untuk tombolnya; jabatan: yang ditampilkan.
    aku: { nama: h.nama, peran: h.hrd ? "HRD" : "Manager",
      jabatan: h.peran === "WEB_DEVELOPER" ? "Web Developer" : h.peran === "CEO" ? "CEO" : h.hrd ? "HRD" : "Manager" },
    now, rentang, kapDefault, batasJam: Number(cfg[J.K.JAM]) || 120,
    sinkron: (I.json(st.rec, "status", {}).jadwal) || null,
    boot: { alasan: J.ALASAN, pihak: J.PIHAK, tanpa: J.A_TANPA, lapor: [J.A_SAKIT, J.A_KELUARGA],
      status: { tercatat: J.R_TERCATAT, tunggu: J.R_TUNGGU, setuju: J.R_SETUJU, batal: J.R_BATAL } },
    tentor: tentor.map((t) => {
      const k = t.kunci, p = poin[k] || { poin: 0, daftar: [] };
      return Object.assign({}, t, {
        kap: kap[k] ? kap[k].n : kapDefault, kapKhusus: !!kap[k], kapCat: kap[k] ? kap[k].c : "",
        jobs: (peta.per[t.nama] || []).map(ringkas), poin: p.poin, daftarPoin: p.daftar, tunggu: tunggu[k] || 0,
        tingkat: J.tingkat_(p.poin), nRs: jmlRs[k] || 0,
      });
    }),
    ragu: peta.ragu, otomatis: peta.otomatis,
    kosong: peta.kosong.filter((j) => j.mulai > now).slice(0, 100).map(ringkas),
    rs: rs.sort((a, b) => b.dicatat - a.dicatat).slice(0, 300).map((r) => Object.assign(r, { klarifikasi: J.batasKlarifikasi_(r.dicatat) })),
  });
}

function kapasitas(e) {
  const { app, h } = I.wajib(e, "input");
  const d = badan(e), t = cariTentor(app, d.tentor);
  const kosong = d.nilai === "" || d.nilai === null || d.nilai === undefined, n = Number(d.nilai);
  if (!kosong && !(n >= 0 && n <= 30)) throw new BadRequestError("Kapasitas harus angka 0 sampai 30.");
  let r = I.satu(app, "kpg_kapasitas", "tentor = {:t}", { t: t.getString("kunci") });
  if (kosong) {
    if (r) app.delete(r);
  } else {
    r = r || I.baru(app, "kpg_kapasitas", { tentor: t.getString("kunci") });
    r.set("nama", t.getString("nama"));
    r.set("kap", n);
    r.set("catatan", s(d.catatan, 200));
    r.set("oleh", h.nama);
    app.save(r);
  }
  return e.json(200, { ok: true });
}

/** tentor: kunci tentor | "-" (bukan tentor) | "" (hapus pencocokan) */
function alias(e) {
  const { app, h } = I.wajib(e, "input");
  const d = badan(e), tulis = s(d.tulis, 120), k = J.kunciNama_(tulis);
  if (!k) throw new BadRequestError("Nama kosong.");
  const tujuan = s(d.tentor);
  let r = I.satu(app, "kpg_alias", "kunci = {:k}", { k });
  if (!tujuan) {
    if (r) app.delete(r);
  } else {
    r = r || I.baru(app, "kpg_alias", { kunci: k });
    r.set("tulis", tulis);
    r.set("nama", tujuan === "-" ? "-" : cariTentor(app, tujuan).getString("nama"));
    r.set("oleh", h.nama);
    app.save(r);
  }
  return e.json(200, { ok: true });
}

// ------------------------------------------------------------ reschedule ----
function rapikan(d) {
  return { tentor: s(d.tentor), kelas: s(d.kelas), topik: s(d.topik), jadwal: J.bacaWaktu_(s(d.jadwal, 16)), aju: J.bacaWaktu_(s(d.aju, 16)),
    pihak: s(d.pihak), alasan: s(d.alasan), jelas: s(d.jelas, 1000), bukti: s(d.bukti, 500), lapor: d.lapor === true,
    baru: J.bacaWaktu_(s(d.baru, 16)), pengganti: s(d.pengganti, 200) };
}

/** Pratinjau poin untuk formulir. Aturannya sama persis dengan saat disimpan. */
function nilai(e) {
  const { st } = I.wajib(e, "input");
  return e.json(200, J.nilaiReschedule_(rapikan(badan(e)), aturan(st)));
}

const html = (v) => String(v === null || v === undefined ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Email gagal tidak boleh menggagalkan pencatatan; pesannya dikembalikan ke layar. */
function kirimEmail(app, ke, subjek, sapa, isi) {
  if (!ke.length) return "Tidak ada alamat email tujuan.";
  try {
    const meta = app.settings().meta;
    app.newMailClient().send(new MailerMessage({
      from: { address: meta.senderAddress, name: meta.senderName },
      to: ke.map((a) => ({ address: a })),
      subject: subjek,
      html: '<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #eee;border-top:4px solid #8B0000;border-radius:12px"><p>' +
        html(sapa) + "</p>" + isi + '<p style="color:#666">PCV Classroom</p></div>',
    }));
    return "";
  } catch (err) {
    return "Email gagal dikirim: " + String(err.message || err).slice(0, 200);
  }
}

function rincian(o) {
  const b = [["ID", o.id], ["Tentor", o.tentor], ["Kelas", o.kelas + (o.topik ? " - " + o.topik : "")],
    ["Jadwal asli", J.waktuManusia_(o.jadwal)], ["Diajukan", J.waktuManusia_(o.aju) + " (" + o.selisih + " jam sebelumnya)"],
    ["Alasan", o.alasan + (o.jelas ? ": " + o.jelas : "")], ["Dasar", o.dasar]];
  return '<table style="font-size:14px;border-collapse:collapse">' + b.map((x) =>
    '<tr><td style="padding:4px 14px 4px 0;color:#666;vertical-align:top">' + x[0] + '</td><td style="padding:4px 0">' + html(x[1]) + "</td></tr>").join("") + "</table>";
}

function emailHrd(app) {
  let daftar = I.semua(app, "kpg_staf", "peran = 'HRD'");
  if (!daftar.length) daftar = I.semua(app, "kpg_staf", "peran = 'CEO'");
  return daftar.map((a) => a.email()).filter(String);
}

function catat(e) {
  const { app, st, h } = I.wajib(e, "input");
  const d = badan(e), o = rapikan(d), cfg = aturan(st), now = Date.now();
  const t = cariTentor(app, o.tentor);
  if (!o.kelas) throw new BadRequestError("Kelas belum diisi.");
  if (J.PIHAK.indexOf(o.pihak) < 0) throw new BadRequestError("Pilih siapa yang meminta reschedule.");
  if (o.pihak === "Tentor" && J.ALASAN.indexOf(o.alasan) < 0) throw new BadRequestError("Pilih alasannya.");
  if (o.pihak !== "Tentor") { o.alasan = "-"; o.lapor = false; }
  if (o.bukti && !/^https?:\/\//i.test(o.bukti)) throw new BadRequestError("Link bukti harus diawali https://");
  if (o.aju > now + 10 * 60000) throw new BadRequestError("Waktu pengajuan tidak boleh di masa depan.");
  const n = J.nilaiReschedule_(o, cfg);
  if (n.salah) throw new BadRequestError(n.salah);

  const kunciTentor = t.getString("kunci");
  const kunciSesi = [kunciTentor, o.jadwal, J.norm_(o.kelas)].join("|");
  let kode = "", ulang = false;
  app.runInTransaction((tx) => {
    const ada = I.satu(tx, "kpg_reschedule", "kunciSesi = {:k} && status != {:b}", { k: kunciSesi, b: J.R_BATAL });
    if (ada) {
      // tombol Simpan tertekan dua kali / jaringan putus: kembalikan catatan yang sama
      if (ada.getFloat("aju") === o.aju && ada.getString("pihak") === o.pihak && ada.getString("alasan") === o.alasan &&
        ada.getString("dicatatOleh") === h.nama) {
        kode = ada.getString("kode");
        ulang = true;
        return;
      }
      throw new BadRequestError("Reschedule untuk sesi ini sudah pernah dicatat (" + ada.getString("kode") + ").");
    }
    kode = I.nomorBaru(tx, "RS-", 4, "kpg_reschedule");
    tx.save(I.baru(tx, "kpg_reschedule", {
      kode, kunciSesi, tentor: kunciTentor, nama: t.getString("nama"), kelas: o.kelas, topik: o.topik, jadwal: o.jadwal, aju: o.aju,
      selisih: n.selisih, pihak: o.pihak, alasan: o.alasan, jelas: o.jelas, bukti: o.bukti, lapor: o.lapor, baru: o.baru,
      pengganti: o.pengganti, usul: n.poin, dasar: n.dasar, status: n.status, dicatatOleh: h.nama, dicatat: now,
    }));
    I.tandai(tx, "Reschedule");
  });

  let email = "";
  if (!ulang && n.status === J.R_TUNGGU) {
    const info = Object.assign({ id: kode }, o, { tentor: t.getString("nama"), selisih: n.selisih, dasar: n.dasar });
    if (st.data.emailHrd !== false) {
      kirimEmail(app, emailHrd(app), "Perlu persetujuan: reschedule " + info.tentor + " (" + n.poin + " poin)", "Halo HRD,",
        rincian(info) + "<p>Buka halaman Dashboard Tentor, tab Reschedule, untuk memutuskan.</p>");
    }
    if (st.data.emailTentor !== false && n.poin > 0) {
      email = !t.getString("email") ? "Email tentor kosong di Staff Database, jadi pemberitahuan belum terkirim."
        : kirimEmail(app, [t.getString("email")], "Pemberitahuan reschedule: usulan " + n.poin + " poin", "Halo " + info.tentor + ",",
          "<p>Reschedule kamu sudah dicatat dengan <b>usulan " + n.poin + " poin pelanggaran</b>. Poin ini belum berlaku sampai diputuskan HRD.</p>" +
          rincian(info) + "<p>Kalau ada yang perlu diklarifikasi atau ada bukti tambahan, hubungi HRD paling lambat <b>" +
          J.waktuManusia_(J.batasKlarifikasi_(now)).replace(/ \d\d\.\d\d$/, "") + "</b> (3 hari kerja).</p>");
    }
  }
  return e.json(200, { ok: true, id: kode, poin: n.poin, status: n.status, email });
}

function cariRs(app, kode) {
  const r = I.satu(app, "kpg_reschedule", "kode = {:k}", { k: kode });
  if (!r) throw new NotFoundError("Data tidak ditemukan.");
  return r;
}

function tulisPutusan(app, r, status, poin, catatan, oleh) {
  r.set("status", status);
  r.set("final", String(poin));
  r.set("catHrd", catatan);
  r.set("diputus", oleh);
  r.set("waktuPutus", Date.now());
  app.save(r);
  I.tandai(app, "Reschedule");
}

/** Input boleh membatalkan catatan yang belum diputuskan (salah input). */
function batal(e) {
  const { app, h } = I.wajib(e, "input");
  const kode = s(e.request.pathValue("kode"), 40);
  app.runInTransaction((tx) => {
    const r = cariRs(tx, kode);
    if (r.getString("status") !== J.R_TUNGGU && r.getString("status") !== J.R_TERCATAT) {
      throw new BadRequestError("Sudah diputuskan HRD, tidak bisa dibatalkan dari sini.");
    }
    tulisPutusan(tx, r, J.R_BATAL, 0, "Dibatalkan (salah input)", h.nama);
  });
  return e.json(200, { ok: true });
}

/**
 * Khusus HRD. Keputusan, pelanggaran, rekap, dan penanda antrean laporan
 * disimpan dalam SATU transaksi; Google tidak disentuh di sini.
 */
function putuskan(e) {
  const { app, st, h } = I.wajib(e, "hrd");
  const d = badan(e), kode = s(e.request.pathValue("kode"), 40);
  const setuju = d.setuju === true, poin = Number(d.poin), catatan = s(d.catatan, 500);
  if (setuju && !(poin >= 0 && poin <= 12 && Math.floor(poin) === poin)) throw new BadRequestError("Poin harus bilangan bulat 0 sampai 12.");

  let info = null;
  app.runInTransaction((tx) => {
    const r = cariRs(tx, kode);
    if (r.getString("status") !== J.R_TUNGGU) throw new BadRequestError("Sudah diputuskan sebelumnya. Muat ulang dulu.");
    info = rsKeObj(r, I.petaNama(I.daftarTentor(tx)));
    if (setuju && poin > 0) {
      const tanggal = I.A.keyTanggal_(new Date(info.aju));
      // kode = ID reschedule: indeks unik menjamin poin tidak pernah tercatat dua kali
      if (!I.satu(tx, "kpg_pelanggaran", "kode = {:k}", { k: info.id })) {
        tx.save(I.baru(tx, "kpg_pelanggaran", {
          kode: info.id, tentor: info.tentorKunci, nama: info.tentor, tanggal,
          jenis: info.alasan === J.A_TANPA ? J.JENIS_TANPA : J.JENIS_TELAT, poin, denda: 0, integritas: false, oleh: h.nama,
          keterangan: "[" + info.id + "] " + info.kelas + (info.topik ? " (" + info.topik + ")" : "") + ", jadwal asli " +
            J.waktuManusia_(info.jadwal) + ", diajukan " + J.waktuManusia_(info.aju) + ". " + info.dasar + "." + (catatan ? " HRD: " + catatan : ""),
        }));
      }
      I.tandai(tx, "Pelanggaran");
      I.perbaruiUntuk(tx, st, tanggal);
    }
    tulisPutusan(tx, r, setuju ? J.R_SETUJU : J.R_BATAL, setuju ? poin : 0, catatan, h.nama);
  });

  let email = "", total = 0;
  if (setuju && poin > 0) {
    const sem = J.semester_(Date.now());
    total = (poinSemester(app, sem)[info.tentorKunci] || { poin }).poin;
    const t = I.satu(app, "kpg_tentor", "kunci = {:k}", { k: info.tentorKunci });
    if (st.data.emailTentor !== false) {
      email = !t || !t.getString("email") ? "Email tentor kosong di Staff Database, jadi peringatan belum terkirim."
        : kirimEmail(app, [t.getString("email")], "Peringatan: " + poin + " poin pelanggaran (total " + total + ")", "Halo " + info.tentor + ",",
          "<p>HRD sudah memutuskan <b>" + poin + " poin pelanggaran</b> untuk reschedule berikut.</p>" + rincian(info) +
          (catatan ? "<p>Catatan HRD: " + html(catatan) + "</p>" : "") + "<p>Total poin semester ini: <b>" + total + "</b> (" +
          J.tingkat_(total).label + ").</p>");
    }
  }
  return e.json(200, { ok: true, total, tingkat: J.tingkat_(total).label, email });
}

function sinkron(e) {
  const { app } = I.wajib(e, "input");
  return e.json(200, require(`${__hooks}/kepegawaian-google.js`).sinkronJadwal(app, false));
}

module.exports = { aturan, tentorTampil, data, kapasitas, alias, nilai, catat, batal, putuskan, sinkron };
