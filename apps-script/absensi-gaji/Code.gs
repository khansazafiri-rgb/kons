/**
 * ============================================================================
 *  PCV CLASSROOM — WEB ABSENSI TENTOR, EVALUASI SISWA & REKAP GAJI OTOMATIS
 *  File 1/2 (inti): sheet, perhitungan gaji, rekap, menu admin.
 *  File 2/2 (Web.gs): website (login, absen, riwayat, evaluasi).
 * ============================================================================
 *  Catatan keamanan: fungsi yang namanya diakhiri "_" tidak bisa dipanggil
 *  dari website. Fungsi menu dicek dulu: hanya pemilik/editor spreadsheet.
 * ============================================================================
 */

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

// ============================================================================
//  BAGIAN 2 — SHEET, MENU, TRIGGER (layanan Google)
// ============================================================================

function onOpen() {
  SpreadsheetApp.getUi().createMenu('PCV Gaji')
    .addItem('Perbarui Rekap Gaji sekarang', 'menuPerbaruiRekap')
    .addItem('Setujui (ACC) baris Absensi yang dipilih', 'menuSetujui')
    .addItem('Hitung ulang semua nominal Absensi', 'menuHitungUlang')
    .addSeparator()
    .addItem('Sinkron data tentor dari Database Staff', 'menuSinkronTentor')
    .addItem('Ganti email tentor (buka sheet Ganti Email)', 'menuGantiEmail')
    .addItem('Impor absen dari Google Form lama', 'menuImporAbsenLama')
    .addItem('Impor evaluasi dari Google Form lama', 'menuImporEvaluasiLama')
    .addItem('Tampilkan link website & Panel HRD', 'menuLinkWebsite')
    .addSeparator()
    .addItem('Terapkan aturan bonus & disiplin Genap 26/27', 'menuMigrasiAturan')
    .addItem('Setup awal (sekali saja)', 'setupAwal')
    .addToUi();
}

/** Hanya pemilik / editor spreadsheet yang boleh menjalankan fungsi admin. */
function wajibAdmin_() {
  const email = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  if (!email) throw new Error('Khusus admin.');
  const ss = ssAktif_();
  const owner = ss.getOwner();
  if (owner && owner.getEmail().toLowerCase() === email) return;
  const ok = ss.getEditors().some(function (u) { return u.getEmail().toLowerCase() === email; });
  if (!ok) throw new Error('Khusus admin.');
}

function ssAktif_() {
  let ss = null;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) { ss = null; }
  if (!ss) ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SS_ID'));
  return ss;
}

function alertAman_(judul, pesan) {
  try {
    SpreadsheetApp.getUi().alert(judul, pesan, SpreadsheetApp.getUi().ButtonSet.OK);
  } catch (e) {
    Logger.log(judul + '\n' + pesan);
  }
}

function setupAwal() {
  wajibAdmin_();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  PropertiesService.getScriptProperties().setProperty('SS_ID', ss.getId());
  ss.setSpreadsheetTimeZone(TZ);

  buatSheetPengaturan_(ss);
  buatSheetTampilan_(ss);
  buatSheetJenis_(ss);
  buatSheetTarif_(ss);
  buatSheetTentor_(ss);
  buatSheetAbsensi_(ss);
  buatSheetPertanyaan_(ss);
  buatSheetEvaluasi_(ss);
  buatSheetPelanggaran_(ss);
  buatSheetPenghargaan_(ss);
  buatSheetRekap_(ss);
  buatSheetGantiEmail_(ss);
  migrasiAturanGenap2627_(ss);
  ['Sheet1', 'Sheet 1', 'Lembar1', 'Lembar 1'].forEach(function (n) {
    const s = ss.getSheetByName(n);
    if (s && ss.getSheets().length > 1 && s.getLastRow() === 0) ss.deleteSheet(s);
  });

  isiIdDariProperti_(ss);
  sinkronTentor_(ss);
  ambilFolderBukti_(ss);
  pasangTrigger_(ss);
  perbaruiRekap_();

  alertAman_('Setup selesai!',
    'Langkah berikutnya: Deploy website (lihat PANDUAN langkah 4):\n' +
    'Di Apps Script klik Deploy > New deployment > Web app,\n' +
    'Execute as: Me, Who has access: Anyone > Deploy.');
}

function ambilAtauBuatSheet_(ss, nama) {
  return ss.getSheetByName(nama) || ss.insertSheet(nama);
}

function headerSheet_(sh, judul, warna) {
  if (sh.getMaxColumns() < judul.length) sh.insertColumnsAfter(sh.getMaxColumns(), judul.length - sh.getMaxColumns());
  sh.getRange(1, 1, 1, judul.length).setValues([judul]).setFontWeight('bold')
    .setBackground(warna || '#1f3864').setFontColor('#ffffff').setWrap(true).setVerticalAlignment('middle');
  sh.setFrozenRows(1);
  sh.setRowHeight(1, 42);
}

function dvList_(range, list, bolehLain) {
  range.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(list, true)
    .setAllowInvalid(!!bolehLain).build());
}

function buatSheetPengaturan_(ss) {
  const sh = ambilAtauBuatSheet_(ss, SH.PENGATURAN);
  if (sh.getRange('A1').getValue() !== '') return;
  sh.getRange('A1').setValue('PENGATURAN SISTEM GAJI (boleh ubah kolom Nilai, jangan ubah teks kolom A)').setFontWeight('bold');
  sh.getRange(3, 1, 1, 2).setValues([['Pengaturan', 'Nilai']]).setFontWeight('bold').setBackground('#d9e1f2');
  sh.getRange(4, 2, CFG_DEFAULT.length, 1).setNumberFormat('@');
  sh.getRange(4, 1, CFG_DEFAULT.length, 2).setValues(CFG_DEFAULT.map(function (r) { return [r[0], String(r[1])]; }));
  sh.getRange(3, 4, 1, 4).setValues([['Nama Periode', 'Semester', 'Mulai', 'Selesai']])
    .setFontWeight('bold').setBackground('#d9e1f2');
  sh.getRange(4, 4, PERIODE_DEFAULT.length, 4).setValues(PERIODE_DEFAULT.map(function (p) {
    return [p[0], p[1], tanggalKeDate_(p[2]), tanggalKeDate_(p[3])];
  }));
  sh.getRange('F4:G100').setNumberFormat('dd/mm/yyyy');
  sh.getRange('D2').setValue('Periode gaji (tambah baris tiap periode baru; periode dalam 1 semester harus punya nama Semester yang sama):')
    .setFontStyle('italic');
  sh.setColumnWidth(1, 400); sh.setColumnWidth(2, 330); sh.setColumnWidth(4, 200);
  sh.setColumnWidth(5, 150);
}

function buatSheetTampilan_(ss) {
  const sh = ambilAtauBuatSheet_(ss, SH.TAMPILAN);
  if (sh.getLastRow() > 0) return;
  headerSheet_(sh, ['Pengaturan', 'Nilai', 'Keterangan'], '#0f766e');
  sh.getRange(2, 2, TAMPILAN_DEFAULT.length, 1).setNumberFormat('@');
  sh.getRange(2, 1, TAMPILAN_DEFAULT.length, 3).setValues(TAMPILAN_DEFAULT);
  sh.setColumnWidth(1, 260); sh.setColumnWidth(2, 420); sh.setColumnWidth(3, 420);
  sh.getRange(2, 2, TAMPILAN_DEFAULT.length, 1).setWrap(true).setBackground('#fff2cc');
  sh.getRange(TAMPILAN_DEFAULT.length + 3, 1).setValue('Perubahan di sheet ini langsung tampil di website (cukup refresh halaman), tanpa deploy ulang.')
    .setFontStyle('italic');
}

function buatSheetJenis_(ss) {
  const sh = ambilAtauBuatSheet_(ss, SH.JENIS);
  if (sh.getLastRow() > 0) return;
  headerSheet_(sh, JENIS_COLS, '#0f766e');
  sh.getRange(2, 1, JENIS_DEFAULT.length, JENIS_COLS.length).setValues(JENIS_DEFAULT);
  dvList_(sh.getRange('B2:B200'), ATURAN);
  dvList_(sh.getRange('D2:E200'), [YA, TIDAK]);
  dvList_(sh.getRange('G2:H200'), [YA, TIDAK]);
  sh.setColumnWidth(1, 300); sh.setColumnWidth(2, 130); sh.setColumnWidth(3, 200); sh.setColumnWidth(6, 300);
  const r = JENIS_DEFAULT.length + 3;
  sh.getRange(r, 1, 6, 1).setValues([
    ['Aturan Hitung:'],
    ['PREKLINIK = tabel kontrak 6.1.a/b (PPT & QC), 6.1.e (review ujian), 6.1.g (di tempat siswa)'],
    ['DURASI = tarif bertingkat menurut durasi, pakai Kode Tarif di sheet Tarif'],
    ['FLAT = tarif tetap per sesi, pakai Kode Tarif di sheet Tarif'],
    ['TRAMED = tabel 6.1.d (online/offline, sendiri/berpasangan);  MANUAL = HRD isi Tarif Manual'],
    ['Jangan ganti nama jenis yang sudah pernah dipakai; buat baris baru lalu set Aktif? = Tidak untuk yang lama.'],
  ]).setFontStyle('italic');
}

function buatSheetTarif_(ss) {
  const sh = ambilAtauBuatSheet_(ss, SH.TARIF);
  if (sh.getLastRow() > 0) return;
  headerSheet_(sh, ['Kode', 'Keterangan', 'Durasi lebih dari (menit)', 'Durasi s/d (menit)', 'Nominal (Rp)']);
  sh.getRange(2, 1, TARIF_DEFAULT.length, 5).setValues(TARIF_DEFAULT);
  sh.getRange(2, 5, 300, 1).setNumberFormat('"Rp"#,##0');
  sh.setColumnWidth(1, 240); sh.setColumnWidth(2, 420);
  sh.getRange(TARIF_DEFAULT.length + 3, 1).setValue('99999 = tanpa batas atas. Ubah nominal di sini, nominal Absensi dihitung ulang otomatis.')
    .setFontStyle('italic');
}

function buatSheetTentor_(ss) {
  const sh = ambilAtauBuatSheet_(ss, SH.TENTOR);
  if (sh.getLastRow() > 0) return;
  headerSheet_(sh, TENTOR_COLS);
  sh.getRange('I:I').setNumberFormat('@');
  sh.setColumnWidth(1, 280); sh.setColumnWidth(2, 240); sh.setColumnWidth(3, 240);
  dvList_(sh.getRange('G2:G500'), [YA, TIDAK]);
}

function buatSheetAbsensi_(ss) {
  const sh = ambilAtauBuatSheet_(ss, SH.ABSENSI);
  if (sh.getLastRow() > 0) return;
  if (sh.getMaxRows() < 5000) sh.insertRowsAfter(sh.getMaxRows(), 5000 - sh.getMaxRows());
  headerSheet_(sh, ABS.map(function (c) { return c[1]; }));
  const warna = { t: '#305496', h: '#bf8f00', s: '#548235' };
  ABS.forEach(function (c, i) { sh.getRange(1, i + 1).setBackground(warna[c[2]]); });
  sh.setFrozenColumns(4);
  const n = sh.getMaxRows() - 1;
  const col = function (k) { return AC[k] + 1; };
  sh.getRange(2, col('tanggal'), n, 1).setNumberFormat('dd/mm/yyyy');
  sh.getRange(2, col('waktuLapor'), n, 1).setNumberFormat('dd/mm/yyyy hh:mm');
  sh.getRange(2, col('jamMulai'), n, 2).setNumberFormat('@');
  ['nominalSistem', 'nominalFinal', 'tarifManual'].forEach(function (k) {
    sh.getRange(2, col(k), n, 1).setNumberFormat('"Rp"#,##0');
  });
  dvList_(sh.getRange(2, col('status'), n, 1), STATUS);
  dvList_(sh.getRange(2, col('lokasi'), n, 1), LOKASI, true);
  dvList_(sh.getRange(2, col('ppt'), n, 1), PPT, true);
  dvList_(sh.getRange(2, col('review'), n, 1), [YA, TIDAK], true);
  dvList_(sh.getRange(2, col('formasi'), n, 1), [F_SENDIRI, F_PASANG], true);
  dvList_(sh.getRange(2, col('klaim'), n, 1), [KLAIM_SESI, KLAIM_TUGAS], true);
  sh.getRange(2, col('jenisKelas'), n, 1).setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInRange(ss.getSheetByName(SH.JENIS).getRange('A2:A200'), true).setAllowInvalid(true).build());
  sh.getRange(2, col('qc'), n, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireNumberBetween(0, 12).setAllowInvalid(false).build());

  const stRange = sh.getRange(2, col('status'), n, 1);
  const warnRange = sh.getRange(2, col('peringatan'), n, 1);
  sh.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(S_OK).setBackground('#c6efce').setRanges([stRange]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(S_TOLAK).setBackground('#ffc7ce').setRanges([stRange]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(S_REVISI).setBackground('#ffeb9c').setRanges([stRange]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(S_TUNGGU).setBackground('#ddebf7').setRanges([stRange]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenCellNotEmpty().setBackground('#fce4d6').setRanges([warnRange]).build(),
  ]);
  sh.setColumnWidth(col('nama'), 220);
  sh.setColumnWidth(col('topik'), 260);
  sh.setColumnWidth(col('dasar'), 230);
  sh.setColumnWidth(col('peringatan'), 420);
  const p = sh.getRange(1, col('kodeEval'), sh.getMaxRows(), ABS.length - AC.kodeEval).protect();
  p.setDescription('Kolom otomatis sistem gaji').setWarningOnly(true);
}

function buatSheetPertanyaan_(ss) {
  const sh = ambilAtauBuatSheet_(ss, SH.PERTANYAAN);
  if (sh.getLastRow() > 0) return;
  headerSheet_(sh, ['No (urutan)', 'Pertanyaan', 'Tipe', 'Pilihan (pisahkan ;)', 'Wajib?', 'Aktif?',
    'Rating Utama (dipakai untuk bonus rating)?'], '#7030a0');
  sh.getRange(2, 1, PERTANYAAN_DEFAULT.length, 7).setValues(PERTANYAAN_DEFAULT);
  dvList_(sh.getRange('C2:C100'), TIPE_PERTANYAAN);
  dvList_(sh.getRange('E2:G100'), [YA, TIDAK]);
  sh.setColumnWidth(2, 460); sh.setColumnWidth(4, 340);
  sh.getRange(PERTANYAAN_DEFAULT.length + 3, 1, 3, 1).setValues([
    ['Tipe: BINTANG (1-5 bintang), SKALA (angka 1-5), PILIHAN (pilih satu), TEKS (jawaban singkat), PARAGRAF (jawaban panjang), EMAIL (alamat email, dicek formatnya).'],
    ['Wajib ada tepat 1 pertanyaan BINTANG dengan Rating Utama = Ya (dipakai untuk Bonus Rating).'],
    ['Perubahan langsung tampil di web evaluasi. Jawaban tiap pertanyaan otomatis jadi kolom di sheet Evaluasi Siswa.'],
  ]).setFontStyle('italic');
}

function buatSheetEvaluasi_(ss) {
  const sh = ambilAtauBuatSheet_(ss, SH.EVALUASI);
  if (sh.getLastRow() > 0) return;
  headerSheet_(sh, EV_COLS, '#7030a0');
  sh.getRange('A2:A').setNumberFormat('dd/mm/yyyy hh:mm');
  sh.getRange('G2:G').setNumberFormat('dd/mm/yyyy');
  dvList_(sh.getRange('J2:J'), [YA, TIDAK, PERLU_CEK]);
  const vr = sh.getRange('J2:J');
  sh.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(YA).setBackground('#c6efce').setRanges([vr]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(TIDAK).setBackground('#ffc7ce').setRanges([vr]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(PERLU_CEK).setBackground('#ffeb9c').setRanges([vr]).build(),
  ]);
  sh.setFrozenColumns(4);
  sh.setColumnWidth(4, 220); sh.setColumnWidth(11, 260);
}

function buatSheetPelanggaran_(ss) {
  const sh = ambilAtauBuatSheet_(ss, SH.PELANGGARAN);
  if (sh.getLastRow() > 0) return;
  headerSheet_(sh, PEL_COLS, '#833c0b');
  sh.getRange('A2:A').setNumberFormat('dd/mm/yyyy');
  sh.getRange('E2:E').setNumberFormat('"Rp"#,##0');
  sh.getRange('B2:B').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInRange(ss.getSheetByName(SH.TENTOR).getRange('A2:A'), true).setAllowInvalid(false).build());
  dvList_(sh.getRange('C2:C'), PELANGGARAN_REF.map(function (r) { return r[0]; }));
  dvList_(sh.getRange('F2:F'), [YA, TIDAK]);
  sh.setColumnWidth(2, 220); sh.setColumnWidth(3, 420); sh.setColumnWidth(7, 300);
  sh.getRange('I1').setValue('Pilih Jenis Pelanggaran -> Poin, Denda & Integritas terisi otomatis (boleh diubah).')
    .setFontStyle('italic');
}

function buatSheetPenghargaan_(ss) {
  const sh = ambilAtauBuatSheet_(ss, SH.PENGHARGAAN);
  if (sh.getLastRow() > 0) return;
  headerSheet_(sh, PENG_COLS, '#7030a0');
  sh.getRange('A2:A').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInRange(ss.getSheetByName(SH.PENGATURAN).getRange('D4:D100'), true).setAllowInvalid(false).build());
  sh.getRange('B2:B').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInRange(ss.getSheetByName(SH.TENTOR).getRange('A2:A'), true).setAllowInvalid(false).build());
  dvList_(sh.getRange('D2:D'), MEDALI);
  sh.setColumnWidth(1, 200); sh.setColumnWidth(2, 220);
  sh.getRange('I1').setValue(CATATAN_PENGHARGAAN_).setFontStyle('italic');
}

function buatSheetRekap_(ss) {
  const sh = ambilAtauBuatSheet_(ss, SH.REKAP);
  if (sh.getLastRow() > 0) return;
  sh.getRange('A1').setValue('REKAP GAJI TENTOR PCV CLASSROOM').setFontWeight('bold').setFontSize(14);
  sh.getRange('A2').setValue('Pilih periode:').setFontWeight('bold');
  sh.getRange('B2').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInRange(ss.getSheetByName(SH.PENGATURAN).getRange('D4:D100'), true).build())
    .setBackground('#fff2cc').setFontWeight('bold');
  sh.getRange('B2').setValue(PERIODE_DEFAULT[PERIODE_DEFAULT.length - 1][0]);
  sh.setColumnWidth(1, 260); sh.setColumnWidth(2, 210);
}

// ---------------------------------------------------------------- baca --
function bacaPengaturan_(ss) {
  const sh = ss.getSheetByName(SH.PENGATURAN);
  const tz = ss.getSpreadsheetTimeZone();
  const vals = sh.getRange(4, 1, Math.max(sh.getLastRow() - 3, 1), 7).getValues();
  const cfg = {};
  CFG_DEFAULT.forEach(function (d) { cfg[d[0]] = d[1]; });
  const periods = [];
  vals.forEach(function (r) {
    if (!kosong_(r[0])) {
      const k = String(r[0]).trim();
      const n = toNum_(r[1]);
      cfg[k] = (k.indexOf('ID ') === 0 || isNaN(n)) ? String(r[1]).trim() : n;
    }
    if (!kosong_(r[3])) {
      const mulai = keyTanggal_(r[5], tz), selesai = keyTanggal_(r[6], tz);
      if (mulai && selesai) periods.push({ nama: String(r[3]).trim(), semester: String(r[4]).trim(), mulai: mulai, selesai: selesai });
    }
  });
  return { cfg: cfg, periods: periods };
}

function setPengaturan_(ss, kunci, nilai) {
  const sh = ss.getSheetByName(SH.PENGATURAN);
  const vals = sh.getRange(4, 1, Math.max(sh.getLastRow() - 3, 1), 1).getValues();
  for (let i = 0; i < vals.length; i++) {
    if (String(vals[i][0]).trim() === kunci) { sh.getRange(4 + i, 2).setNumberFormat('@').setValue(nilai); return; }
  }
  const r = sh.getLastRow() + 1;
  sh.getRange(r, 2).setNumberFormat('@');
  sh.getRange(r, 1, 1, 2).setValues([[kunci, nilai]]);
}

function bacaTampilan_(ss) {
  const out = {};
  TAMPILAN_DEFAULT.forEach(function (r) { out[r[0]] = r[1]; });
  const sh = ss.getSheetByName(SH.TAMPILAN);
  if (sh && sh.getLastRow() >= 2) {
    sh.getRange(2, 1, sh.getLastRow() - 1, 2).getDisplayValues().forEach(function (r) {
      if (!kosong_(r[0])) out[String(r[0]).trim()] = String(r[1]);
    });
  }
  return out;
}

function bacaJenis_(ss) {
  const sh = ss.getSheetByName(SH.JENIS);
  const list = [];
  if (!sh || sh.getLastRow() < 2) return list;
  const lebar = Math.max(sh.getLastColumn(), JENIS_COLS.length);
  const adaKolomBaru = String(sh.getRange(1, 7).getValue() || '').trim() !== '';
  const bawaan = {};
  JENIS_DEFAULT.forEach(function (j) { bawaan[j[0]] = j; });
  sh.getRange(2, 1, sh.getLastRow() - 1, lebar).getDisplayValues().forEach(function (r) {
    const nama = String(r[0]).trim();
    const aturan = String(r[1]).trim().toUpperCase();
    if (!nama || ATURAN.indexOf(aturan) < 0) return;
    // sheet lama (belum dimigrasi): pakai nilai bawaan untuk 2 kolom baru
    const d = bawaan[nama] || [];
    const reguler = adaKolomBaru ? r[6] === YA : d[6] === YA;
    const minimal = adaKolomBaru ? r[7] === YA : d[7] === YA;
    list.push({ nama: nama, aturan: aturan, kode: String(r[2]).trim(), tambahOffline: r[3] === YA,
      aktif: r[4] !== TIDAK, ket: String(r[5] || ''), reguler: reguler, minimal: minimal });
  });
  return list;
}

function petaJenis_(list) {
  const m = {};
  list.forEach(function (j) { m[j.nama] = j; });
  return m;
}

function bacaTarif_(ss) {
  const sh = ss.getSheetByName(SH.TARIF);
  if (sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues()
    .filter(function (r) { return !kosong_(r[0]) && !isNaN(toNum_(r[4])); })
    .map(function (r) {
      return { kode: String(r[0]).trim(), min: toNum_(r[2]) || 0, max: isNaN(toNum_(r[3])) ? MAXD : toNum_(r[3]), nominal: toNum_(r[4]) };
    });
}

function bacaTentor_(ss) {
  const sh = ss.getSheetByName(SH.TENTOR);
  const list = [];
  if (sh.getLastRow() < 2) return list;
  sh.getRange(2, 1, sh.getLastRow() - 1, TENTOR_COLS.length).getDisplayValues().forEach(function (r) {
    if (kosong_(r[0])) return;
    // Login HANYA dengan Email Utama. Email Lama cuma riwayat (supaya absen lama tidak ditandai).
    const pecah = function (v) {
      return String(v || '').split(/[,;\s]+/).map(function (e) { return e.toLowerCase().trim(); })
        .filter(function (e) { return e.indexOf('@') > 0; });
    };
    list.push({ nama: r[0].trim(), emails: pecah(r[1]).slice(0, 1), emailsLama: pecah(r[2]),
      mengajarSejak: r[3], koreksiSemester: r[5],
      aktif: r[6] !== TIDAK, bank: r[7], norek: r[8], namaRek: r[9], kodeEval: r[10] });
  });
  return list;
}

function bacaPertanyaan_(ss) {
  const sh = ss.getSheetByName(SH.PERTANYAAN);
  const list = [];
  if (!sh || sh.getLastRow() < 2) return list;
  sh.getRange(2, 1, sh.getLastRow() - 1, 7).getDisplayValues().forEach(function (r) {
    const tipe = String(r[2]).trim().toUpperCase();
    if (kosong_(r[1]) || TIPE_PERTANYAAN.indexOf(tipe) < 0 || r[5] === TIDAK) return;
    list.push({ no: toNum_(r[0]) || 999, teks: String(r[1]).trim(), tipe: tipe,
      pilihan: String(r[3]).split(';').map(function (x) { return x.trim(); }).filter(String),
      wajib: r[4] === YA, utama: r[6] === YA && tipe === 'BINTANG' });
  });
  list.sort(function (a, b) { return a.no - b.no; });
  if (!list.some(function (q) { return q.utama; })) {
    const b = list.filter(function (q) { return q.tipe === 'BINTANG'; })[0];
    if (b) b.utama = true;
  }
  return list;
}

function bacaAbsensi_(sh) {
  if (sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, ABS.length).getValues();
}

function barisKeRec_(row, tz) {
  const rec = {};
  ABS.forEach(function (c, i) { rec[c[0]] = row[i]; });
  rec.tanggalKey = keyTanggal_(rec.tanggal, tz);
  rec.lapor = keyTanggal_(rec.waktuLapor, tz);
  return rec;
}

function bacaEvaluasi_(ss) {
  const sh = ss.getSheetByName(SH.EVALUASI);
  const tz = ss.getSpreadsheetTimeZone();
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, EV_COLS.length).getValues().map(function (r, i) {
    return { row: i + 2, sesi: String(r[EC.sesi] || ''), tentor: String(r[EC.tentor] || ''),
      tanggalKey: keyTanggal_(r[EC.tanggal], tz), siswa: String(r[EC.siswa] || ''), rating: r[EC.rating], kelas: String(r[EC.kelas] || ''),
      valid: String(r[EC.valid] || ''), catSistem: String(r[EC.catSistem] || ''), perangkat: String(r[EC.perangkat] || '') };
  });
}

// ------------------------------------------------------- hitung Absensi --
function konteks_(ss) {
  const pg = bacaPengaturan_(ss);
  const tentor = bacaTentor_(ss);
  const byNorm = {};
  tentor.forEach(function (t) { byNorm[normNama_(t.nama)] = t; });
  return { cfg: pg.cfg, periods: pg.periods, tarif: bacaTarif_(ss), jenisMap: petaJenis_(bacaJenis_(ss)),
    tentorByNorm: byNorm, tz: ss.getSpreadsheetTimeZone() };
}

/** Hitung ulang baris Absensi. idxList = indeks data (0 = baris 2). null = semua. */
function hitungUlangAbsensi_(ss, idxList) {
  const sh = ss.getSheetByName(SH.ABSENSI);
  const rows = bacaAbsensi_(sh);
  if (!rows.length) return;
  const ctx = konteks_(ss);
  const recs = rows.map(function (r) { return barisKeRec_(r, ctx.tz); });
  ctx.duplikat = {};
  recs.forEach(function (rec) {
    const k = kunciDuplikat_(rec);
    if (k) (ctx.duplikat[k] = ctx.duplikat[k] || []).push(rec.id);
  });

  const target = idxList || recs.map(function (_, i) { return i; });
  const durasiOut = rows.map(function (r) { return [r[AC.durasi]]; });
  const sysOut = rows.map(function (r) { return r.slice(AC.kodeEval); });

  target.forEach(function (i) {
    if (i < 0 || i >= recs.length) return;
    const rec = recs[i];
    if (kosong_(rec.nama) && kosong_(rec.klaim)) return;
    const dJam = durasiDariJam_(rec.jamMulai, rec.jamSelesai);
    if (!isNaN(dJam)) durasiOut[i][0] = dJam;
    const durasi = toNum_(rec.durasiKoreksi) >= 0 ? toNum_(rec.durasiKoreksi) : toNum_(durasiOut[i][0]);
    const jarak = toNum_(rec.jarakKoreksi) >= 0 ? toNum_(rec.jarakKoreksi) : toNum_(rec.jarak);
    const calc = hitungNominal_({
      klaim: rec.klaim, jenisKelas: rec.jenisKelas, lokasi: rec.lokasi, review: rec.review, soal: rec.soal,
      ppt: rec.ppt, formasi: rec.formasi, durasi: durasi, jarak: jarak, qc: toNum_(rec.qc),
    }, ctx.tarif, ctx.cfg, ctx.jenisMap);
    rec.durasi = durasi;
    const warn = calc.peringatan.concat(validasiBaris_(rec, ctx));
    const p = cariPeriode_(ctx.periods, rec.tanggalKey);
    const manual = toNum_(rec.tarifManual);
    const final = manual >= 0 ? manual : calc.nominal;
    const kodeEval = kosong_(rec.kodeEval) && rec.klaim === KLAIM_SESI ? kodeAcak_(8) : rec.kodeEval;
    sysOut[i] = [kodeEval, p ? p.nama : '', p ? p.semester : '', calc.dasar + (manual >= 0 ? ' (tarif manual)' : ''),
      calc.nominal, final, warn.join(' | ')];
  });

  sh.getRange(2, AC.durasi + 1, rows.length, 1).setValues(durasiOut);
  sh.getRange(2, AC.kodeEval + 1, rows.length, sysOut[0].length).setValues(sysOut);
}

/** Pastikan sheet Absensi punya cukup baris; baris baru diberi format & validasi seperti baris 2. */
function pastikanBaris_(sh, barisTerakhir, lebar) {
  const max = sh.getMaxRows();
  if (barisTerakhir <= max) return;
  const tambah = barisTerakhir - max + 500;
  sh.insertRowsAfter(max, tambah);
  const src = sh.getRange(2, 1, 1, lebar);
  const dst = sh.getRange(max + 1, 1, tambah, lebar);
  src.copyTo(dst, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  src.copyTo(dst, SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION, false);
}

/** Mengisi ID spreadsheet yang masih kosong di sheet Pengaturan dari Script Properties. Nilai yang sudah ada tidak diubah. */
function isiIdDariProperti_(ss) {
  const cfg = bacaPengaturan_(ss).cfg, prop = PropertiesService.getScriptProperties();
  ID_PROPERTI.forEach(function (p) {
    const id = prop.getProperty(p[1]);
    if (kosong_(cfg[p[0]]) && id) setPengaturan_(ss, p[0], id);
  });
  if (kosong_(bacaPengaturan_(ss).cfg[K.ID_DB])) {
    throw new Error('ID PCV Staff Database belum diisi. Isi "' + K.ID_DB + '" di sheet Pengaturan, atau Script Properties ID_STAFF, lalu jalankan lagi.');
  }
}

function pasangTrigger_(ss) {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('saatSheetDiedit').forSpreadsheet(ss).onEdit().create();
  ScriptApp.newTrigger('rekapTerjadwal').timeBased().everyMinutes(10).create();
  ScriptApp.newTrigger('sinkronTerjadwal').timeBased().everyDays(1).atHour(1).create();
  // Sinkron langsung setiap kali PCV Staff Database diedit (selain sinkron harian sebagai cadangan).
  try {
    const idDb = bacaPengaturan_(ss).cfg[K.ID_DB];
    if (idDb) {
      ScriptApp.newTrigger('saatDatabaseDiubah').forSpreadsheet(idDb).onEdit().create();
      ScriptApp.newTrigger('saatDatabaseDiubah').forSpreadsheet(idDb).onChange().create();
    }
  } catch (e) {
    Logger.log('Trigger Database Staff gagal dipasang: ' + e.message);
  }
}

/** Dipanggil otomatis saat PCV Staff Database diedit / baris ditambah-hapus. */
function saatDatabaseDiubah(e) {
  try {
    if (e && e.range && typeof e.range.getSheet === 'function') {
      const nm = e.range.getSheet().getName();
      if (nm !== 'Database Tentor PCV') return;
    }
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(30000)) return;
    // Trigger berasal dari spreadsheet lain, jadi buka spreadsheet absensi lewat ID-nya (bukan "active").
    const id = PropertiesService.getScriptProperties().getProperty('SS_ID');
    const ss = id ? SpreadsheetApp.openById(id) : ssAktif_();
    try { sinkronTentor_(ss); } finally { lock.releaseLock(); }
  } catch (err) {
    Logger.log('Sinkron otomatis gagal: ' + err.message);
  }
}

/** Tiap malam: salin perubahan data tentor dari PCV Staff Database (email, Aktif Absensi, rekening). */
function sinkronTerjadwal() {
  try { sinkronTentor_(ssAktif_()); } catch (e) { Logger.log('Sinkron tentor gagal: ' + e.message); }
}

// ---------------------------------------------------------- trigger --
function saatSheetDiedit(e) {
  if (!e || !e.range || typeof e.range.getSheet !== 'function') return;
  const ss = e.source || ssAktif_();
  const sh = e.range.getSheet();
  const nama = sh.getName();
  const r1 = e.range.getRow(), r2 = e.range.getLastRow();
  const c1 = e.range.getColumn(), c2 = e.range.getLastColumn();

  if (nama === SH.ABSENSI) {
    if (r2 < 2 || c1 > AC.kodeEval) return;
    const hanyaCatatanHrd = c1 === AC.catatanHrd + 1 && c2 === AC.catatanHrd + 1;
    if (!hanyaCatatanHrd) {
      const idx = [];
      for (let r = Math.max(r1, 2); r <= r2; r++) idx.push(r - 2);
      hitungUlangAbsensi_(ss, idx);
    }
    tandaiRekapPerluUpdate_();
  } else if (nama === SH.PELANGGARAN) {
    if (c1 <= 3 && c2 >= 3 && r2 >= 2) isiDefaultPelanggaran_(sh, Math.max(r1, 2), r2);
    tandaiRekapPerluUpdate_();
  } else if (nama === SH.TARIF || nama === SH.PENGATURAN || nama === SH.TENTOR || nama === SH.JENIS) {
    hitungUlangAbsensi_(ss, null);
    tandaiRekapPerluUpdate_();
  } else if (nama === SH.PENGHARGAAN || nama === SH.EVALUASI) {
    tandaiRekapPerluUpdate_();
  } else if (nama === SH.GANTI_EMAIL) {
    if (r2 < 2 || c1 > 5) return;
    for (let r = Math.max(r1, 2); r <= r2; r++) prosesBarisGantiEmail_(ss, sh, r);
  } else if (nama === SH.REKAP && r1 <= 2 && r2 >= 2 && c1 <= 2 && c2 >= 2) {
    perbaruiRekap_();
  }
}

function isiDefaultPelanggaran_(sh, r1, r2) {
  const ref = {};
  PELANGGARAN_REF.forEach(function (p) { ref[p[0]] = p; });
  const vals = sh.getRange(r1, 1, r2 - r1 + 1, 6).getValues();
  vals.forEach(function (v, i) {
    const p = ref[v[2]];
    if (!p) return;
    if (kosong_(v[3])) v[3] = p[1];
    if (kosong_(v[4])) v[4] = p[2];
    if (kosong_(v[5])) v[5] = p[3];
    if (kosong_(v[0])) v[0] = new Date();
    sh.getRange(r1 + i, 1, 1, 6).setValues([v]);
  });
}

function tandaiRekapPerluUpdate_() {
  PropertiesService.getScriptProperties().setProperty('REKAP_DIRTY', '1');
}

function rekapTerjadwal() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('REKAP_DIRTY') !== '1') return;
  props.deleteProperty('REKAP_DIRTY');
  perbaruiRekap_();
}

// ------------------------------------------------- evaluasi -> absen --
/** Coba hubungkan evaluasi yang belum cocok ke absen (tentor + tanggal). */
function cocokkanEvaluasi_(ss) {
  const sh = ss.getSheetByName(SH.EVALUASI);
  if (!sh || sh.getLastRow() < 2) return;
  const tz = ss.getSpreadsheetTimeZone();
  const abs = bacaAbsensi_(ss.getSheetByName(SH.ABSENSI)).map(function (r) {
    return { id: r[AC.id], nama: r[AC.nama], klaim: r[AC.klaim], status: r[AC.status], tanggalKey: keyTanggal_(r[AC.tanggal], tz) };
  });
  const pg = bacaPengaturan_(ss);
  bacaEvaluasi_(ss).forEach(function (e) {
    if (e.valid !== PERLU_CEK || e.catSistem !== EV_BELUM_COCOK || e.sesi || !e.tanggalKey) return;
    const a = cariSesiUntukEvaluasi_(abs, e.tentor, e.tanggalKey, 1);
    if (!a) return;
    const st = statusEvaluasi_(e.siswa, a.id, false, anonimSah_(pg.cfg, pg.periods, a.tanggalKey));
    sh.getRange(e.row, EC.sesi + 1).setValue(a.id);
    sh.getRange(e.row, EC.valid + 1, 1, 2).setValues([[st[0], st[1]]]);
  });
}

// --------------------------------------------------------------- rekap --
function perbaruiRekap_() {
  const ss = ssAktif_();
  const tz = ss.getSpreadsheetTimeZone();
  const pg = bacaPengaturan_(ss);
  const sh = ss.getSheetByName(SH.REKAP);
  const pilih = String(sh.getRange('B2').getValue()).trim();
  let p = pg.periods.filter(function (x) { return x.nama === pilih; })[0];
  if (!p) {
    p = cariPeriode_(pg.periods, keyTanggal_(new Date(), tz)) || pg.periods[pg.periods.length - 1];
    if (!p) return;
    sh.getRange('B2').setValue(p.nama);
  }
  const rows = hitungRekapPeriode_(ss, p, pg);
  tulisRekap_(ss, sh, p, rows, tz);
}

/** Hitung rekap gaji satu periode (tanpa menulis ke sheet). Dipakai sheet Rekap Gaji & Panel HRD. */
function hitungRekapPeriode_(ss, p, pg) {
  const tz = ss.getSpreadsheetTimeZone();
  pg = pg || bacaPengaturan_(ss);
  cocokkanEvaluasi_(ss);

  const jenisMap = petaJenis_(bacaJenis_(ss));
  const regulerSesi = {};
  const absensi = bacaAbsensi_(ss.getSheetByName(SH.ABSENSI)).map(function (r) {
    const j = r[AC.klaim] === KLAIM_SESI ? jenisMap[String(r[AC.jenisKelas])] : null;
    if (j && j.reguler) regulerSesi[String(r[AC.id])] = true;
    return { nama: r[AC.nama], klaim: r[AC.klaim], tanggalKey: keyTanggal_(r[AC.tanggal], tz),
      status: r[AC.status], nominalFinal: r[AC.nominalFinal], reguler: !!(j && j.reguler), minimal: !!(j && j.minimal) };
  });
  const shPel = ss.getSheetByName(SH.PELANGGARAN);
  const pel = shPel.getLastRow() < 2 ? [] : shPel.getRange(2, 1, shPel.getLastRow() - 1, PEL_COLS.length).getValues()
    .map(function (r) { return { nama: r[1], tanggalKey: keyTanggal_(r[0], tz), poin: r[3], denda: r[4], integritas: r[5] === YA }; });

  // rating otomatis dari evaluasi siswa + koreksi/penghargaan manual
  const ratingMap = {};
  const auto = ringkasRating_(bacaEvaluasi_(ss), p, regulerSesi);
  Object.keys(auto).forEach(function (nama) { ratingMap[nama] = auto[nama]; });
  const shPg = ss.getSheetByName(SH.PENGHARGAAN);
  if (shPg.getLastRow() >= 2) {
    shPg.getRange(2, 1, shPg.getLastRow() - 1, PENG_COLS.length).getValues().forEach(function (r) {
      if (String(r[0]).trim() !== p.nama || kosong_(r[1])) return;
      const m = ratingMap[r[1]] = ratingMap[r[1]] || {};
      m.awards = r[2]; m.medali = r[3];
      if (!kosong_(r[4])) m.n5 = r[4];
      if (!kosong_(r[5])) m.nPertemuan5 = r[5];
    });
  }
  return hitungRekap_(p, absensi, pel, ratingMap, bacaTentor_(ss), pg.periods, pg.cfg,
    { hariIni: keyTanggal_(new Date(), tz) });
}

function tulisRekap_(ss, sh, p, rows, tz) {
  const header = ['Nama Tentor', 'Sesi Sah', 'Honor Mengajar', 'Tugas Siswa', 'Honor Tugas', 'Honorarium',
    'Pertemuan Kelas Reguler Semester s/d Periode Ini', 'Bonus Pertemuan', 'Rating Bintang 5 Valid (Kelas Reguler)',
    'Pertemuan Dirating Bintang 5', 'Bonus Rating', 'Kelas Semester s/d Periode Ini (minimal mengajar)',
    'Rata-rata Rating (info)', 'Bonus Tentor Awards', 'Bonus Golden/Silver/Bronze',
    'Total Bruto', 'Poin Pelanggaran (semester)', 'Status Disiplin', 'Denda Periode', 'Potongan Denda',
    'Sisa Denda', 'TOTAL DIBAYAR', 'Absen Belum di-ACC', 'Keterangan', 'Bank', 'No. Rekening', 'Nama Rekening'];
  const out = rows.map(function (x) {
    return [x.nama, x.sesi, x.honorSesi, x.tugas, x.honorTugas, x.honorarium, x.kumAkhir, x.bonusPertemuan,
      x.rating5, x.pertemuanRating5, x.bonusRating, x.kelasSemester, x.ratingAvg, x.bonusAwards, x.bonusMedali, x.bruto,
      x.poin, x.disiplin, x.denda, x.potongan, x.sisaDenda, x.total, x.pending, x.keterangan, x.bank, x.norek, x.namaRek];
  });
  const sum = function (k) { return rows.reduce(function (a, x) { return a + (Number(x[k]) || 0); }, 0); };
  const total = ['TOTAL', sum('sesi'), sum('honorSesi'), sum('tugas'), sum('honorTugas'), sum('honorarium'), '',
    sum('bonusPertemuan'), sum('rating5'), '', sum('bonusRating'), '', '', sum('bonusAwards'), sum('bonusMedali'),
    sum('bruto'), '', '', sum('denda'), sum('potongan'), sum('sisaDenda'), sum('total'), sum('pending'), '', '', '', ''];

  const start = 5;
  const maxR = sh.getMaxRows();
  if (maxR >= start) sh.getRange(start, 1, maxR - start + 1, Math.max(sh.getMaxColumns(), header.length)).clear();
  if (sh.getMaxColumns() < header.length) sh.insertColumnsAfter(sh.getMaxColumns(), header.length - sh.getMaxColumns());
  sh.getRange('C2').setValue(p.mulai + ' s/d ' + p.selesai + '  |  ' + p.semester);
  sh.getRange('A3').setValue('Diperbarui: ' + Utilities.formatDate(new Date(), tz, 'dd/MM/yyyy HH:mm') +
    '  —  hanya absen berstatus "Disetujui" yang dihitung.').setFontStyle('italic');
  sh.getRange(start, 1, 1, header.length).setValues([header]).setFontWeight('bold')
    .setBackground('#1f3864').setFontColor('#ffffff').setWrap(true).setVerticalAlignment('middle');
  sh.setRowHeight(start, 48);
  sh.getRange(start + 1, 26, out.length + 1, 1).setNumberFormat('@');
  if (out.length) sh.getRange(start + 1, 1, out.length, header.length).setValues(out);
  const tRow = start + 1 + out.length;
  sh.getRange(tRow, 1, 1, header.length).setValues([total]).setFontWeight('bold').setBackground('#d9e1f2');
  [3, 5, 6, 8, 11, 14, 15, 16, 19, 20, 21, 22].forEach(function (c) {
    sh.getRange(start + 1, c, out.length + 1, 1).setNumberFormat('"Rp"#,##0');
  });
  sh.getRange(start + 1, 22, out.length + 1, 1).setFontWeight('bold').setBackground('#e2efda');
  sh.setFrozenRows(start);
  sh.setFrozenColumns(1);
  sh.setColumnWidth(24, 380);
}

// ----------------------------------------------------- menu admin --
function menuPerbaruiRekap() { wajibAdmin_(); perbaruiRekap_(); }

function menuHitungUlang() {
  wajibAdmin_();
  hitungUlangAbsensi_(ssAktif_(), null);
  perbaruiRekap_();
}

function menuSetujui() {
  wajibAdmin_();
  const ss = ssAktif_();
  const sh = ss.getActiveSheet();
  if (sh.getName() !== SH.ABSENSI) { alertAman_('PCV Gaji', 'Pilih dulu baris-baris di sheet "Absensi".'); return; }
  const idx = [];
  sh.getActiveRangeList().getRanges().forEach(function (r) {
    for (let i = Math.max(r.getRow(), 2); i <= r.getLastRow(); i++) {
      sh.getRange(i, AC.status + 1).setValue(S_OK);
      idx.push(i - 2);
    }
  });
  hitungUlangAbsensi_(ss, idx);
  perbaruiRekap_();
  ss.toast(idx.length + ' baris di-ACC.', 'PCV Gaji');
}

function menuSinkronTentor() {
  wajibAdmin_();
  const n = sinkronTentor_(ssAktif_());
  ssAktif_().toast(n + ' tentor tersinkron.', 'PCV Gaji');
}

function menuLinkWebsite() {
  wajibAdmin_();
  let url = '';
  try { url = ScriptApp.getService().getUrl(); } catch (e) { url = ''; }
  if (!url) {
    alertAman_('Website belum di-deploy', 'Buka Extensions > Apps Script > Deploy > New deployment > Web app.');
    return;
  }
  alertAman_('Link website',
    'Web tentor (absen):\n' + url + '\n\n' +
    'Web evaluasi siswa (umum):\n' + url + '?p=evaluasi\n\n' +
    'Panel HRD (khusus pemilik & Editor spreadsheet ini):\n' + url + '?p=hrd\n\n' +
    'Link evaluasi khusus per sesi otomatis muncul di web tentor setelah absen.\n' +
    'Link evaluasi khusus per tentor: lihat kolom "Kode Link Evaluasi" di sheet Tentor, formatnya:\n' +
    url + '?p=evaluasi&t=KODE');
}

function sinkronTentor_(ss) {
  const pg = bacaPengaturan_(ss);
  const db = SpreadsheetApp.openById(pg.cfg[K.ID_DB]);
  const dsh = db.getSheetByName('Database Tentor PCV') || db.getSheets()[0];
  const n = dsh.getLastRow() - 3;
  if (n < 1) return 0;
  const lebar = Math.max(17, dsh.getLastColumn());
  const src = dsh.getRange(4, 1, n, lebar).getDisplayValues();
  // Kolom opsional di DB (baris judul = baris 3). Bila ada, isinya MENIMPA sheet Tentor saat sinkron.
  const judul = dsh.getRange(3, 1, 1, lebar).getDisplayValues()[0].map(function (h) { return String(h).trim().toLowerCase(); });
  const kAktif = judul.findIndex(function (h) { return /^aktif/.test(h); });
  const sh = ss.getSheetByName(SH.TENTOR);
  const lama = sh.getLastRow() >= 2 ? sh.getRange(2, 1, sh.getLastRow() - 1, TENTOR_COLS.length).getDisplayValues() : [];
  const map = {}, urut = [];
  lama.forEach(function (r) { if (!kosong_(r[0])) { map[normNama_(r[0])] = r; urut.push(normNama_(r[0])); } });

  src.forEach(function (s) {
    const nama = String(s[1]).trim();
    if (!nama) return;
    const k = normNama_(nama);
    let r = map[k];
    if (!r) { r = [nama, '', '', '', '', '', YA, '', '', '', '']; map[k] = r; urut.push(k); }
    if (String(s[6]).indexOf('@') > 0) r[1] = String(s[6]).trim();
    if (!kosong_(s[3])) r[3] = s[3];
    if (!kosong_(s[9])) r[7] = s[9];
    if (!kosong_(s[10])) r[8] = String(s[10]).replace(/[^0-9]/g, '');
    if (!kosong_(s[11])) r[9] = String(s[11]).trim();
    if (kAktif >= 0) {
      const a = String(s[kAktif] || '').trim().toLowerCase();
      if (a === 'ya' || a === 'tidak') r[6] = a === 'ya' ? YA : TIDAK;
    }
  });
  const hariIni = keyTanggal_(new Date(), ss.getSpreadsheetTimeZone());
  const out = urut.map(function (k) {
    const r = map[k].slice();
    const sem = hitungSemesterAktif_(r[3], hariIni);
    r[4] = isNaN(sem) ? '' : sem;
    if (kosong_(r[6])) r[6] = YA;
    if (kosong_(r[10])) r[10] = kodeAcak_(6);
    return r;
  });
  sh.getRange(2, 9, out.length, 1).setNumberFormat('@');
  sh.getRange(2, 1, out.length, TENTOR_COLS.length).setValues(out);
  return out.length;
}

// ------------------------------------------------- migrasi aturan baru --
const CATATAN_PENGHARGAAN_ = 'Bonus rating dihitung otomatis dari sheet Evaluasi Siswa (rating bintang 5 valid Kelas Reguler). ' +
  'Kolom "Koreksi" hanya diisi jika ingin menimpa hasil otomatis.';

/**
 * Menyesuaikan spreadsheet yang sudah terpasang dengan Kontrak & Peraturan Tambahan Semester Genap 2026/2027:
 * bonus loyalitas & bonus kualitas dihapus, bonus pertemuan per 20 pertemuan reguler, bonus rating, SP III 8 poin,
 * minimal mengajar 10 kelas, pertanyaan email siswa opsional. Aman dijalankan berkali-kali; data tidak dihapus.
 */
function migrasiAturanGenap2627_(ss) {
  // 1) Pengaturan: tulis ulang daftar pengaturan (kolom A:B), nilai lama dipertahankan bila kuncinya masih dipakai
  const pg = ss.getSheetByName(SH.PENGATURAN);
  if (pg) {
    const n = Math.max(pg.getLastRow() - 3, 1);
    const lama = {};
    pg.getRange(4, 1, n, 2).getValues().forEach(function (r) {
      if (!kosong_(r[0])) lama[String(r[0]).trim()] = r[1];
    });
    const baru = CFG_DEFAULT.map(function (d) { return [d[0], d[0] in lama ? String(lama[d[0]]) : String(d[1])]; });
    pg.getRange(4, 1, n, 2).clearContent();
    pg.getRange(4, 2, baru.length, 1).setNumberFormat('@');
    pg.getRange(4, 1, baru.length, 2).setValues(baru);
  }
  // 2) Jenis Kelas: 2 kolom baru
  const jk = ss.getSheetByName(SH.JENIS);
  if (jk && String(jk.getRange(1, 7).getValue() || '').trim() === '') {
    headerSheet_(jk, JENIS_COLS, '#0f766e');
    const bawaan = {};
    JENIS_DEFAULT.forEach(function (j) { bawaan[j[0]] = j; });
    const m = jk.getLastRow() - 1;
    if (m > 0) {
      const isi = jk.getRange(2, 1, m, 2).getDisplayValues().map(function (r) {
        const nama = String(r[0]).trim();
        if (!nama || ATURAN.indexOf(String(r[1]).trim().toUpperCase()) < 0) return ['', ''];
        const d = bawaan[nama];
        return d ? [d[6], d[7]] : [TIDAK, TIDAK];
      });
      jk.getRange(2, 7, m, 2).setValues(isi);
    }
    dvList_(jk.getRange('G2:H200'), [YA, TIDAK]);
    jk.setColumnWidth(7, 220); jk.setColumnWidth(8, 200);
  }
  // 3) Penghargaan: kolom loyalitas & koreksi rata-rata dihapus
  const ph = ss.getSheetByName(SH.PENGHARGAAN);
  if (ph && String(ph.getRange(1, 5).getValue()).trim() === PENG_COLS_LAMA_E) {
    const m = ph.getLastRow() - 1;
    if (m > 0) {
      const v = ph.getRange(2, 1, m, 9).getValues().map(function (r) {
        return [r[0], r[1], r[2], r[3], '', '', r[8], '', ''];   // koreksi rating lama tidak dipakai (bukan bintang 5)
      });
      ph.getRange(2, 1, m, 9).setValues(v);
    }
    ph.getRange('E2:E').setDataValidation(null);
    ph.getRange(1, 1, 1, 11).clearContent();
    headerSheet_(ph, PENG_COLS, '#7030a0');
    ph.getRange('I1').setValue(CATATAN_PENGHARGAAN_).setFontStyle('italic');
  }
  // 4) Pelanggaran: daftar jenis terbaru
  const pl = ss.getSheetByName(SH.PELANGGARAN);
  if (pl) dvList_(pl.getRange('C2:C'), PELANGGARAN_REF.map(function (r) { return r[0]; }), true);
  // 5) Pertanyaan Evaluasi: tipe EMAIL + pertanyaan email opsional
  const pq = ss.getSheetByName(SH.PERTANYAAN);
  if (pq) {
    dvList_(pq.getRange('C2:C100'), TIPE_PERTANYAAN);
    pq.getRange(1, 7).setValue('Rating Utama (dipakai untuk bonus rating)?');
    const m = Math.max(pq.getLastRow() - 1, 1);
    const vals = pq.getRange(2, 1, m, 3).getDisplayValues();
    if (!vals.some(function (r) { return String(r[2]).trim().toUpperCase() === 'EMAIL'; })) {
      let akhir = 1, maxNo = 0;
      vals.forEach(function (r, i) {
        if (TIPE_PERTANYAAN.indexOf(String(r[2]).trim().toUpperCase()) >= 0) { akhir = i + 2; maxNo = Math.max(maxNo, toNum_(r[0]) || 0); }
      });
      pq.insertRowsAfter(akhir, 1);
      const q = PERTANYAAN_EMAIL.slice(); q[0] = maxNo + 1;
      pq.getRange(akhir + 1, 1, 1, q.length).setValues([q]);
    }
  }
}

// ----------------------------------------------------------- ganti email --
function buatSheetGantiEmail_(ss) {
  const sh = ambilAtauBuatSheet_(ss, SH.GANTI_EMAIL);
  if (sh.getLastRow() > 0) return;
  headerSheet_(sh, GE_COLS, '#8B0000');
  sh.getRange('A2:A500').setNumberFormat('dd/MM/yyyy');
  sh.getRange('B2:B500').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInRange(ss.getSheetByName(SH.TENTOR).getRange('A2:A500'), true).setAllowInvalid(false).build());
  sh.getRange('C2:C500').setBackground('#f3f3f3').setFontColor('#666666');
  sh.getRange('F2:F500').setBackground('#f3f3f3');
  sh.setColumnWidth(1, 130); sh.setColumnWidth(2, 260); sh.setColumnWidth(3, 240); sh.setColumnWidth(4, 240);
  sh.setColumnWidth(5, 260); sh.setColumnWidth(6, 320);
  sh.getRange('B1').setNote('Pilih nama tentor, lalu isi Email Baru. Sistem langsung mengganti email login tentor ' +
    'di sheet Tentor DAN di PCV Staff Database. Email lama otomatis tidak bisa dipakai login lagi.');
}

function menuMigrasiAturan() {
  wajibAdmin_();
  const ss = ssAktif_();
  migrasiAturanGenap2627_(ss);
  pasangTrigger_(ss);
  perbaruiRekap_();
  alertAman_('Aturan baru diterapkan',
    'Pengaturan bonus, Jenis Kelas (kolom Kelas Reguler & Minimal Mengajar), Penghargaan, daftar Pelanggaran, ' +
    'pertanyaan email siswa, dan sinkron otomatis Database Staff sudah diperbarui. Cek sheet Pengaturan & Jenis Kelas.');
}

function menuGantiEmail() {
  wajibAdmin_();
  const ss = ssAktif_();
  buatSheetGantiEmail_(ss);
  ss.getSheetByName(SH.GANTI_EMAIL).activate();
  alertAman_('Ganti email tentor',
    'Di sheet "Ganti Email": isi satu baris per pengajuan.\n' +
    '1. Pilih Nama Tentor (kolom B)\n2. Isi Email Baru (kolom D)\n3. Alasan (opsional)\n\n' +
    'Kolom Status langsung terisi "Diterapkan" bila berhasil. Email lama tidak bisa dipakai login lagi.');
}

/** Proses satu baris sheet Ganti Email (dipanggil saat HRD mengedit). Baris yang sudah diterapkan tidak diubah lagi. */
function prosesBarisGantiEmail_(ss, sh, row) {
  const v = sh.getRange(row, 1, 1, GE_COLS.length).getValues()[0];
  const status = String(v[5] || '');
  if (status.indexOf('✅') === 0) {
    sh.getRange(row, 6).setValue(status.split(' | ')[0] + ' | Baris ini sudah diterapkan; untuk perubahan lain buat baris baru.');
    return;
  }
  const nama = String(v[1] || '').trim();
  if (!nama) { if (!kosong_(v[3])) sh.getRange(row, 6).setValue('⏳ Pilih Nama Tentor dulu.'); return; }
  const t = bacaTentor_(ss).filter(function (x) { return normNama_(x.nama) === normNama_(nama); })[0];
  if (!t) { sh.getRange(row, 6).setValue('❌ Nama tidak ada di sheet Tentor.'); return; }
  sh.getRange(row, 3).setValue(t.emails[0] || '');
  if (kosong_(v[0])) sh.getRange(row, 1).setValue(new Date());
  if (kosong_(v[3])) { sh.getRange(row, 6).setValue('⏳ Isi kolom Email Baru.'); return; }
  const h = gantiEmailTentor_(ss, nama, v[3]);
  const waktu = Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'dd/MM/yyyy HH:mm');
  sh.getRange(row, 6).setValue(h.ok ? '✅ Diterapkan ' + waktu + ' — ' + h.pesan : '❌ ' + h.pesan);
}

/**
 * Ganti email login tentor. Mengubah sheet Tentor dan PCV Staff Database (kolom Email),
 * supaya sinkron malam tidak mengembalikan email lama. Email lama disimpan sebagai riwayat (tidak bisa login).
 */
function gantiEmailTentor_(ss, nama, emailBaru) {
  emailBaru = String(emailBaru || '').toLowerCase().trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(emailBaru)) return { ok: false, pesan: 'Format Email Baru belum benar.' };
  const sh = ss.getSheetByName(SH.TENTOR);
  const n = sh.getLastRow() - 1;
  if (n < 1) return { ok: false, pesan: 'Sheet Tentor kosong.' };
  const rows = sh.getRange(2, 1, n, 3).getDisplayValues();
  let idx = -1;
  for (let i = 0; i < rows.length; i++) {
    const nm = String(rows[i][0]).trim();
    if (!nm) continue;
    if (normNama_(nm) === normNama_(nama)) { idx = i; continue; }
    if (String(rows[i][1]).toLowerCase().trim() === emailBaru) {
      return { ok: false, pesan: 'Email ' + emailBaru + ' sudah dipakai ' + nm + '.' };
    }
  }
  if (idx < 0) return { ok: false, pesan: 'Nama tidak ada di sheet Tentor.' };
  const emailLama = String(rows[idx][1]).toLowerCase().trim();
  if (emailLama === emailBaru) return { ok: false, pesan: 'Email Baru sama dengan email yang sekarang.' };

  // 1) PCV Staff Database dulu: kalau gagal, jangan ubah apa pun.
  let diDb = false;
  try {
    const pg = bacaPengaturan_(ss);
    const db = SpreadsheetApp.openById(pg.cfg[K.ID_DB]);
    const dsh = db.getSheetByName('Database Tentor PCV') || db.getSheets()[0];
    const m = dsh.getLastRow() - 3;
    if (m > 0) {
      const namaDb = dsh.getRange(4, 2, m, 1).getDisplayValues();
      for (let j = 0; j < namaDb.length; j++) {
        if (normNama_(namaDb[j][0]) === normNama_(nama)) { dsh.getRange(4 + j, 7).setValue(emailBaru); diDb = true; break; }
      }
    }
  } catch (e) {
    return { ok: false, pesan: 'Gagal mengubah PCV Staff Database (' + e.message + '). Tidak ada yang diubah; coba lagi.' };
  }

  // 2) Sheet Tentor: email baru jadi Email Utama, email lama masuk riwayat.
  const riwayat = String(rows[idx][2]).split(/[,;\s]+/).map(function (e) { return e.toLowerCase().trim(); })
    .filter(function (e) { return e.indexOf('@') > 0 && e !== emailBaru; });
  if (emailLama && riwayat.indexOf(emailLama) < 0) riwayat.push(emailLama);
  sh.getRange(idx + 2, 2, 1, 2).setValues([[emailBaru, riwayat.join(', ')]]);
  tandaiRekapPerluUpdate_();
  return { ok: true, emailLama: emailLama,
    pesan: (emailLama || '(kosong)') + ' → ' + emailBaru + (diDb ? ' (sheet Tentor + PCV Staff Database)' :
      ' (sheet Tentor saja; nama tidak ditemukan di PCV Staff Database)') };
}

function ambilFolderBukti_(ss) {
  const pg = bacaPengaturan_(ss);
  const id = pg.cfg[K.ID_FOLDER];
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { /* buat baru */ }
  }
  const f = DriveApp.createFolder('Bukti Absensi Tentor PCV (web)');
  setPengaturan_(ss, K.ID_FOLDER, f.getId());
  return f;
}

/** Impor jawaban Google Form absen lama (mulai tanggal tertentu) ke sheet Absensi. */
function menuImporAbsenLama() {
  wajibAdmin_();
  const ss = ssAktif_();
  const ui = SpreadsheetApp.getUi();
  const pg = bacaPengaturan_(ss);
  const pNow = cariPeriode_(pg.periods, keyTanggal_(new Date(), ss.getSpreadsheetTimeZone())) || pg.periods[pg.periods.length - 1];
  const jawab = ui.prompt('Impor absen dari form lama',
    'Impor absen dengan TANGGAL MENGAJAR mulai tanggal berapa? (format yyyy-mm-dd)\n' +
    'Saran: awal periode yang belum dibayar, mis. ' + (pNow ? pNow.mulai : '2026-10-01'), ui.ButtonSet.OK_CANCEL);
  if (jawab.getSelectedButton() !== ui.Button.OK) return;
  const dari = keyTanggal_(jawab.getResponseText().trim());
  if (!dari) { ui.alert('Format tanggal salah. Contoh: 2026-10-01'); return; }

  const old = SpreadsheetApp.openById(pg.cfg[K.ID_LAMA]);
  const osh = old.getSheetByName('Form Responses 1') || old.getSheets()[0];
  const tzOld = old.getSpreadsheetTimeZone();
  const vals = osh.getRange(2, 1, osh.getLastRow() - 1, Math.max(osh.getLastColumn(), 19)).getValues();

  const sh = ss.getSheetByName(SH.ABSENSI);
  const ada = {};
  bacaAbsensi_(sh).forEach(function (r) { ada[r[AC.id]] = true; });
  const byNorm = {}, byEmail = {};
  bacaTentor_(ss).forEach(function (t) {
    byNorm[normNama_(t.nama)] = t.nama;
    t.emails.forEach(function (e) { byEmail[e] = t.nama; });
  });
  const jn = JENIS_DEFAULT.map(function (j) { return j[0]; });
  const J = { kelompok: jn[0], privat: jn[1], ilmiah: jn[2], olim: jn[3], tramed: jn[4], kebut: jn[5], lain: jn[6] };

  const baru = [];
  vals.forEach(function (v, i) {
    const id = 'LAMA-' + (i + 2);
    if (ada[id]) return;
    const tKey = keyTanggal_(v[5], tzOld);
    if (!tKey || tKey < dari) return;
    const namaMentah = [v[2], v[3], v[4], v[17]].map(function (x) { return String(x || '').trim(); })
      .filter(function (x) { return x; })[0] || '';
    const email = String(v[1] || '').toLowerCase().trim();
    const m = petakanBarisLama_({ jenis: v[6], topik: v[7], ppt: v[8], durasi: v[9], tipe: v[14], alamat: v[16] }, J);
    const rec = {};
    ABS.forEach(function (c) { rec[c[0]] = ''; });
    Object.assign(rec, m);
    rec.id = id;
    rec.waktuLapor = v[0];
    rec.email = email;
    rec.nama = byNorm[normNama_(namaMentah)] || byEmail[email] || namaMentah;
    rec.klaim = KLAIM_SESI;
    rec.tanggal = tanggalKeDate_(tKey);
    rec.durasi = isNaN(m.durasi) ? '' : m.durasi;
    rec.topik = String(v[7] || '');
    rec.jmlSiswa = v[15];
    rec.bukti = [v[10], v[11], v[12]].filter(function (x) { return !kosong_(x); }).join('\n');
    rec.catatan = 'Durasi asli: ' + v[9] + ' | Jenis asli: ' + v[6] + ' | PPT asli: ' + v[8];
    rec.status = S_TUNGGU;
    rec.catatanHrd = '';
    baru.push(ABS.map(function (c) { return rec[c[0]]; }));
  });
  if (!baru.length) { ui.alert('Tidak ada data baru untuk diimpor.'); return; }
  const start = sh.getLastRow() + 1;
  pastikanBaris_(sh, start + baru.length - 1, ABS.length);
  sh.getRange(start, 1, baru.length, ABS.length).setValues(baru);
  SpreadsheetApp.flush();
  hitungUlangAbsensi_(ss, null);
  perbaruiRekap_();
  ui.alert(baru.length + ' baris diimpor ke sheet Absensi (status "Menunggu ACC"). Cek kolom "Peringatan Sistem" (jarak & nilai QC).');
}

/** Impor jawaban Google Form evaluasi lama ke sheet Evaluasi Siswa (dicocokkan ke absen otomatis). */
function menuImporEvaluasiLama() {
  wajibAdmin_();
  const ss = ssAktif_();
  const ui = SpreadsheetApp.getUi();
  const jawab = ui.prompt('Impor evaluasi dari form lama',
    'Impor evaluasi yang dikirim mulai tanggal berapa? (format yyyy-mm-dd), mis. 2026-10-01', ui.ButtonSet.OK_CANCEL);
  if (jawab.getSelectedButton() !== ui.Button.OK) return;
  const dari = keyTanggal_(jawab.getResponseText().trim());
  if (!dari) { ui.alert('Format tanggal salah.'); return; }

  const pg = bacaPengaturan_(ss);
  const old = SpreadsheetApp.openById(pg.cfg[K.ID_EVAL_LAMA]);
  const osh = old.getSheetByName('Form Responses 1') || old.getSheets()[0];
  const tzOld = old.getSpreadsheetTimeZone();
  const head = osh.getRange(1, 1, 1, osh.getLastColumn()).getValues()[0].map(function (h) { return String(h).trim(); });
  const col = function (re) { for (let i = head.length - 1; i >= 0; i--) if (re.test(head[i])) return i; return -1; };
  const cTentor = col(/^Nama Tentor$/i), cTentor2 = col(/^Tentor yang mengajar/i), cRating = col(/rating/i);
  const cSiswa = col(/^Nama Siswa/i), cSiswa2 = head.indexOf('Nama'), cKelas = col(/Dari Kelas/i);
  const cTopik = col(/^Apa Topik/i), cTopik2 = col(/^Topik \(/i), cEval = col(/^Bagaimana Evaluasi/i), cSaran = col(/^Kritik/i);
  const vals = osh.getRange(2, 1, osh.getLastRow() - 1, head.length).getValues();

  const sh = ss.getSheetByName(SH.EVALUASI);
  const idAda = {};
  if (sh.getLastRow() >= 2) sh.getRange(2, EC.id + 1, sh.getLastRow() - 1, 1).getValues().forEach(function (r) { idAda[r[0]] = true; });
  const byNorm = {};
  bacaTentor_(ss).forEach(function (t) { byNorm[normNama_(t.nama)] = t.nama; });
  const tz = ss.getSpreadsheetTimeZone();
  const abs = bacaAbsensi_(ss.getSheetByName(SH.ABSENSI)).map(function (r) {
    return { id: r[AC.id], nama: r[AC.nama], klaim: r[AC.klaim], status: r[AC.status], tanggalKey: keyTanggal_(r[AC.tanggal], tz) };
  });
  const tanggalDMY = function (v) {
    if (Object.prototype.toString.call(v) === '[object Date]') return keyTanggal_(v, tzOld);
    const m = String(v || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); // dd/mm/yyyy
    return m ? m[3] + '-' + pad2_(+m[2]) + '-' + pad2_(+m[1]) : '';
  };

  const baru = [];
  vals.forEach(function (v, i) {
    const idEv = 'EVLAMA-' + (i + 2);
    if (idAda[idEv]) return;
    const tKey = tanggalDMY(v[0]);
    if (!tKey || tKey < dari) return;
    const tentorMentah = String((cTentor >= 0 && v[cTentor]) || (cTentor2 >= 0 && v[cTentor2]) || '').trim();
    if (!tentorMentah) return;
    const tentor = byNorm[normNama_(tentorMentah)] || tentorMentah;
    const siswa = String((cSiswa >= 0 && v[cSiswa]) || (cSiswa2 >= 0 && v[cSiswa2]) || '').trim();
    const rating = cRating >= 0 ? toNum_(v[cRating]) : NaN;
    const a = cariSesiUntukEvaluasi_(abs, tentor, tKey, 2);
    const st = statusEvaluasi_(siswa, a ? a.id : '', false, anonimSah_(pg.cfg, pg.periods, a ? a.tanggalKey : tKey));
    const topik = String((cTopik >= 0 && v[cTopik]) || (cTopik2 >= 0 && v[cTopik2]) || '');
    const catatanLain = [cEval >= 0 ? 'Evaluasi: ' + v[cEval] : '', cSaran >= 0 ? 'Saran: ' + v[cSaran] : '']
      .filter(String).join(' | ');
    baru.push([v[0], idEv, a ? a.id : '', tentor, cKelas >= 0 ? v[cKelas] : '', topik, tanggalKeDate_(a ? a.tanggalKey : tKey), siswa,
      isNaN(rating) ? '' : rating, isNaN(rating) ? PERLU_CEK : st[0], isNaN(rating) ? 'Tidak ada rating' : st[1],
      catatanLain, '', 'Impor form lama']);
  });
  if (!baru.length) { ui.alert('Tidak ada data baru untuk diimpor.'); return; }
  const start = sh.getLastRow() + 1;
  if (start + baru.length > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), start + baru.length - sh.getMaxRows() + 200);
  sh.getRange(start, 1, baru.length, EV_COLS.length).setValues(baru);
  tandaiRekapPerluUpdate_();
  const valid = baru.filter(function (b) { return b[EC.valid] === YA; }).length;
  ui.alert(baru.length + ' evaluasi diimpor. ' + valid + ' langsung valid (rating anonim semester ini ikut dianggap sah), ' +
    'sisanya "Perlu cek" (belum cocok dengan absen). HRD bisa ubah kolom Valid? jika dirasa sah.');
}
