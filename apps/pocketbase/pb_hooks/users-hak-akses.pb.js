/// <reference path="../pb_data/types.d.ts" />

// Pelengkap aturan akses users (migrasi 1789900000). Berlaku hanya untuk
// permintaan API dari akun non-admin; admin, superuser, dan hook server tidak
// tersentuh. Seluruh isi handler berdiri sendiri: runtime hook PocketBase tidak
// bisa membaca variabel dari lingkup file.

// Pendaftaran publik: kolom hak akses selalu dikosongkan, apa pun yang dikirim.
// Tanpa ini pendaftar bisa menitipkan mata kuliah atau akses les yang ikut
// berlaku begitu admin meng-ACC akunnya.
onRecordCreateRequest((e) => {
  const { isAdmin } = require(`${__hooks}/pcv-shared.js`);
  if (e.hasSuperuserAuth() || isAdmin(e.auth)) return e.next();

  e.record.set("disabled", true);
  e.record.set("signupPending", true);
  e.record.set("teachingSubjects", []);
  e.record.set("kelas", "");
  e.record.set("activeUntil", "");
  e.record.set("webAccess", null);
  e.record.set("aksesKhusus", null);
  e.record.set("deletedAt", "");
  e.record.set("dariLes", false);
  e.record.set("kunci", null);
  e.record.set("semesterBerakhir", "");
  e.record.set("arsipSemester", null);
  e.record.set("deviceIds", []);
  e.next();
}, "users");

onRecordUpdateRequest((e) => {
  const { isAdmin } = require(`${__hooks}/pcv-shared.js`);
  if (e.hasSuperuserAuth() || isAdmin(e.auth)) return e.next();

  const lama = e.record.original();
  const daftar = (rec) => {
    try {
      const v = JSON.parse(rec.getString("deviceIds") || "[]");
      return Array.isArray(v) ? v : [];
    } catch (_) {
      return [];
    }
  };

  // KUNCI PERANGKAT. Aturannya sama dengan login di web (AuthContext.jsx):
  // boleh menambah 1 perangkat selama slot masih ada; kalau penuh, slot paling
  // lama baru boleh diganti setelah akun menganggur seminggu. Mengosongkan atau
  // menukar daftar sesuka hati ditolak - itu tugas "Reset Device" milik admin.
  const sebelum = daftar(lama);
  const sesudah = daftar(e.record);
  if (JSON.stringify(sebelum) !== JSON.stringify(sesudah)) {
    const limit = lama.getString("role") === "student" && lama.getString("studentType") === "web" ? 2 : 1;
    const jejak = lama.getString("lastActivityAt") || lama.getString("updated") || lama.getString("created");
    const waktu = Date.parse(jejak.replace(" ", "T"));
    // 6 hari, bukan 7: memberi ruang bila jam perangkat siswa sedikit meleset.
    const menganggur = isFinite(waktu) && Date.now() - waktu > 6 * 86400000;
    const tetap = sebelum.length < limit ? sebelum
      : (menganggur ? sebelum.slice(sebelum.length - limit + 1) : null);
    const baru = sesudah[sesudah.length - 1];
    const sah = tetap !== null && sesudah.length === tetap.length + 1 &&
      JSON.stringify(sesudah.slice(0, -1)) === JSON.stringify(tetap) &&
      typeof baru === "string" && baru.length > 0 && baru.length <= 128;
    if (!sah) {
      throw new BadRequestError("Daftar perangkat hanya bisa diubah admin (Reset Device).");
    }
  }

  // Jejak "terakhir aktif" selalu memakai jam server. Kalau boleh diisi bebas,
  // memundurkannya akan membuka kunci perangkat di atas.
  if (e.record.getString("lastActivityAt") !== lama.getString("lastActivityAt")) {
    e.record.set("lastActivityAt", new DateTime());
  }

  e.next();
}, "users");
