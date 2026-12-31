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

  console.log(`\n${lulus} uji lulus.`);
} finally {
  pb.tutup();
  google.tutup();
}
