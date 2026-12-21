/// <reference path="../pb_data/types.d.ts" />

// Modul bersama modul Event/Lomba (dimuat via require(`${__hooks}/event-shared.js`)).
//
// Tiap handler PocketBase jalan terisolasi - ia tidak bisa membaca variabel
// atau fungsi yang didefinisikan di luar bloknya. Yang bisa dipakai bersama
// hanyalah modul yang di-require DI DALAM handler, dan itulah gunanya berkas
// ini: aturan waktu ujian, pemeriksaan SEB, dan penyaring field publik ditulis
// sekali di sini, bukan disalin ke sepuluh endpoint.

// Id PocketBase selalu alfanumerik. Semua nilai yang ikut masuk ke string
// filter WAJIB lewat sini dulu - tanpa itu sebuah id berisi tanda kutip bisa
// mengubah arti filternya.
function amanId(raw) {
  return String(raw || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 60);
}

// Pembaca aman untuk field JSON: get() mengembalikan byte mentah, yang kalau
// di-iterasi keluar sebagai deretan kode karakter.
function jsonArray(record, field) {
  try {
    const v = record.getStringSlice(field);
    return Array.isArray(v) ? v.filter((x) => x) : [];
  } catch (_) {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Identitas: siapa yang sedang login
// ---------------------------------------------------------------------------
//
// Peserta lomba boleh datang dari DUA collection akun - siswa web PCV (`users`)
// atau peserta Web Olimp (`olimp_users`). Lihat catatan penyimpangan nomor 2 di
// migrasi 1786600000_event_lomba.js.
function pesertaDari(e) {
  const auth = e.auth;
  if (!auth) return null;
  let col = "";
  try { col = auth.collection().name; } catch (_) { return null; }
  if (col !== "users" && col !== "olimp_users") return null;

  // Admin PCV bukan peserta: mereka meninjau, bukan ikut lomba (PRD bagian 13).
  const role = col === "users" ? auth.getString("role") : "";
  return {
    kind: col,
    id: auth.id,
    nama: auth.getString("name"),
    email: auth.getString("email"),
    wa: auth.getString("whatsapp") || auth.getString("noWa") || "",
    asal: auth.getString("asalKampus") || auth.getString("asalKuliah") || "",
    isAdmin: role === "admin" || role === "super_admin",
  };
}

function isAdminPcv(e) {
  const auth = e.auth;
  if (!auth) return false;
  try {
    if (auth.collection().name !== "users") return false;
  } catch (_) { return false; }
  const role = auth.getString("role");
  return role === "admin" || role === "super_admin";
}

// ---------------------------------------------------------------------------
// Event
// ---------------------------------------------------------------------------
function cariEventBySlug(app, slug) {
  const s = String(slug || "").replace(/[^a-z0-9-]/gi, "").slice(0, 120);
  if (!s) return null;
  try {
    return app.findFirstRecordByData("events", "slug", s);
  } catch (_) {
    return null;
  }
}

function cariEventById(app, id) {
  const i = amanId(id);
  if (!i) return null;
  try { return app.findRecordById("events", i); } catch (_) { return null; }
}

// Tanggal PocketBase keluar sebagai "2026-08-27 10:00:00.000Z" - pakai SPASI,
// bukan "T". Date.parse() tidak wajib memahami bentuk itu, jadi string-nya
// dinormalkan dulu ke ISO. Dibaca lewat getString(), bukan getDateTime():
// bentuk objek DateTime di JSVM tidak sama di semua versi, sedangkan
// string-nya stabil.
function iso(rec, field) {
  const raw = String(rec.getString(field) || "").trim();
  if (!raw) return "";
  return raw.replace(" ", "T");
}

function ms(rec, field) {
  const t = Date.parse(iso(rec, field));
  return Number.isFinite(t) ? t : 0;
}

// Field event yang AMAN dibaca siapa pun. Kata sandi & Browser Exam Key
// sengaja tidak pernah ikut - itu sebabnya collection `events` dikunci untuk
// admin saja dan halaman publik dilayani lewat endpoint.
//
// `bolehLihatRahasia` membuka tiga keterangan yang PRD Revisi 2 bagian 3 minta
// disembunyikan dari umum: jumlah soal, cara pengerjaan, dan jumlah peserta.
// Yang boleh melihatnya cuma admin, dan peserta yang pendaftarannya sudah
// di-ACC (bagian 3.4 - orang yang sebentar lagi mengerjakan memang perlu tahu
// "30 soal, 60 menit"). Tiap keterangan juga punya saklarnya sendiri, kalau
// suatu saat admin ingin membukanya untuk umum di lomba tertentu.
function eventPublik(ev, bolehLihatRahasia) {
  const buka = !!bolehLihatRahasia;
  const bolehSoal = buka || ev.getBool("showQuestionCountPublic");
  const bolehCara = buka || ev.getBool("showMechanismPublic");
  const bolehPeserta = buka || ev.getBool("showParticipantCountPublic");

  return {
    // Dipakai halaman web untuk tahu apa yang boleh ia tampilkan, supaya ia
    // tidak menampilkan "0 soal" untuk angka yang sebenarnya disembunyikan.
    tampilkan: { jumlahSoal: bolehSoal, caraPengerjaan: bolehCara, jumlahPeserta: bolehPeserta },
    tipe: ev.getString("eventType") || "LOMBA",
    id: ev.id,
    slug: ev.getString("slug"),
    nama: ev.getString("name"),
    subjek: ev.getString("subject"),
    banner: ev.getString("bannerUrl"),
    deskripsi: ev.getString("description"),
    harga: ev.getInt("price"),
    // Kuota ikut disembunyikan bersama jumlah peserta - dari kuota orang bisa
    // menyimpulkan skala lombanya, dan PRD bagian 3.1 menyebut keduanya.
    kuota: bolehPeserta ? ev.getInt("quota") : null,
    // Tanggal dikirim sebagai ISO supaya new Date(...) di peramban membacanya
    // sama persis di semua mesin.
    bukaPendaftaran: iso(ev, "registrationOpenAt"),
    tutupPendaftaran: iso(ev, "registrationCloseAt"),
    mulaiUjian: iso(ev, "examStartAt"),
    selesaiUjian: iso(ev, "examEndAt"),
    modelWaktu: bolehCara ? (ev.getString("timingModel") || "PERSONAL_DURATION") : "",
    // Serentak: durasinya PASTI selisih mulai-selesai (itu yang ditegakkan
    // server), bukan angka durationMinutes yang bisa saja belum diisi.
    durasiMenit: bolehCara
      ? (ev.getString("timingModel") === "FIXED_WINDOW" && ms(ev, "examStartAt") && ms(ev, "examEndAt")
        ? Math.round((ms(ev, "examEndAt") - ms(ev, "examStartAt")) / 60000)
        : ev.getInt("durationMinutes"))
      : null,
    waPembayaran: ev.getString("paymentContactWa"),
    // WEB = daftar & bayar lewat web ini; GFORM = sudah daftar & bayar lewat
    // Google Form, web ini cuma untuk akun + konfirmasi admin. Kosong = WEB.
    modeDaftar: ev.getString("registrationMode") === "GFORM" ? "GFORM" : "WEB",
    gformUrl: ev.getString("gformUrl"),
    aturan: ev.getString("rulesText"),
    status: ev.getString("status"),
    hasilDirilis: iso(ev, "resultsReleasedAt") !== "",
    tanggalRilis: iso(ev, "resultsReleaseAt"),
    tampilkanPembahasan: ev.getBool("showExplanationAfterRelease"),
    peringkatPublik: ev.getBool("leaderboardPublic"),
    tampilanPeringkat: ev.getString("leaderboardDisplay") || "FULL_NAME",
    isiPengumuman: ev.getString("resultsVisibility") || "FULL",
    tinjauanSoal: !ev.getBool("hideAnswerReview"),
    // Lomba tim: satu tim mengerjakan satu lembar jawaban bersama.
    tim: ev.getBool("teamMode") ? { aktif: true, ukuran: ukuranTim(ev) } : { aktif: false, ukuran: 1 },
    penguranganSalah: penguranganSalah(ev),
    wajibSeb: ev.getBool("sebRequired"),
    // "Siap" = server punya pembanding untuk memverifikasi SEB: Config Key ATAU
    // Browser Exam Key, milik lomba ini maupun turunan dari pengaturan global.
    // Dulu cuma BEK lomba ini yang dilihat, jadi lomba yang memakai Config Key
    // (cara yang dianjurkan) tetap memperingatkan peserta "belum aktif".
    sebSiap: (() => {
      try {
        const s = sebSetelan($app, ev);
        return !!s.configKey || s.beks.length > 0;
      } catch (_) {
        return false;
      }
    })(),
  };
}

// ---------------------------------------------------------------------------
// Fase pendaftaran & ujian
// ---------------------------------------------------------------------------
//
// Status yang disimpan admin (DRAFT/PUBLISHED/...) menentukan apakah event
// TERLIHAT; yang menentukan apa yang BISA DILAKUKAN sekarang adalah jamnya.
// Keduanya sengaja dipisah supaya admin tidak perlu menekan tombol tepat pukul
// delapan pagi hanya supaya pendaftaran terbuka.
function fasePendaftaran(ev, now) {
  const buka = ms(ev, "registrationOpenAt");
  const tutup = ms(ev, "registrationCloseAt");
  if (buka && now < buka) return "BELUM_BUKA";
  if (tutup && now > tutup) return "TUTUP";
  const status = ev.getString("status");
  if (status === "DRAFT" || status === "ARCHIVED") return "TUTUP";
  if (status === "REGISTRATION_CLOSED" || status === "ONGOING" || status === "FINISHED") return "TUTUP";
  return "BUKA";
}

// Batas akhir pengerjaan untuk satu peserta.
//
//   FIXED_WINDOW      -> semua orang berhenti di jam yang sama (examEndAt)
//   PERSONAL_DURATION -> timer pribadi sejak menekan "Mulai", tapi tetap tidak
//                        boleh melewati ujung jendela besarnya
//
// Mengembalikan 0 kalau tidak ada batas yang bisa dihitung.
function batasWaktu(ev, reg) {
  const ujung = ms(ev, "examEndAt");
  if (ev.getString("timingModel") === "PERSONAL_DURATION") {
    const mulai = reg ? ms(reg, "examStartedAt") : 0;
    const menit = ev.getInt("durationMinutes");
    if (mulai && menit > 0) {
      const pribadi = mulai + menit * 60000;
      if (!ujung) return pribadi;
      return Math.min(pribadi, ujung);
    }
  }
  return ujung;
}

// Boleh mengerjakan sekarang atau tidak, beserta alasannya kalau tidak.
//
// CATATAN (keputusan PRD bagian 16.1 "late joiner"): peserta yang masuk
// terlambat pada model FIXED_WINDOW TETAP DITERIMA, dengan sisa waktu apa
// adanya. Menolaknya sama sekali menghukum orang yang koneksinya putus lima
// menit, dan sisa waktu yang berkurang sudah jadi konsekuensi yang setimpal.
function jendelaUjian(ev, reg, now) {
  const mulai = ms(ev, "examStartAt");
  const ujung = ms(ev, "examEndAt");

  if (mulai && now < mulai) {
    return { boleh: false, kode: "BELUM_MULAI", mulaiPada: mulai, pesan: "Ujian belum dimulai." };
  }
  if (ujung && now > ujung) {
    return { boleh: false, kode: "SUDAH_SELESAI", pesan: "Jendela waktu ujian sudah ditutup." };
  }
  if (reg && iso(reg, "examSubmittedAt") !== "") {
    return { boleh: false, kode: "SUDAH_KUMPUL", pesan: "Jawabanmu sudah dikumpulkan." };
  }

  const batas = batasWaktu(ev, reg);
  if (batas && now > batas) {
    return { boleh: false, kode: "WAKTU_HABIS", pesan: "Waktu pengerjaanmu sudah habis." };
  }
  return {
    boleh: true,
    kode: "BOLEH",
    batas,
    sisaDetik: batas ? Math.max(0, Math.floor((batas - now) / 1000)) : 0,
  };
}

// ---------------------------------------------------------------------------
// Pendaftaran
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Siapa yang sedang mengerjakan: lewat token berkas .seb, atau lewat login
// ---------------------------------------------------------------------------
//
// KENAPA TOKEN ADA, dan kenapa ini penting:
//
// Berkas .seb yang kita terbitkan menyalakan clearSessionOnStart dan
// examSessionClearCookiesOnStart - itu memang disengaja, supaya peserta tidak
// bisa membawa sesi lain masuk ke ruang ujian. Akibatnya SEB SELALU membuka
// halaman ujian dalam keadaan LOGOUT.
//
// Karena itu alamat mulai di berkas .seb membawa ?t=<sebConfigToken>. Token
// itulah yang mengenali pendaftaran di dalam SEB - tanpa dia, peserta yang
// sudah mendaftar dan sudah di-ACC tetap tertolak dengan pesan "belum
// terdaftar", karena dari sudut pandang server memang tidak ada siapa-siapa
// di sana. (Ini persis keluhan di PRD Revisi 2 bagian 6.2.)
//
// Token diperlakukan sebagai kredensial: acak 40 karakter, unik di database,
// dan hanya ada di dalam berkas .seb milik satu orang.
function pendaftaranDariToken(app, token) {
  const t = String(token || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 60);
  if (t.length < 20) return null;
  try {
    return app.findFirstRecordByData("event_registrations", "sebConfigToken", t);
  } catch (_) {
    return null;
  }
}

// Menyelesaikan "pendaftaran mana ini" dari salah satu dari dua jalur, lalu
// memeriksa kelayakannya.
//
// Mengembalikan { reg } kalau lolos, atau { tolak: { status, kode, message } }.
// Kode penolakannya SENGAJA dibedakan satu per satu (PRD Revisi 2 bagian 6.3):
// "belum login", "belum terdaftar", "belum di-ACC", dan "ditolak" adalah empat
// keadaan yang berbeda, dan satu pesan generik untuk keempatnya membuat peserta
// maupun admin tidak tahu harus berbuat apa.
function pendaftaranUntuk(e, ev, token) {
  const lewatToken = pendaftaranDariToken(e.app, token);
  // Lomba tim mengenali ORANGNYA, bukan pendaftarannya: token berkas .seb
  // milik satu pendaftaran, jadi tidak bisa membedakan tiga anggota - dan
  // kunci perangkat serta nama penjawab bergantung pada siapa yang membuka.
  if (lewatToken && modeTim(ev)) {
    return { tolak: {
      status: 401,
      kode: "PERLU_MASUK",
      message: "Lomba ini berformat tim: masuk dengan akunmu sendiri lewat Pusat Ujian, bukan dengan berkas lama.",
    } };
  }
  if (lewatToken) {
    if (lewatToken.getString("event") !== ev.id) {
      return { tolak: {
        status: 403,
        kode: "TOKEN_LOMBA_LAIN",
        message: "Berkas konfigurasi yang kamu jalankan milik lomba lain. Unduh berkas untuk lomba ini dari halaman pendaftaranmu.",
      } };
    }
    return periksaKelayakan(lewatToken, "token");
  }

  // Token diberikan tapi tidak dikenali - jangan diam-diam jatuh ke jalur login,
  // karena pesannya jadi menyesatkan ("masuk dulu" padahal dia sedang di dalam
  // SEB dan tidak punya cara untuk login).
  if (String(token || "").trim() !== "") {
    return { tolak: {
      status: 403,
      kode: "TOKEN_TIDAK_DIKENAL",
      message: "Berkas konfigurasi ini tidak dikenali server - mungkin pendaftarannya sudah dihapus, atau berkasnya sudah lama. Unduh ulang dari halaman lomba.",
    } };
  }

  const peserta = pesertaDari(e);
  if (!peserta) {
    return { tolak: {
      status: 401,
      kode: "PERLU_MASUK",
      message: "Masuk dulu dengan akunmu untuk membuka lomba ini.",
    } };
  }
  const reg = cariPendaftaran(e.app, ev.id, peserta);
  if (!reg) {
    return { tolak: {
      status: 404,
      kode: "BELUM_DAFTAR",
      message: modeTim(ev)
        ? "Akun ini belum terdaftar di sebuah tim untuk lomba tersebut."
        : "Akun ini belum terdaftar di lomba tersebut.",
    } };
  }
  const layak = periksaKelayakan(reg, "login");
  if (layak.tolak || !modeTim(ev)) {
    if (!layak.tolak) layak.peserta = peserta;
    return layak;
  }
  // Lomba tim: sertakan baris anggotanya, karena kunci perangkat dan nama
  // penjawab melekat padanya.
  const anggota = pastikanAnggota(e.app, ev, reg, peserta);
  if (!anggota) {
    return { tolak: {
      status: 404,
      kode: "BELUM_DAFTAR",
      message: "Akun ini bukan anggota tim yang terdaftar di lomba tersebut.",
    } };
  }
  layak.anggota = anggota;
  layak.peserta = peserta;
  return layak;
}

function periksaKelayakan(reg, jalur) {
  if (iso(reg, "deletedAt") !== "") {
    return { tolak: {
      status: 403,
      kode: "PENDAFTARAN_DIHAPUS",
      message: "Pendaftaran ini sudah dihapus admin. Hubungi admin kalau menurutmu ini keliru.",
    } };
  }
  const status = reg.getString("paymentStatus");
  if (status === "REJECTED") {
    const alasan = reg.getString("rejectionReason");
    return { tolak: {
      status: 403,
      kode: "DITOLAK",
      message: "Pendaftaranmu untuk lomba ini ditolak admin."
        + (alasan ? " Alasan: " + alasan : ""),
    } };
  }
  if (status !== "APPROVED") {
    return { tolak: {
      status: 403,
      kode: "BELUM_ACC",
      // Kalimatnya netral: di lomba mode Google Form tidak ada pembayaran
      // yang ditunggu, cuma konfirmasi admin.
      message: "Pendaftaranmu untuk lomba ini belum dikonfirmasi admin.",
    } };
  }
  return { reg, jalur };
}

// Catatan diagnostik saat sebuah permintaan ujian ditolak (PRD Revisi 2 bagian
// 6.3). Ditulis ke log server, BUKAN dikirim ke peserta - isinya untuk admin
// yang menelusuri keluhan, dan peserta sudah dapat pesannya sendiri.
function catatTolakan(ev, tolak, tambahan) {
  try {
    console.log("[event-seb] ditolak: " + JSON.stringify({
      lomba: ev ? ev.getString("slug") : "?",
      kode: tolak.kode,
      status: tolak.status,
      detail: tambahan || {},
    }));
  } catch (_) { /* log tidak boleh menjatuhkan permintaan */ }
}

function cariPendaftaran(app, eventId, peserta) {
  if (!peserta) return null;
  const ev = amanId(eventId);
  const uid = amanId(peserta.id);
  if (!ev || !uid) return null;
  const kolom = peserta.kind === "users" ? "user" : "olimpUser";
  try {
    const baris = app.findRecordsByFilter(
      "event_registrations",
      "event = '" + ev + "' && " + kolom + " = '" + uid + "'",
      "-created",
      1,
      0,
    );
    if (baris[0]) return baris[0];
  } catch (_) { /* lanjut: mungkin anggota tim */ }

  // Bukan pemilik pendaftaran - bisa jadi anggota tim yang memakainya. Pada
  // lomba individual tidak ada baris anggota, jadi jalur ini selalu kosong.
  const anggota = cariAnggota(app, ev, peserta);
  if (anggota) {
    try { return app.findRecordById("event_registrations", anggota.getString("registration")); } catch (_) { /* tim sudah dihapus */ }
  }
  return null;
}

// ---------------------------------------------------------------------------
// MODE TIM
// ---------------------------------------------------------------------------
//
// Tim = satu pendaftaran yang dipakai bersama; `event_team_members` mencatat
// siapa saja yang boleh memakainya dan kunci perangkat masing-masing. Lihat
// migrasi 1789100000_event_tim.js untuk alasan model datanya.

function modeTim(ev) {
  return ev.getBool("teamMode");
}

// Anggota paling banyak per tim; bawaan 3, dibatasi 2..10.
function ukuranTim(ev) {
  const n = ev.getInt("teamSize");
  return n >= 2 ? Math.min(n, 10) : 3;
}

function kolomPeserta(peserta) {
  return peserta.kind === "users" ? "user" : "olimpUser";
}

// Baris anggota milik satu orang di satu lomba (atau null).
function cariAnggota(app, eventId, peserta) {
  if (!peserta) return null;
  const ev = amanId(eventId);
  const uid = amanId(peserta.id);
  if (!ev || !uid) return null;
  try {
    return app.findRecordsByFilter(
      "event_team_members",
      "event = '" + ev + "' && " + kolomPeserta(peserta) + " = '" + uid + "'",
      "",
      1,
      0,
    )[0] || null;
  } catch (_) {
    return null;
  }
}

// Semua anggota satu tim, urut menurut waktu ditambahkan.
function anggotaTim(app, reg) {
  try {
    return app.findRecordsByFilter(
      "event_team_members",
      "registration = '" + amanId(reg.id) + "'",
      "created",
      50,
      0,
    );
  } catch (_) {
    return [];
  }
}

// Pemilik pendaftaran (ketua) otomatis menjadi anggota begitu ia pertama kali
// membuka lomba tim: admin yang membuat tim cukup menambahkan TEMAN-temannya,
// dan tidak mungkin lupa memasukkan ketuanya. Orang lain yang bukan anggota
// tidak pernah sampai ke sini - cariPendaftaran sudah menolaknya.
function pastikanAnggota(app, ev, reg, peserta) {
  const ada = cariAnggota(app, ev.id, peserta);
  if (ada) return ada;
  const kolom = kolomPeserta(peserta);
  if (reg.getString(kolom) !== peserta.id) return null;
  try {
    const baris = new Record(app.findCollectionByNameOrId("event_team_members"));
    baris.set("event", ev.id);
    baris.set("registration", reg.id);
    baris.set(kolom, peserta.id);
    baris.set("nama", String(peserta.nama || peserta.email || "").slice(0, 160));
    app.save(baris);
    return baris;
  } catch (_) {
    // Balapan dua permintaan pertama: indeks unik menolak yang kedua - ambil
    // baris yang sudah dibuat yang pertama.
    return cariAnggota(app, ev.id, peserta);
  }
}

// Kunci perangkat anggota untuk permintaan SELAIN "mulai/gabung". Berbeda dari
// lomba individual (di sana penanda yang kosong dilewatkan), di tim keduanya
// ditolak: anggota yang belum bergabung belum punya perangkat terdaftar, dan
// penanda yang tidak dikirim berarti permintaannya bukan dari layar ujian.
//
// Mengembalikan null kalau lolos, atau { status, kode, message }.
function periksaPerangkatTim(anggota, sidik) {
  const terkunci = anggota.getString("deviceId");
  if (!terkunci) {
    return {
      status: 403,
      kode: "BELUM_GABUNG",
      message: "Gabung ke tim dulu: tekan tombol Gabung di layar ujian supaya perangkat ini tercatat.",
    };
  }
  if (!sidik || terkunci !== sidik) {
    return {
      status: 403,
      kode: "DEVICE_LAIN",
      message: "Perangkat ini bukan perangkat yang kamu pakai bergabung ke tim. Kalau kamu memang berganti perangkat, minta admin melakukan Reset Perangkat untukmu.",
    };
  }
  return null;
}

// Ringkasan tim untuk layar: nama tim dan siapa saja yang sudah bergabung.
// Hanya nama dan status bergabung - tidak ada email, WhatsApp, atau perangkat.
function ringkasTim(app, reg, anggotaSaya) {
  const baris = anggotaTim(app, reg);
  const anggota = baris.map((a) => ({
    id: a.id,
    nama: a.getString("nama") || "Anggota",
    bergabung: a.getString("deviceId") !== "",
    saya: !!anggotaSaya && a.id === anggotaSaya.id,
  }));
  // Ketua (pemilik pendaftaran) baru punya baris anggota saat ia pertama
  // membuka lomba. Sebelum itu ia tetap anggota tim, jadi ditampilkan - kalau
  // tidak, teman setim melihat tim "kurang satu orang" yang sebenarnya lengkap.
  const kolom = reg.getString("user") ? "user" : "olimpUser";
  const ketuaAda = baris.some((a) => a.getString(kolom) === reg.getString(kolom));
  if (!ketuaAda) {
    anggota.unshift({ id: null, nama: reg.getString("pesertaNama") || "Ketua", bergabung: false, saya: false });
  }
  // Ketua = orang yang namanya tercatat di pendaftaran. Dikirim sebagai nama
  // supaya layar bisa menandainya tanpa membuka id akun.
  return {
    nama: reg.getString("teamName") || reg.getString("pesertaNama"),
    ketua: reg.getString("pesertaNama"),
    anggota: anggota,
  };
}

// ---------------------------------------------------------------------------
// Membentuk tim: mencari akun dan menambah anggota
// ---------------------------------------------------------------------------
//
// Dipakai tiga pintu - ketua saat mendaftar, ketua sesudahnya (selama ujian
// belum dimulai), dan admin kapan saja - supaya aturannya tidak bisa berbeda
// antar-pintu: satu orang satu tim, ukuran tim, dan akun yang sah.

// Akun peserta dari email atau Login ID. Siswa PCV boleh dicari dengan
// keduanya, peserta Olimp hanya dengan email. Akun admin, pengajar, dan yang
// sudah dihapus tidak pernah cocok. Nilai dikirim sebagai parameter, tidak
// disambung ke filter.
//
// HURUF BESAR-KECIL DIABAIKAN, dan itu disengaja: "=" di SQLite membedakannya,
// padahal email diketik apa adanya saat orang mendaftar ("Budi@Gmail.com"),
// sementara ketua mengetik email temannya sesuka tangannya. Operator "~"
// (LIKE) tidak membedakan huruf, tapi mencocokkan SEBAGIAN teks ("ani@x.id"
// cocok dengan "dani@x.id") - jadi hasilnya hanya dipakai sebagai kandidat, lalu
// dicocokkan persis (tanpa beda huruf) di sini. Tanpa itu, anggota dengan email
// berhuruf besar tidak pernah ketemu.
function cariAkunPeserta(app, identitas) {
  const v = String(identitas || "").trim().toLowerCase().slice(0, 200);
  if (v.length < 3) return null;
  const persis = (daftar, kolom) =>
    daftar.find((r) => kolom.some((k) => String(r.getString(k) || "").trim().toLowerCase() === v)) || null;

  try {
    const kandidat = app.findRecordsByFilter(
      "users",
      "(email ~ {:v} || userId ~ {:v}) && role = 'student' && deletedAt = ''",
      "",
      50,
      0,
      { v: v },
    );
    const u = persis(kandidat, ["email", "userId"]);
    if (u) return { kind: "users", id: u.id, nama: u.getString("name"), email: u.getString("email") };
  } catch (_) { /* bukan siswa PCV */ }
  try {
    const kandidat = app.findRecordsByFilter(
      "olimp_users",
      "email ~ {:v} && deletedAt = ''",
      "",
      50,
      0,
      { v: v },
    );
    const o = persis(kandidat, ["email"]);
    if (o) return { kind: "olimp_users", id: o.id, nama: o.getString("name"), email: o.getString("email") };
  } catch (_) { /* tidak ada */ }
  return null;
}

// Pendaftaran milik orang itu yang MASIH berlaku di lomba ini (bukan yang
// ditolak, dibatalkan, atau dihapus), atau null.
function pendaftaranAktifOrang(app, eventId, orang) {
  const reg = cariPendaftaran(app, eventId, orang);
  if (!reg) return null;
  if (iso(reg, "deletedAt") !== "") return null;
  const st = reg.getString("paymentStatus");
  if (st === "REJECTED" || st === "CANCELLED") return null;
  return reg;
}

// Jumlah anggota tim termasuk ketua, walau baris ketua belum dibuat.
function jumlahAnggotaTim(app, reg) {
  const baris = anggotaTim(app, reg);
  const kolom = reg.getString("user") ? "user" : "olimpUser";
  const ketuaAda = baris.some((a) => a.getString(kolom) === reg.getString(kolom));
  return baris.length + (ketuaAda ? 0 : 1);
}

// Menambahkan satu orang ke tim. Mengembalikan { ok: true, orang } atau
// { ok: false, status, message } - pemanggil yang memutuskan cara
// menampilkannya.
function tambahAnggotaTim(app, ev, reg, identitas) {
  const orang = cariAkunPeserta(app, identitas);
  if (!orang) {
    return { ok: false, status: 404, message: "Tidak ada akun peserta dengan email/Login ID \"" + String(identitas).trim().slice(0, 80) + "\". Anggota harus sudah punya akun PCV atau Web Olimp." };
  }
  const kolom = kolomPeserta(orang);

  const sudah = cariAnggota(app, ev.id, orang);
  if (sudah) {
    return {
      ok: false,
      status: 409,
      message: sudah.getString("registration") === reg.id
        ? orang.nama + " sudah menjadi anggota tim ini."
        : orang.nama + " sudah menjadi anggota tim lain di lomba ini.",
    };
  }
  const milikSendiri = pendaftaranAktifOrang(app, ev.id, orang);
  if (milikSendiri && milikSendiri.id !== reg.id) {
    return { ok: false, status: 409, message: orang.nama + " sudah mendaftar sendiri di lomba ini, jadi tidak bisa dimasukkan ke tim." };
  }

  const adalahKetua = reg.getString(kolom) === orang.id;
  if (!adalahKetua && jumlahAnggotaTim(app, reg) >= ukuranTim(ev)) {
    return { ok: false, status: 409, message: "Tim ini sudah penuh (" + ukuranTim(ev) + " orang)." };
  }

  try {
    const baris = new Record(app.findCollectionByNameOrId("event_team_members"));
    baris.set("event", ev.id);
    baris.set("registration", reg.id);
    baris.set(kolom, orang.id);
    baris.set("nama", String(orang.nama || orang.email || "").slice(0, 160));
    app.save(baris);
  } catch (err) {
    return { ok: false, status: 409, message: "Gagal menambahkan " + (orang.nama || "anggota") + " (mungkin baru saja masuk tim lain)." };
  }
  return { ok: true, orang: orang };
}

// Nama tim yang sah: 3-60 karakter, dan belum dipakai tim lain di lomba ini
// (tanpa membedakan huruf besar-kecil). `kecuali` = id pendaftaran yang sedang
// mengganti namanya sendiri. Mengembalikan pesan galat, atau "" kalau sah.
function periksaNamaTim(app, ev, nama, kecuali) {
  const n = String(nama || "").trim();
  if (n.length < 3) return "Nama tim minimal 3 karakter.";
  if (n.length > 60) return "Nama tim paling panjang 60 karakter.";
  try {
    const semua = app.findRecordsByFilter(
      "event_registrations",
      "event = '" + amanId(ev.id) + "' && deletedAt = ''",
      "",
      1000,
      0,
    );
    const kecil = n.toLowerCase();
    if (semua.some((r) => r.id !== kecuali && r.getString("teamName").trim().toLowerCase() === kecil)) {
      return "Nama tim \"" + n + "\" sudah dipakai tim lain. Pilih nama lain.";
    }
  } catch (_) { /* tanpa pembanding, lolos */ }
  return "";
}

// Mengisi satu baris pendaftaran dari biodata yang dikirim. Dipakai dua pintu:
// mendaftar dengan akun yang sudah ada, dan buat-akun-sekaligus-daftar (mode
// Google Form). Status selalu mulai dari nol, apa pun yang dikirim browser.
function isiPendaftaran(reg, ev, peserta, body) {
  reg.set("event", ev.id);
  reg.set(peserta.kind === "users" ? "user" : "olimpUser", peserta.id);
  reg.set("pesertaNama", String(body.nama || peserta.nama || "").slice(0, 160));
  reg.set("pesertaEmail", peserta.email);
  reg.set("pesertaWa", String(body.whatsapp || peserta.wa || "").slice(0, 40));
  reg.set("pesertaAsal", String(body.asal || peserta.asal || "").slice(0, 200));
  reg.set("contactInfo", {
    catatan: String(body.catatan || "").slice(0, 1000),
    semester: String(body.semester || "").slice(0, 20),
  });
  // Selalu mulai dari nol, apa pun yang dikirim browser.
  reg.set("paymentStatus", "PENDING_PAYMENT");
  reg.set("rejectionReason", "");
  reg.set("approvedBy", "");
  reg.set("deviceId", "");
  reg.set("deviceResetPending", false);
  reg.set("score", null);
  reg.set("rank", null);
  // Token unduhan berkas .seb - personal, jadi berkas orang lain tidak bisa
  // diambil dengan menebak alamat.
  // Token dibuat SEKALI dan tidak pernah diganti selama pendaftarannya hidup
  // (PRD Revisi 2 bagian 6.3). Kalau ia digenerate ulang tiap kali, berkas .seb
  // yang sudah terlanjur diunduh peserta mendadak tidak berlaku tanpa sebab
  // yang bisa mereka lihat.
  if (!reg.getString("sebConfigToken")) {
    reg.set("sebConfigToken", $security.randomString(40));
    reg.set("configTokenGeneratedAt", new Date().toISOString());
  }
  reg.set("deletedAt", null);
}

// Hasil satu peserta, disaring menurut "yang diumumkan" (nilai & peringkat /
// peringkat saja / nilai saja). Dipakai /api/event/hasil dan /api/event/detail
// supaya keduanya tidak bisa berbeda. Yang tidak boleh dilihat peserta TIDAK
// dikirim sama sekali (null), bukan sekadar disembunyikan di layar.
function hasilPeserta(app, ev, reg) {
  let peringkatTotal = 0;
  try {
    peringkatTotal = app.findRecordsByFilter(
      "event_registrations",
      "event = '" + amanId(ev.id) + "' && paymentStatus = 'APPROVED' && examSubmittedAt != ''"
      + " && deletedAt = '' && disqualified = false",
      "",
      0,
      0,
    ).length;
  } catch (_) { peringkatTotal = 0; }

  const isi = ev.getString("resultsVisibility") || "FULL";
  const lihatSkor = isi !== "RANK_ONLY";
  const lihatRank = isi !== "SCORE_ONLY";

  return {
    isiPengumuman: isi,
    skor: lihatSkor ? reg.getInt("score") : null,
    totalPoin: lihatSkor ? reg.getInt("totalPoints") : null,
    peringkat: lihatRank ? reg.getInt("rank") : null,
    dariPeserta: lihatRank ? peringkatTotal : null,
    // Keputusan panitia di luar jawaban - ditampilkan apa adanya supaya
    // peserta tahu kenapa skornya berbeda dari hitungan jawabannya. Angkanya
    // ikut disembunyikan kalau nilai memang tidak diumumkan.
    penyesuaian: lihatSkor ? Math.round(Number(reg.getFloat("pointAdjustment")) || 0) : 0,
    catatanPoin: lihatSkor ? reg.getString("adjustmentNote") : "",
    didiskualifikasi: reg.getBool("disqualified"),
    alasanDiskualifikasi: reg.getString("disqualifiedReason"),
    sudahKumpul: iso(reg, "examSubmittedAt") !== "",
  };
}

function hitungTerdaftar(app, eventId) {
  const ev = amanId(eventId);
  if (!ev) return 0;
  try {
    // Yang menghabiskan kuota: yang sudah bayar/di-ACC dan yang masih menunggu
    // pembayaran. Yang ditolak, dibatalkan, dan dihapus mengembalikan kursinya.
    return app.findRecordsByFilter(
      "event_registrations",
      "event = '" + ev + "' && paymentStatus != 'REJECTED' && paymentStatus != 'CANCELLED'"
      + " && deletedAt = ''",
      "",
      0,
      0,
    ).length;
  } catch (_) {
    return 0;
  }
}

function soalEvent(app, eventId) {
  const ev = amanId(eventId);
  if (!ev) return [];
  try {
    return app.findRecordsByFilter("event_questions", "event = '" + ev + "'", "orderIndex,created", 0, 0);
  } catch (_) {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Safe Exam Browser
// ---------------------------------------------------------------------------
//
// Pengaturan SEB dibaca berlapis: yang diisi di event dipakai, yang dikosongkan
// jatuh ke pengaturan global `olimp_seb`. Dengan begitu admin cukup mengisi hal
// yang memang berbeda untuk lomba ini saja (PRD bagian 5.2).
// Satu kotak isian bisa memuat beberapa kunci - dipisah baris baru, koma, atau
// spasi. Yang bukan heksadesimal 64 karakter dibuang diam-diam: itu biasanya
// keterangan yang ikut tersalin ("Windows:", "macOS 3.2", dst).
function pisahKunci(teks) {
  return String(teks || "")
    .split(/[\s,;]+/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => /^[0-9a-f]{64}$/.test(s));
}

function sebSetelan(app, ev) {
  let global = null;
  try {
    global = app.findRecordsByFilter("olimp_seb", "id != ''", "", 1, 0)[0] || null;
  } catch (_) { global = null; }

  const g = (field) => (global ? global.getString(field) : "");
  const pilih = (dariEvent, dariGlobal) => (dariEvent !== "" ? dariEvent : dariGlobal);

  const izin = jsonArray(ev, "sebAllowedUrls");
  const izinGlobal = global ? jsonArray(global, "allowedUrls") : [];

  return {
    wajib: ev.getBool("sebRequired"),
    // Beberapa Browser Exam Key sekaligus - satu per baris. BEK memuat versi
    // SEB, jadi tiap platform/versi menghasilkan nilai berbeda untuk berkas
    // konfigurasi yang sama; menerima hanya satu berarti mengunci semua
    // peserta yang build SEB-nya tidak persis sama dengan komputer admin.
    beks: pisahKunci(pilih(ev.getString("sebBrowserExamKey"), g("browserExamKey"))),
    // Config Key TIDAK memuat versi SEB, jadi satu nilai berlaku untuk semua
    // platform. Ini jalan keluar yang lebih rapi daripada mendaftar BEK satu
    // per satu.
    configKey: pisahKunci(pilih(ev.getString("sebConfigKey"), g("configKey")))[0] || "",
    quitPassword: pilih(ev.getString("sebQuitPassword"), g("quitPassword")),
    adminPassword: pilih(ev.getString("sebAdminPassword"), g("adminPassword")),
    allowedUrls: izin.length ? izin : izinGlobal,
    izinkanKalkulator: ev.getBool("sebAllowCalculator"),
    installer: {
      windows: g("installerWindows"),
      mac: g("installerMac"),
      ipad: g("installerIpad"),
    },
    sebVersion: g("sebVersion"),
  };
}

// Membuktikan permintaan ini benar-benar datang dari SEB dengan berkas
// konfigurasi yang kita terbitkan.
//
// SEB mengirim header X-SafeExamBrowser-RequestHash = SHA256(alamat penuh + BEK).
// Server menghitung ulang nilai yang sama lalu membandingkannya.
//
// Mengembalikan null kalau lolos, atau { pesan, kode } kalau ditolak.
function periksaSeb(e, ev, setelan) {
  if (!setelan.wajib) return null;
  // Tanpa satu pun kunci tidak ada pembanding, jadi tidak ada yang bisa
  // dibuktikan. Membiarkan lewat lebih jujur daripada menolak semua orang atas
  // dasar yang tidak bisa diperiksa - halaman admin sudah memperingatkan bahwa
  // penjagaannya belum benar-benar hidup.
  if (!setelan.beks.length && !setelan.configKey) return null;

  // Kuncinya `message`, BUKAN `pesan`: seluruh endpoint lain memakai `message`,
  // dan pembaca di sisi web (panggilEvent) juga membaca `message`. Kalau di
  // sini berbeda, penolakan SEB sampai ke peserta sebagai "Permintaan gagal."
  // tanpa keterangan apa pun - persis pada saat mereka paling butuh tahu.
  const hashBek = e.request.header.get("X-SafeExamBrowser-RequestHash") || "";
  const hashConfig = e.request.header.get("X-SafeExamBrowser-ConfigKeyHash") || "";
  if (!hashBek && !hashConfig) {
    return {
      kode: "SEB_REQUIRED",
      message: "Soal lomba ini hanya bisa dibuka lewat Safe Exam Browser. Jalankan berkas konfigurasi yang kamu unduh dari halaman pendaftaranmu.",
    };
  }

  // Alamat yang dihitung SEB adalah alamat https publik, bukan yang dilihat
  // PocketBase di belakang Caddy - lihat alamatSebKandidat di pcv-shared.js.
  const pcv = require(`${__hooks}/pcv-shared.js`);
  const kandidat = pcv.alamatSebKandidat(e.app, e);

  // Config Key diperiksa lebih dulu: satu nilai berlaku untuk semua platform,
  // jadi kalau admin sudah mengisinya, ini jalur yang paling mungkin cocok.
  if (pcv.hashSebCocok(kandidat, setelan.configKey, hashConfig)) return null;
  // Kalau tidak, cukup SALAH SATU Browser Exam Key yang terdaftar cocok.
  for (let i = 0; i < setelan.beks.length; i += 1) {
    if (pcv.hashSebCocok(kandidat, setelan.beks[i], hashBek)) return null;
  }

  return {
    kode: "SEB_MISMATCH",
    message: "Berkas konfigurasi SEB yang kamu pakai belum terdaftar untuk lomba ini. Beri tahu admin versi SEB yang kamu pakai (Windows/Mac/iPad) supaya kuncinya ditambahkan.",
  };
}

// ---------------------------------------------------------------------------
// Penilaian
// ---------------------------------------------------------------------------
//
// Dihitung server, dan HANYA dipanggil saat hasil dirilis. Selama belum
// dirilis, skor sengaja tidak pernah ada di mana pun yang bisa dibaca peserta -
// itu inti PRD bagian 11.1 (mencegah peserta yang selesai duluan membocorkan
// jawaban ke yang masih mengerjakan).
// Pengurangan per jawaban salah (bilangan bulat >= 0) yang diatur admin.
function penguranganSalah(ev) {
  return Math.max(0, Math.round(Number(ev.getFloat("wrongPenalty")) || 0));
}

function nilaiSatu(app, reg, soal, penalti) {
  const rid = amanId(reg.id);
  let jawaban = [];
  try {
    jawaban = app.findRecordsByFilter("event_answers", "registration = '" + rid + "'", "", 0, 0);
  } catch (_) { jawaban = []; }

  const pilihan = {};
  jawaban.forEach((j) => { pilihan[j.getString("question")] = j.getString("selectedAnswer"); });

  let skor = 0;
  let total = 0;
  let benar = 0;
  let bonus = 0;
  let salah = 0;
  soal.forEach((q) => {
    const poin = q.getInt("points") || 1;
    total += poin;
    const tepat = pilihan[q.id] && pilihan[q.id] === q.getString("correctAnswer");
    if (tepat) {
      skor += poin;
      benar += 1;
    } else if (q.getBool("bonus")) {
      // Soal dibonuskan panitia: semua peserta mendapat poinnya.
      skor += poin;
      bonus += 1;
    } else if (pilihan[q.id]) {
      // Dijawab tapi salah. Tidak dijawab = tidak dikurangi.
      salah += 1;
    }
  });
  const pengurangan = salah * (penalti || 0);
  skor -= pengurangan;
  // Tambah/kurang poin dari panitia (mis. kamera tidak terlihat). Skor akhir
  // tidak pernah di bawah nol.
  const penyesuaian = Math.round(Number(reg.getFloat("pointAdjustment")) || 0);
  skor = Math.max(0, skor + penyesuaian);
  return { skor, total, benar, bonus, salah, pengurangan, penyesuaian, dijawab: Object.keys(pilihan).filter((k) => pilihan[k]).length };
}

// Menyimpan SATU jawaban tim dengan pemeriksaan versi yang atomik.
//
// Dua anggota bisa menjawab nomor yang sama di detik yang sama - tidak jarang,
// karena mereka sering membahasnya bersama. Memeriksa lalu menulis sebagai dua
// langkah terpisah membiarkan keduanya lolos pemeriksaan yang sama, dan yang
// menulis belakangan diam-diam menimpa yang pertama - persis yang mau dicegah.
// Maka baca-periksa-tulis dikerjakan DI DALAM SATU TRANSAKSI. Dan kalau tetap
// ada yang kalah berebut membuat baris pertama (indeks unik per pendaftaran dan
// soal menolak yang kedua), pekerjaannya diulang sekali: kali ini barisnya
// sudah ada, jadi yang kalah mendapat 409 yang jelas, bukan galat umum.
//
// `dasar` = waktu jawaban nomor ini yang terakhir DILIHAT pengirim ("" kalau
// ia melihatnya masih kosong). Mengembalikan { status, body }.
function simpanJawabanTim(app, reg, soal, pilih, dasar, oleh) {
  const rid = amanId(reg.id);
  const qid = amanId(soal.id);

  const kerja = (a) => {
    let baris = null;
    try {
      baris = a.findRecordsByFilter(
        "event_answers",
        "registration = '" + rid + "' && question = '" + qid + "'",
        "",
        1,
        0,
      )[0] || null;
    } catch (_) { baris = null; }

    if (baris) {
      const pilihSekarang = baris.getString("selectedAnswer");
      const padaSekarang = iso(baris, "answeredAt");
      // Sudah sama persis - tidak ada yang perlu ditulis, penjawab asli tetap.
      if (pilihSekarang === pilih && pilih !== "") {
        return { status: 200, body: { ok: true, pada: padaSekarang, oleh: baris.getString("answeredBy") } };
      }
      // Sudah ada jawaban yang lebih baru dari yang dilihat pengirim.
      if (padaSekarang !== "" && padaSekarang !== dasar) {
        return {
          status: 409,
          body: {
            kode: "BERUBAH",
            message: "Temanmu baru saja mengisi nomor ini. Jawaban terbarunya ditampilkan; ubah lagi kalau kamu memang tidak setuju.",
            pilih: pilihSekarang,
            oleh: baris.getString("answeredBy"),
            pada: padaSekarang,
          },
        };
      }
    } else {
      baris = new Record(a.findCollectionByNameOrId("event_answers"));
      baris.set("registration", reg.id);
      baris.set("question", soal.id);
    }
    baris.set("selectedAnswer", pilih);
    baris.set("answeredAt", new Date().toISOString());
    baris.set("answeredBy", oleh);
    a.save(baris);
    return { status: 200, body: { ok: true, pada: iso(baris, "answeredAt"), oleh: oleh } };
  };

  let hasil = null;
  try {
    app.runInTransaction((tx) => { hasil = kerja(tx); });
  } catch (_) {
    // Kalah berebut membuat baris pertama: ulangi sekali, sekarang barisnya ada.
    hasil = null;
    app.runInTransaction((tx) => { hasil = kerja(tx); });
  }
  return hasil;
}

// Menyusulkan jawaban yang belum sampai ke server.
//
// Jawaban disimpan satu per satu lewat /api/event/jawab selama ujian. Kalau
// satu panggilan itu gagal (koneksi putus sesaat, server sibuk), jawabannya
// cuma ada di layar peserta - dan tanpa jalan pulih, skornya terhitung nol.
// Saat mengumpulkan, layar mengirim SELURUH jawaban yang ia pegang; di sini
// yang belum ada atau berbeda ditulis.
//
// Yang boleh ditulis cuma pilihan A-E untuk soal milik lomba ini. Pemanggil
// bertanggung jawab memeriksa SEB, perangkat, dan jendela waktunya.
//
// MODE TIM (`opsi.hanyaKosong`): layar yang ketinggalan tidak boleh menimpa
// jawaban yang sudah diisi teman setim - di tim, "yang berbeda" hampir selalu
// berarti temannya yang lebih baru, bukan layar ini yang benar. Jadi hanya
// nomor yang masih kosong di server yang diisi. `opsi.oleh` mencatat siapa.
function simpanJawabanSusulan(app, reg, soalList, peta, opsi) {
  const hanyaKosong = !!(opsi && opsi.hanyaKosong);
  const oleh = opsi && opsi.oleh ? String(opsi.oleh).slice(0, 160) : "";
  const rid = amanId(reg.id);
  if (!rid || !peta || typeof peta !== "object") return 0;

  let ada = [];
  try {
    ada = app.findRecordsByFilter("event_answers", "registration = '" + rid + "'", "", 0, 0);
  } catch (_) { ada = []; }
  const sekarang = {};
  ada.forEach((j) => { sekarang[j.getString("question")] = j; });

  const col = app.findCollectionByNameOrId("event_answers");
  let ditulis = 0;
  soalList.forEach((q) => {
    const pilih = String(peta[q.id] || "").toUpperCase();
    if (["A", "B", "C", "D", "E"].indexOf(pilih) === -1) return;
    const lama = sekarang[q.id];
    if (lama && lama.getString("selectedAnswer") === pilih) return;
    if (hanyaKosong && lama && lama.getString("selectedAnswer") !== "") return;
    const baris = lama || new Record(col);
    if (!lama) {
      baris.set("registration", reg.id);
      baris.set("question", q.id);
    }
    baris.set("selectedAnswer", pilih);
    baris.set("answeredAt", new Date().toISOString());
    if (oleh) baris.set("answeredBy", oleh);
    app.save(baris);
    ditulis += 1;
  });
  return ditulis;
}

// Apakah dua lomba bisa dibuka dengan berkas .seb yang sama?
//
// Dipakai Pusat Ujian untuk memperingatkan lebih awal. Peserta yang sedang
// menjalankan berkas milik lomba A lalu menekan tombol lomba B akan ditolak
// `periksaSeb` dengan SEB_MISMATCH - penolakan yang benar, tapi datang pada
// saat paling buruk: setelah ia mengira ujiannya sudah dimulai.
//
// Yang menentukan cocok-tidaknya cuma kuncinya, bukan pengaturan lain: itulah
// yang sungguh-sungguh diperiksa `periksaSeb`. Kalau admin memakai satu Config
// Key untuk semua lomba (cara yang paling lapang), semua lomba jadi setara dan
// satu berkas cukup untuk semuanya.
function kunciSetara(app, eventIdA, evB) {
  const evA = cariEventById(app, eventIdA);
  if (!evA || !evB) return false;
  const a = sebSetelan(app, evA);
  const b = sebSetelan(app, evB);

  if (a.configKey !== "" && a.configKey === b.configKey) return true;

  // Tanpa Config Key, satu berkas baru berlaku di dua lomba kalau daftar
  // Browser Exam Key-nya benar-benar bersinggungan.
  const punyaB = {};
  b.beks.forEach((k) => { punyaB[k] = true; });
  return a.beks.some((k) => punyaB[k] === true);
}

// Identitas yang dicetak sebagai tanda air di layar ujian.
//
// Tiga potong, dan ketiganya ada alasannya:
//   - nama  : yang langsung dikenali manusia saat melihat fotonya
//   - email : pembeda kalau ada dua peserta bernama sama
//   - kode  : delapan huruf pertama id pendaftaran. Nama dan email bisa
//             terpotong di tepi foto; kode yang pendek jauh lebih besar
//             peluangnya tercetak utuh di suatu tempat pada potongan mana pun,
//             dan tetap menunjuk ke satu baris pendaftaran.
//
// `aktif` mengikuti saklar per lomba. Ditulis sebagai `watermarkOff` di basis
// data - bukan `watermarkOn` - supaya nilai bawaan boolean PocketBase (false)
// berarti tanda airnya MENYALA. Lomba yang dibuat sebelum saklar ini ada, dan
// baris apa pun yang lupa diisi, otomatis jatuh ke sisi yang melindungi.
//
// Di lomba tim tanda air memuat orang yang SEDANG membuka (`orang`), bukan
// pemilik pendaftarannya: tiga laptop satu tim harus tertandai tiga nama yang
// berbeda, supaya tangkapan layar yang beredar bisa ditelusuri ke laptopnya.
function tandaAirDari(ev, reg, orang) {
  return {
    aktif: !ev.getBool("watermarkOff"),
    nama: orang && orang.nama ? orang.nama : reg.getString("pesertaNama"),
    email: orang && orang.email ? orang.email : reg.getString("pesertaEmail"),
    kode: String(reg.id || "").slice(0, 8).toUpperCase(),
  };
}

module.exports = {
  amanId,
  penguranganSalah,
  hasilPeserta,
  jsonArray,
  pesertaDari,
  isAdminPcv,
  cariEventBySlug,
  cariEventById,
  eventPublik,
  fasePendaftaran,
  batasWaktu,
  jendelaUjian,
  cariPendaftaran,
  modeTim,
  ukuranTim,
  kolomPeserta,
  cariAnggota,
  cariAkunPeserta,
  pendaftaranAktifOrang,
  jumlahAnggotaTim,
  tambahAnggotaTim,
  periksaNamaTim,
  anggotaTim,
  pastikanAnggota,
  periksaPerangkatTim,
  ringkasTim,
  pendaftaranDariToken,
  pendaftaranUntuk,
  catatTolakan,
  hitungTerdaftar,
  isiPendaftaran,
  soalEvent,
  sebSetelan,
  kunciSetara,
  tandaAirDari,
  periksaSeb,
  nilaiSatu,
  simpanJawabanSusulan,
  simpanJawabanTim,
  ms,
  iso,
};
