/// <reference path="../pb_data/types.d.ts" />

// Akun portal pengajar (collection kpg_staf). Hanya email yang terdaftar di
// Staff Database (tentor aktif) atau di daftar akses (kpg_akses) yang bisa
// meminta kode dan masuk.
// require() sengaja di dalam tiap handler: handler PocketBase terisolasi.

// Minta kode: akun dibuat saat pertama kali diminta. Email tak terdaftar tetap
// mendapat jawaban yang sama (tanpa email), supaya daftar email tidak bisa ditebak.
onRecordRequestOTPRequest((e) => {
  const I = require(`${__hooks}/kepegawaian-inti.js`);
  const email = String(e.requestInfo().body.email || "").trim().toLowerCase();
  const terdaftar = I.terdaftar(e.app, email);
  if (!terdaftar) {
    e.record = null;
  } else if (!e.record) {
    let akun;
    try {
      akun = e.app.findAuthRecordByEmail("kpg_staf", email);
    } catch (_) {
      akun = new Record(e.collection);
      akun.setEmail(email);
      akun.setPassword($security.randomString(40));
      akun.set("name", terdaftar.nama);
      e.app.save(akun);
    }
    e.record = akun;
  }
  return e.next();
}, "kpg_staf");

// Berlaku untuk kata sandi, kode, dan perpanjangan token.
onRecordAuthRequest((e) => {
  const I = require(`${__hooks}/kepegawaian-inti.js`);
  if (!I.terdaftar(e.app, e.record.email().toLowerCase())) {
    throw new ForbiddenError("Email ini tidak lagi terdaftar di portal pengajar. Hubungi HRD.");
  }
  return e.next();
}, "kpg_staf");

// Email akun adalah identitas haknya: tidak boleh diganti sendiri, dan lupa
// sandi lewat kode (bukan tautan reset PocketBase).
onRecordRequestEmailChangeRequest(() => {
  throw new ForbiddenError("Email login hanya bisa diganti HRD (di Staff Database).");
}, "kpg_staf");
onRecordRequestPasswordResetRequest(() => {
  throw new ForbiddenError("Pakai \"Lupa sandi\" (kode lewat email) di halaman masuk.");
}, "kpg_staf");

// Pengirim email kode: "PCV Classroom (no-reply)". Alamat lain bisa dipakai lewat
// PCV_NOREPLY_EMAIL, asal SMTP-nya memang boleh mengirim dari alamat itu.
onMailerRecordOTPSend((e) => {
  const meta = e.app.settings().meta;
  e.message.from = { address: $os.getenv("PCV_NOREPLY_EMAIL") || meta.senderAddress, name: "PCV Classroom (no-reply)" };
  return e.next();
}, "kpg_staf");

// Buat / ganti kata sandi sendiri. Token lama hangus, jadi dibalas token baru.
routerAdd("POST", "/api/pcv/kpg/staf/sandi", (e) => {
  const body = e.requestInfo().body || {};
  const sandi = String(body.sandi || "");
  if (sandi.length < 8 || sandi.length > 70) throw new BadRequestError("Kata sandi 8 sampai 70 karakter.");
  const akun = e.app.findRecordById("kpg_staf", e.auth.id);
  akun.setPassword(sandi);
  akun.set("sandiDibuat", true);
  e.app.save(akun);
  return $apis.recordAuthResponse(e, akun, "password");
}, $apis.requireAuth("kpg_staf"));

// Email di daftar akses selalu huruf kecil (termasuk yang diisi dari dashboard).
onRecordValidate((e) => {
  const email = String(e.record.getString("email") || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BadRequestError("Email akses tidak valid.");
  e.record.set("email", email);
  return e.next();
}, "kpg_akses");
