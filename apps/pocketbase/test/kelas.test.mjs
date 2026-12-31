// TEST MENU KELAS: Check Out lunas -> kelas -> sesi -> undangan Google (tiruan) ->
// jadwal tentor & absen. `node test/kelas.test.mjs`
import assert from 'node:assert/strict';
import { googleTiruan, pocketbaseSementara, hariIniWib, geser, formAbsen } from './kepegawaian-bantu.mjs';

const google = await googleTiruan();
const pb = await pocketbaseSementara(8207, google);
const { minta, su } = pb;
const { dunia } = google;
const K = '/api/pcv/kpg', hariIni = hariIniWib();
let lulus = 0;
const uji = async (nama, fn) => { await fn(); lulus += 1; console.log('  ok   ' + nama); };
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const teks = (kunci, jam) => { const [y, m, d] = kunci.split('-').map(Number); return `${d} ${BULAN[m - 1]} ${y} (${jam})`; };

try {
  const sekarang = new Date().toISOString();
  dunia.sheets.STAF = { 'Database Tentor PCV': [
    ['No', 'Nama', 'Email', 'No HP', 'Aktif', 'Mengajar Sejak'],
    ['1', 'Alya Contoh', 'alya@contoh.id', '081200000001', 'Ya', 'Agustus 2024'],
    ['2', 'Bima Contoh, S.Ked., M.Biomed', 'bima@contoh.id', '', 'Ya', 'Agustus 2024'],
  ] };
  dunia.sheets.PRIVAT1 = { Anatomi: [['Topik', 'Jadwal', 'Nama Tentor'],
    ['Thorax', teks(geser(hariIni, -3), '19.00 - 21.00'), 'Alya'], ['Abdomen', teks(geser(hariIni, 6), '19.00 - 21.00'), 'Alya'], ['Pelvis', '', '']] };
  dunia.files = [{ id: 'PRIVAT1', name: '[HANA] Jadwal Privat PCV', createdTime: sekarang, modifiedTime: sekarang }];
  dunia.kalender = [{ id: 'reg@group.calendar.google.com', summary: '[FK Contoh] Semester 3' }];
  dunia.events['reg@group.calendar.google.com'] = [{ id: 'r1', summary: 'Fisiologi', start: { dateTime: `${geser(hariIni, 2)}T19:00:00+07:00` },
    end: { dateTime: `${geser(hariIni, 2)}T21:00:00+07:00` }, attendees: [{ email: 'bima@contoh.id' }] }];
  await pb.sambungkanGoogle();

  const orang = {};
  for (const [n, peran] of [['hrd', 'HRD'], ['ceo', 'CEO'], ['manager', 'MANAGER']]) {
    orang[n] = await pb.staf(n + '@contoh.id');
    await minta('POST', K + '/hrd/akses', { token: su, body: { email: orang[n].email, peran } });
  }
  await minta('POST', K + '/hrd/setelan', { token: su, body: { aktif: true, google: { staffSheetId: 'STAF' },
    periode: [['Periode Uji', 'Semester Uji', geser(hariIni, -60), geser(hariIni, 60)]] } });
  await minta('POST', K + '/hrd/google/staff', { token: su, body: {} });
  await minta('POST', K + '/hrd/google/jadwal', { token: su, body: {} });
  orang.alya = await pb.staf('alya@contoh.id');
  orang.bima = await pb.staf('bima@contoh.id');
  const siswa = await pb.akun('siswa@contoh.id');

  const pesan = (nama, isi, data) => minta('POST', '/api/collections/les_orders/records', { token: su, body: {
    nama, wa: '0813', program: 'privat', status: 'diterima', groupName: '', ...isi, data: { kampus: 'uji', kampusNama: 'FK Uji', ...data } } });
  const item = (jumlah, bab) => ({ mapel: 'Histologi', jenis: 'teori', jumlah, bab: bab.map((judul) => ({ judul, kali: 1 })) });
  const u2 = await pb.akun('dua@contoh.id');
  await pesan('Rani', { user: siswa.id, groupName: 'Rani' }, { mode: 'offline', tempat: 'Kos Rani', zona: 'dekat', items: [item(3, ['Epitel', 'Otot'])] });
  await pesan('Sasa', { user: u2.id, groupName: 'rani' }, { mode: 'offline', tempat: 'Kos Rani', zona: 'dekat', items: [item(4, ['Epitel', 'Saraf'])] });
  await pesan('Belum Lunas', { status: 'menunggu' }, { items: [item(5, ['Epitel'])] });

  const M = orang.manager.token;
  const data = (token = M) => minta('GET', K + '/kelas', { token });
  const kelas = (x, nama) => x.kelas.find((k) => k.nama.toLowerCase() === nama);
  const sesi = (isi, token = M) => minta('POST', K + '/kelas/sesi', { token, body: { kelas: 'co-uji-rani', paket: 'Histologi', materi: 'Epitel',
    tanggal: geser(hariIni, 1), jamMulai: '19:00', jamSelesai: '21:00', loc: 'online', tentor: 'alya contoh', ...isi } });

  await uji('hak: Web Developer sama dengan CEO', async () => {
    const dev = await pb.staf('dev@contoh.id');
    await minta('PATCH', '/api/collections/kpg_staf/records/' + dev.id, { token: su, body: { peran: 'WEB_DEVELOPER' } });
    await minta('GET', K + '/kelas', { token: dev.token });
    await minta('GET', K + '/kelas/setelan', { token: dev.token });
  });

  await uji('hak: CEO, HRD, Manager boleh; tentor, siswa, dan tamu tidak; setelan hanya CEO & HRD', async () => {
    for (const n of ['ceo', 'hrd', 'manager']) await data(orang[n].token);
    await minta('GET', K + '/kelas', { token: orang.alya.token, status: 403 });
    await minta('GET', K + '/kelas', { token: siswa.token, status: 401 });
    await minta('GET', K + '/kelas', { status: 401 });
    await minta('POST', K + '/kelas/sesi', { token: orang.alya.token, body: {}, status: 403 });
    await minta('GET', K + '/kelas/setelan', { token: M, status: 403 });
    for (const c of ['kpg_sesi', 'kpg_kelas', 'kpg_ingat']) await minta('GET', `/api/collections/${c}/records`, { token: M, status: 403 });
  });

  await uji('kelas dari Check Out: hanya yang lunas, satu kelompok = satu kelas, materi pilihan ikut', async () => {
    const x = await data(), r = kelas(x, 'rani');
    assert.equal(x.kelas.filter((k) => k.asal === 'checkout').length, 1);
    assert.deepEqual(r.anggota.map((a) => a.nama), ['Rani', 'Sasa']);
    assert.equal(r.total, 4); assert.equal(r.belum, 4); assert.equal(r.tahap, 'sisa');
    assert.deepEqual(r.paket[0].materi.map((m) => m.teks).sort(), ['Epitel', 'Otot', 'Saraf']);
    assert.equal(x.tentor.find((t) => t.nama === 'Alya Contoh').wa, '081200000001');
  });

  await uji('kelas dari sheet: progres per tab, topik tanpa tanggal bisa dijadwalkan', async () => {
    const h = kelas(await data(), 'hana');
    assert.deepEqual([h.total, h.selesai, h.terjadwal, h.belum], [3, 1, 1, 1]);
    assert.deepEqual(h.paket.map((p) => [p.nama, p.materi.map((m) => m.teks)]), [['Anatomi', ['Pelvis']]]);
  });

  await uji('isian salah ditolak', async () => {
    const tolak = async (isi) => assert.equal((await minta('POST', K + '/kelas/sesi', { token: M, status: null, body: { kelas: 'co-uji-rani', paket: 'Histologi',
      materi: 'Epitel', tanggal: geser(hariIni, 1), jamMulai: '19:00', jamSelesai: '21:00', loc: 'online', ...isi } })).status, 400, JSON.stringify(isi));
    await Promise.all([{ kelas: 'co-tidak-ada' }, { paket: 'Lain' }, { materi: '' }, { tanggal: 'besok' }, { jamSelesai: '18:00' }, { loc: 'x' },
      { loc: 'w1', ruangan: 'Ruang 4 (Ruang Tengah)' }, { loc: 'siswa', alamat: 'Kos' }, { loc: 'siswa', alamat: 'Kos', km: 'jauh' }, { tentor: 'siapa' }].map(tolak));
  });

  await uji('kalender belum diisi: sesi tetap tersimpan dengan alasan yang jelas', async () => {
    const r = await sesi({ materi: 'Saraf', tanggal: geser(hariIni, 9) });
    assert.equal(r.ok, true); assert.equal(r.google.ok, false); assert.match(r.google.pesan, /Kalender Online belum diisi/);
    await minta('POST', K + '/kelas/setelan', { token: orang.hrd.token, body: { zoom: 'https://zoom.contoh/j/1',
      kalender: { online: 'on@group.calendar.google.com', w1: 'w1@group.calendar.google.com', siswa: 'sw@group.calendar.google.com' } } });
    await minta('POST', K + '/kelas/setelan', { token: orang.hrd.token, body: { zoom: 'javascript:1' }, status: 400 });
    assert.equal((await minta('POST', `${K}/kelas/sesi/${r.kode}/kirim`, { token: M, body: {} })).google.ok, true);
    assert.equal((await minta('POST', `${K}/kelas/sesi/${r.kode}/batal`, { token: M, body: {} })).google.ok, true);
    assert.equal(dunia.events['on@group.calendar.google.com'].length, 0);
  });

  let kode;
  await uji('submit: acara Google + undangan ke email tentor; kirim dua kali tidak dobel', async () => {
    dunia.undangan.length = 0;
    const a = await sesi({ kunciKirim: 'k-1' }), b = await sesi({ kunciKirim: 'k-1' });
    kode = a.kode;
    assert.equal(a.google.ok, true); assert.equal(b.kode, a.kode);
    assert.deepEqual(dunia.undangan.map((x) => [x.cara, x.kirim]), [['POST', 'all']]);
    const [ev] = dunia.events['on@group.calendar.google.com'];
    assert.deepEqual(ev.attendees, [{ email: 'alya@contoh.id' }]);
    assert.match(ev.description, /Epitel[\s\S]*zoom\.contoh/); assert.match(ev.id, /^[a-v0-9]{24}$/);
    assert.equal(new Date(ev.start.dateTime).getTime(), Date.parse(`${geser(hariIni, 1)}T19:00:00+07:00`));
    const r = kelas(await data(), 'rani');
    assert.deepEqual([r.total, r.terjadwal, r.belum], [4, 1, 3]);
  });

  await uji('bentrok tentor, kelompok, dan ruangan diperingatkan; bisa tetap disimpan', async () => {
    const hana = (await data()).kelas.find((k) => k.nama === 'Hana').id;
    const isi = { kelas: hana, paket: 'Anatomi', materi: 'Pelvis', tentor: 'alya contoh', jamMulai: '20:00', jamSelesai: '22:00' };
    assert.match((await sesi(isi)).bentrok.join(' '), /Alya Contoh mengajar Rani|Alya Contoh mengajar rani/i);
    assert.match((await sesi({ materi: 'Otot', tentor: '' })).bentrok.join(' '), /sudah ada kelas/);
    // bima mengajar reguler pada jam itu
    const bima = (await data()).tentor.find((t) => t.email === 'bima@contoh.id').kunci;
    assert.match((await sesi({ materi: 'Otot', tentor: bima, tanggal: geser(hariIni, 2) })).bentrok.join(' '), /\[FK Contoh\] Semester 3/);
    const w = { loc: 'w1', ruangan: 'Ruang 1', tanggal: geser(hariIni, 4) };
    const r1 = await sesi({ ...w, materi: 'Otot', tentor: '' });
    assert.match((await sesi({ ...isi, ...w, tentor: '' })).bentrok.join(' '), /Ruang 1 dipakai/);
    const r2 = await sesi({ ...isi, ...w, tentor: '', paksa: true });
    assert.equal(r2.ok, true);
    // topik sheet yang tadi tanpa tanggal kini terjadwal, totalnya tidak bertambah
    const h = kelas(await data(), 'hana');
    assert.deepEqual([h.total, h.selesai, h.terjadwal, h.belum], [3, 1, 2, 0]);
    for (const r of [r1, r2]) await minta('POST', `${K}/kelas/sesi/${r.kode}/batal`, { token: M, body: {} });
  });

  await uji('pindah lokasi memindah acara; Google mati tidak menghilangkan sesi', async () => {
    dunia.matiTulis = true;
    const g = await sesi({ kode, loc: 'siswa', alamat: 'Kos Rani', km: '9,4', tentor: 'alya contoh' });
    assert.equal(g.ok, true); assert.equal(g.google.ok, false);
    dunia.matiTulis = false;
    assert.equal((await minta('POST', `${K}/kelas/sesi/${kode}/kirim`, { token: M, body: {} })).google.ok, true);
    assert.equal(dunia.events['on@group.calendar.google.com'].length, 0);
    assert.equal(dunia.events['sw@group.calendar.google.com'][0].location, 'Kos Rani');
    const x = (await data()).sesi.find((s) => s.kode === kode);
    assert.deepEqual([x.loc, x.km, x.galat], ['siswa', '9.4', '']);
  });

  await uji('jam digeser di Google Calendar: sesi ikut, dan tidak terhitung dua kali', async () => {
    const ev = dunia.events['sw@group.calendar.google.com'][0];
    ev.start = { dateTime: `${geser(hariIni, 1)}T16:00:00+07:00` }; ev.end = { dateTime: `${geser(hariIni, 1)}T18:00:00+07:00` };
    ev.updated = new Date(Date.now() + 60000).toISOString();
    await minta('POST', K + '/hrd/google/jadwal', { token: su, body: {} });
    const x = await data(), milik = x.sesi.filter((s) => s.materi === 'Epitel' || /Rani|rani/.test(s.materi));
    assert.equal(milik.length, 1);
    assert.equal(milik[0].mulai, Date.parse(`${geser(hariIni, 1)}T16:00:00+07:00`));
  });

  await uji('tentor melihat kelas berikutnya dari semua sumber dan sesi yang belum diabsen', async () => {
    const a = await minta('GET', K + '/tentor/kinerja', { token: orang.alya.token });
    assert.deepEqual(a.jadwal.map((j) => [j.kelas.toLowerCase(), j.loc]), [['rani', 'siswa'], ['hana', '']]);
    assert.deepEqual(a.belumAbsen.map((j) => j.topik), ['Thorax']);
    const b = await minta('GET', K + '/tentor/kinerja', { token: orang.bima.token });
    assert.deepEqual(b.jadwal.map((j) => j.topik), ['Fisiologi'], 'nama bergelar koma tetap cocok');
    assert.equal(b.belumAbsen.length, 0);
  });

  await uji('absen tentor menempel ke sesinya, termasuk km untuk cek silang', async () => {
    const lalu = geser(hariIni, -1);
    const r = await sesi({ materi: 'Otot', tanggal: lalu, jamMulai: '08:00', jamSelesai: '09:30', loc: 'siswa', alamat: 'Kos Rani', km: 5 });
    assert.equal(r.google.ok, true);
    assert.equal(dunia.events['sw@group.calendar.google.com'].length, 1, 'sesi lewat tidak mengirim undangan');
    const boot = await minta('GET', K + '/tentor/boot', { token: orang.alya.token });
    assert.ok(boot);
    await minta('POST', K + '/tentor/absen', { token: orang.alya.token, form: formAbsen({ kunciKirim: 'absen-uji-0001', klaim: 'Sesi Mengajar', tanggal: lalu,
      jamMulai: '08:00', jamSelesai: '09:30', jenisKelas: 'Reguler Preklinik - Kelompok', review: 'Tidak', ppt: 'PPT Standarisasi PCV Classroom', tambahan: 'Tidak',
      lokasi: 'Offline - Tempat Siswa (cafe / coworking / rumah / kos)', alamat: 'Kos Rani', jarak: '12', kelas: 'Rani', topik: 'Otot', jmlSiswa: '2',
      formasi: 'Sendiri', link: 'https://contoh.id/x' }) });
    const x = (await data()).sesi.find((s) => s.kode === r.kode);
    assert.equal(x.absen.jarak, '12'); assert.equal(x.absen.lokasi, 'siswa');
    const a = await minta('GET', K + '/tentor/kinerja', { token: orang.alya.token });
    assert.deepEqual(a.belumAbsen.map((j) => j.topik), ['Thorax']);
  });

  await uji('kelompok: link grup WA, siswa lama, tanda sudah diingatkan', async () => {
    const simpan = (body, status = 200) => minta('POST', K + '/kelas/kelompok', { token: M, body, status });
    await simpan({ kelas: 'co-uji-rani', grupWa: 'https://jahat.id' }, 400);
    await simpan({ kelas: 'co-ngarang', grupWa: '' }, 400);
    await simpan({ kelas: 'co-uji-rani', grupWa: 'https://chat.whatsapp.com/AbCdEf123456' });
    const b = await minta('POST', K + '/kelas/baru', { token: M, body: { nama: 'Tono', kampus: 'FK Uji', anggota: ['Tono', 'Tini'], paket: [{ nama: 'Faal', total: 6 }] } });
    await minta('POST', K + '/kelas/baru', { token: M, body: { nama: 'X', paket: [] }, status: 400 });
    await minta('POST', K + '/kelas/ingat', { token: M, body: { kunci: 'tentor|' + kode } });
    const x = await data();
    assert.equal(kelas(x, 'rani').grupWa, 'https://chat.whatsapp.com/AbCdEf123456');
    assert.equal(x.kelas.find((k) => k.id === b.id).belum, 6);
    assert.ok(x.ingat['tentor|' + kode].oleh);
    await minta('POST', K + '/kelas/ingat', { token: M, body: { kunci: 'tentor|' + kode, batal: true } });
    assert.equal((await data()).ingat['tentor|' + kode], undefined);
  });

  console.log(`\n${lulus} uji lulus.`);
} catch (err) {
  console.error(err, pb.log().slice(-1500));
  process.exitCode = 1;
} finally {
  pb.tutup(); google.tutup();
}
