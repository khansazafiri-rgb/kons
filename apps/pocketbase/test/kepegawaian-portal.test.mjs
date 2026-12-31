// Portal pengajar: daftar email, kode lewat email, kata sandi, dashboard kinerja.
import assert from 'node:assert/strict';
import { googleTiruan, pocketbaseSementara, hariIniWib, geser, formAbsen } from './kepegawaian-bantu.mjs';

const google = await googleTiruan();
const pb = await pocketbaseSementara(8201, google);
const { minta, su, surat } = pb;
const K = '/api/pcv/kpg';
const C = '/api/collections/kpg_staf';
const hariIni = hariIniWib();
let lulus = 0;
const uji = async (nama, fn) => { await fn(); lulus += 1; console.log('  ✓ ' + nama); };

/** Tunggu email berikutnya ke alamat ini lalu ambil kode 6 angkanya. */
async function kodeUntuk(email, sebelum) {
  for (let i = 0; i < 100; i++) {
    const m = surat.slice(sebelum).find((x) => x.ke.includes(email));
    if (m) return { kode: m.isi.match(/\b\d{6}\b/)[0], isi: m.isi };
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('tidak ada email untuk ' + email);
}
async function masukDenganKode(email) {
  const sebelum = surat.length;
  const { otpId } = await minta('POST', C + '/request-otp', { body: { email } });
  const { kode } = await kodeUntuk(email, sebelum);
  return minta('POST', C + '/auth-with-otp', { body: { otpId, password: kode } });
}
const jumlahAkun = async () => (await minta('GET', C + '/records', { token: su })).totalItems;

try {
  google.dunia.sheets.STAF = { 'Database Tentor PCV': [
    ['No', 'Nama', 'Email', 'Aktif', 'Mengajar Sejak'],
    ['1', 'Alya Contoh', 'alya@contoh.id', 'Ya', 'Agustus 2024'],
    ['2', 'Nonaktif Contoh', 'lama@contoh.id', 'Tidak', 'Agustus 2023'],
  ] };
  await pb.sambungkanGoogle();
  await minta('POST', K + '/hrd/akses', { token: su, body: { email: 'HRD@Contoh.id', peran: 'HRD' } });
  await minta('POST', K + '/hrd/setelan', { token: su, body: { aktif: true, google: { staffSheetId: 'STAF' },
    periode: [['Periode Uji', 'Semester Uji', geser(hariIni, -60), geser(hariIni, 60)]] } });
  await minta('POST', K + '/hrd/google/staff', { token: su, body: {} });

  await uji('sinkron Staff Database: tentor aktif langsung punya akun berperan TENTOR', async () => {
    const { items } = await minta('GET', C + '/records?sort=email', { token: su });
    assert.deepEqual(items.map((x) => [x.email, x.peran]), [['alya@contoh.id', 'TENTOR'], ['hrd@contoh.id', 'HRD']]);
    assert.equal(surat.length, 0, 'tidak ada email yang dikirim');
  });

  await uji('email tak terdaftar: jawaban sama, tanpa email dan tanpa akun', async () => {
    const awal = await jumlahAkun();
    for (const email of ['orang-asing@contoh.id', 'lama@contoh.id']) {
      const r = await minta('POST', C + '/request-otp', { body: { email } });
      assert.ok(r.otpId, 'tetap menjawab seperti email terdaftar');
      await minta('POST', C + '/auth-with-otp', { body: { otpId: r.otpId, password: '000000' }, status: 400 });
    }
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(surat.length, 0);
    assert.equal(await jumlahAkun(), awal);
  });

  await uji('tidak ada pendaftaran sendiri', async () => {
    await minta('POST', C + '/records', { body: { email: 'liar@contoh.id', password: 'Sandi12345', passwordConfirm: 'Sandi12345' }, status: 403 });
    assert.equal((await minta('GET', C + '/records')).totalItems, 0); // tamu tidak melihat daftar staf
  });

  let alya;
  await uji('pertama kali: kode lewat email → buat kata sandi → masuk pakai sandi', async () => {
    const sebelum = surat.length;
    const { otpId } = await minta('POST', C + '/request-otp', { body: { email: 'alya@contoh.id' } });
    const { kode, isi } = await kodeUntuk('alya@contoh.id', sebelum);
    assert.ok(isi.includes('no-reply'), 'pengirim no-reply');
    await minta('POST', C + '/auth-with-otp', { body: { otpId, password: kode === '111111' ? '222222' : '111111' }, status: 400 });
    const a = await minta('POST', C + '/auth-with-otp', { body: { otpId, password: kode } });
    assert.equal(a.record.sandiDibuat, false);
    await minta('POST', C + '/auth-with-otp', { body: { otpId, password: kode }, status: 400 }); // sekali pakai
    await minta('POST', K + '/staf/sandi', { token: a.token, body: { sandi: 'pendek' }, status: 400 });
    const b = await minta('POST', K + '/staf/sandi', { token: a.token, body: { sandi: 'SandiBaru123' } });
    assert.equal(b.record.sandiDibuat, true);
    await minta('GET', K + '/tentor/boot', { token: a.token, status: 401 }); // token lama hangus
    alya = await minta('POST', C + '/auth-with-password', { body: { identity: 'alya@contoh.id', password: 'SandiBaru123' } });
    assert.equal((await minta('GET', K + '/saya', { token: alya.token })).tentor.nama, 'Alya Contoh');
  });

  await uji('akses diberikan lewat email, huruf besar tidak masalah', async () => {
    const h = await masukDenganKode('hrd@contoh.id');
    const s = await minta('GET', K + '/saya', { token: h.token });
    assert.equal(s.hrd, true); assert.equal(s.tentor, null);
    const { daftar } = await minta('GET', K + '/hrd/akses', { token: h.token });
    assert.deepEqual(daftar, [{ email: 'hrd@contoh.id', peran: 'HRD', sudahMasuk: true }]);
    await minta('POST', K + '/hrd/akses', { token: h.token, body: { email: 'hrd@contoh.id', peran: 'MANAGER' }, status: 403 }); // hanya CEO
  });

  await uji('email akun tidak bisa diganti sendiri, reset lewat tautan dimatikan', async () => {
    await minta('POST', C + '/request-email-change', { token: alya.token, body: { newEmail: 'hrd2@contoh.id' }, status: 403 });
    await minta('POST', C + '/request-password-reset', { body: { email: 'alya@contoh.id' }, status: 403 });
    await minta('PATCH', C + '/records/' + alya.record.id, { token: alya.token, body: { name: 'x' }, status: 403 });
  });

  await uji('dashboard kinerja: hanya data sendiri, angka hanya dari yang di-ACC', async () => {
    const kosong = await minta('GET', K + '/tentor/kinerja', { token: alya.token });
    assert.equal(kosong.total.sesi, 0); assert.equal(kosong.bulan.length, 12); assert.equal(kosong.profil.nama, 'Alya Contoh');
    const isi = (tanggal, topik) => formAbsen({ klaim: 'Sesi Mengajar', tanggal, jamMulai: '08:00', jamSelesai: '09:30',
      jenisKelas: 'Reguler Preklinik - Kelompok', lokasi: 'Online', link: 'https://contoh.id', ppt: 'PPT Standarisasi PCV Classroom',
      review: 'Tidak', formasi: 'Sendiri', kelas: 'Kelas Contoh', topik, jmlSiswa: '3', tambahan: 'Tidak' });
    const a = await minta('POST', K + '/tentor/absen', { token: alya.token, form: isi(geser(hariIni, -1), 'Satu') });
    await minta('POST', K + '/tentor/absen', { token: alya.token, form: isi(geser(hariIni, -2), 'Dua') });
    const antre = await minta('GET', K + '/tentor/kinerja', { token: alya.token });
    assert.equal(antre.total.menunggu, 2); assert.equal(antre.total.sesi, 0); assert.equal(antre.total.absen, 2);
    await minta('POST', K + '/hrd/setujui', { token: su, body: { ids: [a.id] } });
    const d = await minta('GET', K + '/tentor/kinerja', { token: alya.token });
    assert.equal(d.total.sesi, 1); assert.equal(d.total.menit, 90); assert.equal(d.total.menunggu, 1);
    assert.equal(d.bulan.reduce((n, b) => n + b.sesi, 0), 1);
    assert.deepEqual(d.jenis, [{ nama: 'Reguler Preklinik - Kelompok', sesi: 1 }]);
    const h = await masukDenganKode('hrd@contoh.id');
    await minta('GET', K + '/tentor/kinerja', { token: h.token, status: 403 });
  });

  await uji('akses yang dicabut / tentor nonaktif langsung tidak berlaku', async () => {
    google.dunia.sheets.STAF['Database Tentor PCV'][1][3] = 'Tidak';
    await minta('POST', K + '/hrd/google/staff', { token: su, body: {} });
    await minta('GET', K + '/tentor/kinerja', { token: alya.token, status: 401 });
    await minta('POST', C + '/auth-with-password', { body: { identity: 'alya@contoh.id', password: 'SandiBaru123' }, status: 403 });
    await minta('POST', C + '/auth-refresh', { token: alya.token, status: 403 });
  });

  console.log(`\n${lulus} uji lulus.`);
} catch (err) {
  console.error(pb.log().slice(-4000));
  throw err;
} finally {
  pb.tutup();
  google.tutup();
}
