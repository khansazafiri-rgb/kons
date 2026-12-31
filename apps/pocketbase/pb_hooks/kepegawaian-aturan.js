// ATURAN ABSENSI & GAJI TENTOR (berkas murni, tanpa PocketBase dan tanpa Google).
//
// Isinya DISALIN APA ADANYA dari apps-script/absensi-gaji/Code.gs (konstanta +
// "BAGIAN 1 - LOGIKA MURNI"), supaya honor, bonus, dan denda di web baru sama
// persis dengan sistem lama. test/kepegawaian-aturan.test.mjs menjalankan kedua
// versi berdampingan dan menggagalkan test kalau hasilnya beda.
// Mengubah aturan gaji: ubah di sini, lalu sesuaikan test itu.

// Pengganti Utilities.formatDate milik Apps Script (Asia/Jakarta = UTC+7 tetap).
const Utilities = {
  formatDate: function (d) {
    const w = new Date(d.getTime() + 7 * 3600000);
    const dua = function (n) { return (n < 10 ? '0' : '') + n; };
    return w.getUTCFullYear() + '-' + dua(w.getUTCMonth() + 1) + '-' + dua(w.getUTCDate());
  },
};

const TZ = 'Asia/Jakarta';

const SH = {
  PENGATURAN: 'Pengaturan',
  TAMPILAN: 'Tampilan Web',
  JENIS: 'Jenis Kelas',
  TARIF: 'Tarif',
  TENTOR: 'Tentor',
  ABSENSI: 'Absensi',
  EVALUASI: 'Evaluasi Siswa',
  PERTANYAAN: 'Pertanyaan Evaluasi',
  PELANGGARAN: 'Pelanggaran',
  PENGHARGAAN: 'Penghargaan',
  REKAP: 'Rekap Gaji',
  GANTI_EMAIL: 'Ganti Email',
};

// ---------------------------------------------------------------- pilihan --
const KLAIM_SESI = 'Sesi Mengajar';
const KLAIM_TUGAS = 'Tugas Siswa';

const L_ONLINE = 'Online';
const L_KANTOR = 'Offline - Kantor PCV (Wisma Permai)';
const L_SISWA = 'Offline - Tempat Siswa (cafe / coworking / rumah / kos)';
const LOKASI = [L_ONLINE, L_KANTOR, L_SISWA];

const P_STD = 'PPT Standarisasi PCV Classroom';
const P_BARU = 'PPT Sendiri - PPT Baru (belum pernah saya ajarkan)';
const P_LAMA = 'PPT Sendiri - PPT Lama (pernah saya ajarkan)';
const P_DOSEN = 'PPT Dosen / PPT Tentor Lain';
const P_NONE = 'Tanpa PPT';
const PPT = [P_STD, P_BARU, P_LAMA, P_DOSEN, P_NONE];

const F_SENDIRI = 'Sendiri';
const F_PASANG = 'Berpasangan';
const SOAL = ['50 soal', '100 soal'];
const YA = 'Ya';
const TIDAK = 'Tidak';
const PERLU_CEK = 'Perlu cek';

const S_TUNGGU = 'Menunggu ACC';
const S_OK = 'Disetujui';
const S_TOLAK = 'Ditolak';
const S_REVISI = 'Perlu Revisi';
const STATUS = [S_TUNGGU, S_OK, S_TOLAK, S_REVISI];
const MEDALI = ['Golden', 'Silver', 'Bronze'];

// Aturan hitung untuk sheet "Jenis Kelas"
const A_PREKLINIK = 'PREKLINIK'; // tabel 6.1.a/b/e/g (PPT, QC, review, onsite)
const A_DURASI = 'DURASI';       // tarif bertingkat menurut durasi (Kode Tarif)
const A_FLAT = 'FLAT';           // tarif tetap per sesi (Kode Tarif)
const A_TRAMED = 'TRAMED';       // tabel 6.1.d
const A_MANUAL = 'MANUAL';       // nominal diisi HRD
const ATURAN = [A_PREKLINIK, A_DURASI, A_FLAT, A_TRAMED, A_MANUAL];

const JENIS_DEFAULT = [
  // Nama (tampil di web), Aturan, Kode Tarif, +Rp25rb jika offline?, Aktif?, Keterangan untuk tentor,
  // Kelas Reguler (dihitung Bonus Pertemuan & Bonus Rating)?, Dihitung Minimal Mengajar 10 kelas?
  ['Reguler Preklinik - Kelompok', A_PREKLINIK, '', YA, YA, 'Kelas reguler PCV (kelompok)', YA, YA],
  ['Reguler Preklinik - Privat / Semi Privat', A_PREKLINIK, '', YA, YA, 'Kelas pesanan privat / semi privat', YA, YA],
  ['Kelas Ilmiah', A_DURASI, 'ILMIAH', YA, YA, '', TIDAK, YA],
  ['Kelas Olimpiade', A_DURASI, 'OLIMPIADE', YA, YA, '', TIDAK, YA],
  ['Praktik Tramed', A_TRAMED, '', TIDAK, YA, '', TIDAK, TIDAK],
  ['Kebut CCS / Kebut Tramed', A_FLAT, 'KEBUT_CCS', TIDAK, YA, 'Rp200.000 per sesi', TIDAK, TIDAK],
  ['Program PCV Lainnya', A_MANUAL, '', TIDAK, YA, 'Nominal ditentukan HRD', TIDAK, TIDAK],
];
const JENIS_COLS = ['Nama Jenis Kelas (tampil di web)', 'Aturan Hitung', 'Kode Tarif (untuk DURASI/FLAT)',
  '+Rp25rb jika offline?', 'Aktif?', 'Keterangan untuk tentor', 'Kelas Reguler (Bonus Pertemuan & Rating)?',
  'Dihitung Minimal Mengajar?'];

// ---------------------------------------------------- kolom sheet Absensi --
// [kunci, judul kolom, kelompok]  t = isian tentor, h = isian HRD, s = sistem
const ABS = [
  ['id', 'ID', 's'],
  ['waktuLapor', 'Waktu Lapor', 's'],
  ['email', 'Email Tentor', 't'],
  ['nama', 'Nama Tentor', 't'],
  ['klaim', 'Jenis Klaim', 't'],
  ['tanggal', 'Tanggal Kegiatan', 't'],
  ['jamMulai', 'Jam Mulai', 't'],
  ['jamSelesai', 'Jam Selesai', 't'],
  ['durasi', 'Durasi (menit)', 't'],
  ['jenisKelas', 'Jenis Kelas', 't'],
  ['review', 'Review Ujian (UTB/UAB)?', 't'],
  ['soal', 'Jumlah Soal (Review)', 't'],
  ['lokasi', 'Media / Lokasi', 't'],
  ['alamat', 'Alamat Lokasi', 't'],
  ['jarak', 'Jarak dari FK Unair (km)', 't'],
  ['ppt', 'PPT yang Digunakan', 't'],
  ['formasi', 'Sendiri / Berpasangan', 't'],
  ['pasangan', 'Tentor Pasangan', 't'],
  ['kelas', 'Nama Kelas / Siswa', 't'],
  ['topik', 'Topik / Uraian Tugas', 't'],
  ['jmlSiswa', 'Jumlah Siswa Hadir', 't'],
  ['tambahan', 'Kelas Tambahan?', 't'],
  ['accTugas', 'Tugas di-ACC oleh', 't'],
  ['bukti', 'Bukti (foto/file)', 't'],
  ['link', 'Link Zoom / PPT / Hasil', 't'],
  ['catatan', 'Catatan Tentor', 't'],
  ['riwayatEdit', 'Riwayat Edit Tentor', 't'],
  ['qc', 'Nilai QC (0-12)', 'h'],
  ['durasiKoreksi', 'Koreksi Durasi (menit)', 'h'],
  ['jarakKoreksi', 'Koreksi Jarak (km)', 'h'],
  ['tarifManual', 'Tarif Manual (Rp)', 'h'],
  ['status', 'Status ACC', 'h'],
  ['catatanHrd', 'Catatan HRD (terlihat tentor)', 'h'],
  ['kodeEval', 'Kode Evaluasi Sesi', 's'],
  ['periode', 'Periode', 's'],
  ['semester', 'Semester', 's'],
  ['dasar', 'Dasar Tarif', 's'],
  ['nominalSistem', 'Nominal Sistem (Rp)', 's'],
  ['nominalFinal', 'Nominal Final (Rp)', 's'],
  ['peringatan', 'Peringatan Sistem', 's'],
];
const AC = {};
ABS.forEach(function (c, i) { AC[c[0]] = i; });

const TENTOR_COLS = ['Nama Tentor', 'Email Utama (satu-satunya email login)', 'Email Lama (riwayat, tidak bisa login)', 'Mengajar Sejak',
  'Semester Aktif (otomatis)', 'Koreksi Semester (opsional)', 'Aktif?', 'Bank', 'No. Rekening',
  'Nama Rekening', 'Kode Link Evaluasi'];
const GE_COLS = ['Tanggal Pengajuan', 'Nama Tentor', 'Email Lama (otomatis)', 'Email Baru', 'Alasan / Catatan',
  'Status (otomatis)'];
const PEL_COLS = ['Tanggal', 'Nama Tentor', 'Jenis Pelanggaran', 'Poin', 'Denda (Rp)',
  'Pelanggaran Integritas?', 'Keterangan / Bukti'];
const PENG_COLS = ['Periode', 'Nama Tentor', 'Jumlah Kategori Tentor Awards', 'Medali Akhir Semester',
  'Koreksi Jumlah Rating Bintang 5 Valid (opsional)', 'Koreksi Jumlah Pertemuan Dirating (opsional)', 'Catatan'];
const PENG_COLS_LAMA_E = 'Syarat Loyalitas Lain Terpenuhi?';
const EV_COLS = ['Waktu', 'ID Evaluasi', 'ID Sesi (Absen)', 'Nama Tentor', 'Dari Kelas', 'Topik', 'Tanggal Kelas',
  'Nama Siswa', 'Rating (1-5)', 'Valid?', 'Catatan Sistem', 'Catatan HRD', 'ID Perangkat', 'Sumber'];
const EC = { waktu: 0, id: 1, sesi: 2, tentor: 3, kelas: 4, topik: 5, tanggal: 6, siswa: 7, rating: 8, valid: 9,
  catSistem: 10, catHrd: 11, perangkat: 12, sumber: 13 };
const EV_BELUM_COCOK = 'Belum cocok dengan absen';

// ---------------------------------------------------- pengaturan default --
const K = {
  ID_DB: 'ID Spreadsheet Database Tentor',
  ID_LAMA: 'ID Spreadsheet Jawaban Form Absen Lama',
  ID_EVAL_LAMA: 'ID Spreadsheet Jawaban Form Evaluasi Lama',
  ID_FOLDER: 'ID Folder Bukti Absen (otomatis)',
  JARAK: 'Batas Jarak Onsite dari FK Unair (km)',
  BP: 'Bonus Pertemuan (Rp)',
  BP_N: 'Bonus Pertemuan: per Kelipatan Pertemuan Kelas Reguler',
  BR: 'Bonus Rating (Rp)',
  BR_N: 'Bonus Rating: per Kelipatan Rating Bintang 5 Valid',
  BR_P: 'Bonus Rating: Min Pertemuan Berbeda',
  AW: 'Bonus Tentor Awards per Kategori (Rp)',
  GOLD: 'Bonus Golden Tentor (Rp)',
  SILVER: 'Bonus Silver Tentor (Rp)',
  BRONZE: 'Bonus Bronze Tentor (Rp)',
  SP2: 'Poin yang Menggugurkan Semua Bonus (SP II)',
  INTEG: 'Pelanggaran Integritas Menggugurkan Semua Bonus? (Ya/Tidak)',
  MIN_K: 'Minimal Mengajar per Semester (kelas)',
  MIN_POIN: 'Poin jika Minimal Mengajar Tidak Terpenuhi',
  MIN_SEM: 'Minimal Mengajar Berlaku untuk Semester (pisahkan ;)',
  MAXPOT: 'Maks Potongan Denda (% dari bruto)',
  TELAT: 'Batas Lapor Absen (hari setelah kelas)',
  MUNDUR: 'Absen paling lama boleh diisi (hari setelah kelas)',
  ANONIM: 'Rating anonim dianggap sah untuk semester (pisahkan ;)',
};
// ID spreadsheet sengaja kosong: repo ini publik. Isinya ada di sheet Pengaturan;
// untuk pemasangan baru, isiIdDariProperti_ mengambilnya dari Script Properties.
const ID_PROPERTI = [[K.ID_DB, 'ID_STAFF'], [K.ID_LAMA, 'ID_FORM_ABSEN_LAMA'], [K.ID_EVAL_LAMA, 'ID_FORM_EVALUASI_LAMA']];
const CFG_DEFAULT = [
  [K.ID_DB, ''],
  [K.ID_LAMA, ''],
  [K.ID_EVAL_LAMA, ''],
  [K.ID_FOLDER, ''],
  [K.JARAK, 8],
  [K.BP, 50000],
  [K.BP_N, 20],
  [K.BR, 50000],
  [K.BR_N, 20],
  [K.BR_P, 5],
  [K.AW, 50000],
  [K.GOLD, 150000],
  [K.SILVER, 100000],
  [K.BRONZE, 50000],
  [K.SP2, 6],
  [K.INTEG, YA],
  [K.MIN_K, 10],
  [K.MIN_POIN, 6],
  [K.MIN_SEM, 'Genap 2026/2027'],
  [K.MAXPOT, 50],
  [K.TELAT, 10],
  [K.MUNDUR, 10],
  [K.ANONIM, 'Ganjil 2026/2027'],
];
// [Nama Periode, Semester, Mulai, Selesai] — bisa diubah di sheet Pengaturan
const PERIODE_DEFAULT = [
  ['Ganjil 26/27 - Periode 1', 'Ganjil 2026/2027', '2026-08-01', '2026-09-30'],
  ['Ganjil 26/27 - Periode 2', 'Ganjil 2026/2027', '2026-10-01', '2026-12-20'],
];

// Sheet "Tampilan Web": [Pengaturan, Nilai, Keterangan]
const TAMPILAN_DEFAULT = [
  ['Nama Brand', 'PCV Classroom', ''],
  ['URL Logo', '', 'Kosongkan = pakai logo PCV bawaan. Atau isi link gambar (Google Drive "Anyone with the link" juga bisa).'],
  ['Warna Utama', '#8B0000', 'Warna latar & tombol. Default merah logo PCV (#8B0000)'],
  ['Warna Aksen', '#FFB547', 'Warna bintang rating & progress, contoh #FFB547 (emas)'],
  ['Tema Default', 'Ikuti Perangkat', 'Gelap / Terang / Ikuti Perangkat. Tiap orang tetap bisa ganti lewat tombol ☀️/🌙 (pilihannya diingat di HP/laptopnya).'],
  ['Judul Web Tentor', 'Absensi Tentor', ''],
  ['Sapaan Tentor', 'Halo, {nama}! Makasih udah ngajar hari ini 🙌', '{nama} otomatis diganti nama depan tentor'],
  ['Pengumuman Tentor', '', 'Muncul sebagai banner di web tentor. Kosongkan jika tidak ada.'],
  ['Tampilkan Nominal ke Tentor', YA, 'Ya / Tidak'],
  ['Pesan Sukses Absen', 'Absen kamu sudah masuk dan menunggu ACC HRD ✅', ''],
  ['No. WA HRD (format 628...)', '', 'Untuk tombol "Hubungi HRD". Isi nomor WA HRD.'],
  ['Judul Web Evaluasi', 'Gimana kelas hari ini? ✨', ''],
  ['Subjudul Web Evaluasi', 'Masukanmu bikin kelas PCV makin seru & makin pas buat kamu.', ''],
  ['Pengumuman Siswa', '', 'Muncul sebagai banner di web evaluasi. Kosongkan jika tidak ada.'],
  ['Pesan Terima Kasih Siswa', 'Makasih banyak! Masukanmu langsung sampai ke tim PCV 💛', ''],
  ['Pilihan "Dari Kelas Apa?"', 'Kelas Regular; Kelas Privat; Kelas Semiprivat; Kelas Olimpiade; Kelas Ilmiah; Kelas Tramed; Lainnya',
    'Pisahkan dengan titik koma (;)'],
];

// Sheet "Pertanyaan Evaluasi": [No, Pertanyaan, Tipe, Pilihan, Wajib?, Aktif?, Rating Utama (untuk bonus)?]
const TIPE_PERTANYAAN = ['BINTANG', 'SKALA', 'PILIHAN', 'TEKS', 'PARAGRAF', 'EMAIL'];
const PERTANYAAN_EMAIL = [5, 'Email kamu (opsional, kalau mau dapat info kelas & promo PCV)', 'EMAIL', '', TIDAK, YA, TIDAK];
const PERTANYAAN_DEFAULT = [
  [1, 'Beri rating tentor kami ^-^', 'BINTANG', '', YA, YA, YA],
  [2, 'Bagaimana evaluasi untuk tentor? (konten materi, penyampaian materi, dll)', 'PILIHAN',
    'Sangat Baik; Baik; Biasa; Kurang; Sangat Kurang', YA, YA, TIDAK],
  [3, 'Tempo penyampaian materi', 'PILIHAN', 'Terlalu cepat; Pas; Terlalu lambat', TIDAK, YA, TIDAK],
  [4, 'Kritik & saran untuk tentor / PCV', 'PARAGRAF', '', TIDAK, YA, TIDAK],
  PERTANYAAN_EMAIL,
];

// Tabel tarif dari Kontrak Tentor 26/27 Ganjil, Pasal 6.
// [Kode, Keterangan, Durasi lebih dari (menit), Durasi sampai dengan (menit), Nominal]
// 99999 = tanpa batas atas (durasi > 120 menit dibayar tarif tertinggi).
const MAXD = 99999;
const TARIF_DEFAULT = [
  ['PREKLINIK_NONSTD_K1', '6.1.a Non-PPT Standar, Kategori 1 (PPT dosen/tentor lain)', 0, 40, 20000],
  ['PREKLINIK_NONSTD_K1', '', 40, 60, 50000],
  ['PREKLINIK_NONSTD_K1', '', 60, 90, 80000],
  ['PREKLINIK_NONSTD_K1', '', 90, MAXD, 100000],
  ['PREKLINIK_NONSTD_K2', '6.1.a Kategori 2 (PPT sendiri lama / PPT baru QC 0-7)', 0, 40, 50000],
  ['PREKLINIK_NONSTD_K2', '', 40, 60, 80000],
  ['PREKLINIK_NONSTD_K2', '', 60, 90, 110000],
  ['PREKLINIK_NONSTD_K2', '', 90, MAXD, 130000],
  ['PREKLINIK_NONSTD_K3', '6.1.a Kategori 3 (PPT sendiri baru & QC 8-12)', 0, 40, 70000],
  ['PREKLINIK_NONSTD_K3', '', 40, 60, 100000],
  ['PREKLINIK_NONSTD_K3', '', 60, 90, 130000],
  ['PREKLINIK_NONSTD_K3', '', 90, MAXD, 150000],
  ['PREKLINIK_STD_K1', '6.1.b PPT Standarisasi, Kategori 1 (QC 0-7)', 0, 40, 25000],
  ['PREKLINIK_STD_K1', '', 40, 60, 50000],
  ['PREKLINIK_STD_K1', '', 60, 90, 75000],
  ['PREKLINIK_STD_K1', '', 90, MAXD, 100000],
  ['PREKLINIK_STD_K2', '6.1.b PPT Standarisasi, Kategori 2 (QC 8-12)', 0, 40, 50000],
  ['PREKLINIK_STD_K2', '', 40, 60, 75000],
  ['PREKLINIK_STD_K2', '', 60, 90, 100000],
  ['PREKLINIK_STD_K2', '', 90, MAXD, 125000],
  ['ILMIAH', '6.1.c Kelas Ilmiah', 0, 30, 50000],
  ['ILMIAH', '', 30, 60, 100000],
  ['ILMIAH', '', 60, MAXD, 130000],
  ['TRAMED_ONLINE_SENDIRI', '6.1.d Praktik Tramed', 0, MAXD, 100000],
  ['TRAMED_ONLINE_BERPASANGAN', '', 0, MAXD, 50000],
  ['TRAMED_OFFLINE_SENDIRI', '', 0, MAXD, 200000],
  ['TRAMED_OFFLINE_BERPASANGAN', '', 0, MAXD, 100000],
  ['REVIEW_SENDIRI', '6.1.e Review Ujian (>60-90 mnt/50 soal; >90 mnt/100 soal)', 60, 90, 100000],
  ['REVIEW_SENDIRI', '', 90, MAXD, 200000],
  ['REVIEW_BERPASANGAN', '', 60, 90, 50000],
  ['REVIEW_BERPASANGAN', '', 90, MAXD, 100000],
  ['OLIMPIADE', '6.1.f Kelas Olimpiade', 40, 60, 150000],
  ['OLIMPIADE', '', 60, 90, 175000],
  ['OLIMPIADE', '', 90, MAXD, 200000],
  ['ONSITE_DEKAT', '6.1.g Privat di tempat client, jarak <= batas km', 0, 90, 150000],
  ['ONSITE_DEKAT', '', 90, MAXD, 175000],
  ['ONSITE_JAUH', '6.1.g Privat di tempat client, jarak > batas km', 0, 90, 175000],
  ['ONSITE_JAUH', '', 90, MAXD, 200000],
  ['ONSITE_REVIEW_DEKAT', '6.1.g Pembahasan UTB/UAB di tempat client (dekat)', 0, MAXD, 225000],
  ['ONSITE_REVIEW_JAUH', '6.1.g Pembahasan UTB/UAB di tempat client (jauh)', 0, MAXD, 250000],
  ['KEBUT_CCS', 'Kebut CCS / Kebut Tramed (per sesi)', 0, MAXD, 200000],
  ['TAMBAHAN_OFFLINE', '6.2 Tambahan kelas offline (bukan 6.1.g)', 0, MAXD, 25000],
  ['TUGAS_SISWA', 'Peraturan Tambahan Ps.2 (4): Pengerjaan tugas siswa', 0, MAXD, 30000],
];

// Daftar pelanggaran (Peraturan Tambahan Pasal 5): [Jenis, Poin default, Denda default, Integritas?]
const PELANGGARAN_REF = [
  ['Teguran lisan (pelanggaran minor pertama, tanpa poin)', 0, 0, TIDAK],
  ['Administrasi terlambat / dokumen-rekaman belum diserahkan / ubah jadwal tanpa koordinasi / telat mulai > 10 menit / respons > 4 jam', 1, 0, TIDAK],
  ['Reschedule / pembatalan < 24 jam tanpa alasan darurat', 2, 25000, TIDAK],
  ['Terlambat > 30 menit tanpa pemberitahuan', 2, 25000, TIDAK],
  ['No-show pertama dalam periode kontrak', 3, 50000, TIDAK],
  ['No-show kedua dan seterusnya', 4, 50000, TIDAK],
  ['Pemalsuan durasi mengajar', 4, 30000, YA],
  ['Pemalsuan tanggal mengajar (absen terkait ditolak)', 3, 30000, YA],
  ['Manipulasi klaim/rating (ketahuan sebelum dibayar, 2-3 poin)', 2, 0, YA],
  ['Manipulasi klaim/rating (sudah terlanjur dibayar, 4-5 poin)', 4, 50000, YA],
  ['Klaim kelas fiktif / manipulasi klaim-rating sistematis', 6, 0, YA],
  ['Pengalihan siswa / bayar langsung / kebocoran data / sebar aset', 8, 0, YA],
  ['Intimidasi / mempermalukan siswa / tidak profesional berulang', 8, 0, TIDAK],
  ['Penipuan sistematis / penggelapan / kekerasan / pelecehan', 12, 0, YA],
];

// ============================================================================
//  BAGIAN 1 — LOGIKA MURNI (tanpa layanan Google, bisa dites terpisah)
// ============================================================================

function toNum_(v) {
  if (v === null || v === undefined || v === '') return NaN;
  if (typeof v === 'number') return v;
  const s = String(v).trim().replace(/\s/g, '').replace(/^rp\.?/i, '');
  if (s === '') return NaN;
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return Number(s.replace(/\./g, ''));
  return Number(s.replace(',', '.'));
}

function kosong_(v) {
  return v === null || v === undefined || String(v).trim() === '';
}

function pad2_(n) { return (n < 10 ? '0' : '') + n; }

/** Tanggal (Date / "2026-12-06" / "12/6/2026" bulan/tgl/tahun) -> "yyyy-MM-dd". */
function keyTanggal_(v, tz) {
  if (v === null || v === undefined || v === '') return '';
  if (Object.prototype.toString.call(v) === '[object Date]') {
    if (isNaN(v.getTime())) return '';
    return Utilities.formatDate(v, tz || TZ, 'yyyy-MM-dd');
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return m[1] + '-' + pad2_(+m[2]) + '-' + pad2_(+m[3]);
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return m[3] + '-' + pad2_(+m[1]) + '-' + pad2_(+m[2]);
  return '';
}

function geserHari_(key, n) {
  const a = key.split('-').map(Number);
  const d = new Date(Date.UTC(a[0], a[1] - 1, a[2] + n));
  return d.getUTCFullYear() + '-' + pad2_(d.getUTCMonth() + 1) + '-' + pad2_(d.getUTCDate());
}

/** "yyyy-MM-dd" -> Date tengah malam WIB (aman untuk spreadsheet berlocale Indonesia). */
function tanggalKeDate_(key) {
  if (!key) return '';
  const a = String(key).split('-').map(Number);
  return new Date(Date.UTC(a[0], a[1] - 1, a[2]) - 7 * 3600000);
}

function selisihHari_(keyA, keyB) {
  const a = keyA.split('-').map(Number), b = keyB.split('-').map(Number);
  return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86400000);
}

/** "08:30" & "10:05" -> 95 menit. */
function durasiDariJam_(mulai, selesai) {
  const p = function (s) {
    const m = String(s || '').trim().match(/^(\d{1,2})[:.](\d{2})/);
    return m ? (+m[1]) * 60 + (+m[2]) : NaN;
  };
  const a = p(mulai), b = p(selesai);
  if (isNaN(a) || isNaN(b)) return NaN;
  let d = b - a;
  if (d < 0) d += 1440;
  return d;
}

/** Teks durasi bebas dari form lama: "1 jam 10 menit", "2 jam", "30 menit", "1,5 jam", "1:30", "90". */
function parseDurasiTeks_(v) {
  if (typeof v === 'number') return v;
  const s = String(v || '').toLowerCase().trim();
  if (!s) return NaN;
  let m = s.match(/^(\d{1,2})[:.](\d{2})$/);
  if (m) return (+m[1]) * 60 + (+m[2]);
  let total = 0, ketemu = false;
  m = s.match(/(\d+(?:[.,]\d+)?)\s*(jam|hour|hr|j\b)/);
  if (m) { total += Math.round(parseFloat(m[1].replace(',', '.')) * 60); ketemu = true; }
  m = s.match(/(\d+)\s*(menit|mnt|min|m\b)/);
  if (m) { total += +m[1]; ketemu = true; }
  if (ketemu) return total;
  m = s.match(/^(\d+(?:[.,]\d+)?)$/);
  if (m) {
    const n = parseFloat(m[1].replace(',', '.'));
    return n <= 5 ? Math.round(n * 60) : n;
  }
  return NaN;
}

const BULAN = {
  januari: 1, jan: 1, january: 1, februari: 2, feb: 2, february: 2, maret: 3, mar: 3, march: 3,
  april: 4, apr: 4, mei: 5, may: 5, juni: 6, jun: 6, june: 6, juli: 7, jul: 7, july: 7,
  agustus: 8, agu: 8, agt: 8, aug: 8, august: 8, september: 9, sep: 9, sept: 9,
  oktober: 10, okt: 10, oct: 10, october: 10, november: 11, nov: 11, nopember: 11,
  desember: 12, des: 12, dec: 12, december: 12,
};

/** Juli-Desember = ganjil (2y+1), Januari-Juni = genap (2y). */
function indeksSemester_(tahun, bulan) {
  return bulan >= 7 ? 2 * tahun + 1 : 2 * tahun;
}

/** "Agustus 2023" s/d tanggal referensi -> jumlah semester (termasuk semester berjalan). */
function hitungSemesterAktif_(mengajarSejak, refKey) {
  const s = String(mengajarSejak || '').toLowerCase();
  const my = s.match(/(\d{4})/);
  const mb = s.match(/[a-z]+/);
  if (!my || !mb || !BULAN[mb[0]] || !refKey) return NaN;
  const r = refKey.split('-').map(Number);
  return Math.max(0, indeksSemester_(r[0], r[1]) - indeksSemester_(+my[1], BULAN[mb[0]]) + 1);
}

function normNama_(s) {
  return String(s || '').toLowerCase()
    .replace(/\bdr\.?\s*/g, '').replace(/,?\s*s\.?\s*ked\.?/g, '')
    .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

function namaDepan_(nama) {
  const n = String(nama || '').replace(/^dr\.?\s*/i, '').replace(/,?\s*S\.?\s*Ked\.?/i, '').trim();
  return n.split(/\s+/)[0] || n;
}

function cariPeriode_(periods, key) {
  if (!key) return null;
  for (let i = 0; i < periods.length; i++) {
    if (key >= periods[i].mulai && key <= periods[i].selesai) return periods[i];
  }
  return null;
}

function cariTarif_(tarif, kode, durasi) {
  for (let i = 0; i < tarif.length; i++) {
    const t = tarif[i];
    if (t.kode === kode && durasi > t.min && durasi <= t.max) return t.nominal;
  }
  return null;
}

function rp_(n) {
  return 'Rp' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Hitung nominal satu absen sesuai kontrak.
 * rec: {klaim, jenisKelas, lokasi, review, soal, ppt, formasi, durasi, jarak, qc}
 * jenisMap: {namaJenis: {aturan, kode, tambahOffline(bool)}}
 */
function hitungNominal_(rec, tarif, cfg, jenisMap) {
  const warn = [];
  const ambil = function (kode, dur) {
    const n = cariTarif_(tarif, kode, dur);
    if (n === null) {
      warn.push('Tidak ada tarif ' + kode + ' untuk durasi ' + dur + ' menit -> isi "Tarif Manual"');
      return 0;
    }
    return n;
  };

  if (rec.klaim === KLAIM_TUGAS) {
    return { nominal: ambil('TUGAS_SISWA', 1), dasar: 'TUGAS_SISWA', peringatan: warn };
  }
  const jenis = (jenisMap || {})[rec.jenisKelas];
  if (!jenis) {
    return { nominal: 0, dasar: '-', peringatan: ['Jenis kelas "' + (rec.jenisKelas || '-') + '" tidak ada di sheet Jenis Kelas -> isi "Tarif Manual"'] };
  }
  if (jenis.aturan === A_MANUAL) {
    return { nominal: 0, dasar: 'MANUAL', peringatan: ['Jenis kelas ini nominalnya diisi manual -> isi "Tarif Manual"'] };
  }

  const dur = rec.durasi;
  const offline = rec.lokasi === L_KANTOR || rec.lokasi === L_SISWA;
  const diSiswa = rec.lokasi === L_SISWA;
  const isReview = rec.review === YA;
  const pasang = rec.formasi === F_PASANG;
  const batasKm = cfg[K.JARAK];

  if (jenis.aturan !== A_FLAT && !(dur > 0)) {
    return { nominal: 0, dasar: '-', peringatan: ['Durasi kosong / tidak terbaca -> isi "Koreksi Durasi"'] };
  }

  let kode = '', nominal = 0, bolehTambahOffline = jenis.tambahOffline;

  switch (jenis.aturan) {
    case A_PREKLINIK: {
      if (diSiswa) {
        bolehTambahOffline = false; // 6.1.g sudah tarif offline khusus onsite
        let jarak = rec.jarak;
        if (!(jarak >= 0)) {
          warn.push('Jarak belum diisi -> sementara dihitung <= ' + batasKm + ' km');
          jarak = 0;
        }
        const jauh = jarak > batasKm;
        if (isReview) {
          kode = jauh ? 'ONSITE_REVIEW_JAUH' : 'ONSITE_REVIEW_DEKAT';
          nominal = ambil(kode, 1);
        } else {
          kode = jauh ? 'ONSITE_JAUH' : 'ONSITE_DEKAT';
          nominal = ambil(kode, dur);
        }
        if (/kelompok/i.test(rec.jenisKelas)) warn.push('Kelas kelompok di tempat siswa memakai tarif onsite privat (6.1.g), mohon dicek');
      } else if (isReview) {
        kode = pasang ? 'REVIEW_BERPASANGAN' : 'REVIEW_SENDIRI';
        let durEff = dur;
        if (rec.soal === '100 soal') durEff = Math.max(dur, 91);
        else if (rec.soal === '50 soal') durEff = Math.max(dur, 61);
        nominal = ambil(kode, durEff);
      } else {
        const qc = rec.qc;
        const adaQc = qc >= 0;
        if (rec.ppt === P_STD) {
          if (!adaQc) warn.push('Nilai QC belum diisi -> sementara Kategori 1');
          kode = adaQc && qc >= 8 ? 'PREKLINIK_STD_K2' : 'PREKLINIK_STD_K1';
        } else if (rec.ppt === P_BARU) {
          if (!adaQc) warn.push('Nilai QC belum diisi -> sementara Kategori 2');
          kode = adaQc && qc >= 8 ? 'PREKLINIK_NONSTD_K3' : 'PREKLINIK_NONSTD_K2';
        } else if (rec.ppt === P_LAMA) {
          kode = 'PREKLINIK_NONSTD_K2';
        } else if (rec.ppt === P_DOSEN) {
          kode = 'PREKLINIK_NONSTD_K1';
        } else {
          kode = 'PREKLINIK_NONSTD_K1';
          warn.push('Kelas preklinik tanpa PPT / PPT tidak dikenali -> sementara Kategori 1');
        }
        nominal = ambil(kode, dur);
      }
      break;
    }
    case A_DURASI:
      kode = jenis.kode;
      nominal = ambil(kode, dur);
      break;
    case A_FLAT:
      kode = jenis.kode;
      nominal = ambil(kode, 1);
      break;
    case A_TRAMED:
      kode = 'TRAMED_' + (offline ? 'OFFLINE' : 'ONLINE') + '_' + (pasang ? 'BERPASANGAN' : 'SENDIRI');
      nominal = ambil(kode, dur);
      break;
    default:
      return { nominal: 0, dasar: '-', peringatan: ['Aturan "' + jenis.aturan + '" tidak dikenal -> isi "Tarif Manual"'] };
  }

  let ekstra = 0;
  if (offline && bolehTambahOffline) ekstra = ambil('TAMBAHAN_OFFLINE', 1);
  let dasar = kode;
  if (ekstra) dasar += ' + offline ' + rp_(ekstra);
  return { nominal: nominal + ekstra, dasar: dasar, peringatan: warn };
}

/**
 * Validasi isian dari website sebelum disimpan. Mengembalikan daftar pesan error (kosong = aman).
 * opsi (untuk edit): { tanggalLama: 'yyyy-MM-dd', jumlahBuktiLama: n }
 */
function validasiInputAbsen_(d, jenisMap, hariIniKey, cfg, opsi) {
  opsi = opsi || {};
  const e = [];
  const tgl = keyTanggal_(d.tanggal);
  if (!tgl) e.push('Tanggal wajib diisi.');
  else {
    if (tgl > hariIniKey) e.push('Tanggal tidak boleh di masa depan.');
    else if (selisihHari_(tgl, hariIniKey) > cfg[K.MUNDUR] && tgl !== opsi.tanggalLama) {
      e.push('Absen hanya bisa diisi maksimal ' + cfg[K.MUNDUR] + ' hari setelah tanggal mengajar. Lewat dari itu, silakan hubungi HRD.');
    }
  }
  const jumlahBukti = (d.files ? d.files.length : 0) + (opsi.jumlahBuktiLama || 0);
  if (jumlahBukti < 1) {
    e.push(d.klaim === KLAIM_TUGAS ? 'Upload minimal 1 file bukti hasil tugas (foto / PDF).' : 'Upload minimal 1 foto bukti kelas (foto kelas / screenshot Zoom).');
  }
  if (jumlahBukti > 5) e.push('Maksimal 5 file bukti.');
  if (d.klaim === KLAIM_SESI && d.lokasi === L_ONLINE && kosong_(d.link)) e.push('Link record Zoom wajib diisi untuk kelas online.');
  if (d.klaim === KLAIM_TUGAS) {
    if (kosong_(d.kelas)) e.push('Nama siswa / kelas wajib diisi.');
    if (kosong_(d.topik)) e.push('Uraian tugas wajib diisi.');
    if (kosong_(d.accTugas)) e.push('Nama admin yang meng-ACC tugas wajib diisi.');
    return e;
  }
  if (d.klaim !== KLAIM_SESI) { e.push('Jenis klaim tidak dikenal.'); return e; }
  const jenis = jenisMap[d.jenisKelas];
  if (!jenis) e.push('Pilih jenis kelas.');
  const dur = durasiDariJam_(d.jamMulai, d.jamSelesai);
  if (isNaN(dur)) e.push('Jam mulai & jam selesai wajib diisi.');
  else if (dur < 10 || dur > 300) e.push('Durasi ' + dur + ' menit tidak wajar, cek lagi jam mulai/selesai.');
  if (LOKASI.indexOf(d.lokasi) < 0) e.push('Pilih media / lokasi mengajar.');
  if (d.lokasi === L_SISWA) {
    if (kosong_(d.alamat)) e.push('Alamat / nama tempat wajib diisi untuk kelas di tempat siswa.');
    if (!(toNum_(d.jarak) >= 0)) e.push('Jarak dari FK Unair wajib diisi (angka, km).');
  }
  if (jenis && jenis.aturan === A_PREKLINIK && d.review !== YA && PPT.indexOf(d.ppt) < 0) e.push('Pilih PPT yang digunakan.');
  if (kosong_(d.kelas)) e.push('Nama kelas / siswa wajib diisi.');
  if (kosong_(d.topik)) e.push('Topik wajib diisi.');
  if (!(toNum_(d.jmlSiswa) >= 0)) e.push('Jumlah siswa hadir wajib diisi (angka).');
  if (d.formasi === F_PASANG && kosong_(d.pasangan)) e.push('Nama tentor pasangan wajib diisi.');
  return e;
}

/** Validasi tambahan per baris (untuk kolom Peringatan Sistem). */
function validasiBaris_(rec, ctx) {
  const w = [];
  const t = ctx.tentorByNorm[normNama_(rec.nama)];
  if (!t) {
    w.push('Nama tidak ditemukan di sheet Tentor');
  } else if (rec.email && String(rec.id).indexOf('LAMA-') !== 0) {
    // Absen impor dari form lama tidak dicek: dulu tentor masih boleh pakai email lain.
    const em = String(rec.email).toLowerCase().trim();
    if (t.emails.indexOf(em) < 0 && (t.emailsLama || []).indexOf(em) < 0) {
      w.push('Email ' + rec.email + ' bukan email terdaftar tentor ini');
    }
  }
  const tKey = rec.tanggalKey;
  if (!tKey) w.push('Tanggal kosong / tidak terbaca');
  else if (!cariPeriode_(ctx.periods, tKey)) w.push('Tanggal di luar semua periode gaji (cek sheet Pengaturan)');
  if (tKey && rec.lapor) {
    const h = selisihHari_(tKey, rec.lapor);
    if (h < 0) w.push('Tanggal kegiatan setelah waktu lapor');
    else if (h > ctx.cfg[K.TELAT]) w.push('Dilaporkan ' + h + ' hari setelah kegiatan (batas ' + ctx.cfg[K.TELAT] + ' hari)');
  }
  if (kosong_(rec.bukti) && kosong_(rec.link)) w.push('Tidak ada bukti foto / link');
  if (rec.klaim === KLAIM_SESI) {
    if (rec.durasi > 180) w.push('Durasi > 3 jam, cocokkan dengan rekaman');
    if (rec.formasi === F_PASANG && kosong_(rec.pasangan)) w.push('Berpasangan tapi nama pasangan kosong');
  } else if (rec.klaim === KLAIM_TUGAS && kosong_(rec.accTugas)) {
    w.push('Belum ada nama admin yang meng-ACC tugas');
  }
  const dk = kunciDuplikat_(rec);
  if (dk && ctx.duplikat[dk] && ctx.duplikat[dk].length > 1) {
    const lain = ctx.duplikat[dk].filter(function (id) { return id !== rec.id; });
    if (lain.length) w.push('Kemungkinan dobel dengan ' + lain.join(', '));
  }
  return w;
}

function kunciDuplikat_(rec) {
  if (!rec.tanggalKey || rec.status === S_TOLAK) return '';
  const pembeda = !kosong_(rec.jamMulai) ? String(rec.jamMulai).trim()
    : String(rec.topik || '').toLowerCase().replace(/\s+/g, ' ').trim();
  return [normNama_(rec.nama), rec.klaim, rec.tanggalKey, pembeda].join('|');
}

function labelDisiplin_(poin) {
  if (poin >= 12) return 'Evaluasi pemutusan kerja sama (>=12 poin)';
  if (poin >= 8) return 'SP III';
  if (poin >= 6) return 'SP II';
  if (poin >= 3) return 'SP I';
  if (poin >= 1) return 'Teguran';
  return '-';
}

/** Cari ID absen yang cocok untuk evaluasi: tentor sama, tanggal sama (atau s/d `toleransi` hari sebelumnya). */
function cariSesiUntukEvaluasi_(absList, namaTentor, tanggalKey, toleransi) {
  const n = normNama_(namaTentor);
  for (let d = 0; d <= (toleransi || 0); d++) {
    const key = geserHari_(tanggalKey, -d);
    for (let i = 0; i < absList.length; i++) {
      const a = absList[i];
      if (a.klaim === KLAIM_SESI && a.status !== S_TOLAK && a.tanggalKey === key && normNama_(a.nama) === n) return a;
    }
  }
  return null;
}

/** Status valid sebuah evaluasi: [Valid?, Catatan Sistem]. */
function statusEvaluasi_(namaSiswa, idSesi, perangkatGanda, anonimSah) {
  const nm = String(namaSiswa || '').trim();
  if (!idSesi) return [PERLU_CEK, EV_BELUM_COCOK];
  if (!nm || nm === '-' || nm.length < 2) {
    return anonimSah ? [YA, 'Anonim (disahkan untuk semester ini)'] : [PERLU_CEK, 'Nama siswa kosong / anonim'];
  }
  if (perangkatGanda) return [PERLU_CEK, '1 perangkat mengisi beberapa nama untuk sesi yang sama'];
  return [YA, ''];
}

/** Apakah rating anonim pada tanggal ini dianggap sah (semesternya terdaftar di Pengaturan)? */
function anonimSah_(cfg, periods, tanggalKey) {
  const p = cariPeriode_(periods, tanggalKey);
  if (!p) return false;
  const daftar = String(cfg[K.ANONIM] || '').split(';').map(function (x) { return x.trim(); }).filter(String);
  return daftar.indexOf(p.semester) >= 0;
}

/**
 * Ringkas rating valid per tentor dalam periode.
 * regulerSesi: {idAbsen: true} untuk sesi Kelas Reguler. Rating tanpa sesi dihitung reguler bila "Dari Kelas" berisi "Regul".
 * Hasil: {nama: {avg, nRating, n5, nPertemuan5}} — n5 = rating bintang 5 valid dari Kelas Reguler (dasar Bonus Rating).
 */
function ringkasRating_(evaluasi, p, regulerSesi) {
  regulerSesi = regulerSesi || {};
  const acc = {};
  evaluasi.forEach(function (e) {
    if (e.valid !== YA || !e.tanggalKey || e.tanggalKey < p.mulai || e.tanggalKey > p.selesai) return;
    const r = toNum_(e.rating);
    if (!(r >= 1 && r <= 5)) return;
    const a = acc[e.tentor] = acc[e.tentor] || { total: 0, n: 0, n5: 0, sesi5: {} };
    a.total += r; a.n++;
    const reguler = e.sesi ? !!regulerSesi[e.sesi] : /regul/i.test(String(e.kelas || ''));
    if (r === 5 && reguler) { a.n5++; a.sesi5[e.sesi || ('?' + e.tanggalKey)] = true; }
  });
  const out = {};
  Object.keys(acc).forEach(function (nama) {
    const a = acc[nama];
    out[nama] = { avg: Math.round(a.total / a.n * 100) / 100, nRating: a.n, n5: a.n5, nPertemuan5: Object.keys(a.sesi5).length };
  });
  return out;
}

/** Apakah periode p adalah periode terakhir di semesternya? */
function periodeTerakhirSemester_(periods, p) {
  return !periods.some(function (x) { return x.semester === p.semester && x.selesai > p.selesai; });
}

/**
 * Hitung rekap gaji satu periode (Peraturan Tambahan Semester Genap 2026/2027).
 * absensi: [{nama, klaim, tanggalKey, status, nominalFinal, reguler, minimal}]
 * ratingMap: {nama: {avg, nRating, n5, nPertemuan5, awards, medali}}
 * opsi: {hariIni: 'yyyy-mm-dd'} — poin minimal mengajar baru dikenakan setelah periode terakhir semester selesai.
 */
function hitungRekap_(p, absensi, pelanggaran, ratingMap, tentorList, periods, cfg, opsi) {
  opsi = opsi || {};
  const semDari = function (key) { const x = cariPeriode_(periods, key); return x ? x.semester : ''; };
  const data = {};
  const get = function (nama) {
    if (!data[nama]) {
      data[nama] = { nama: nama, sesi: 0, honorSesi: 0, tugas: 0, honorTugas: 0, kumAkhir: 0, kumSebelum: 0,
        kelasSemester: 0, poin: 0, integritas: false, denda: 0, pending: 0 };
    }
    return data[nama];
  };

  absensi.forEach(function (a) {
    if (!a.nama || !a.tanggalKey) return;
    const dalam = a.tanggalKey >= p.mulai && a.tanggalKey <= p.selesai;
    const semSama = semDari(a.tanggalKey) === p.semester;
    if (dalam && (a.status === S_TUNGGU || a.status === S_REVISI || kosong_(a.status))) get(a.nama).pending++;
    if (a.status !== S_OK) return;
    const d = get(a.nama);
    const n = toNum_(a.nominalFinal) || 0;
    if (a.klaim === KLAIM_TUGAS) {
      if (dalam) { d.tugas++; d.honorTugas += n; }
      return;
    }
    if (dalam) { d.sesi++; d.honorSesi += n; }
    if (semSama && a.tanggalKey <= p.selesai) {
      if (a.minimal) d.kelasSemester++;
      if (a.reguler) d.kumAkhir++;
      if (a.reguler && a.tanggalKey < p.mulai) d.kumSebelum++;
    }
  });

  pelanggaran.forEach(function (v) {
    if (!v.nama || !v.tanggalKey) return;
    if (semDari(v.tanggalKey) !== p.semester || v.tanggalKey > p.selesai) return;
    const d = get(v.nama);
    d.poin += toNum_(v.poin) || 0;
    if (v.integritas) d.integritas = true;
    if (v.tanggalKey >= p.mulai) d.denda += toNum_(v.denda) || 0;
  });

  // Minimal mengajar per semester (Kontrak Pasal 3 Ayat 6): dicek di periode terakhir semester.
  const semMin = String(cfg[K.MIN_SEM] || '').split(';').map(function (x) { return x.trim(); }).filter(String);
  const cekMinimal = semMin.indexOf(p.semester) >= 0 && periodeTerakhirSemester_(periods, p) && toNum_(cfg[K.MIN_K]) > 0;
  const minimalFinal = cekMinimal && opsi.hariIni && opsi.hariIni > p.selesai;
  if (minimalFinal) {
    (tentorList || []).forEach(function (t) { if (t.aktif) get(t.nama); });
  }

  Object.keys(ratingMap || {}).forEach(function (nama) { get(nama); });
  const tentorByNorm = {};
  (tentorList || []).forEach(function (t) { tentorByNorm[normNama_(t.nama)] = t; });

  return Object.keys(data).sort().map(function (nama) {
    const d = data[nama];
    const t = tentorByNorm[normNama_(nama)] || {};
    const r = (ratingMap || {})[nama] || {};
    const ket = [];

    let poinMinimal = 0;
    if (cekMinimal && d.kelasSemester < cfg[K.MIN_K]) {
      if (minimalFinal) {
        poinMinimal = toNum_(cfg[K.MIN_POIN]) || 0;
        ket.push('Minimal mengajar tidak terpenuhi (' + d.kelasSemester + '/' + cfg[K.MIN_K] + ' kelas): +' + poinMinimal + ' poin');
      } else {
        ket.push('Minimal mengajar semester ini sementara ' + d.kelasSemester + '/' + cfg[K.MIN_K] + ' kelas');
      }
    }
    const poin = d.poin + poinMinimal;

    const honorarium = d.honorSesi + d.honorTugas;
    const kel = toNum_(cfg[K.BP_N]) || 20;
    let bonusPertemuan = (Math.floor(d.kumAkhir / kel) - Math.floor(d.kumSebelum / kel)) * cfg[K.BP];

    const n5 = toNum_(r.n5) >= 0 ? toNum_(r.n5) : 0;
    const nP5 = toNum_(r.nPertemuan5) >= 0 ? toNum_(r.nPertemuan5) : 0;
    const kelR = toNum_(cfg[K.BR_N]) || 20;
    let bonusRating = 0;
    if (n5 >= kelR) {
      if (nP5 >= cfg[K.BR_P]) bonusRating = Math.floor(n5 / kelR) * cfg[K.BR];
      else ket.push('Bonus rating: ' + n5 + ' rating bintang 5 baru dari ' + nP5 + ' pertemuan (min ' + cfg[K.BR_P] + ')');
    }

    let bonusAwards = (toNum_(r.awards) || 0) * cfg[K.AW];
    let bonusMedali = r.medali === 'Golden' ? cfg[K.GOLD] : r.medali === 'Silver' ? cfg[K.SILVER]
      : r.medali === 'Bronze' ? cfg[K.BRONZE] : 0;

    const integGugur = d.integritas && String(cfg[K.INTEG] || YA).trim().toLowerCase() !== 'tidak';
    const gugur = poin >= cfg[K.SP2] || integGugur;
    if (gugur && (bonusPertemuan || bonusRating || bonusAwards || bonusMedali)) {
      ket.push('Semua bonus gugur (' + (poin >= cfg[K.SP2] ? 'SP II atau lebih' : 'pelanggaran integritas') + ')');
    }
    if (gugur) { bonusPertemuan = 0; bonusRating = 0; bonusAwards = 0; bonusMedali = 0; }

    const bruto = honorarium + bonusPertemuan + bonusRating + bonusAwards + bonusMedali;
    const potongan = Math.min(d.denda, Math.floor(bruto * cfg[K.MAXPOT] / 100));
    const sisaDenda = d.denda - potongan;
    if (sisaDenda > 0) ket.push('Sisa denda ' + rp_(sisaDenda) + ' dipotong periode berikutnya');
    if (d.pending) ket.push(d.pending + ' absen belum di-ACC');

    return {
      nama: nama, sesi: d.sesi, honorSesi: d.honorSesi, tugas: d.tugas, honorTugas: d.honorTugas,
      honorarium: honorarium, kumAkhir: d.kumAkhir, bonusPertemuan: bonusPertemuan,
      ratingAvg: toNum_(r.avg) >= 0 ? toNum_(r.avg) : '', ratingN: toNum_(r.nRating) >= 0 ? toNum_(r.nRating) : '',
      rating5: n5, pertemuanRating5: nP5, bonusRating: bonusRating,
      kelasSemester: d.kelasSemester, bonusAwards: bonusAwards, bonusMedali: bonusMedali, bruto: bruto, poin: poin,
      disiplin: labelDisiplin_(poin), denda: d.denda, potongan: potongan, sisaDenda: sisaDenda,
      total: bruto - potongan, pending: d.pending, keterangan: ket.join('; '),
      bank: t.bank || '', norek: t.norek || '', namaRek: t.namaRek || '',
    };
  });
}

// ---- pemetaan data dari Google Form absen lama -----------------------------
function petakanBarisLama_(r, jenisNama) {
  const jenisLama = String(r.jenis || '');
  const topik = String(r.topik || '');
  const alamat = String(r.alamat || '').trim();
  const J = jenisNama; // nama jenis default
  let jenis = J.lain, modeOnline = null;
  if (/preklinik/i.test(jenisLama)) {
    jenis = /kelompok/i.test(jenisLama) ? J.kelompok : J.privat;
    modeOnline = !/offline/i.test(jenisLama);
  } else if (/ilmiah/i.test(jenisLama)) jenis = J.ilmiah;
  else if (/olimpiade/i.test(jenisLama)) jenis = J.olim;
  else if (/kebut/i.test(jenisLama)) jenis = J.kebut;
  else if (/tramed/i.test(jenisLama)) jenis = J.tramed;

  if (modeOnline === null) modeOnline = alamat === '' || alamat === '-' || /online/i.test(alamat);
  let lokasi = L_ONLINE;
  if (!modeOnline) lokasi = /wisma\s*permai|wisper|kantor|\bpcv\b/i.test(alamat + ' ' + topik) ? L_KANTOR : L_SISWA;
  const p = String(r.ppt || '');
  const ppt = /standar/i.test(p) ? P_STD : /baru/i.test(p) ? P_BARU : /lama/i.test(p) ? P_LAMA
    : /dosen|tentor lain/i.test(p) ? P_DOSEN : P_NONE;
  return {
    jenisKelas: jenis, lokasi: lokasi, alamat: lokasi === L_ONLINE ? '' : alamat,
    review: /review|\butb\b|\buab\b|pembahasan soal/i.test(topik) ? YA : TIDAK,
    ppt: ppt, formasi: /berpasangan/i.test(String(r.tipe || '')) ? F_PASANG : F_SENDIRI,
    durasi: parseDurasiTeks_(r.durasi),
  };
}

function kodeAcak_(n) {
  const huruf = 'abcdefghjkmnpqrstuvwxyz23456789';
  let s = '';
  for (let i = 0; i < n; i++) s += huruf.charAt(Math.floor(Math.random() * huruf.length));
  return s;
}

module.exports = {
  TZ: TZ,
  SH: SH,
  KLAIM_SESI: KLAIM_SESI,
  KLAIM_TUGAS: KLAIM_TUGAS,
  L_ONLINE: L_ONLINE,
  L_KANTOR: L_KANTOR,
  L_SISWA: L_SISWA,
  LOKASI: LOKASI,
  P_STD: P_STD,
  P_BARU: P_BARU,
  P_LAMA: P_LAMA,
  P_DOSEN: P_DOSEN,
  P_NONE: P_NONE,
  PPT: PPT,
  F_SENDIRI: F_SENDIRI,
  F_PASANG: F_PASANG,
  SOAL: SOAL,
  YA: YA,
  TIDAK: TIDAK,
  PERLU_CEK: PERLU_CEK,
  S_TUNGGU: S_TUNGGU,
  S_OK: S_OK,
  S_TOLAK: S_TOLAK,
  S_REVISI: S_REVISI,
  STATUS: STATUS,
  MEDALI: MEDALI,
  A_PREKLINIK: A_PREKLINIK,
  A_DURASI: A_DURASI,
  A_FLAT: A_FLAT,
  A_TRAMED: A_TRAMED,
  A_MANUAL: A_MANUAL,
  ATURAN: ATURAN,
  JENIS_DEFAULT: JENIS_DEFAULT,
  JENIS_COLS: JENIS_COLS,
  ABS: ABS,
  AC: AC,
  TENTOR_COLS: TENTOR_COLS,
  GE_COLS: GE_COLS,
  PEL_COLS: PEL_COLS,
  PENG_COLS: PENG_COLS,
  PENG_COLS_LAMA_E: PENG_COLS_LAMA_E,
  EV_COLS: EV_COLS,
  EC: EC,
  EV_BELUM_COCOK: EV_BELUM_COCOK,
  K: K,
  ID_PROPERTI: ID_PROPERTI,
  CFG_DEFAULT: CFG_DEFAULT,
  PERIODE_DEFAULT: PERIODE_DEFAULT,
  TAMPILAN_DEFAULT: TAMPILAN_DEFAULT,
  TIPE_PERTANYAAN: TIPE_PERTANYAAN,
  PERTANYAAN_EMAIL: PERTANYAAN_EMAIL,
  PERTANYAAN_DEFAULT: PERTANYAAN_DEFAULT,
  MAXD: MAXD,
  TARIF_DEFAULT: TARIF_DEFAULT,
  PELANGGARAN_REF: PELANGGARAN_REF,
  BULAN: BULAN,
  toNum_: toNum_,
  kosong_: kosong_,
  pad2_: pad2_,
  keyTanggal_: keyTanggal_,
  geserHari_: geserHari_,
  tanggalKeDate_: tanggalKeDate_,
  selisihHari_: selisihHari_,
  durasiDariJam_: durasiDariJam_,
  parseDurasiTeks_: parseDurasiTeks_,
  indeksSemester_: indeksSemester_,
  hitungSemesterAktif_: hitungSemesterAktif_,
  normNama_: normNama_,
  namaDepan_: namaDepan_,
  cariPeriode_: cariPeriode_,
  cariTarif_: cariTarif_,
  rp_: rp_,
  hitungNominal_: hitungNominal_,
  validasiInputAbsen_: validasiInputAbsen_,
  validasiBaris_: validasiBaris_,
  kunciDuplikat_: kunciDuplikat_,
  labelDisiplin_: labelDisiplin_,
  cariSesiUntukEvaluasi_: cariSesiUntukEvaluasi_,
  statusEvaluasi_: statusEvaluasi_,
  anonimSah_: anonimSah_,
  ringkasRating_: ringkasRating_,
  periodeTerakhirSemester_: periodeTerakhirSemester_,
  hitungRekap_: hitungRekap_,
  petakanBarisLama_: petakanBarisLama_,
  kodeAcak_: kodeAcak_,
};
