// Uji layar web tentor (/tentor/*.html): tampilan asli + jembatan + server sungguhan,
// dengan email & Google tiruan. Perlu Playwright/Chromium dan `npm run build` di
// apps/web lebih dulu, jadi tidak ikut `npm test`. Jalankan:
//   node test/web-tentor.layar.mjs [folder-screenshot]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { googleTiruan, pocketbaseSementara, hariIniWib, geser, png } from './kepegawaian-bantu.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const DIST = join(dirname(fileURLToPath(import.meta.url)), '../../web/dist');
const foto = process.argv[2];
const google = await googleTiruan();
const pb = await pocketbaseSementara(8203, google, [`--publicDir=${DIST}`]);
const { minta, su, surat, dasar } = pb;
const K = '/api/pcv/kpg', hariIni = hariIniWib();
const browser = await chromium.launch();
const galat = [];

async function orang(opsi) {
  const c = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark', ...opsi });
  await c.route(/googleapis|gstatic|cdnjs/, (r) => r.abort());
  const p = await c.newPage();
  p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => galat.push(p.url() + ' ' + e.message));
  return p;
}
const jepret = async (p, n) => {
  await p.waitForTimeout(300);
  const lebar = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(lebar <= 0, `${n}: melebar ${lebar}px`);
  if (foto) await p.screenshot({ path: join(foto, n + '.png') });
};
async function masuk(p, email) {
  const n = surat.length;
  await p.fill('#inEmail', email);
  await p.click('#btnKode');
  await p.waitForSelector('#stepKode:not(.hidden)');
  for (let i = 0; surat.length === n && i < 100; i++) await p.waitForTimeout(50);
  const kode = surat.slice(n).find((x) => x.ke.includes(email)).isi.match(/\b\d{6}\b/)[0];
  await p.fill('#inKode', kode);
  if (/dashboard/.test(p.url())) await p.click('#btnMasuk');
}
const ok = (t) => console.log('  ✓ ' + t);

try {
  google.dunia.sheets.STAF = { 'Database Tentor PCV': [
    ['No', 'Nama', 'Email', 'Aktif', 'Mengajar Sejak'],
    ['1', 'Alya Contoh', 'alya@contoh.id', 'Ya', 'Agustus 2024'],
    ['2', 'Bima Contoh', 'bima@contoh.id', 'Ya', 'Agustus 2024'],
  ] };
  await pb.sambungkanGoogle();
  await minta('POST', K + '/hrd/akses', { token: su, body: { email: 'hrd@contoh.id', peran: 'HRD' } });
  await minta('POST', K + '/hrd/setelan', { token: su, body: { aktif: true, google: { staffSheetId: 'STAF' },
    dashboard: { 'Aturan poin berlaku mulai (yyyy-mm-dd)': '2020-01-01' },
    periode: [['Periode Uji', 'Semester Uji', geser(hariIni, -60), geser(hariIni, 60)]] } });
  await minta('POST', K + '/hrd/google/staff', { token: su, body: {} });

  // ---------------------------------------------------------------- tentor
  const t = await orang({ viewport: { width: 390, height: 844 } });
  await t.goto(dasar + '/absensi');
  await t.waitForURL('**/tentor/absensi.html');
  await t.waitForSelector('#vLogin:not(.hidden)');
  await jepret(t, 'absensi-login');
  await masuk(t, 'alya@contoh.id');
  await t.waitForSelector('#vHome:not(.hidden)');
  await t.waitForSelector('#stats .glass');
  await jepret(t, 'absensi-beranda');
  ok('tentor: /absensi membuka tampilan asli, masuk dengan kode email');

  await t.click('#nav [data-go="absen"]');
  await t.click('#segKlaim [data-v="Sesi Mengajar"]');
  await t.fill('#fMulai', '08:00'); await t.fill('#fSelesai', '09:30');
  await t.click('#cJenis .chip >> text=Reguler Preklinik - Kelompok');
  await t.click('#cLokasi .chip >> text=Online');
  await t.click('#cPpt .chip >> nth=0');
  await t.fill('#fKelas', 'Kelas <b>Contoh</b>'); await t.fill('#fTopik', 'Topik Uji'); await t.fill('#fJml', '3');
  await t.fill('#fLink', 'https://contoh.id/rekaman');
  await t.setInputFiles('#fFile', { name: 'bukti.png', mimeType: 'image/png', buffer: Buffer.from(await png().arrayBuffer()) });
  await t.waitForSelector('#thumbs .thumb');
  await jepret(t, 'absensi-form');
  await t.click('#btnKirim');
  await t.waitForSelector('#vSukses:not(.hidden)');
  const link = await t.inputValue('#sLink');
  assert.match(link, /\/tentor\/evaluasi\.html\?s=[a-z0-9]+$/);
  ok('tentor: kirim absen + foto bukti, dapat link evaluasi');

  await t.click('#nav [data-go="riwayat"]');
  await t.click('#riwayatBox [data-edit]');
  await t.waitForSelector('#vAbsen:not(.hidden) #thumbs .thumb-old');
  assert.match(await t.getAttribute('#thumbs .thumb-old a', 'href'), /^blob:/);
  await t.fill('#fTopik', 'Topik Diedit');
  await t.click('#btnKirim');
  await t.waitForSelector('#vSukses:not(.hidden)');
  await t.click('#nav [data-go="riwayat"]');
  await t.waitForSelector('#riwayatBox >> text=Topik Diedit');
  await jepret(t, 'absensi-riwayat');
  await t.reload();
  await t.waitForSelector('#vHome:not(.hidden)');
  ok('tentor: edit absen, foto lama tetap ada, masih masuk setelah dimuat ulang');

  await t.goto(dasar + '/tentor/hrd.html');
  await t.waitForSelector('#vLogin:not(.hidden)');
  ok('tentor tidak bisa membuka panel HRD');

  // ---------------------------------------------------------------- siswa
  const s = await orang({ viewport: { width: 390, height: 844 } });
  await s.goto(link.replace('/tentor/evaluasi.html', '/evaluasi'));
  await s.waitForURL('**/tentor/evaluasi.html?s=*');
  await s.waitForSelector('#sesiTentor >> text=Alya Contoh');
  await jepret(s, 'evaluasi');
  await s.fill('#namaSiswa', 'Siswa Uji');
  await s.evaluate(() => BOOT.pertanyaan.filter((x) => x.wajib).forEach((x) => { jawaban[x.no] = x.tipe === 'PILIHAN' ? x.pilihan[0] : x.tipe === 'BINTANG' || x.tipe === 'SKALA' ? 5 : 'Bagus'; }));
  await s.click('#btnKirim');
  await s.waitForSelector('#vThanks:not(.hidden)');
  ok('siswa: isi evaluasi tanpa login');

  // ------------------------------------------------------------------ HRD
  const h = await orang();
  await h.goto(dasar + '/tentor/absensi.html');
  await masuk(h, 'hrd@contoh.id');
  await h.waitForSelector('#toast.show >> text=bukan email tentor');
  await h.goto(dasar + '/hrd');
  await h.waitForSelector('.row-a[data-id]');
  await h.click('.row-a[data-id] .body');
  await h.waitForSelector('#bk img');
  assert.ok(await h.evaluate(async () => { const i = document.querySelector('#bk img'); await i.decode(); return i.naturalWidth > 0; }));
  assert.ok((await h.textContent('#detailBox')).includes('Kelas <b>Contoh</b>'));
  await jepret(h, 'hrd-absen');
  await h.click('#detailBox [data-act="Disetujui"]');
  await h.waitForSelector('#toast.show >> text=Disetujui');
  await h.click('#nav [data-go="rekap"]');
  await h.waitForSelector('#rList details >> text=Alya Contoh');
  await jepret(h, 'hrd-rekap');
  await h.click('#nav [data-go="eval"]');
  await h.waitForSelector('#eList > div');
  await h.click('#nav [data-go="akun"]');
  await jepret(h, 'hrd-akun');
  const id = (await minta('GET', K + '/hrd/absen?status=Semua', { token: su })).daftar[0].id;
  await h.goto(dasar + '/tentor/hrd.html?absen=' + id);
  await h.waitForSelector(`.row-a[data-id="${id}"]`);
  ok('HRD: bukti tampil, ACC, rekap gaji, tautan bukti dari laporan');

  // ------------------------------------------------------------- dashboard
  await h.goto(dasar + '/dashboard-tentor');
  await h.waitForSelector('#daftar .row');
  await h.click('#daftar [data-n="Bima Contoh"]');
  await h.fill('#kN', '5');
  await h.click('#btnKap');
  await h.waitForSelector('#toast.show >> text=Kapasitas tersimpan');
  await jepret(h, 'dashboard');
  await h.click('#nav [data-go="Rs"]');
  await h.selectOption('#rTentor', 'Bima Contoh');
  await h.selectOption('#rJob', 'manual');
  await h.fill('#rKelas', 'Kelas RS'); await h.fill('#rTgl', geser(hariIni, 2)); await h.fill('#rJam', '10:00');
  await h.dispatchEvent('#rJam', 'change');
  await h.evaluate(() => [...document.querySelectorAll('#rAlasan .chip')].pop().click());
  await h.waitForSelector('#btnRs:not([disabled])');
  await h.waitForSelector('#rHasil >> text=menunggu HRD');
  await jepret(h, 'dashboard-reschedule');
  await h.click('#btnRs');
  await h.waitForSelector('#listRs .rs >> text=Kelas RS');
  await h.click('#listRs [data-ok="1"]');
  await h.waitForSelector('#toast.show >> text=/Total [1-9]/');
  await h.click('#nav [data-go="Cek"]');
  await h.click('#nav [data-go="Akun"]');
  await jepret(h, 'dashboard-akun');
  ok('dashboard: kapasitas, reschedule, putusan poin oleh HRD');

  await h.click('#btnKeluar');
  await h.waitForSelector('#vLogin:not(.hidden)');
  await h.goto(dasar + '/tentor/hrd.html');
  await h.waitForSelector('#vLogin:not(.hidden)');
  ok('keluar berlaku di semua halaman');

  assert.deepEqual(galat, []);
  console.log('\nSemua uji layar lolos.');
} catch (e) {
  console.error(galat.join('\n'), pb.log().slice(-1500));
  for (const c of browser.contexts()) for (const p of c.pages()) console.error(p.url(), (await p.innerText('body')).slice(0, 300));
  throw e;
} finally {
  await browser.close();
  pb.tutup();
  google.tutup();
}
