// DATA CONTOH "sistem lama": isi tab spreadsheet Apps Script, dengan nominal dan
// Rekap Gaji yang dihitung oleh KODE LAMA ASLI (apps-script/absensi-gaji/Code.gs),
// bukan oleh kode baru. Semua nama, email, dan nomor di sini karangan.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const DIR = dirname(fileURLToPath(import.meta.url));
const ctx = vm.createContext({ console });
ctx.Utilities = { formatDate: (d) => new Date(d.getTime() + 7 * 3600000).toISOString().slice(0, 10) };
vm.runInContext(readFileSync(join(DIR, '..', '..', '..', 'apps-script', 'absensi-gaji', 'Code.gs'), 'utf8') +
  '\n;this.L = {ABS, K, CFG_DEFAULT, TARIF_DEFAULT, JENIS_DEFAULT, PERTANYAAN_DEFAULT, EV_COLS, PEL_COLS, PENG_COLS, TENTOR_COLS,' +
  ' hitungNominal_, hitungRekap_, ringkasRating_};', ctx);
export const L = ctx.L;
const salin = (x) => JSON.parse(JSON.stringify(x));
export const TARIF = salin(L.TARIF_DEFAULT);

export const PERIODE = [
  ['Ganjil - Periode 1', 'Ganjil 2026/2027', '2026-08-01', '2026-09-30'],
  ['Ganjil - Periode 2', 'Ganjil 2026/2027', '2026-10-01', '2026-11-30'],
  ['Ganjil - Periode 3', 'Ganjil 2026/2027', '2026-12-01', '2027-01-31'],
];
export const PERIODE_UJI = 'Ganjil - Periode 2';
const seri = (kunci) => (Date.parse(kunci + 'T00:00:00Z') - Date.UTC(1899, 11, 30)) / 86400000;
const rp = (n) => (n < 0 ? '-' : '') + 'Rp' + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

const TENTOR = [
  // nama, email, bank, norek, kode link evaluasi
  ['Alya Contoh', 'alya@contoh.id', 'BANK CONTOH', '1110001', 'LINKAL'],
  ['Bima Contoh', 'bima@contoh.id', 'BANK CONTOH', '2220002', 'LINKBI'],
  ['Citra Contoh', 'citra@contoh.id', 'BANK CONTOH', '3330003', 'LINKCI'],
];

export function buatSistemLama() {
  const cfg = Object.fromEntries(salin(L.CFG_DEFAULT));
  const tarif = TARIF.map((t) => ({ kode: t[0], min: t[2], max: t[3], nominal: t[4] }));
  const jenisMap = Object.fromEntries(salin(L.JENIS_DEFAULT).map((j) => [j[0], {
    aturan: j[1], kode: j[2], tambahOffline: j[3] === 'Ya', reguler: j[6] === 'Ya', minimal: j[7] === 'Ya' }]));
  const JN = L.JENIS_DEFAULT.map((j) => j[0]);

  const absensi = [];
  let n = 0;
  const absen = (tentor, tanggal, isi = {}) => {
    n += 1;
    const t = TENTOR[tentor];
    const r = Object.assign({
      id: 'ABS-' + String(n).padStart(5, '0'), waktuLapor: seri(tanggal) + 0.9, email: t[1], nama: t[0], klaim: 'Sesi Mengajar',
      tanggal: seri(tanggal), jamMulai: '19:00', jamSelesai: '20:30', durasi: 90, jenisKelas: JN[0], review: 'Tidak', lokasi: 'Online',
      ppt: 'PPT Standarisasi PCV Classroom', formasi: 'Sendiri', kelas: 'Kelas Contoh', topik: 'Topik ' + n, jmlSiswa: 10,
      tambahan: 'Tidak', link: 'https://contoh.id/rekaman', status: 'Disetujui', qc: 9, kodeEval: 'EVAL' + String(n).padStart(4, '0'),
    }, isi);
    const nom = L.hitungNominal_({ klaim: r.klaim, jenisKelas: r.jenisKelas, lokasi: r.lokasi, review: r.review, soal: r.soal || '',
      ppt: r.ppt, formasi: r.formasi, durasi: r.durasiKoreksi || r.durasi, jarak: NaN, qc: r.qc === '' ? NaN : r.qc }, tarif, cfg, jenisMap);
    r.dasar = nom.dasar;
    r.nominalSistem = nom.nominal;
    r.nominalFinal = r.tarifManual || nom.nominal;
    r.periode = PERIODE.find((p) => tanggal >= p[2] && tanggal <= p[3])[0];
    r.semester = 'Ganjil 2026/2027';
    absensi.push(r);
    return r;
  };
  const hari = (bulan, d) => `2026-${bulan}-${String(d).padStart(2, '0')}`;
  // periode 1 (masuk hitungan kumulatif semester), lalu periode yang diperiksa
  for (let i = 1; i <= 14; i++) absen(0, hari('09', i));
  for (let i = 1; i <= 8; i++) absen(0, hari('10', i * 2));
  for (let i = 1; i <= 6; i++) absen(1, hari('10', i * 3), { jenisKelas: JN[1], lokasi: 'Offline - Kantor PCV (Wisma Permai)', link: '' });
  absen(1, hari('11', 2), { jenisKelas: JN[2], jamSelesai: '21:00', durasi: 120 });
  absen(1, hari('11', 3), { klaim: 'Tugas Siswa', jenisKelas: '', jamMulai: '', jamSelesai: '', durasi: '', accTugas: 'HRD Contoh', qc: '' });
  absen(2, hari('10', 5), { qc: 7, ppt: 'PPT Dosen / PPT Tentor Lain' });
  absen(2, hari('10', 12), { tarifManual: 130000, catatanHrd: 'tarif khusus' });
  absen(2, hari('11', 9), { status: 'Menunggu ACC', qc: '' });
  absen(2, hari('11', 10), { status: 'Ditolak' });

  const evaluasi = [];
  const ev = (sesi, siswa, rating, valid = 'Ya') => {
    const a = absensi[sesi];
    evaluasi.push([a.tanggal + 0.95, 'EV-CONTOH-' + (evaluasi.length + 1), a.id, a.nama, '', a.topik, a.tanggal, siswa, rating, valid,
      '', '', 'perangkat-' + evaluasi.length, 'Web', 'Sangat baik']);
  };
  for (let i = 14; i < 20; i++) { ev(i, 'Siswa A' + i, 5); ev(i, 'Siswa B' + i, 5); }
  ev(22, 'Siswa C', 4);
  ev(23, 'Siswa D', 5, 'Perlu cek');

  const pelanggaran = [
    [seri('2026-10-20'), 'Bima Contoh', 'Reschedule dengan alasan, diajukan lewat batas H-5 (5x24 jam)', 2, 0, 'Tidak', '[RS-0001] Kelas Contoh, jadwal asli ...'],
    [seri('2026-11-04'), 'Citra Contoh', 'Terlambat > 30 menit tanpa pemberitahuan', 2, 25000, 'Tidak', 'contoh'],
  ];
  const penghargaan = [['Ganjil - Periode 2', 'Alya Contoh', 1, '', '', '', 'contoh']];

  const tentorList = TENTOR.map((t) => ({ nama: t[0], emails: [t[1]], aktif: true, bank: t[2], norek: t[3], namaRek: t[0],
    mengajarSejak: 'Agustus 2024' }));
  const periods = PERIODE.map((p) => ({ nama: p[0], semester: p[1], mulai: p[2], selesai: p[3] }));

  /** Tab "Rekap Gaji" seperti yang ditulis kode lama. */
  const rekap = (namaPeriode, daftarAbsen) => {
    const p = periods.find((x) => x.nama === namaPeriode);
    const kunci = (s) => new Date(Date.UTC(1899, 11, 30) + s * 86400000).toISOString().slice(0, 10);
    const reguler = {};
    const data = daftarAbsen.map((r) => {
      const j = r.klaim === 'Sesi Mengajar' ? jenisMap[r.jenisKelas] : null;
      if (j && j.reguler) reguler[r.id] = true;
      return { nama: r.nama, klaim: r.klaim, tanggalKey: kunci(r.tanggal), status: r.status, nominalFinal: r.nominalFinal,
        reguler: !!(j && j.reguler), minimal: !!(j && j.minimal) };
    });
    const rating = L.ringkasRating_(evaluasi.map((e) => ({ sesi: e[2], tentor: e[3], kelas: e[4], tanggalKey: kunci(e[6]), rating: e[8],
      valid: e[9] })), p, reguler);
    penghargaan.filter((x) => x[0] === p.nama).forEach((x) => { rating[x[1]] = Object.assign(rating[x[1]] || {}, { awards: x[2], medali: x[3] }); });
    const rows = L.hitungRekap_(p, data, pelanggaran.map((v) => ({ nama: v[1], tanggalKey: kunci(v[0]), poin: v[3], denda: v[4],
      integritas: v[5] === 'Ya' })), rating, tentorList, periods, cfg, { hariIni: p.selesai });
    const kolom = [['Nama Tentor', 'nama'], ['Sesi Sah', 'sesi'], ['Honor Mengajar', 'honorSesi'], ['Tugas Siswa', 'tugas'],
      ['Honor Tugas', 'honorTugas'], ['Honorarium', 'honorarium'], ['Pertemuan Kelas Reguler Semester s/d Periode Ini', 'kumAkhir'],
      ['Bonus Pertemuan', 'bonusPertemuan'], ['Rating Bintang 5 Valid (Kelas Reguler)', 'rating5'],
      ['Pertemuan Dirating Bintang 5', 'pertemuanRating5'], ['Bonus Rating', 'bonusRating'],
      ['Kelas Semester s/d Periode Ini (minimal mengajar)', 'kelasSemester'], ['Rata-rata Rating (info)', 'ratingAvg'],
      ['Bonus Tentor Awards', 'bonusAwards'], ['Bonus Golden/Silver/Bronze', 'bonusMedali'], ['Total Bruto', 'bruto'],
      ['Poin Pelanggaran (semester)', 'poin'], ['Status Disiplin', 'disiplin'], ['Denda Periode', 'denda'],
      ['Potongan Denda', 'potongan'], ['Sisa Denda', 'sisaDenda'], ['TOTAL DIBAYAR', 'total'], ['Absen Belum di-ACC', 'pending'],
      ['Keterangan', 'keterangan'], ['Bank', 'bank'], ['No. Rekening', 'norek'], ['Nama Rekening', 'namaRek']];
    return [['REKAP GAJI'], ['Periode', p.nama], [''], [''], kolom.map((k) => k[0])]
      .concat(salin(rows).map((x) => kolom.map((k) => x[k[1]]))).concat([['TOTAL']]);
  };

  // Rekap lama dihitung SEBELUM 1 absen Alya di-ACC: skenario rekap yang basi,
  // supaya laporan selisih punya sesuatu untuk ditemukan.
  const susulan = absen(0, hari('11', 20), { topik: 'Di-ACC setelah rekap dihitung' });
  const rekapTab = rekap(PERIODE_UJI, absensi.filter((r) => r !== susulan));

  const pengaturan = [['PENGATURAN'], [''], ['Aturan', 'Nilai', '', 'Nama Periode', 'Semester', 'Mulai', 'Selesai']];
  const baris = salin(L.CFG_DEFAULT);
  for (let i = 0; i < Math.max(baris.length, PERIODE.length); i++) {
    const c = baris[i] || ['', ''], p = PERIODE[i];
    pengaturan.push([c[0], c[1], '', ...(p ? [p[0], p[1], seri(p[2]), seri(p[3])] : [])]);
  }

  const buku = {
    'Pengaturan': pengaturan,
    'Tarif': [['Kode', 'Keterangan', 'Dari', 'Sampai', 'Nominal']].concat(TARIF),
    'Jenis Kelas': [['Nama Jenis Kelas', 'Aturan Hitung', 'Kode Tarif', '+25rb', 'Aktif?', 'Ket', 'Reguler', 'Minimal']].concat(salin(L.JENIS_DEFAULT)),
    'Pertanyaan Evaluasi': [['No', 'Pertanyaan', 'Tipe', 'Pilihan', 'Wajib?', 'Aktif?', 'Utama?']].concat(salin(L.PERTANYAAN_DEFAULT)),
    'Tentor': [salin(L.TENTOR_COLS)].concat(TENTOR.map((t) => [t[0], t[1], '', 'Agustus 2024', '5', '', 'Ya', t[2], t[3], t[0], t[4]])),
    'Absensi': [L.ABS.map((c) => c[1])].concat(absensi.map((r) => L.ABS.map((c) => (r[c[0]] === undefined ? '' : r[c[0]])))),
    'Evaluasi Siswa': [salin(L.EV_COLS).concat(['Bagaimana kelasnya?'])].concat(evaluasi),
    'Pelanggaran': [salin(L.PEL_COLS)].concat(pelanggaran),
    'Penghargaan': [salin(L.PENG_COLS)].concat(penghargaan),
    'Rekap Gaji': rekapTab,
  };

  const dash = {
    'Reschedule': [['ID'], ['RS-0001', '2026-10-20 10:00', 'input@contoh.id', 'Bima Contoh', 'Kelas Contoh', 'Topik', '2026-10-22 19:00',
      '2026-10-20 09:00', '58', 'Tentor', 'Kegiatan akademik kampus / koas', '', '', 'Tidak', '', '', '2', 'contoh', 'Disetujui', '2', '',
      'hrd@contoh.id', '2026-10-20 12:00']],
    'Kapasitas': [['Nama Tentor', 'Kapasitas'], ['Alya Contoh', '4', 'contoh', 'input@contoh.id']],
    'Alias Nama': [['Tertulis', 'Nama'], ['Kak Al', 'Alya Contoh', 'input@contoh.id']],
    'Akses': [['Email', 'Nama', 'Peran', 'Aktif?'], ['hrd-lama@contoh.id', 'HRD Lama', 'HRD', 'Ya']],
  };

  const formAbsen = [['Timestamp', 'Email Address', 'Nama', 'Nama', 'Nama', 'Tanggal', 'Jenis Kelas', 'Topik', 'PPT', 'Durasi', 'Bukti',
    'Bukti', 'Bukti', 'x', 'Tipe', 'Jumlah Siswa', 'Alamat', 'Nama'],
  [seri('2026-11-25') + 0.5, 'alya@contoh.id', 'Alya Contoh', '', '', seri('2026-11-25'), 'Kelas Reguler', 'Form lama 1', 'PPT PCV', '90 menit',
    'https://drive.google.com/open?id=contoh', '', '', '', 'Online', 8, '', ''],
  [seri('2026-09-01') + 0.5, 'bima@contoh.id', 'Bima Contoh', '', '', seri('2026-09-01'), 'Kelas Reguler', 'Sebelum batas', '', '1,5 jam',
    '', '', '', '', 'Online', 5, '', '']];
  const formEval = [['Timestamp', 'Nama Tentor', 'Nama Siswa', 'Rating kelas', 'Topik (materi)'],
    [seri('2026-11-25') + 0.6, 'Alya Contoh', 'Siswa Form', 5, 'Form lama 1']];

  return { buku, dash, formAbsen, formEval, absensi, susulan, rekap };
}
