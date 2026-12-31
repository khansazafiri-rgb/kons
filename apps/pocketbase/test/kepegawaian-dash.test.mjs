// TEST DASHBOARD TENTOR & RESCHEDULE: PocketBase sungguhan + Google tiruan.
// `node test/kepegawaian-dash.test.mjs`
import assert from 'node:assert/strict';
import { googleTiruan, pocketbaseSementara, hariIniWib, geser } from './kepegawaian-bantu.mjs';

const google = await googleTiruan();
const pb = await pocketbaseSementara(8199, google);
const { minta, su } = pb;
const K = '/api/pcv/kpg';

let lulus = 0;
const uji = async (nama, fn) => { await fn(); lulus += 1; console.log('  ok   ' + nama); };

const hariIni = hariIniWib();
const jam = (kunci, hhmm) => `${kunci}T${hhmm}:00+07:00`;
const staff = [
  ['No', 'Nama', 'Universitas', 'Mengajar Sejak', 'Tahun', 'Offline', 'Email', 'Cluster 1', 'Aktif'],
  ['1', 'Alya Contoh', 'FK Contoh', 'Agustus 2024', '2022', 'Ya', 'alya@contoh.id', 'Anatomi', 'Ya'],
  ['2', 'Bima Contoh', 'FK Contoh', 'Februari 2025', '2023', 'Ya', 'bima@contoh.id', 'Fisiologi', 'Ya'],
  ['3', 'Citra Lama', 'FK Contoh', 'Februari 2020', '2019', '', 'citra@contoh.id', '', 'Tidak'],
];

try {
  const [y, m, d] = geser(hariIni, 10).split('-').map(Number);
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const teksJadwal = `${d} ${BULAN[m - 1]} ${y} (19.00 - 21.00)`;
  const sekarang = new Date().toISOString();

  google.dunia.sheets.STAF = { 'Database Tentor PCV': staff };
  google.dunia.sheets.LAPORAN = {};
  google.dunia.sheets.PRIVAT1 = {
    'Semester 1': [['Topik', 'Jadwal', 'Nama Tentor'], ['Anatomi dasar', teksJadwal, 'Alya'], ['Histologi', teksJadwal, 'Kak Zzz']],
    'Kalender': [['abaikan']],
  };
  google.dunia.files = [
    { id: 'PRIVAT1', name: '[HANA] Jadwal SemiPrivat PCV Semester 1', createdTime: sekarang, modifiedTime: sekarang },
    { id: 'BUKAN', name: 'Jadwal piket kantor', createdTime: sekarang, modifiedTime: sekarang },
  ];
  google.dunia.kalender = [
    { id: 'reg@group.calendar.google.com', summary: '[FK Contoh] Semester 3' },
    { id: 'lain@group.calendar.google.com', summary: 'Ulang tahun' },
    { id: 'pribadi@contoh.id', summary: 'Semester pribadi' },
  ];
  google.dunia.events['reg@group.calendar.google.com'] = [
    { summary: 'Fisiologi Jantung', start: { dateTime: jam(geser(hariIni, 3), '19:00') }, end: { dateTime: jam(geser(hariIni, 3), '21:00') },
      attendees: [{ email: 'bima@contoh.id' }, { email: 'alya@contoh.id', responseStatus: 'declined' }, { email: 'pcv.admin@contoh.id' }] },
    { summary: 'Farmako (Alya)', start: { dateTime: jam(geser(hariIni, 3), '19:00') }, end: { dateTime: jam(geser(hariIni, 3), '20:00') },
      attendees: [{ email: 'bima@contoh.id' }] },
    { summary: 'LIBUR minggu ini', start: { dateTime: jam(geser(hariIni, 4), '19:00') }, end: { dateTime: jam(geser(hariIni, 4), '20:00') } },
    { summary: 'Seharian', start: { date: geser(hariIni, 5) }, end: { date: geser(hariIni, 6) } },
  ];
  await pb.sambungkanGoogle();

  const hrd = await pb.staf('hrd@contoh.id');
  const input = await pb.staf('input@contoh.id');
  const ceo = await pb.staf('ceo@contoh.id');
  const siswa = await pb.akun('siswa@contoh.id');
  const alya = await pb.staf('alya@contoh.id');

  await minta('POST', K + '/hrd/akses', { token: su, body: { email: hrd.email, peran: 'HRD' } });
  await minta('POST', K + '/hrd/akses', { token: hrd.token, body: { email: input.email, peran: 'MANAGER' } });
  await minta('POST', K + '/hrd/akses', { token: hrd.token, body: { email: ceo.email, peran: 'CEO' } });
  await minta('POST', K + '/hrd/setelan', { token: hrd.token, body: { aktif: true,
    google: { staffSheetId: 'STAF', reportSheetId: 'LAPORAN' },
    periode: [['Periode Uji', 'Semester Uji', geser(hariIni, -60), geser(hariIni, 30)]],
    dashboard: { 'Aturan poin berlaku mulai (yyyy-mm-dd)': '2020-01-01' } } });
  await minta('POST', K + '/hrd/google/staff', { token: hrd.token, body: {} });

  const dash = (token) => minta('GET', K + '/dash', { token });
  const tentor = (x, nama) => x.tentor.find((t) => t.nama === nama);

  await uji('jadwal dibaca dari Calendar dan file privat (tanpa Apps Script)', async () => {
    const h = await minta('POST', K + '/dash/sinkron', { token: input.token, body: {} });
    assert.equal(h.ok, true); assert.deepEqual(h.info.kendala, []); assert.equal(h.info.berkas, 1);
    const x = await dash(ceo.token);
    assert.deepEqual(x.tentor.map((t) => t.nama), ['Alya Contoh', 'Bima Contoh'], 'yang tidak aktif tidak tampil');
    const a = tentor(x, 'Alya Contoh'), b = tentor(x, 'Bima Contoh');
    // nama di judul menang atas email tamu; tamu yang menolak & email pcv. diabaikan
    assert.deepEqual(b.jobs.map((j) => j[3]), ['Fisiologi Jantung']);
    assert.deepEqual(a.jobs.map((j) => j[3]).sort(), ['Anatomi dasar', 'Farmako (Alya)']);
    assert.equal(a.jobs.find((j) => j[3] === 'Anatomi dasar')[2], 'Hana');
    assert.deepEqual(x.ragu.map((r) => r.tulis), ['Kak Zzz']);
    assert.equal(x.aku.jabatan, 'CEO'); assert.equal(x.aku.peran, 'HRD');
    assert.equal((await dash(input.token)).aku.peran, 'Manager');
    assert.ok(!google.dunia.catatan.some((c) => c.includes('lain@group') && c.includes('events')));
    // tidak ada Google yang ditulis saat membaca jadwal
    assert.ok(!google.dunia.catatan.some((c) => /^(PUT|POST) \/(calendar|drive|v4)/.test(c)));
  });

  await uji('Google gagal saat sinkron: jadwal terakhir tetap ada, kendala dicatat', async () => {
    google.dunia.mati = true;
    const h = await minta('POST', K + '/dash/sinkron', { token: hrd.token, body: {} });
    assert.ok(h.info.kendala.length >= 2);
    google.dunia.mati = false;
    assert.equal(tentor(await dash(hrd.token), 'Alya Contoh').jobs.length, 2);
  });

  await uji('izin dashboard per peran', async () => {
    await minta('GET', K + '/dash', { token: siswa.token, status: 401 }); // akun web bukan akun portal
    await minta('GET', K + '/dash', { token: alya.token, status: 403 });
    await minta('GET', K + '/dash', { status: 401 });
    for (const p of ['/dash/kapasitas', '/dash/alias', '/dash/nilai', '/dash/reschedule', '/dash/sinkron', '/dash/reschedule/RS-0001/batal']) {
      await minta('POST', K + p, { token: alya.token, body: {}, status: 403 }); // tentor biasa
    }
    await minta('POST', K + '/dash/reschedule/RS-0001/putuskan', { token: input.token, body: {}, status: 403 });
    await minta('POST', K + '/hrd/setelan', { token: input.token, body: {}, status: 403 });
  });

  await uji('kapasitas dan nama alias', async () => {
    await minta('POST', K + '/dash/kapasitas', { token: input.token, body: { tentor: 'bima contoh', nilai: 31 }, status: 400 });
    await minta('POST', K + '/dash/kapasitas', { token: input.token, body: { tentor: 'bima contoh', nilai: 5, catatan: 'libur koas' } });
    await minta('POST', K + '/dash/alias', { token: input.token, body: { tulis: 'Kak Zzz', tentor: 'bima contoh' } });
    let x = await dash(input.token);
    assert.equal(tentor(x, 'Bima Contoh').kap, 5); assert.equal(tentor(x, 'Alya Contoh').kap, 3);
    assert.equal(tentor(x, 'Bima Contoh').jobs.length, 2); assert.equal(x.ragu.length, 0);
    await minta('POST', K + '/dash/kapasitas', { token: input.token, body: { tentor: 'bima contoh', nilai: '' } });
    await minta('POST', K + '/dash/alias', { token: input.token, body: { tulis: 'Kak Zzz', tentor: '-' } });
    x = await dash(input.token);
    assert.equal(tentor(x, 'Bima Contoh').kap, 3); assert.equal(x.ragu.length, 0); assert.equal(tentor(x, 'Bima Contoh').jobs.length, 1);
  });

  const lokal = (kunci, hhmm) => `${kunci} ${hhmm}`;
  const isiRs = (tambahan = {}) => ({ tentor: 'alya contoh', kelas: 'Hana', topik: 'Anatomi', jadwal: lokal(geser(hariIni, 2), '19:00'),
    aju: lokal(geser(hariIni, -1), '10:00'), pihak: 'Tentor', alasan: 'Kegiatan akademik kampus / koas', ...tambahan });
  const rekapAlya = async () => (await minta('GET', K + '/hrd/rekap?periode=Periode%20Uji', { token: hrd.token })).rows.find((r) => r.nama === 'Alya Contoh');

  await uji('catat reschedule: poin usulan sesuai aturan; simpan dua kali = 1 catatan; belum ada pelanggaran', async () => {
    assert.equal((await minta('POST', K + '/dash/nilai', { token: input.token, body: isiRs() })).poin, 2);
    const a = await minta('POST', K + '/dash/reschedule', { token: input.token, body: isiRs() });
    assert.equal(a.id, 'RS-0001'); assert.equal(a.poin, 2); assert.equal(a.status, 'Menunggu HRD');
    assert.equal((await minta('POST', K + '/dash/reschedule', { token: input.token, body: isiRs() })).id, 'RS-0001');
    await minta('POST', K + '/dash/reschedule', { token: input.token, body: isiRs({ alasan: 'Tanpa alasan / alasan lain' }), status: 400 });
    assert.equal(tentor(await dash(input.token), 'Alya Contoh').tunggu, 2);
    assert.equal((await minta('GET', K + '/hrd/pelanggaran', { token: hrd.token })).daftar.length, 0);
    assert.equal((await dash(input.token)).rs.length, 1);
  });

  await uji('HRD menyetujui dua kali (bersamaan) saat Google mati: 1 pelanggaran, rekap diperbarui, keputusan tersimpan', async () => {
    await minta('POST', K + '/hrd/google/laporan', { token: hrd.token, body: {} });
    google.dunia.mati = true;
    const kirim = () => minta('POST', K + '/dash/reschedule/RS-0001/putuskan',
      { token: hrd.token, body: { setuju: true, poin: 2, catatan: 'sesuai aturan' }, status: null });
    const hasil = await Promise.all([kirim(), kirim(), kirim()]);
    assert.deepEqual(hasil.map((h) => h.status).sort(), [200, 400, 400]);
    assert.match(hasil.find((h) => h.status === 400).data.message, /Sudah diputuskan/);
    await minta('POST', K + '/dash/reschedule/RS-0001/putuskan', { token: hrd.token, body: { setuju: false }, status: 400 });
    await minta('POST', K + '/dash/reschedule/RS-0001/batal', { token: input.token, body: {}, status: 400 });
    const { daftar } = await minta('GET', K + '/hrd/pelanggaran', { token: hrd.token });
    assert.equal(daftar.length, 1); assert.equal(daftar[0].id, 'RS-0001'); assert.equal(daftar[0].poin, 2);
    assert.match(daftar[0].keterangan, /^\[RS-0001\] Hana \(Anatomi\)/);
    assert.equal((await rekapAlya()).poin, 2);
    const x = await dash(hrd.token);
    assert.equal(tentor(x, 'Alya Contoh').poin, 2); assert.equal(tentor(x, 'Alya Contoh').tunggu, 0);
    assert.equal(x.rs[0].status, 'Disetujui'); assert.equal(x.rs[0].final, 2);

    const h = await minta('POST', K + '/hrd/google/laporan', { token: hrd.token, body: {} });
    assert.ok(h.gagal.length >= 3);
  });

  await uji('sinkron ulang setelah Google pulih: isi lengkap, tanpa baris atau poin ganda', async () => {
    google.dunia.mati = false;
    for (let i = 0; i < 2; i++) await minta('POST', K + '/hrd/google/laporan', { token: hrd.token, body: { semua: true } });
    const lap = google.dunia.sheets.LAPORAN;
    assert.equal(lap['PCV Pelanggaran'].length, 2);
    assert.equal(lap['PCV Reschedule'].length, 2);
    assert.equal(lap['PCV Reschedule'][1][18], 'Disetujui');
    assert.equal(lap['PCV Rekap Gaji'].filter((r) => r[1] === 'Alya Contoh').length, 1);
    assert.equal((await rekapAlya()).poin, 2);
  });

  await uji('tolak, batal, poin 0, dan reschedule di luar aturan tidak menambah pelanggaran', async () => {
    const catat = (t) => minta('POST', K + '/dash/reschedule', { token: input.token, body: isiRs(t) });
    const tolak = await catat({ jadwal: lokal(geser(hariIni, 3), '19:00') });
    await minta('POST', `${K}/dash/reschedule/${tolak.id}/putuskan`, { token: hrd.token, body: { setuju: false } });
    const nol = await catat({ jadwal: lokal(geser(hariIni, 1), '19:00'), alasan: 'Sakit', lapor: true });
    assert.equal(nol.poin, 0); assert.equal(nol.status, 'Menunggu HRD');
    await minta('POST', `${K}/dash/reschedule/${nol.id}/putuskan`, { token: hrd.token, body: { setuju: true, poin: 1.5 }, status: 400 });
    await minta('POST', `${K}/dash/reschedule/${nol.id}/putuskan`, { token: hrd.token, body: { setuju: true, poin: 0 } });
    const siswaMinta = await catat({ jadwal: lokal(geser(hariIni, 5), '19:00'), pihak: 'Siswa' });
    assert.equal(siswaMinta.status, 'Tercatat');
    await minta('POST', `${K}/dash/reschedule/${siswaMinta.id}/batal`, { token: input.token, body: {} });
    // yang dibatalkan boleh dicatat lagi dengan benar
    assert.notEqual((await catat({ jadwal: lokal(geser(hariIni, 5), '19:00'), pihak: 'Siswa' })).id, siswaMinta.id);
    assert.equal((await minta('GET', K + '/hrd/pelanggaran', { token: hrd.token })).daftar.length, 1);
    assert.equal((await rekapAlya()).poin, 2);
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
