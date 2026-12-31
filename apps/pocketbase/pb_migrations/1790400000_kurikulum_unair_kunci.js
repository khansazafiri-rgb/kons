/// <reference path="../pb_data/types.d.ts" />

// KURIKULUM FK UNAIR SEMESTER 1-7, SISTEM KUNCI, DAN AKHIR SEMESTER
//
// 1. Mata kuliah dipetakan ke semester sesuai sheet "Kurikulum FK UNAIR".
// 2. Tujuh bab Patologi Klinik yang tersimpan di Endokrin dipindah ke tempatnya
//    (isinya ikut pindah), bab "Endokrin" (PK) dan "Kromosom, Gen" ditambahkan.
// 3. Kunci akses soal tahun sebelumnya: users.kunci, pesanan kunci di les_orders.
// 4. Akhir semester: users.semesterBerakhir dan users.arsipSemester.
// 5. Isi awal Syarat dan Ketentuan.
//
// Tidak ada akun atau soal yang dihapus.

const PINDAH_PK = [
  "Autoimun disease", "Tumor Markers", "Laboratory Testing Diabetes Mellitus", "Laboratory Testing Thyroid",
  "Hipersensitivitas", "Analisis Cairan Tubuh", "Covid-19",
];

const SEMESTER = {
  1: ["Anatomi", "Fisiologi"],
  2: ["Histologi", "Biologi Kedokteran", "Tramed 1"],
  3: ["Farmakologi", "Biokimia", "Mikrobiologi", "Parasitologi", "Patologi Anatomi", "Patologi Klinik"],
  4: ["Social Aspect of Medicine", "Kardiorespi", "Muskuloskeletal", "Endokrin", "Gastrohepatoenterologi", "Growth and Development", "Tramed 2"],
  5: ["Hematologi & Imunologi", "Neuropsikiatri", "Sistem Indra", "Sistem Ginjal", "Sistem Reproduksi", "GELS 1", "Tramed 3"],
  6: ["IPD", "IKA", "Neuropsiki-rehab", "Manajemen Pelayanan Kesehatan", "Kedokteran Tropis", "Tramed 4", "GELS 2", "IKM-KP 2"],
  7: ["Forensik dan medikolegal", "Ilmu Bedah", "Obgyn", "Ilmu Penunjang Klinik", "CCS (tramed)", "Ilmu Penyakit Indera"],
};

// [review ujian teori, review ujian praktikum] menurut baris "Review" di sheet.
// Dipakai hanya untuk mata kuliah yang belum diatur admin.
const REVIEW = {
  "Biologi Kedokteran": [2, 0], "Farmakologi": [2, 0], "Biokimia": [2, 0], "Mikrobiologi": [2, 0],
  "Parasitologi": [3, 0], "Patologi Anatomi": [1, 0], "Patologi Klinik": [1, 0], "Social Aspect of Medicine": [2, 0],
  "Kardiorespi": [1, 0], "Muskuloskeletal": [1, 0], "Endokrin": [1, 0], "Gastrohepatoenterologi": [1, 0],
  "Growth and Development": [1, 0], "Hematologi & Imunologi": [1, 0], "Neuropsikiatri": [1, 0], "Sistem Indra": [1, 0],
  "Sistem Ginjal": [1, 0], "Sistem Reproduksi": [1, 0], "GELS 1": [1, 0], "IPD": [1, 0], "IKA": [1, 0],
  "Neuropsiki-rehab": [1, 0], "Manajemen Pelayanan Kesehatan": [2, 0], "Kedokteran Tropis": [1, 0], "GELS 2": [1, 0],
  "IKM-KP 2": [1, 0], "Forensik dan medikolegal": [1, 0], "Ilmu Bedah": [1, 0], "Obgyn": [1, 0],
  "Ilmu Penunjang Klinik": [1, 0], "Ilmu Penyakit Indera": [1, 0],
  "Tramed 1": [0, 1], "Tramed 2": [0, 1], "Tramed 3": [0, 1], "Tramed 4": [0, 1], "CCS (tramed)": [0, 1],
};

// Hanya ada review di sheet: tidak ditawarkan kelas teorinya.
const TANPA_TEORI = ["Tramed 1", "Tramed 2", "Social Aspect of Medicine", "Manajemen Pelayanan Kesehatan"];

const PERSETUJUAN = [
  "Saya telah memeriksa rincian pesanan dan menyetujui Syarat dan Ketentuan Kelas PCV Classroom, termasuk aturan pembatalan dan penggunaan materi.",
  "Saya memahami bahwa jika semua siswa terlambat, tentor mulai merekam kelas setelah 10 menit, kecuali kami menyepakati opsi menunggu. Jam selesai tetap dan satu sesi terpakai.",
  "Saya akan mengurus jadwal hanya melalui manajer. Saya memahami batas 3 pengajuan reschedule per semester, tenggat H-5, dan pengecualian pada poin nomor 4.",
  "Saya memahami bahwa tidak semua soal otomatis terbuka setelah mendaftar: soal tahun sebelumnya dibuka dengan kunci, dan cicil bab hanya untuk materi teori yang saya ambil.",
];

const TNC = `Berlaku untuk kelas Reguler, Privat, Semi Privat, dan Premium. Semua waktu mengikuti WIB. Baca ketentuan ini bersama rincian pesanan sebelum melunasi biaya kelas.

1. Pesanan dan jadwal resmi
- Sebelum membayar, periksa program, format kelas, jumlah dan durasi sesi, periode semester, fasilitas, serta harga di menu Checkout. Jika ada perbedaan, hubungi manajer melalui kontak resmi pada pesanan.
- Bayar hanya melalui kanal resmi PCV dan simpan buktinya.
- Sebelum kelas dimulai, manajer menyusun jadwal secara keseluruhan (langsung dalam 1 semester/1 blok penuh) dan membagikannya melalui Google Calendar.
- Siswa bisa mengakses jadwal keseluruhan tersebut.
- Jika akses jadwal bermasalah, segera beritahu manajer.
- Cocokkan tanggal, jam, dan lokasi jadwal les dengan agenda pribadi siswa.
- Konfirmasikan atau laporkan jika ada bentrok jadwal dalam 2 × 24 jam sejak jadwal keseluruhan diterima. Contoh di grup kelas siswa: "oke kak jadwal google calendar sejauh ini aman".
- Jika tidak ada tanggapan dalam 2 × 24 jam untuk jadwal, manajer men-fix-kan jadwal final.
- Penyesuaian jadwal setelah pemeriksaan awal tidak mengurangi jatah reschedule siswa (diatur dalam poin nomor 3).
- Khusus Kelas By Request, manajer mengupayakan menetapkan jadwal sesuai dengan request siswa, namun jika tidak bisa sesuai karena kesibukan tentor/jumlah ruangan yang tidak mencukupi maka bisa didiskusikan kembali dengan siswa.
- Hanya manajer yang dapat menetapkan atau mengubah jadwal.
- Siswa dilarang membuat janji kelas langsung dengan tentor. Kesepakatan pribadi tidak mengubah jadwal resmi.
- Untuk menambah sesi, isi kembali menu Checkout dan konfirmasi pada manajer agar jadwal dan tentor dapat ditetapkan.

2. Keterlambatan di kelas offline (tatap muka)
- Jika setidaknya satu siswa sudah hadir, tentor memulai kelas tepat waktu. Jika semua terlambat, tentor menunggu paling lama 10 menit. Begitu siswa pertama tiba dalam masa tunggu, kelas langsung dimulai. Jika belum ada yang hadir setelah 10 menit, berlaku salah satu ketentuan berikut, sesuai kesepakatan tentor dengan siswa.
A. Kelas direkam melalui Zoom (standard). Tentor langsung mengajar dan merekam penjelasan sampai sesi berakhir, meski tidak ada siswa yang hadir. Siswa yang datang terlambat dapat langsung bergabung. PCV membagikan rekaman zoom kepada siswa.
B. Menunggu siswa pertama (atas kesepakatan). Jika seluruh peserta dan tentor telah menyepakatinya sebelum sesi, tentor menunggu siswa pertama, lalu membahas satu topik terjadwal sesuai sisa waktu dengan tetap merekam melalui zoom. Jika tidak ada yang hadir hingga sesi berakhir, sesi tetap terhitung terpakai dengan tetap membagikan rekaman zoom.
- Jam selesai tetap sama. Kedua pilihan terhitung satu sesi. Materi yang belum selesai akibat keterlambatan siswa tidak otomatis mendapat sesi tambahan gratis, kecuali terdapat keadaan darurat dan gangguan dari pihak PCV mengikuti poin nomor 4 dan 5.

Contoh kelas Histologi Darah dan Imun offline: jadwal 18 Januari 2027, pukul 16.00–18.00, semua siswa baru tiba pukul 16.30.
Pilihan A: tentor mulai mengajar dan merekam pukul 16.10. Siswa mengikuti kelas sejak pukul 16.30 hingga 18.00 dan bisa menonton rekaman zoom pada 20 menit pertama pembahasan yang terlewat.
Pilihan B: tentor baru mulai pukul 16.30 dengan merekam kelas lewat zoom. Waktu belajar tersisa 90 menit. Kelas berakhir pukul 18.00 meski topik belum selesai dan rekaman zoom tetap dibagikan.

3. Jatah reschedule atas permintaan siswa
- Setelah jadwal dikonfirmasi, 1 kelompok siswa dapat mengajukan maksimal 3 kali reschedule per semester (hanya berlaku pada semester daftar, tidak terakumulasi pada semester selanjutnya) untuk seluruh kelas PCV yang diikuti. Satu permintaan untuk satu sesi dihitung satu kali.
- Batas pengajuan adalah H-5 pukul 23.59 WIB berdasarkan hari kalender. Untuk sesi 18 Januari 2027, kirim paling lambat 13 Januari 2027 pukul 23.59 WIB. Kirim nama, kelas, jadwal awal, alasan yang dapat dijelaskan, dan dua alternatif waktu kepada manajer. Contohnya benturan praktikum/kuliah wajib atau perubahan jadwal ujian.
- Pengajuan reschedule yang melebihi batas waktu/jatah reschedule tidak diproses, kecuali sesuai poin nomor 4 (keadaan mendadak dan darurat).
- Jadwal lama tetap berlaku sampai manajer menyetujui dan mengonfirmasi perubahan dan memperbarui Google Calendar. Persetujuan bergantung pada ketersediaan tentor dan ruang.
- Untuk kelas kelompok, satu perwakilan mengirim persetujuan semua peserta. Jadi jatah reschedule 3x per semester berlaku untuk 1 kelompok.

4. Keadaan kahar dan dispensasi darurat
- Keadaan kahar (force majeure) adalah peristiwa di luar kendali yang tidak dapat diperkirakan atau dihindari secara wajar dan benar-benar menghalangi kelas. Contohnya banjir yang memutus akses, gempa, kebakaran, penutupan wilayah oleh otoritas, atau gangguan jaringan luas yang menghalangi kelas daring.
- Dispensasi darurat dapat diberikan untuk kecelakaan, sakit akut yang menghambat kehadiran, keluarga inti meninggal atau membutuhkan pertolongan segera, serta ujian atau penugasan kuliah/akademik/klinis wajib yang baru diumumkan setelah batas H-5.
- Lupa jadwal, bangun kesiangan, macet rutin, dan agenda pribadi biasa tidak termasuk force majeure.
- Hubungi manajer sesegera mungkin saat aman. Sertakan bukti sewajarnya bila tersedia, misalnya pengumuman kampus. Jika disetujui manajer, batas H-5 dan jatah reschedule tidak berlaku.

5. Pelaksanaan kelas dan tanggung jawab PCV
- Kelas online dimulai sesuai jadwal. Periksa tautan, perangkat, dan koneksi sebelum kelas. Laporkan kendala kepada manajer saat terjadi.
- Jika kelas online berjalan sesuai jadwal, ketidakhadiran siswa tetap terhitung satu sesi.
- Rekaman zoom untuk kelas online diupayakan tersedia oleh PCV.
- Jika tentor terlambat lebih dari 10 menit, siswa berhak meminta sesi tambahan sesuai durasi sesi kelas yang hilang.
- Jika tentor terlambat lebih dari 30 menit, tentor wajib mengganti durasi sesi kelas yang hilang tanpa biaya melalui extend sesi yang disepakati/sesi tambahan dengan skema online.
- Pembatalan dan pengembalian dana (refund) dapat dilakukan dengan menghubungi manajer disertai alasan dalam 7-14 hari kerja sejak disetujui. Jika siswa membatalkan sisa paket sebelum sesi berikutnya, PCV memberikan rincian nilai layanan yang sudah diberikan dan biaya yang telah disepakati sebelumnya, lalu mengembalikan sisanya.
- Jika PCV tidak dapat memenuhi layanan yang dijanjikan, siswa dapat memilih penggantian sesi tanpa biaya atau pengembalian nilai layanan yang tidak terpenuhi. Untuk paket dengan sesi setara, nilai per sesi adalah harga bersih paket dibagi jumlah sesi.
- Jika layanan tidak sesuai pesanan, siswa dapat meminta penggantian atau pembatalan setidaknya selama dua hari kerja sejak layanan diterima.
- PCV menanggapi keluhan melalui kontak resmi pesanan dalam dua hari kerja dan menyampaikan langkah penyelesaian serta waktu pengembalian dana.

6. Rekaman, privasi, dan materi belajar
- PCV merekam penjelasan tentor dan materi untuk belajar mandiri.
- Hubungi manajer untuk masalah privasi atau akses.
- Dilarang menyebarkan materi dan rekaman zoom, membagikan akun, merekam tanpa izin, atau menampilkan identitas pasien.

7. Akses web dan sistem kunci
- Mendaftar tidak otomatis membuka semua soal. Akses mengikuti kelas yang dipesan.
- Cicil bab (latihan soal per bab) dan materi PPT hanya terbuka untuk mata kuliah dan materi yang diambil di kelas teori.
- Soal review ujian teori dan review ujian praktikum tahun sebelumnya dibuka dengan kunci. 1 kunci membuka 1 paket soal (satu tahun).
- Kunci berlaku per mata kuliah. Kunci Histologi hanya bisa dipakai di Histologi, begitu juga mata kuliah lain.
- Kunci gratis dari kelas teori: setiap jumlah materi teori yang dipesan pada satu mata kuliah mencapai 25% dari seluruh materinya, siswa mendapat 1 kunci. Jumlahnya digabung dari semua pemesanan pada semester yang sama.
- Kunci gratis dari kelas review: setiap 1 sesi review ujian teori atau praktikum yang diambil memberi 1 kunci untuk mata kuliah itu.
- Kunci tambahan dapat dibeli lewat web siswa dengan harga yang tertera di halaman soal. Kunci masuk setelah pembayaran dikonfirmasi admin.
- Akses web berlaku untuk semester yang didaftarkan. Setelah semester berakhir, siswa perlu mendaftar ulang. Kunci yang dibeli dan belum dipakai tetap tersimpan.

8. Permintaan materi
- Untuk sesi yang sudah dipesan (misalnya 5 pertemuan), siswa boleh meminta materi atau PPT mana yang akan diajarkan dengan mengonfirmasi ke tentor sebelum hari kelas.
- Permintaan materi tidak mengubah jadwal. Jadwal tetap hanya diatur melalui manajer.`;

const json = (record, field, bawaan) => {
  try { return JSON.parse(record.getString(field)) || bawaan; } catch (_) { return bawaan; }
};

migrate(
  (app) => {
    const subjects = app.findCollectionByNameOrId("subjects");
    const chapters = app.findCollectionByNameOrId("chapters");
    const semua = () => app.findRecordsByFilter("subjects", "id != ''", "order", 0, 0);
    const cari = (nama) => semua().find((s) => s.getString("name").toLowerCase() === nama.toLowerCase()) || null;

    let urutan = semua().reduce((m, s) => Math.max(m, s.getInt("order")), 0);
    TANPA_TEORI.forEach((nama) => {
      if (cari(nama)) return;
      const s = new Record(subjects);
      s.set("name", nama);
      s.set("order", ++urutan);
      app.save(s);
    });

    const bab = (sid, judul) => app.findRecordsByFilter("chapters", "subject = {:s} && title = {:t}", "", 1, 0, { s: sid, t: judul })[0] || null;
    const babMapel = (sid) => app.findRecordsByFilter("chapters", "subject = {:s}", "order", 0, 0, { s: sid });
    const tambahBab = (sid, judul, order) => {
      if (bab(sid, judul)) return;
      const c = new Record(chapters);
      c.set("subject", sid);
      c.set("title", judul);
      c.set("order", order);
      c.set("guestAccessible", false);
      app.save(c);
    };

    // ---- Patologi Klinik yang nyasar di Endokrin ----
    const endokrin = cari("Endokrin"), pk = cari("Patologi Klinik");
    if (endokrin && pk) {
      const pindah = PINDAH_PK.map((judul) => (bab(pk.id, judul) ? null : bab(endokrin.id, judul))).filter(Boolean);
      if (pindah.length) {
        let n = babMapel(pk.id).reduce((m, c) => Math.max(m, c.getInt("order")), 0);
        tambahBab(pk.id, "Endokrin", ++n);
        // Isi bab ikut pindah mata kuliah. SQL langsung supaya tidak memicu
        // hook "konten baru".
        const ikut = app.findAllCollections().filter((c) => c.name !== "chapters" && c.fields.getByName("subject") && c.fields.getByName("chapter"));
        pindah.forEach((c) => {
          const dibuka = c.getBool("guestAccessible");
          c.set("subject", pk.id);
          c.set("order", ++n);
          c.set("guestAccessible", false);
          if (chapters.fields.getByName("section")) c.set("section", "");
          app.save(c);
          ikut.forEach((col) => {
            app.db()
              .newQuery("UPDATE {{" + col.name + "}} SET [[subject]] = {:s} WHERE [[chapter]] = {:c}")
              .bind({ s: pk.id, c: c.id })
              .execute();
          });
          if (dibuka) {
            const pertama = babMapel(endokrin.id)[0];
            if (pertama) { pertama.set("guestAccessible", true); app.save(pertama); }
          }
        });
      }
    }

    // ---- Biologi Kedokteran: bab nomor 9 di sheet ----
    const biologi = cari("Biologi Kedokteran");
    if (biologi && !bab(biologi.id, "Kromosom, Gen")) {
      babMapel(biologi.id).filter((c) => c.getInt("order") >= 9).forEach((c) => { c.set("order", c.getInt("order") + 1); app.save(c); });
      tambahBab(biologi.id, "Kromosom, Gen", 9);
    }

    // ---- akun ----
    const users = app.findCollectionByNameOrId("users");
    if (!users.fields.getByName("kunci")) users.fields.add(new JSONField({ name: "kunci", maxSize: 500000 }));
    if (!users.fields.getByName("semesterBerakhir")) users.fields.add(new DateField({ name: "semesterBerakhir" }));
    if (!users.fields.getByName("arsipSemester")) users.fields.add(new JSONField({ name: "arsipSemester", maxSize: 1000000 }));
    app.save(users);
    // Kolom hak akses milik admin/server (lanjutan migrasi 1789900000).
    const terkunci = [
      "role", "disabled", "signupPending", "teachingSubjects", "kelas", "studentType",
      "activeUntil", "webAccess", "aksesKhusus", "deletedAt", "dariLes", "userId",
      "kunci", "semesterBerakhir", "arsipSemester",
    ];
    users.updateRule = "(id = @request.auth.id && " + terkunci.map((f) => "@request.body." + f + ":isset = false").join(" && ") +
      ") || @request.auth.role = 'admin' || @request.auth.role = 'super_admin'";
    app.save(users);

    const orders = app.findCollectionByNameOrId("les_orders");
    const program = orders.fields.getByName("program");
    if (program.values.indexOf("kunci") < 0) program.values = ["reguler", "privat", "kunci"];
    if (!orders.fields.getByName("telegramPesan")) orders.fields.add(new JSONField({ name: "telegramPesan", maxSize: 20000 }));
    if (!orders.fields.getByName("telegramTerkirim")) orders.fields.add(new BoolField({ name: "telegramTerkirim" }));
    app.save(orders);

    // ---- isi formulir les ----
    const rec = app.findRecordsByFilter("les_config", "id != ''", "", 1, 0)[0];
    if (!rec) return;
    const cfg = json(rec, "data", {});
    const id = {};
    semua().forEach((s) => { id[s.getString("name").toLowerCase()] = s.id; });
    const idDari = (nama) => id[nama.toLowerCase()];

    cfg.kampus = cfg.kampus || [];
    let unair = cfg.kampus.find((k) => k.id === "unair");
    if (!unair) { unair = { id: "unair", nama: "FK Universitas Airlangga (Surabaya)", semester: {} }; cfg.kampus.unshift(unair); }
    const dipetakan = {};
    Object.keys(SEMESTER).forEach((s) => SEMESTER[s].forEach((n) => { if (idDari(n)) dipetakan[idDari(n)] = true; }));
    const lama = unair.semester || {};
    const baru = {};
    Object.keys(SEMESTER).forEach((s) => {
      // Mata kuliah tambahan buatan admin tetap di semester tempat ia ditaruh.
      baru[s] = SEMESTER[s].map(idDari).filter(Boolean).concat((lama[s] || []).filter((x) => !dipetakan[x]));
    });
    Object.keys(lama).forEach((s) => { if (!baru[s]) baru[s] = lama[s]; });
    unair.semester = baru;

    cfg.matkul = cfg.matkul || {};
    Object.keys(REVIEW).forEach((nama) => {
      const sid = idDari(nama);
      if (sid && !cfg.matkul[sid]) cfg.matkul[sid] = { reviewTeori: REVIEW[nama][0], reviewPraktikum: REVIEW[nama][1] };
    });
    TANPA_TEORI.forEach((nama) => {
      const sid = idDari(nama);
      if (sid) cfg.matkul[sid] = Object.assign({}, cfg.matkul[sid], { tanpaTeori: true });
    });

    if (!cfg.tnc) cfg.tnc = TNC;
    if (!cfg.persetujuan || !cfg.persetujuan.length) cfg.persetujuan = PERSETUJUAN;
    if (cfg.hargaKunci === undefined) cfg.hargaKunci = 100000;
    if (cfg.telegramChatIds === undefined) cfg.telegramChatIds = "";
    cfg.aturan = cfg.aturan || {};
    cfg.aturan.mode = "kunci";
    cfg.aturan.kunci = cfg.aturan.kunci || { persen: 25, program: { reguler: true, privat: true } };
    rec.set("data", cfg);
    app.save(rec);
  },
  (app) => {
    // Kurikulum dan bab yang dipindah dibiarkan; hanya kolom baru yang dibuang.
    const users = app.findCollectionByNameOrId("users");
    const terkunci = [
      "role", "disabled", "signupPending", "teachingSubjects", "kelas", "studentType",
      "activeUntil", "webAccess", "aksesKhusus", "deletedAt", "dariLes", "userId",
    ];
    users.updateRule = "(id = @request.auth.id && " + terkunci.map((f) => "@request.body." + f + ":isset = false").join(" && ") +
      ") || @request.auth.role = 'admin' || @request.auth.role = 'super_admin'";
    ["kunci", "semesterBerakhir", "arsipSemester"].forEach((f) => users.fields.removeByName(f));
    app.save(users);
  },
);
