// Uji layar war tentor (manajer, tentor, akun ganda). Perlu Chromium dan `npm run build`
// di apps/web, jadi tidak ikut `npm test`:  node test/war.layar.mjs [folder-screenshot]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { googleTiruan, pocketbaseSementara, hariIniWib, geser } from './kepegawaian-bantu.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const DIST = join(dirname(fileURLToPath(import.meta.url)), '../../web/dist');
const foto = process.argv[2];
const google = await googleTiruan();
const pb = await pocketbaseSementara(8212, google, [`--publicDir=${DIST}`]);
const { minta, su, dasar } = pb;
const K = '/api/pcv/kpg', hariIni = hariIniWib();
const browser = await chromium.launch();
const galat = [];
const ok = (t) => console.log('  ✓ ' + t);
const PONSEL = { viewport: { width: 390, height: 844 } }, LAPTOP = { viewport: { width: 1280, height: 900 } };

async function masuk(orang, opsi, ke) {
  const c = await browser.newContext({ colorScheme: 'dark', ...opsi });
  await c.route(/googleapis|gstatic|cdnjs/, (r) => r.abort());
  const rec = await minta('GET', '/api/collections/kpg_staf/records/' + orang.id, { token: su });
  await c.addInitScript(([t, r]) => localStorage.setItem('kpg_staf_auth', JSON.stringify({ token: t, record: r })), [orang.token, rec]);
  const p = await c.newPage();
  p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => galat.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) galat.push(m.text()); });
  p.on('dialog', (d) => d.accept());
  await p.goto(dasar + ke);
  return p;
}
const rapi = async (p, n) => {
  const lebar = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(lebar <= 0, `${n}: melebar ${lebar}px`);
  if (foto) { await p.waitForTimeout(350); await p.screenshot({ path: join(foto, n + '.png') }); }
};
const lipatan = (p, nama) => p.getByRole('button', { name: new RegExp(`^▸? ?${nama}`) });

try {
  google.dunia.sheets.STAF = { 'Database Tentor PCV': [['No', 'Nama', 'Email', 'No HP', 'Aktif', 'Mengajar Sejak'],
    ['1', 'Kansa Contoh', 'kansa@contoh.id', '', 'Ya', 'Agustus 2024'], ['2', 'Salah Contoh', 'salah@contoh.id', '', 'Ya', 'Agustus 2024'],
    ['3', 'Bima Contoh', 'bima@contoh.id', '', 'Ya', 'Agustus 2024']] };
  await pb.sambungkanGoogle();
  const manager = await pb.staf('manager@contoh.id');
  await minta('POST', K + '/hrd/akses', { token: su, body: { email: manager.email, peran: 'MANAGER' } });
  await minta('POST', K + '/hrd/setelan', { token: su, body: { aktif: true, google: { staffSheetId: 'STAF' },
    periode: [['Periode Uji', 'Semester Uji', geser(hariIni, -60), geser(hariIni, 60)]] } });
  await minta('POST', K + '/hrd/google/staff', { token: su, body: {} });
  const kansa = await pb.staf('kansa@contoh.id'), salah = await pb.staf('salah@contoh.id'), bima = await pb.staf('bima@contoh.id');
  await minta('POST', K + '/hrd/akses', { token: su, body: { email: bima.email, peran: 'HRD' } }); // 6 menu

  // ----------------------------------------------------- manajer: kurikulum
  const m = await masuk(manager, LAPTOP, '/pengajar/war');
  await m.waitForURL(/\/pengajar\/war\/pilih$/);
  await m.getByText('Belum ada periode.').waitFor();
  await m.getByRole('tab', { name: 'Periode & bab' }).click();
  await m.getByLabel('Nama periode').fill('Ganjil 2027');
  await m.getByRole('button', { name: 'Buat periode' }).click();
  await m.getByLabel('Tambah mata kuliah').fill('Parasito');
  await m.getByRole('button', { name: 'Tambahkan' }).click();
  await m.getByLabel('Tambah bab Parasito').fill('Protozoa\nHelminthes\nArthropoda');
  await m.getByRole('button', { name: 'Simpan' }).click();
  await m.getByText('Tersimpan.').waitFor();
  await m.getByLabel('Bab 3 Parasito').waitFor();
  assert.equal(await m.getByLabel('Tambah bab Parasito').inputValue(), '');
  await rapi(m, 'manager-periode');
  await m.getByRole('tab', { name: 'Pilih tentor' }).click();
  await m.getByRole('button', { name: 'Buka pendaftaran' }).click();
  await m.getByText('Pendaftaran dibuka').waitFor();
  ok('manajer: buat periode, isi mata kuliah & bab, buka pendaftaran');

  // ------------------------------------------------------------ tentor daftar
  const k = await masuk(kansa, PONSEL, '/pengajar/war');
  await k.waitForURL(/\/pengajar\/war\/daftar$/);
  const tombol = (p, bab, mode) => p.getByRole('group', { name: `Daftar ${bab}` }).getByRole('button', { name: mode });
  await tombol(k, 'Protozoa', 'Online').click();
  await k.getByText('1 pendaftar').waitFor();
  await tombol(k, 'Protozoa', 'Offline').click();
  await k.locator('button[aria-pressed=true]:not([disabled])', { hasText: 'Offline' }).waitFor();
  await k.reload();
  assert.equal(await tombol(k, 'Protozoa', 'Online').getAttribute('aria-pressed'), 'true');
  assert.equal(await tombol(k, 'Protozoa', 'Offline').getAttribute('aria-pressed'), 'true');
  assert.equal(await k.getByRole('tab').count(), 0, 'tentor biasa hanya punya Daftar');
  await rapi(k, 'ponsel-daftar');
  const s = await masuk(salah, PONSEL, '/pengajar/war/daftar');
  await s.getByText('1 pendaftar').waitFor();
  await tombol(s, 'Protozoa', 'Online').click();
  await s.getByText('2 pendaftar').waitFor();
  assert.equal(await s.getByText('Kansa').count(), 0, 'nama pendaftar lain bocor');
  await s.goto(dasar + '/pengajar/war/pilih');
  await s.getByText('Kamu tidak punya akses.').waitFor();
  ok('tentor: daftar online/offline per bab, tersimpan, tidak melihat nama lain atau halaman PJ');

  // ------------------------------------------------------- PJ memilih & umumkan
  await m.reload();
  await lipatan(m, 'Protozoa').click();
  const online = m.getByRole('group', { name: 'Online untuk Protozoa' });
  await online.getByRole('button', { name: /Kansa/ }).click();
  await online.locator('button[aria-pressed=true]:not([disabled])', { hasText: 'Kansa' }).waitFor();
  await online.getByRole('button', { name: /Salah/ }).click();
  await online.locator('button[aria-pressed=true]:not([disabled])', { hasText: 'Salah' }).waitFor();
  // tambah orang yang tidak mendaftar, ke bab yang belum ada pendaftarnya
  await lipatan(m, 'Helminthes').click();
  const helm = m.locator('section.war-bab', { hasText: 'Helminthes' });
  await helm.getByLabel('Tambah tentor offline').fill('bima');
  await m.getByRole('option', { name: /Bima Contoh/ }).click();
  await helm.getByRole('group', { name: 'Offline untuk Helminthes' }).getByRole('button', { name: /Bima.*ditambahkan/ }).waitFor();
  await rapi(m, 'manager-pilih');
  await m.getByRole('button', { name: 'Belum dipilih (1)' }).or(m.getByRole('radio', { name: 'Belum dipilih (1)' })).click();
  await lipatan(m, 'Arthropoda').waitFor();
  assert.equal(await lipatan(m, 'Protozoa').count(), 0);
  await m.getByRole('button', { name: 'Umumkan' }).click();
  await m.getByText('Sudah diumumkan').waitFor();
  ok('PJ: pilih beberapa pemenang, tambah yang tidak daftar, saring, umumkan');

  await k.reload();
  await k.getByRole('heading', { name: 'Kamu dapat 1 bab' }).waitFor();
  assert.ok(await tombol(k, 'Protozoa', 'Online').isDisabled());
  await rapi(k, 'ponsel-hasil');
  const b = await masuk(bima, PONSEL, '/pengajar/war');
  await b.getByRole('heading', { name: 'Kamu dapat 1 bab' }).waitFor();
  await rapi(b, 'ponsel-ganda-enam-menu');
  const terpotong = await b.locator('.nav').evaluate((n) => ({ lebih: n.scrollWidth - n.clientWidth, menu: n.querySelectorAll('button, a').length,
    keluar: [...n.querySelectorAll('button, a')].some((x) => { const r = x.getBoundingClientRect(); return r.right > innerWidth || r.left < 0; }) }));
  assert.deepEqual(terpotong, { lebih: 0, menu: 6, keluar: false });
  await b.getByRole('tab', { name: 'Pilih tentor' }).click();
  await rapi(b, 'ponsel-pilih');
  await lipatan(b, 'Protozoa').click();
  await rapi(b, 'ponsel-pilih-bab');
  await b.getByRole('tab', { name: 'Periode & bab' }).click();
  await rapi(b, 'ponsel-periode');
  const t = await masuk(manager, { ...LAPTOP, colorScheme: 'light' }, '/pengajar/war/pilih');
  await lipatan(t, 'Protozoa').click();
  await rapi(t, 'terang-pilih');
  ok('hasil terlihat tentor; 6 menu muat di ponsel; tidak melebar; mode terang');

  assert.deepEqual(galat, []);
  console.log('Semua uji layar lolos.');
} finally {
  await browser.close();
  pb.tutup();
  google.tutup();
}
