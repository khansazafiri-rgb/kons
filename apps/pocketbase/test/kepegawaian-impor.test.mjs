// TEST IMPOR RIWAYAT: data "sistem lama" contoh -> simulasi -> laporan selisih
// -> impor -> impor ulang. `node test/kepegawaian-impor.test.mjs`
// Set PCV_SIMPAN_LAPORAN=/path/selisih.csv untuk menyimpan laporannya.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { googleTiruan, pocketbaseSementara, hariIniWib, geser, formAbsen } from './kepegawaian-bantu.mjs';
import { buatSistemLama, PERIODE_UJI } from './kepegawaian-contoh.mjs';

const google = await googleTiruan();
const pb = await pocketbaseSementara(8200, google);
const { minta, su } = pb;
const K = '/api/pcv/kpg';

let lulus = 0;
const uji = async (nama, fn) => { await fn(); lulus += 1; console.log('  ok   ' + nama); };

try {
  const lama = buatSistemLama();
  google.dunia.sheets.LAMA = lama.buku;
  google.dunia.sheets.DASH = lama.dash;
  google.dunia.sheets.FORMABS = { 'Form Responses 1': lama.formAbsen };
  google.dunia.sheets.FORMEV = { 'Form Responses 1': lama.formEval };
  await pb.sambungkanGoogle();
  const hrd = await pb.akun('hrd@contoh.id');
  const alya = await pb.akun('alya@contoh.id', { role: 'teacher' });
  await minta('POST', K + '/hrd/akses', { token: su, body: { email: hrd.email, peran: 'HRD' } });

  const impor = (tambahan = {}, opsi = {}) => minta('POST', K + '/hrd/impor',
    { token: hrd.token, body: { absensiSheetId: 'LAMA', dashboardSheetId: 'DASH', ...tambahan }, ...opsi });
  // dibaca langsung dari tabel (superuser), bukan dari daftar HRD yang disaring
  const tabel = (nama) => minta('GET', `/api/collections/kpg_${nama}/records?perPage=500`, { token: su });
  const jumlahData = async () => {
    const h = {};
    for (const n of ['absen', 'evaluasi', 'pelanggaran', 'penghargaan', 'tentor', 'reschedule', 'kapasitas', 'alias']) h[n] = (await tabel(n)).totalItems;
    return h;
  };
  let sim;

  await uji('hanya HRD yang boleh mengimpor', async () => {
    await minta('POST', K + '/hrd/impor', { token: alya.token, body: { absensiSheetId: 'LAMA' }, status: 404 });
    await minta('POST', K + '/hrd/impor', { body: {}, status: 404 });
    await impor({ absensiSheetId: '', dashboardSheetId: '' }, { status: 400 });
  });

  await uji('simulasi: laporan selisih per tentor, tanpa mengubah apa pun', async () => {
    sim = await impor();
    assert.equal(sim.diterapkan, false);
    assert.equal(sim.jumlah.absen.baru, lama.absensi.length);
    assert.equal(sim.jumlah.tentor.baru, 3);
    for (const [nama, n] of Object.entries(await jumlahData())) assert.equal(n, 0, nama);
    const s = sim.selisih;
    assert.equal(s.periode, PERIODE_UJI); assert.equal(s.adaPembanding, true);
    // hanya Alya yang berbeda: persis 1 absen yang di-ACC setelah rekap lama dihitung
    assert.equal(s.jumlahBeda, 1, JSON.stringify(s.baris, null, 1));
    const a = s.baris.find((x) => x.nama === 'Alya Contoh');
    assert.equal(a.beda['Sesi Sah'], 1);
    assert.equal(a.baru - a.lama, a.beda['TOTAL DIBAYAR']);
    assert.equal(a.beda['Honor Mengajar'], lama.susulan.nominalFinal);
    assert.equal(s.totalBaru - s.totalLama, a.baru - a.lama);
    assert.deepEqual(sim.akses, [{ email: 'hrd-lama@contoh.id', nama: 'HRD Lama', peran: 'HRD' }]);
    if (process.env.PCV_SIMPAN_LAPORAN) writeFileSync(process.env.PCV_SIMPAN_LAPORAN, s.csv + '\n');
    console.log(s.csv.replace(/^/gm, '        '));
  });

  await uji('impor nyata wajib sidik simulasi; sheet yang berubah ditolak', async () => {
    await impor({ terapkan: true }, { status: 400 });
    lama.buku['Pelanggaran'][2][6] = 'keterangan diubah';
    await impor({ terapkan: true, sidik: sim.sidik }, { status: 400 });
    lama.buku['Pelanggaran'][2][6] = 'contoh';
    assert.equal((await jumlahData()).absen, 0);
  });

  await uji('absen yang sudah dibuat di sistem baru tidak tertimpa ID lama', async () => {
    const hariIni = hariIniWib();
    await minta('POST', K + '/hrd/setelan', { token: hrd.token, body: { aktif: true,
      periode: [['Sementara', 'S', geser(hariIni, -30), geser(hariIni, 30)]] } });
    await minta('POST', K + '/hrd/impor', { token: hrd.token, body: { absensiSheetId: 'LAMA', konfigurasi: false } });
    // tentor baru absen di sistem baru SEBELUM impor, mendapat ABS-00001 juga
    google.dunia.sheets.STAF = { 'Database Tentor PCV': [['No', 'Nama', 'Email'], ['1', 'Alya Contoh', 'alya@contoh.id']] };
    await minta('POST', K + '/hrd/setelan', { token: hrd.token, body: { google: { staffSheetId: 'STAF' } } });
    await minta('POST', K + '/hrd/google/staff', { token: hrd.token, body: {} });
    await minta('POST', K + '/hrd/tautkan', { token: hrd.token, body: { tentor: 'alya contoh', user: alya.id } });
    const baru = await minta('POST', K + '/tentor/absen', { token: alya.token, form: formAbsen({
      klaim: 'Sesi Mengajar', tanggal: geser(hariIni, -1), jamMulai: '08:00', jamSelesai: '09:30', jenisKelas: 'Reguler Preklinik - Kelompok',
      lokasi: 'Online', link: 'https://contoh.id', ppt: 'PPT Standarisasi PCV Classroom', review: 'Tidak', formasi: 'Sendiri',
      kelas: 'Kelas Baru', topik: 'Sistem baru', jmlSiswa: '3', tambahan: 'Tidak' }) });
    assert.equal(baru.id, 'ABS-00001');
  });

  await uji('impor nyata: angka sama dengan simulasi, nominal lama dipertahankan, link evaluasi lama tetap jalan', async () => {
    sim = await impor();
    const h = await impor({ terapkan: true, sidik: sim.sidik });
    assert.equal(h.diterapkan, true);
    assert.deepEqual(h.jumlah, sim.jumlah);
    assert.equal(h.selisih.totalBaru, sim.selisih.totalBaru);
    assert.ok(h.peringatan.some((p) => p.includes('ABS-00001-L')), h.peringatan.join('\n'));
    const { daftar } = await minta('GET', K + '/hrd/absen?status=Disetujui&periode=Ganjil%20-%20Periode%202', { token: hrd.token });
    assert.equal(daftar.find((a) => a.tarifManual === '130000').nominal, 130000);
    const rekap = await minta('GET', K + '/hrd/rekap?periode=Ganjil%20-%20Periode%202', { token: hrd.token });
    assert.equal(rekap.rows.find((r) => r.nama === 'Bima Contoh').poin, 2);
    assert.equal((await minta('GET', K + '/evaluasi?t=LINKAL')).tentorTetap, 'Alya Contoh');
    const x = await minta('GET', K + '/dash', { token: hrd.token });
    assert.equal(x.tentor.length, 3); assert.equal(x.tentor.find((t) => t.nama === 'Alya Contoh').kap, 4);
    assert.equal(x.rs.length, 1); assert.equal(x.rs[0].final, 2);
  });

  await uji('impor diulang: tidak ada absen, evaluasi, atau poin ganda', async () => {
    const sebelum = await jumlahData();
    const s2 = await impor();
    for (const [jenis, n] of Object.entries(s2.jumlah)) assert.equal(n.baru, 0, jenis);
    await impor({ terapkan: true, sidik: s2.sidik });
    assert.deepEqual(await jumlahData(), sebelum);
    assert.equal(sebelum.absen, lama.absensi.length + 1);
    assert.equal(sebelum.pelanggaran, 2);
  });

  await uji('jawaban form lama: hanya sejak tanggal batas, ID tetap, evaluasi dicocokkan, diulang tidak ganda', async () => {
    const form = { absensiSheetId: '', dashboardSheetId: '', formAbsenSheetId: 'FORMABS', formEvaluasiSheetId: 'FORMEV' };
    await impor(form, { status: 400 });
    const s = await impor({ ...form, dari: '2026-10-01' });
    assert.deepEqual(s.jumlah.formAbsen, { baru: 1, sudahAda: 0, dilewati: 0 });
    assert.equal(s.jumlah.formEvaluasi.baru, 1);
    await impor({ ...form, dari: '2026-10-01', terapkan: true, sidik: s.sidik });
    const s2 = await impor({ ...form, dari: '2026-10-01' });
    assert.equal(s2.jumlah.formAbsen.baru, 0); assert.equal(s2.jumlah.formEvaluasi.baru, 0);
    const { daftar } = await minta('GET', K + '/hrd/absen?status=Menunggu%20ACC', { token: hrd.token });
    const f = daftar.find((a) => a.id === 'LAMA-2');
    assert.ok(f, 'LAMA-2 ada'); assert.equal(f.durasi, 90);
    const ev = (await tabel('evaluasi')).items.find((e) => e.kode === 'EVLAMA-2');
    assert.equal(ev.sesi, 'LAMA-2'); assert.equal(ev.valid, 'Ya');
  });

  console.log(`\n${lulus} uji lulus.`);
} catch (err) {
  console.error(pb.log().slice(-5000));
  console.error('Panggilan Google terakhir:', google.dunia.catatan.slice(-10));
  throw err;
} finally {
  pb.tutup();
  google.tutup();
}
