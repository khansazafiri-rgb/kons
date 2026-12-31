// TEST WAR TENTOR: periode & kurikulum -> tentor daftar per bab -> PJ memilih ->
// diumumkan. `node test/war.test.mjs`
import assert from 'node:assert/strict';
import { googleTiruan, pocketbaseSementara, hariIniWib, geser } from './kepegawaian-bantu.mjs';

const google = await googleTiruan();
const pb = await pocketbaseSementara(8211, google);
const { minta, su } = pb;
const K = '/api/pcv/kpg', hariIni = hariIniWib();
let lulus = 0;
const uji = async (nama, fn) => { await fn(); lulus += 1; console.log('  ok   ' + nama); };

try {
  google.dunia.sheets.STAF = { 'Database Tentor PCV': [
    ['No', 'Nama', 'Email', 'No HP', 'Aktif', 'Mengajar Sejak'],
    ['1', 'Alya Contoh', 'alya@contoh.id', '', 'Ya', 'Agustus 2024'],
    ['2', 'Bima Contoh', 'bima@contoh.id', '', 'Ya', 'Agustus 2024'],
    ['3', 'Citra Contoh', 'citra@contoh.id', '', 'Ya', 'Agustus 2024'],
  ] };
  await pb.sambungkanGoogle();
  const orang = {};
  for (const [n, peran] of [['hrd', 'HRD'], ['manager', 'MANAGER']]) {
    orang[n] = await pb.staf(n + '@contoh.id');
    await minta('POST', K + '/hrd/akses', { token: su, body: { email: orang[n].email, peran } });
  }
  await minta('POST', K + '/hrd/setelan', { token: su, body: { aktif: true, google: { staffSheetId: 'STAF' },
    periode: [['Periode Uji', 'Semester Uji', geser(hariIni, -60), geser(hariIni, 60)]] } });
  await minta('POST', K + '/hrd/google/staff', { token: su, body: {} });
  for (const n of ['alya', 'bima', 'citra']) orang[n] = await pb.staf(n + '@contoh.id');
  const siswa = await pb.akun('siswa@contoh.id');

  const mapel = await minta('POST', '/api/collections/subjects/records', { token: su, body: { name: 'Mapel Uji', order: 999 } });
  await minta('POST', '/api/collections/chapters/records', { token: su, body: { title: 'Protozoa', subject: mapel.id, order: 1 } });

  const M = orang.manager.token, A = orang.alya.token, B = orang.bima.token, C = orang.citra.token;
  const lihat = (token, id = '', status = 200) => minta('GET', `${K}/war${id ? `?id=${id}` : ''}`, { token, status });
  const periode = (body, token = M, status = 200) => minta('POST', K + '/war/periode', { token, body, status });
  const statusWar = (id, status, token = M, kode = 200) => minta('POST', `${K}/war/${id}/status`, { token, body: { status }, status: kode });
  const daftar = (id, token, bab, online, offline, status = 200) => minta('POST', `${K}/war/${id}/daftar`, { token, body: { bab, online, offline }, status });
  const menang = (id, bab, tentor, mode, ya = true, token = M, status = 200) =>
    minta('POST', `${K}/war/${id}/menang`, { token, body: { bab, tentor, mode, menang: ya }, status });
  let id, protozoa, helminthes;

  await uji('hak: tamu & siswa ditolak; tentor tidak bisa mengatur; data tidak bisa dibaca langsung', async () => {
    await minta('GET', K + '/war', { status: 401 });
    await lihat(siswa.token, '', 401);
    await periode({ nama: 'X' }, A, 403);
    for (const c of ['kpg_war', 'kpg_war_pilih']) await minta('GET', `/api/collections/${c}/records`, { token: M, status: 403 });
    const tim = await lihat(M);
    assert.deepEqual(tim.bahan.find((b) => b.mapel === 'Mapel Uji'), { mapel: 'Mapel Uji', judul: ['Protozoa'] });
    assert.equal(tim.war, null);
  });

  await uji('periode: draft tidak terlihat tentor; kurikulum tersimpan dan id bab tetap', async () => {
    id = (await periode({ nama: 'Ganjil' })).id;
    await statusWar(id, 'buka', M, 400); // belum ada bab
    await periode({ id, nama: 'Ganjil', batas: 0, matkul: [{ nama: 'Parasitologi', bab: [{ judul: 'Protozoa' }, { judul: 'protozoa' }] }] }, M, 400);
    await periode({ id, nama: 'Ganjil', batas: 0, matkul: [{ nama: 'Parasitologi', bab: [{ judul: 'Protozoa' }, { judul: 'Helminthes' }] }] });
    let w = (await lihat(M, id)).war;
    [protozoa, helminthes] = w.matkul[0].bab.map((b) => b.id);
    await periode({ id, nama: 'Ganjil', batas: 0, matkul: w.matkul });
    w = (await lihat(M, id)).war;
    assert.deepEqual(w.matkul[0].bab.map((b) => b.id), [protozoa, helminthes]);
    const t = await lihat(A);
    assert.deepEqual([t.periode.length, t.war], [0, null]);
    await daftar(id, A, protozoa, true, false, 400); // belum dibuka
  });

  await uji('daftar: tentor hanya melihat pilihannya sendiri dan jumlah pendaftar', async () => {
    await statusWar(id, 'buka');
    await daftar(id, A, protozoa, true, true);
    await daftar(id, B, protozoa, true, false);
    await daftar(id, B, helminthes, false, true);
    await daftar(id, B, helminthes, false, false); // batal
    await daftar(id, A, 'tidakada', true, false, 400);
    const t = await lihat(A);
    assert.deepEqual(t.saya, { [protozoa]: { online: true, offline: true, menangOnline: false, menangOffline: false } });
    assert.deepEqual(t.pendaftar, { [protozoa]: 2 });
    assert.ok(!('pilihan' in t) && !('tentor' in t) && !('bahan' in t));
    assert.ok(!/bima|citra/i.test(JSON.stringify(t)), 'nama tentor lain bocor');
    assert.equal((await lihat(M, id)).pilihan.length, 2); // baris yang dibatalkan dibuang
  });

  await uji('batas waktu yang lewat menutup pendaftaran; buka lagi menghapus batasnya', async () => {
    const w = (await lihat(M, id)).war;
    await periode({ id, nama: 'Ganjil', batas: Date.now() - 1000, matkul: w.matkul });
    assert.equal((await lihat(A)).war.status, 'tutup');
    await daftar(id, A, helminthes, true, false, 400);
    await statusWar(id, 'buka');
    const baru = (await lihat(A)).war;
    assert.deepEqual([baru.status, baru.batas], ['buka', 0]);
  });

  await uji('pemenang: boleh lebih dari satu dan boleh yang tidak mendaftar; tersembunyi sampai diumumkan', async () => {
    // rating hanya dari evaluasi yang sah
    for (const [i, rating, valid] of [[1, '5', 'Ya'], [2, '4', 'Ya'], [3, '1', 'Tidak']]) {
      await minta('POST', '/api/collections/kpg_evaluasi/records', { token: su, body: { kode: 'EV-' + i, tentor: 'alya contoh', rating, valid } });
    }
    const alya = (await lihat(M, id)).tentor.find((t) => t.kunci === 'alya contoh');
    assert.deepEqual([alya.rating, alya.nRating], [4.5, 2]);
    await menang(id, protozoa, 'alya contoh', 'online', true, A, 403);
    await menang(id, protozoa, 'alya contoh', 'online');
    await menang(id, protozoa, 'bima contoh', 'online');
    await menang(id, protozoa, 'citra contoh', 'offline'); // tidak mendaftar
    await menang(id, helminthes, 'citra contoh', 'online'); // bab tanpa pendaftar
    await menang(id, protozoa, 'siapa', 'online', true, M, 400);
    await menang(id, protozoa, 'alya contoh', 'hybrid', true, M, 400);
    let c = await lihat(C);
    assert.deepEqual(c.saya[protozoa], { online: false, offline: false, menangOnline: false, menangOffline: false });
    assert.equal(c.pendaftar[helminthes], undefined, 'yang ditambahkan PJ tidak dihitung pendaftar');
    await statusWar(id, 'umum', A, 403);
    await statusWar(id, 'umum');
    c = await lihat(C);
    assert.deepEqual([c.saya[protozoa].menangOffline, c.saya[helminthes].menangOnline], [true, true]);
    await daftar(id, A, helminthes, true, false, 400);
    await menang(id, helminthes, 'citra contoh', 'online', false); // dicabut: barisnya hilang
    assert.equal((await lihat(C)).saya[helminthes], undefined);
    // pendaftar tetap ada walau tidak jadi menang
    await menang(id, protozoa, 'bima contoh', 'online', false);
    assert.equal((await lihat(B)).saya[protozoa].online, true);
  });

  await uji('kurikulum: ganti judul tidak menghilangkan pendaftar; hapus bab berisi minta persetujuan', async () => {
    let w = (await lihat(M, id)).war;
    w.matkul[0].bab[0].judul = 'Protozoa usus';
    await periode({ id, nama: 'Ganjil', batas: 0, matkul: w.matkul });
    assert.equal((await lihat(A)).saya[protozoa].online, true);
    w = (await lihat(M, id)).war;
    const tanpa = [{ ...w.matkul[0], bab: [w.matkul[0].bab[1]] }];
    const r = await periode({ id, nama: 'Ganjil', batas: 0, matkul: tanpa });
    assert.deepEqual(r, { ok: false, hilang: ['Protozoa usus'] });
    assert.equal((await lihat(M, id)).war.matkul[0].bab.length, 2);
    await periode({ id, nama: 'Ganjil', batas: 0, matkul: tanpa, paksa: true });
    assert.equal((await lihat(M, id)).pilihan.length, 0);
  });

  await uji('periode baru bisa menyalin kurikulum; hanya draft yang bisa dihapus', async () => {
    const genap = (await periode({ nama: 'Genap', salinDari: id }, orang.hrd.token)).id;
    const tim = await lihat(M, genap);
    assert.deepEqual(tim.war.matkul[0].bab.map((b) => b.judul), ['Helminthes']);
    assert.notEqual(tim.war.matkul[0].bab[0].id, helminthes);
    assert.equal(tim.periode[0].id, genap);
    await minta('DELETE', `${K}/war/${id}`, { token: M, status: 400 });
    await minta('DELETE', `${K}/war/${genap}`, { token: A, status: 403 });
    await minta('DELETE', `${K}/war/${genap}`, { token: M });
    assert.equal((await lihat(M)).periode.length, 1);
  });

  // ------------------------------------------------------- jadwal kelompok
  const { dunia } = google;
  const H = orang.hrd.token;
  let war, bab1, bab2, on, off;
  const d1 = geser(hariIni, 7), d2 = geser(hariIni, 14);
  const jadwal = (token = M, status = 200) => minta('GET', `${K}/war/${war}/jadwal`, { token, status });
  const kelompok = (body, token = M, status = 200) => minta('POST', `${K}/war/${war}/kelompok`, { token, body, status });
  const simpan = (kel, baris, status = 200) => minta('POST', `${K}/war/${war}/jadwal`, { token: M, body: { kelompok: kel, baris }, status });
  const terbit = (kel, paksa) => minta('POST', `${K}/war/${war}/jadwal/terbit`, { token: M, body: { kelompok: kel, paksa } });
  const barisDari = async (kel) => (await jadwal()).baris.filter((b) => b.kelompok === kel);
  const acara = () => Object.values(dunia.events).flat().filter((e) => e.extendedProperties?.private?.pcvSesi);
  const baris = (bab, tanggal, tentor, x = {}) => ({ bab, tanggal, jamMulai: '19:00', jamSelesai: '21:00', tentor, ...x });

  await uji('kelompok: hanya tim jadwal; tempat harus cocok dengan mode', async () => {
    await minta('POST', K + '/kelas/setelan', { token: H, body: { zoom: 'https://zoom.contoh/j/1',
      kalender: { online: 'kal@group.calendar.google.com', w1: 'kal@group.calendar.google.com', w2: '', siswa: '' } } });
    war = (await periode({ nama: 'Jadwal' })).id;
    await periode({ id: war, nama: 'Jadwal', batas: 0, matkul: [{ nama: 'Parasitologi', bab: [{ judul: 'Protozoa' }, { judul: 'Helminthes' }] }] });
    [bab1, bab2] = (await lihat(M, war)).war.matkul[0].bab.map((b) => b.id);
    await menang(war, bab1, 'alya contoh', 'online');
    await menang(war, bab2, 'bima contoh', 'online');
    await menang(war, bab1, 'citra contoh', 'offline');
    await menang(war, bab1, 'alya contoh', 'offline');
    await kelompok({ nama: 'Reguler A', mode: 'online' }, A, 403);
    await jadwal(A, 403);
    await kelompok({ nama: 'B', mode: 'offline', loc: 'online' }, M, 400);
    await kelompok({ nama: 'B', mode: 'offline', loc: 'w1' }, M, 400); // ruangan belum dipilih
    on = (await kelompok({ nama: 'Reguler A', mode: 'online' })).id;
    off = (await kelompok({ nama: 'Reguler B', mode: 'offline', loc: 'w1', ruangan: 'Ruang 1' })).id;
    await kelompok({ nama: 'reguler a', mode: 'online' }, M, 400);
    for (const c of ['kpg_war_kelompok', 'kpg_war_jadwal']) await minta('GET', `/api/collections/${c}/records`, { token: M, status: 403 });
  });

  await uji('rencana: hanya pemenang sesuai mode; draft belum masuk Calendar', async () => {
    await simpan(on, [baris(bab1, d1, 'citra contoh')], 400); // pemenang offline, bukan online
    await simpan(on, [baris(bab1, d1, 'alya contoh', { jamSelesai: '18:00' })], 400);
    await simpan(on, [baris(bab1, d1, 'alya contoh'), baris(bab2, d2, ''), { bab: bab2 }]);
    const r = await barisDari(on);
    assert.deepEqual(r.map((x) => [x.tanggal, x.tentor, x.sesi]), [[d1, 'alya contoh', ''], [d2, '', '']]);
    assert.equal(acara().length, 0);
  });

  await uji('terbit: acara Calendar dengan tentor sebagai tamu; tidak dobel; tentor hanya melihat miliknya', async () => {
    const h = await terbit(on);
    assert.deepEqual([h.terbit, h.belumLengkap, h.bentrok, h.google], [1, 1, [], []]);
    const [ev] = acara();
    assert.equal(ev.summary, 'Reguler A - Parasitologi');
    assert.deepEqual([ev.attendees, ev.guestsCanSeeOtherGuests], [[{ email: 'alya@contoh.id' }], false]);
    assert.equal((await terbit(on)).terbit, 0);
    assert.equal(acara().length, 1);
    // layar yang belum dimuat ulang (baris tanpa id) tidak menggandakan sesi
    await simpan(on, [baris(bab1, d1, 'alya contoh'), baris(bab2, d2, '')]);
    assert.equal((await terbit(on)).terbit, 0);
    assert.deepEqual([acara().length, (await barisDari(on)).length], [1, 2]);
    const mine = async (t) => (await minta('GET', K + '/tentor/kinerja', { token: t })).jadwal.map((j) => j.topik);
    assert.deepEqual(await mine(A), ['Parasitologi – Protozoa']);
    assert.deepEqual(await mine(B), []);
    const kelas = await minta('GET', K + '/kelas', { token: M });
    assert.ok(kelas.reguler.some((k) => k.id === 'war-' + on && k.nama === 'Reguler A (Jadwal)' && k.mendatang === 1));
  });

  await uji('ubah jadwal terbit: ditandai dulu, lalu acara yang sama diperbarui', async () => {
    const [satu, dua] = await barisDari(on);
    const idEvent = acara()[0].id;
    await simpan(on, [{ ...satu, tentor: '' }, dua], 400); // terbit tidak boleh dikosongkan
    await simpan(on, [{ ...satu, jamMulai: '18:00' }, { ...dua, tentor: 'bima contoh' }]);
    assert.equal((await barisDari(on))[0].ubah, true);
    assert.ok(acara()[0].start.dateTime.includes('T12:00'), 'belum diterbitkan, belum berubah');
    assert.equal((await terbit(on)).terbit, 2);
    assert.equal(acara().length, 2);
    assert.ok(acara().find((e) => e.id === idEvent).start.dateTime.includes('T11:00'));
    assert.equal((await barisDari(on))[0].ubah, false);
  });

  await uji('bentrok: tentor yang sama di jam sama ditahan, kecuali dipaksa', async () => {
    await simpan(off, [baris(bab1, d1, 'alya contoh')]);
    let h = await terbit(off);
    assert.deepEqual([h.terbit, h.bentrok.length], [0, 1]);
    assert.match(h.bentrok[0].alasan, /Alya Contoh mengajar Reguler A/);
    h = await terbit(off, true);
    assert.equal(h.terbit, 1);
    assert.equal(acara().length, 3);
  });

  await uji('kurikulum & tempat berubah menandai jadwal terbit; bab terbit tidak bisa dibuang', async () => {
    await kelompok({ id: off, nama: 'Reguler B', mode: 'offline', loc: 'w1', ruangan: 'Ruang 2' });
    assert.equal((await barisDari(off))[0].ubah, true);
    let w = (await lihat(M, war)).war;
    w.matkul[0].bab[1].judul = 'Helminthes usus';
    await periode({ id: war, nama: 'Jadwal', batas: 0, matkul: w.matkul });
    assert.deepEqual((await barisDari(on)).map((b) => b.ubah), [false, true]);
    assert.equal((await terbit(on)).terbit, 1);
    assert.ok(acara().some((e) => e.description.includes('Materi: Helminthes usus')));
    await periode({ id: war, nama: 'Jadwal', batas: 0, matkul: [{ ...w.matkul[0], bab: [w.matkul[0].bab[0]] }], paksa: true }, M, 400);
  });

  await uji('batal & hapus: acara Google ikut hilang; rencana tetap ada', async () => {
    const [satu] = await barisDari(on);
    await minta('POST', `${K}/war/${war}/jadwal/${satu.id}/batal`, { token: M });
    assert.equal(acara().length, 2);
    const kini = (await barisDari(on))[0];
    assert.deepEqual([kini.sesi, kini.tanggal, kini.jamMulai], ['', d1, '18:00']);
    await minta('DELETE', `${K}/war/${war}`, { token: M, status: 400 }); // masih ada yang terbit
    const r = await minta('DELETE', `${K}/war/${war}/kelompok/${on}`, { token: M });
    assert.deepEqual(r, { ok: false, terbit: 1 });
    await minta('DELETE', `${K}/war/${war}/kelompok/${on}?paksa=1`, { token: M });
    await minta('DELETE', `${K}/war/${war}/kelompok/${off}?paksa=1`, { token: M });
    assert.equal(acara().length, 0);
    await minta('DELETE', `${K}/war/${war}`, { token: M });
  });

  console.log(`\n${lulus} uji lulus.`);
} finally {
  pb.tutup();
  google.tutup();
}
