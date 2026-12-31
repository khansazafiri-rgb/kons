// Uji layar laman masuk web tentor (/tentor/masuk.html): kode email → kata sandi →
// pilih halaman, lalu halaman asli terbuka tanpa minta kode lagi. Perlu
// Playwright/Chromium dan `npm run build` di apps/web, jadi tidak ikut `npm test`:
//   node test/web-tentor-masuk.layar.mjs [folder-screenshot]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { googleTiruan, pocketbaseSementara, hariIniWib, geser } from './kepegawaian-bantu.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const DIST = join(dirname(fileURLToPath(import.meta.url)), '../../web/dist');
const foto = process.argv[2];
const google = await googleTiruan();
const pb = await pocketbaseSementara(8204, google, [`--publicDir=${DIST}`]);
const { minta, su, surat, dasar } = pb;
const K = '/api/pcv/kpg', hariIni = hariIniWib();
const browser = await chromium.launch();
const galat = [];

async function orang(opsi) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'dark', ...opsi });
  await c.route(/googleapis|gstatic|cdnjs/, (r) => r.abort());
  const p = await c.newPage();
  p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => galat.push(p.url() + ' ' + e.message));
  return p;
}
const jepret = async (p, n) => {
  await p.waitForTimeout(600);
  const lebar = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(lebar <= 0, `${n}: melebar ${lebar}px`);
  if (foto) await p.screenshot({ path: join(foto, n + '.png') });
};
async function kode(email, dari) {
  for (let i = 0; i < 100; i++) {
    const m = surat.slice(dari).find((x) => x.ke.includes(email));
    if (m) return m.isi.match(/\b\d{6}\b/)[0];
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('kode tidak datang');
}
async function pertama(p, email, pratinjau) {
  await p.click('#btnBaru');
  await p.fill('#inEmail2', email);
  if (pratinjau) await jepret(p, 'masuk-minta-kode');
  const n = surat.length;
  await p.click('#fEmail [type=submit]');
  await p.waitForSelector('#fKode:visible');
  await p.fill('#inKode', await kode(email, n));
  await p.click('#fKode [type=submit]');
  await p.waitForSelector('#fSandi:visible');
}
const buatSandi = async (p, a, b = a) => {
  await p.fill('#inBaru', a); await p.fill('#inUlang', b); await p.click('#fSandi [type=submit]');
};
const menu = async (p) => (await p.locator('#menu a').allInnerTexts()).map((x) => x.trim());
const ok = (t) => console.log('  ✓ ' + t);

try {
  google.dunia.sheets.STAF = { 'Database Tentor PCV': [
    ['No', 'Nama', 'Email', 'Aktif', 'Mengajar Sejak'],
    ['1', 'Alya Contoh', 'alya@contoh.id', 'Ya', 'Agustus 2024'],
  ] };
  await pb.sambungkanGoogle();
  await minta('POST', K + '/hrd/akses', { token: su, body: { email: 'hrd@contoh.id', peran: 'HRD' } });
  await minta('POST', K + '/hrd/setelan', { token: su, body: { aktif: true, google: { staffSheetId: 'STAF' },
    periode: [['Periode Uji', 'Semester Uji', geser(hariIni, -60), geser(hariIni, 60)]] } });
  await minta('POST', K + '/hrd/google/staff', { token: su, body: {} });

  const t = await orang();
  await t.goto(dasar + '/pengajar');
  await t.waitForURL('**/tentor/masuk.html**');
  await t.waitForSelector('#fMasuk:visible');
  await jepret(t, 'masuk');
  await pertama(t, 'alya@contoh.id', true);
  await buatSandi(t, 'SandiContoh123', 'BedaSandi123');
  await t.waitForSelector('#galat >> text=tidak sama');
  await jepret(t, 'masuk-buat-sandi');
  await buatSandi(t, 'SandiContoh123');
  await t.waitForSelector('#vMenu:visible');
  assert.deepEqual(await menu(t), ['Absensi', 'Kinerja saya']);
  await jepret(t, 'masuk-menu');
  ok('pertama kali: kode email → buat kata sandi → pilih halaman');

  await t.click('#menu >> text=Absensi');
  await t.waitForURL('**/tentor/absensi.html');
  await t.waitForSelector('#vHome:not(.hidden)');
  await t.goto(dasar + '/pengajar');
  await t.waitForSelector('text=Halo, Alya');
  ok('halaman asli dan portal terbuka tanpa minta kode lagi');

  await t.goto(dasar + '/pengajar/masuk');
  await t.waitForSelector('#vMenu:visible');
  await t.click('#btnKeluar');
  await t.waitForSelector('#fMasuk:visible');
  await t.goto(dasar + '/tentor/absensi.html');
  await t.waitForSelector('#vLogin:not(.hidden)');
  ok('keluar berlaku juga di halaman asli');

  await t.goto(dasar + '/pengajar/akun');
  await t.waitForSelector('#fMasuk:visible');
  await t.fill('#inEmail', 'alya@contoh.id'); await t.fill('#inSandi', 'salah-sandi');
  await t.click('#fMasuk [type=submit]');
  await t.waitForSelector('#galat >> text=salah');
  await t.fill('#inSandi', 'SandiContoh123');
  await t.click('#fMasuk [type=submit]');
  await t.waitForURL('**/pengajar/akun');
  ok('masuk pakai kata sandi, kembali ke halaman yang dituju');

  const h = await orang({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  await h.goto(dasar + '/pengajar/masuk');
  await h.waitForSelector('#fMasuk:visible');
  await h.click('#btnTema');
  await jepret(h, 'masuk-terang');
  await pertama(h, 'hrd@contoh.id');
  await buatSandi(h, 'SandiContoh123');
  await h.waitForSelector('#vMenu:visible');
  assert.deepEqual(await menu(h), ['Panel HRD', 'Dashboard Tentor', 'Setelan HRD']);
  await h.click('#menu >> text=Panel HRD');
  await h.waitForURL('**/tentor/hrd.html');
  await h.waitForSelector('#nav [data-go="rekap"]:visible');
  ok('HRD: menu sesuai hak, Panel HRD asli langsung terbuka');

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
