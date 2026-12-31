// Uji layar menu Kelas (manager, HRD, tentor). Perlu Chromium dan `npm run build`
// di apps/web, jadi tidak ikut `npm test`:  node test/kelas.layar.mjs [folder-screenshot]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { googleTiruan, pocketbaseSementara, hariIniWib, geser } from './kepegawaian-bantu.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const DIST = join(dirname(fileURLToPath(import.meta.url)), '../../web/dist');
const foto = process.argv[2];
const google = await googleTiruan();
const pb = await pocketbaseSementara(8209, google, [`--publicDir=${DIST}`]);
const { minta, su, dasar } = pb;
const K = '/api/pcv/kpg', hariIni = hariIniWib();
const browser = await chromium.launch();
const galat = [];
const ok = (t) => console.log('  ✓ ' + t);
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const teks = (kunci, jam) => { const [y, m, d] = kunci.split('-').map(Number); return `${d} ${BULAN[m - 1]} ${y} (${jam})`; };

async function masuk(orang, opsi, ke) {
  const c = await browser.newContext({ colorScheme: 'dark', permissions: ['clipboard-read', 'clipboard-write'], ...opsi });
  await c.route(/googleapis|gstatic|cdnjs/, (r) => r.abort());
  await c.route(/wa\.me|chat\.whatsapp|www\.google\.com|zoom\.contoh/, (r) => r.fulfill({ body: 'tiruan' }));
  const rec = await minta('GET', '/api/collections/kpg_staf/records/' + orang.id, { token: su });
  await c.addInitScript(([t, r]) => localStorage.setItem('kpg_staf_auth', JSON.stringify({ token: t, record: r })), [orang.token, rec]);
  const p = await c.newPage();
  p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => galat.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) galat.push(m.text()); });
  await p.goto(dasar + ke);
  return p;
}
const rapi = async (p, n) => {
  const lebar = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(lebar <= 0, `${n}: melebar ${lebar}px`);
  if (foto) { await p.waitForTimeout(350); await p.screenshot({ path: join(foto, n + '.png') }); }
};
const PONSEL = { viewport: { width: 390, height: 844 } }, LAPTOP = { viewport: { width: 1280, height: 900 } };

try {
  const kini = new Date().toISOString();
  google.dunia.sheets.STAF = { 'Database Tentor PCV': [['No', 'Nama', 'Email', 'No HP', 'Aktif', 'Mengajar Sejak'],
    ['1', 'Alya Contoh, S.Ked', 'alya@contoh.id', '081200000001', 'Ya', 'Agustus 2024'], ['2', 'Bima Contoh', 'bima@contoh.id', '', 'Ya', 'Agustus 2024']] };
  google.dunia.sheets.P1 = {
    Anatomi: [['No', 'Topik', 'Jadwal', 'Nama Tentor'], ['1', 'Regio thorax', teks(geser(hariIni, -3), '19.00 - 21.00'), 'Alya'],
      ['2', 'Regio abdomen', teks(hariIni, '23.00 - 23.59'), 'Alya'], ['3', 'Regio pelvis', '', '']],
    Histologi: [['No', 'Topik', 'Jadwal', 'Nama Tentor'], ['1', 'Epitel', teks(geser(hariIni, -9), '19.00 - 21.00'), 'Bima']] };
  google.dunia.sheets.P2 = { Fisiologi: [['No', 'Topik', 'Jadwal', 'Nama Tentor'], ['1', 'Jantung', teks(geser(hariIni, -12), '19.00 - 21.00'), 'Bima']] };
  google.dunia.sheets.P3 = { Biokimia: [['No', 'Topik', 'Jadwal', 'Nama Tentor'], ...[4, 6, 8, 10].map((n, i) => [String(i + 1), 'Topik ' + (i + 1), teks(geser(hariIni, n), '16.00 - 18.00'), 'Bima'])] };
  google.dunia.files = [['P1', '[HANA] Jadwal Privat PCV'], ['P2', '[DITO] Jadwal Privat PCV'], ['P3', '[NADIA] Jadwal SemiPrivat PCV']]
    .map(([id, name]) => ({ id, name, createdTime: kini, modifiedTime: kini }));
  google.dunia.kalender = [{ id: 'reg@group.calendar.google.com', summary: '[FK Contoh] Semester 3' }];
  google.dunia.events['reg@group.calendar.google.com'] = [{ id: 'r1', summary: 'Fisiologi Ginjal', location: 'Zoom', attendees: [{ email: 'bima@contoh.id' }],
    start: { dateTime: `${hariIni}T23:00:00+07:00` }, end: { dateTime: `${hariIni}T23:59:00+07:00` } }];
  await pb.sambungkanGoogle();
  const hrd = await pb.staf('hrd@contoh.id'), manager = await pb.staf('manager@contoh.id');
  await minta('POST', K + '/hrd/akses', { token: su, body: { email: hrd.email, peran: 'HRD' } });
  await minta('POST', K + '/hrd/akses', { token: su, body: { email: manager.email, peran: 'MANAGER' } });
  await minta('POST', K + '/hrd/setelan', { token: su, body: { aktif: true, google: { staffSheetId: 'STAF' },
    periode: [['Periode Uji', 'Semester Uji', geser(hariIni, -60), geser(hariIni, 60)]] } });
  await minta('POST', K + '/hrd/google/staff', { token: su, body: {} });
  await minta('POST', K + '/hrd/google/jadwal', { token: su, body: {} });
  const s1 = await pb.akun('s1@contoh.id'), s2 = await pb.akun('s2@contoh.id');
  for (const [nama, u] of [['Rani Contoh', s1], ['Sasa Contoh', s2]]) {
    await minta('POST', '/api/collections/les_orders/records', { token: su, body: { user: u.id, nama, wa: '081300000002', program: 'privat', status: 'diterima', groupName: 'Rani',
      data: { kampus: 'uji', kampusNama: 'FK Uji', mode: 'offline', tempat: 'Kos', zona: 'jauh',
        items: [{ mapel: 'Histologi', jenis: 'teori', jumlah: 4, bab: [{ judul: 'Jaringan otot', kali: 1 }, { judul: 'Jaringan saraf', kali: 1 }] }] } } });
  }

  // ------------------------------------------------------------------- HRD
  const h = await masuk(hrd, LAPTOP, '/pengajar/kelas/setelan');
  await h.getByLabel('Link Zoom kelas online').fill('https://zoom.contoh/j/1');
  for (const n of ['Online', 'Offline Wisma Permai 1', 'Offline Wisma Permai 2', 'Offline Tempat Pilihan Siswa']) await h.getByLabel(n, { exact: true }).fill('kelas@group.calendar.google.com');
  await h.getByRole('button', { name: 'Simpan' }).click();
  await h.getByText('Tersimpan.').waitFor();
  await rapi(h, 'hrd-setelan');
  ok('HRD mengisi Zoom & kalender');

  // --------------------------------------------------------------- manager
  const m = await masuk(manager, LAPTOP, '/pengajar/kelas');
  await m.getByRole('heading', { name: /Les hari ini/ }).waitFor();
  assert.deepEqual(await m.getByRole('tab').allInnerTexts(), ['Hari ini', 'Semua kelas', 'Kalender', 'Kelompok', 'Cek jarak']);
  assert.equal(await m.locator('.item').count(), 2);
  const [wa] = await Promise.all([m.context().waitForEvent('page'), m.getByRole('link', { name: 'Ingatkan tentor' }).click()]);
  assert.match(decodeURIComponent(wa.url()), /wa\.me\/6281200000001\?text=Halo Kak Alya Contoh, reminder[\s\S]*Regio abdomen/);
  await wa.close();
  await m.getByText('Tentor diingatkan').waitFor();
  await rapi(m, 'manager-hari-ini');
  ok('manager: les hari ini, reminder WA tentor terisi & tercatat');

  await m.getByRole('tab', { name: 'Semua kelas' }).click();
  const panel = (t) => m.locator('.kelas-panel', { hasText: t }).locator('b').innerText();
  assert.deepEqual(await Promise.all(['Masih Ada Sisa', 'Ongoing', 'Hampir Habis', 'Selesai'].map(panel)), ['2', '1', '0', '1']);
  await rapi(m, 'manager-semua');
  ok('manager: empat panel dan progres kelas');

  await m.locator('.kelas-kartu', { has: m.getByRole('heading', { name: 'Rani' }) }).getByRole('button', { name: 'Jadwalkan' }).click();
  const f = m.getByRole('dialog');
  await f.getByRole('combobox', { name: 'Materi' }).click();
  assert.match(await f.getByRole('listbox').innerText(), /Dipilih siswa saat mendaftar[\s\S]*Jaringan otot/);
  await f.getByRole('option', { name: 'Jaringan otot', exact: true }).click();
  await f.getByLabel('Tanggal').fill(geser(hariIni, 2));
  await f.getByRole('radio', { name: 'Offline Wisma Permai 2' }).click();
  assert.equal(await f.getByRole('radiogroup', { name: 'Ruangan' }).getByRole('radio').count(), 2);
  await f.getByRole('radio', { name: 'Offline Tempat Pilihan Siswa' }).click();
  await f.getByRole('combobox', { name: 'Lokasi' }).fill('galaxy');
  await f.getByRole('combobox', { name: 'Lokasi' }).press('ArrowDown'); await f.getByRole('combobox', { name: 'Lokasi' }).press('Enter');
  assert.match(await f.getByLabel('Jarak dari FK UNAIR (km)').inputValue(), /^\d/);
  await f.getByText('< 8 km', { exact: true }).waitFor();
  await f.getByText('Siswa memilih > 8 km saat mendaftar').waitFor();
  await f.getByRole('combobox', { name: 'Tentor' }).fill('aly');
  await f.getByRole('option', { name: /Alya/ }).click();
  await f.getByText('alya@contoh.id').waitFor();
  assert.match(await f.getByLabel('Teks reminder untuk tentor').inputValue(), /Galaxy Mall/);
  await rapi(m, 'manager-form');
  await f.getByRole('button', { name: 'Submit' }).click();
  await m.getByText('Undangan Google Calendar dikirim ke Alya Contoh').waitFor();
  assert.deepEqual(google.dunia.events['kelas@group.calendar.google.com'][0].attendees, [{ email: 'alya@contoh.id' }]);
  ok('manager: jadwalkan sesi lewat dropdown, km otomatis, undangan terkirim');

  await m.getByRole('tab', { name: 'Kalender' }).click();
  const tgl = geser(hariIni, 2);
  if (tgl.slice(0, 7) !== hariIni.slice(0, 7)) await m.getByRole('button', { name: 'Bulan berikutnya' }).click();
  await m.locator(`.kelas-kisi button:not(.luar)`, { hasText: new RegExp(`^${Number(tgl.slice(8))}(1)?$`) }).first().click();
  await m.locator('.item', { hasText: 'Jaringan otot' }).waitFor();
  await rapi(m, 'manager-kalender');
  await m.getByRole('button', { name: 'Ubah', exact: true }).click();
  await m.getByRole('dialog').getByLabel('Mulai (WIB)').fill('20:00');
  await m.getByRole('dialog').getByLabel('Selesai (WIB)').fill('22:00');
  await m.getByRole('dialog').getByRole('button', { name: 'Submit' }).click();
  await m.locator('.item', { hasText: '20.00' }).waitFor();
  assert.equal(google.dunia.events['kelas@group.calendar.google.com'].length, 1);
  ok('manager: ubah jam dari kalender, acaranya tetap satu');

  await m.getByRole('tab', { name: 'Kelompok' }).click();
  const g = m.getByLabel('Link grup WA Hana');
  await g.fill('https://chat.whatsapp.com/AbCdEf123456'); await g.press('Enter');
  await m.getByRole('link', { name: 'Buka grup WA' }).waitFor();
  await rapi(m, 'manager-kelompok');
  await m.getByRole('tab', { name: 'Cek jarak' }).click();
  await m.getByText('Siswa mendaftar > 8 km').waitFor();
  await rapi(m, 'manager-jarak');
  ok('manager: link grup WA tersimpan, cek jarak menandai yang beda');

  // ---------------------------------------------------------------- tentor
  const alya = await pb.staf('alya@contoh.id');
  const t = await masuk(alya, PONSEL, '/pengajar');
  await t.getByText(/Kelasmu (berikutnya|sedang berjalan)/).waitFor();
  assert.match(await t.locator('section[aria-label="Kelas berikutnya"]').innerText(), /Hana[\s\S]*Regio abdomen[\s\S]*Belum ada absen untuk Hana/);
  assert.equal(await t.locator('nav.nav button[aria-label=Kelas]').count(), 0);
  await rapi(t, 'tentor-beranda');
  await t.goto(dasar + '/pengajar/kelas'); await t.getByText('Kamu tidak punya akses.').waitFor();
  ok('tentor: kelas berikutnya di beranda, menu Kelas tertutup');

  // ------------------------------------------------- ponsel & mode terang
  for (const [n, opsi] of [['ponsel', PONSEL], ['terang', { ...LAPTOP, colorScheme: 'light' }], ['ponsel-terang', { ...PONSEL, colorScheme: 'light' }]]) {
    const p = await masuk(manager, opsi, '/pengajar/kelas/hari-ini');
    for (const [tab, nama] of [['Hari ini', 'hari-ini'], ['Semua kelas', 'semua'], ['Kalender', 'kalender'], ['Kelompok', 'kelompok']]) {
      await p.getByRole('tab', { name: tab }).click();
      await p.locator('.glass').first().waitFor();
      await rapi(p, `${n}-${nama}`);
    }
    await p.getByRole('tab', { name: 'Kalender' }).click();
    await p.getByRole('button', { name: 'Tambah sesi' }).click();
    await rapi(p, `${n}-form`);
    await p.context().close();
  }
  ok('ponsel dan mode terang tidak melebar');
  assert.deepEqual(galat, []);
  console.log('\nLulus.');
} catch (e) {
  console.error(e, galat);
  if (foto) for (const c of browser.contexts()) for (const p of c.pages()) await p.screenshot({ path: join(foto, 'gagal.png') }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close(); pb.tutup(); google.tutup();
}
