// TEST KESETARAAN ATURAN GAJI & JADWAL TENTOR
//
// pb_hooks/kepegawaian-aturan.js dan kepegawaian-jadwal.js disalin dari kode
// Apps Script lama. Test ini menjalankan KEDUA versi dengan data contoh yang
// sama dan gagal kalau hasilnya beda. Tanpa server: `node test/kepegawaian-aturan.test.mjs`.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const DIR = dirname(fileURLToPath(import.meta.url));
const AKAR = join(DIR, '..', '..', '..');

function muatHook(nama) {
  const modul = { exports: {} };
  vm.runInContext(readFileSync(join(DIR, '..', 'pb_hooks', nama), 'utf8'),
    vm.createContext({ module: modul, exports: modul.exports, console }), { filename: nama });
  return modul.exports;
}
const A = muatHook('kepegawaian-aturan.js');
const J = muatHook('kepegawaian-jadwal.js');

/** Muat Code.gs lama apa adanya, lalu ambil nama-nama yang sama. */
function muatLama(berkas, nama) {
  const ctx = vm.createContext({ console });
  ctx.Utilities = { formatDate: (d) => new Date(d.getTime() + 7 * 3600000).toISOString().slice(0, 10) };
  const kode = readFileSync(join(AKAR, 'apps-script', berkas), 'utf8');
  vm.runInContext(kode + '\n;this.__ambil = {' + nama.join(',') + '};', ctx, { filename: berkas });
  return ctx.__ambil;
}
const LA = muatLama('absensi-gaji/Code.gs', Object.keys(A));
const LJ = muatLama('dashboard-tentor/Code.gs', Object.keys(J));

const rata = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x, (k, v) => (Number.isNaN(v) ? 'NaN' : v))));
let lulus = 0;
const uji = (nama, fn) => { fn(); lulus += 1; console.log('  ok   ' + nama); };
const sama = (modulBaru, modulLama, fungsi, ...arg) =>
  assert.deepEqual(rata(modulBaru[fungsi](...arg)), rata(modulLama[fungsi](...arg)), fungsi + ' ' + JSON.stringify(arg).slice(0, 300));

// data acak yang bisa diulang
let benih = 20260901;
const acak = (n) => { benih = (benih * 1103515245 + 12345) % 2147483648; return Math.floor(benih / 2147483648 * n); };
const pilih = (a) => a[acak(a.length)];

uji('semua konstanta sama', () => {
  for (const [modul, lama] of [[A, LA], [J, LJ]]) {
    for (const k of Object.keys(modul)) {
      if (typeof modul[k] !== 'function') assert.deepEqual(rata(modul[k]), rata(lama[k]), k);
    }
  }
});

const TARIF = A.TARIF_DEFAULT.map((t) => ({ kode: t[0], min: t[2], max: t[3], nominal: t[4] }));
const CFG = Object.fromEntries(A.CFG_DEFAULT);
const JENIS = Object.fromEntries(A.JENIS_DEFAULT.map((j) => [j[0], {
  aturan: j[1], kode: j[2], tambahOffline: j[3] === 'Ya', reguler: j[6] === 'Ya', minimal: j[7] === 'Ya' }]));
const PERIODE = A.PERIODE_DEFAULT.map((p) => ({ nama: p[0], semester: p[1], mulai: p[2], selesai: p[3] }))
  .concat([{ nama: 'Genap 26/27 - Periode 1', semester: 'Genap 2026/2027', mulai: '2027-02-01', selesai: '2027-03-31' }]);

uji('hitungNominal_: 6.000 kombinasi absen', () => {
  for (let i = 0; i < 6000; i++) {
    sama(A, LA, 'hitungNominal_', {
      klaim: pilih([A.KLAIM_SESI, A.KLAIM_SESI, A.KLAIM_SESI, A.KLAIM_TUGAS]),
      jenisKelas: pilih([...Object.keys(JENIS), 'Tidak ada']), lokasi: pilih(A.LOKASI),
      review: pilih(['Ya', 'Tidak']), soal: pilih(['', '50 soal', '100 soal']), ppt: pilih([...A.PPT, '']),
      formasi: pilih([A.F_SENDIRI, A.F_PASANG]), durasi: pilih([0, 25, 40, 41, 60, 61, 90, 91, 120, 200, NaN]),
      jarak: pilih([NaN, 0, 8, 9, 20]), qc: pilih([NaN, 0, 7, 8, 12]),
    }, TARIF, CFG, JENIS);
  }
});

const TENTOR = ['Alya Putri', 'Bima Sakti', 'Citra Dewi'].map((nama, i) => ({
  nama, aktif: i < 2, emails: [`t${i}@contoh.id`], emailsLama: [], bank: 'BANK CONTOH', norek: '000' + i, namaRek: nama }));

uji('hitungRekap_: 300 set data acak (bonus, poin, denda, minimal mengajar)', () => {
  const tanggal = () => A.geserHari_('2026-07-25', acak(260));
  for (let i = 0; i < 300; i++) {
    const nama = () => pilih(TENTOR).nama;
    const absensi = Array.from({ length: acak(90) }, () => ({
      nama: nama(), klaim: pilih([A.KLAIM_SESI, A.KLAIM_SESI, A.KLAIM_TUGAS]), tanggalKey: tanggal(),
      status: pilih(['Disetujui', 'Disetujui', 'Disetujui', 'Menunggu ACC', 'Ditolak', 'Perlu Revisi', '']),
      nominalFinal: pilih([0, 25000, 50000, 130000, '']), reguler: acak(2) === 0, minimal: acak(2) === 0 }));
    const pelanggaran = Array.from({ length: acak(4) }, () => ({
      nama: nama(), tanggalKey: tanggal(), poin: pilih([0, 1, 2, 4, 6]), denda: pilih([0, 25000, 500000]), integritas: acak(5) === 0 }));
    const rating = {};
    if (acak(2)) rating[nama()] = { avg: 4.8, nRating: 45, n5: acak(60), nPertemuan5: acak(9), awards: acak(3), medali: pilih(['', 'Golden', 'Silver', 'Bronze']) };
    for (const p of PERIODE) {
      sama(A, LA, 'hitungRekap_', p, absensi, pelanggaran, rating, TENTOR, PERIODE, CFG, { hariIni: pilih(['2026-12-31', '2027-04-10']) });
    }
  }
});

uji('evaluasi: status valid, rating, sesi yang cocok', () => {
  const abs = [{ id: 'ABS-1', klaim: A.KLAIM_SESI, status: 'Disetujui', tanggalKey: '2026-09-10', nama: 'Alya Putri' }];
  for (let i = 0; i < 1500; i++) {
    sama(A, LA, 'statusEvaluasi_', pilih(['', '-', 'A', 'Rani']), pilih(['', 'ABS-1']), acak(2) === 0, acak(2) === 0);
    const evaluasi = Array.from({ length: acak(30) }, () => ({
      valid: pilih(['Ya', 'Tidak', 'Perlu cek']), tanggalKey: A.geserHari_('2026-09-01', acak(40)),
      rating: pilih([1, 4, 5, 5, 5, '']), tentor: pilih(['Alya Putri', 'Bima Sakti']),
      sesi: pilih(['', 'ABS-1', 'ABS-2']), kelas: pilih(['Kelas Regular', 'Kelas Privat', '']) }));
    sama(A, LA, 'ringkasRating_', evaluasi, PERIODE[0], { 'ABS-1': true });
    sama(A, LA, 'cariSesiUntukEvaluasi_', abs, 'dr. Alya Putri, S.Ked', A.geserHari_('2026-09-08', acak(6)), acak(3));
  }
  sama(A, LA, 'anonimSah_', CFG, PERIODE, '2026-09-10');
  sama(A, LA, 'anonimSah_', CFG, PERIODE, '2027-02-10');
});

uji('validasi isian, peringatan, dan pembaca data form lama', () => {
  for (let i = 0; i < 2000; i++) {
    sama(A, LA, 'validasiInputAbsen_', {
      klaim: pilih([A.KLAIM_SESI, A.KLAIM_TUGAS, 'x']), tanggal: pilih(['', '2026-09-20', '2026-08-01', '2027-01-01']),
      jamMulai: pilih(['', '19:00']), jamSelesai: pilih(['19:05', '21:00', '']), jenisKelas: pilih([...Object.keys(JENIS), '']),
      lokasi: pilih([...A.LOKASI, '']), link: pilih(['', 'https://zoom.us/x']), alamat: pilih(['', 'Cafe']), jarak: pilih(['', '3']),
      review: pilih(['Ya', 'Tidak']), ppt: pilih([...A.PPT, '']), kelas: pilih(['', 'K1']), topik: pilih(['', 'T']),
      jmlSiswa: pilih(['', '10']), formasi: pilih([A.F_SENDIRI, A.F_PASANG]), pasangan: pilih(['', 'Bima']), accTugas: pilih(['', 'Admin']),
      files: Array(pilih([0, 1, 6])).fill(1),
    }, JENIS, '2026-09-25', CFG, pilih([{}, { tanggalLama: '2026-08-01', jumlahBuktiLama: 1 }]));
  }
  const namaJenis = { kelompok: 'K', privat: 'P', ilmiah: 'I', olim: 'O', tramed: 'T', kebut: 'B', lain: 'L' };
  for (const jenis of ['Preklinik Kelompok Offline', 'Preklinik Privat', 'Kelas Ilmiah', 'Olimpiade', 'Kebut CCS', 'Praktik Tramed', '?']) {
    for (const alamat of ['', '-', 'Online', 'Wisma Permai', 'Cafe Mawar']) {
      for (const durasi of ['1 jam 10 menit', '2 jam', '90', '1,5 jam', '1:30', 'abc', 100]) {
        sama(A, LA, 'petakanBarisLama_', { jenis, alamat, durasi, topik: 'Review UTB', ppt: 'PPT Baru', tipe: 'Berpasangan' }, namaJenis);
      }
    }
  }
  for (const v of ['', '2026-9-5', '12/6/2026', 'x', 'Rp 1.500.000', '12,5', 90]) {
    sama(A, LA, 'keyTanggal_', v); sama(A, LA, 'toNum_', v);
  }
  sama(A, LA, 'keyTanggal_', new Date('2026-08-31T18:00:00Z'));
});

uji('jadwal privat: teks tanggal, tab, judul berkas, Staff Database', () => {
  const dibuat = J.msWib_(2026, 8, 1), diedit = J.msWib_(2026, 12, 1);
  for (const t of ['Kamis, 10 Desember (19.00 - 21.00)', 'Senin 4 Januari 2027 18:30-20:00 WIB', '31 des (23 - 1)', 'Jumat, 12 Okt', 'belum ada', '']) {
    sama(J, LJ, 'bacaJadwal_', t, dibuat, diedit);
  }
  const rows = [['No', 'Materi', 'PPT', 'Jadwal', 'Jam', 'Tentor', 'Lokasi', ''],
    ['1', 'Farmako', 'x', 'Kamis, 10 Desember', '(19.00 - 21.00)', 'Alya & Bima', 'Online', 'resched Jumat 11 Des (18.00-20.00)'],
    ['2', 'Anatomi', '', 'belum fix', '', 'TBD', '', ''], ['3', 'Fisio', '', '', '', 'Citra', '', '']];
  for (const tabSelesai of [true, false]) {
    sama(J, LJ, 'bacaTab_', rows, { id: 'F1', kelas: 'Hana', jenis: 'Privat', tab: 'Sem 1', tabSelesai, dibuat, diedit });
  }
  for (const j of ['[HANA] Jadwal SemiPrivat PCV Semester 1', '✅ [dafa] Jadwal Privat', 'Jadwal biasa']) sama(J, LJ, 'bacaJudulFile_', j);
  for (const j of ['Farmako 3 (Alya)', 'Kelas (Online)', 'Anatomi (dr. Bima Sakti)', 'x']) sama(J, LJ, 'namaDiJudul_', j);
  sama(J, LJ, 'susunTentor_', [['PCV'], ['Nama', 'Email', 'Mengajar Sejak', 'Aktif'], ['Alya Putri', 'A@contoh.id', 'Agustus 2024', ''],
    ['Alya Putri', 'b@contoh.id', '', ''], ['Bima', '', '', 'Tidak']]);
});

uji('pencocokan nama, pembagian job, poin reschedule, rentang waktu', () => {
  const tentor = [{ nama: 'Alya Putri', email: 'alya@contoh.id' }, { nama: 'Alya Sari', email: 'sari@contoh.id' }, { nama: 'Bima Sakti', email: '' }];
  const alias = [{ tulis: 'Bimo', nama: 'Bima Sakti' }, { tulis: 'admin', nama: '-' }];
  const nama = ['Alya', 'alya putri', 'Bim', 'Bimo', 'admin', 'sari@contoh.id', 'x@y.z', 'kak Sakti', 'Alia'];
  const jobs = () => Array.from({ length: 40 }, (_, i) => ({ sumber: i % 2 ? 'Kalender' : 'Privat', idSumber: 'S' + i, kelas: pilih(['K1', 'K2']),
    topik: 't', mulai: pilih([0, J.msWib_(2026, 9, 1, 19), J.msWib_(2026, 9, 1, 20)]), selesai: J.msWib_(2026, 9, 1, 21),
    tertulis: pilih(nama) + pilih([' & ', ', ']) + pilih(nama), judul: pilih(['', 'Bima']) }));
  for (let i = 0; i < 30; i++) {
    const data = jobs();
    assert.deepEqual(rata(J.petakanJob_(data, J.buatPencocok_(tentor, alias))), rata(LJ.petakanJob_(data, LJ.buatPencocok_(tentor, alias))));
  }
  const cfg = Object.fromEntries(J.ATUR_AWAL.map((r) => [r[0], r[1]]));
  for (let i = 0; i < 3000; i++) {
    const aju = J.msWib_(2026, 12, 20) + acak(40) * 86400000 + acak(24) * 3600000;
    sama(J, LJ, 'nilaiReschedule_', { jadwal: aju + (acak(260) - 20) * 3600000, aju, pihak: pilih(J.PIHAK),
      alasan: pilih(J.ALASAN), lapor: acak(2) === 0 }, cfg);
  }
  for (let p = 0; p <= 14; p++) sama(J, LJ, 'tingkat_', p);
  for (const ms of [J.msWib_(2026, 8, 1), J.msWib_(2026, 12, 31, 23), J.msWib_(2027, 1, 1), J.msWib_(2027, 7, 31)]) {
    sama(J, LJ, 'semester_', ms); sama(J, LJ, 'rentang_', ms); sama(J, LJ, 'batasKlarifikasi_', ms); sama(J, LJ, 'waktuManusia_', ms);
  }
});

console.log(`\n${lulus} uji lulus.`);
