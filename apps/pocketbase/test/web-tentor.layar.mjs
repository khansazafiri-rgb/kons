// Uji layar portal pengajar: satu pintu masuk, menu per peran, halaman tentor/HRD
// asli di dalam portal, tautan lama, refresh, dan sesi habis. Server sungguhan,
// email & Google tiruan. Perlu Playwright/Chromium dan `npm run build` di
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
const K = '/api/pcv/kpg', hariIni = hariIniWib(), SANDI = 'SandiContoh123';
const browser = await chromium.launch();
const galat = [];

async function orang(opsi) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark', ...opsi });
  await c.route(/googleapis|gstatic|cdnjs/, (r) => r.abort());
  await c.route(/www\.google\.com\/maps/, (r) => r.fulfill({ body: 'peta tiruan' }));
  const p = await c.newPage();
  p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => galat.push(p.url() + ' ' + e.message));
  return p;
}
const PONSEL = { viewport: { width: 390, height: 844 } }, LAPTOP = { viewport: { width: 1280, height: 900 } };
const bingkai = (p) => p.frameLocator('iframe.portal-bingkai');
const menu = async (p) => (await p.locator('nav.nav button').evaluateAll((b) => b.map((x) => x.getAttribute('aria-label'))));
const tab = (p, teks) => p.getByRole('tab', { name: teks });
const tabAktif = (p) => p.locator('[role=tab][aria-selected=true]').innerText();
const keMenu = (p, teks) => p.click(`nav.nav button[aria-label="${teks}"]`);
const alamat = (p) => p.url().replace(dasar, '');
const tunggu = (p, pola) => p.waitForURL((u) => pola.test(u.pathname + u.search));
const jepret = async (p, n) => {
  if (!foto) return;
  await p.waitForTimeout(500);
  await p.screenshot({ path: join(foto, n + '.png') });
};
const tidakMelebar = async (p, n) => {
  for (const f of p.frames()) {
    const lebar = await f.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(lebar <= 0, `${n}: melebar ${lebar}px di ${f.url()}`);
  }
};
/** Halaman asli tidak boleh pernah menampilkan login sendiri. */
const tanpaLogin = async (p) => {
  for (const f of p.frames()) assert.equal(await f.locator('#vLogin:visible').count(), 0, 'muncul login di ' + f.url());
  assert.ok(!alamat(p).startsWith('/pengajar/masuk'), 'diminta masuk lagi');
};
async function kode(email, dari) {
  for (let i = 0; i < 100; i++) {
    const m = surat.slice(dari).find((x) => x.ke.includes(email));
    if (m) return m.isi.match(/\b\d{6}\b/)[0];
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('kode tidak datang');
}
async function pertamaKali(p, email) {
  await p.getByText('Pertama kali masuk / lupa sandi').click();
  await p.fill('#inEmail2', email);
  const n = surat.length;
  await p.click('#fEmail [type=submit]');
  await p.fill('#inKode', await kode(email, n));
  await p.click('#fKode [type=submit]');
  await p.fill('#inBaru', SANDI); await p.fill('#inUlang', SANDI);
  await p.click('#fSandi [type=submit]');
}
async function pakaiSandi(p, email) {
  await p.fill('#inEmail', email); await p.fill('#inSandi', SANDI);
  await p.click('#fMasuk [type=submit]');
}
/** Seperti admin mencabut sesi: semua token akun ini langsung tidak berlaku. */
async function cabutSesi(email) {
  const r = await minta('GET', `/api/collections/kpg_staf/records?filter=${encodeURIComponent(`email="${email}"`)}`, { token: su });
  await minta('PATCH', `/api/collections/kpg_staf/records/${r.items[0].id}`, { token: su, body: { password: SANDI, passwordConfirm: SANDI } });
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
  await minta('POST', K + '/hrd/akses', { token: su, body: { email: 'bima@contoh.id', peran: 'HRD' } }); // peran ganda
  await minta('POST', K + '/hrd/akses', { token: su, body: { email: 'citra@contoh.id', peran: 'CEO' } });
  await minta('POST', '/api/collections/kpg_staf/records', { token: su, body: { // hanya bisa dari PocketBase
    email: 'dewi@contoh.id', peran: 'WEB_DEVELOPER', password: SANDI, passwordConfirm: SANDI } });
  await minta('POST', K + '/hrd/setelan', { token: su, body: { aktif: true, google: { staffSheetId: 'STAF' },
    dashboard: { 'Aturan poin berlaku mulai (yyyy-mm-dd)': '2020-01-01' },
    periode: [['Periode Uji', 'Semester Uji', geser(hariIni, -60), geser(hariIni, 60)]] } });
  await minta('POST', K + '/hrd/google/staff', { token: su, body: {} });
  const jam = (j) => ({ dateTime: `${geser(hariIni, 3)}T${j}:00+07:00` });
  google.dunia.kalender = [{ id: 'reg@group.calendar.google.com', summary: '[FK Contoh] Semester 3' }];
  google.dunia.events['reg@group.calendar.google.com'] = [
    { summary: 'Fisiologi Jantung', start: jam('19:00'), end: jam('21:00'), attendees: [{ email: 'alya@contoh.id' }] },
  ];
  await minta('POST', K + '/hrd/google/jadwal', { token: su, body: {} });

  // ---------------------------------------------------------------- tentor
  const t = await orang(PONSEL);
  await t.goto(dasar + '/pengajar');
  await tunggu(t, /^\/pengajar\/masuk/);
  await jepret(t, 'masuk');
  await pertamaKali(t, 'alya@contoh.id');
  await t.getByRole('heading', { name: /Halo, Alya/ }).waitFor();
  assert.deepEqual(await menu(t), ['Kinerja', 'Absensi', 'Jadwal', 'War']);
  await tidakMelebar(t, 'kinerja'); await jepret(t, 'tentor-kinerja');
  const surel = surat.length;
  ok('tentor: satu halaman masuk, menu Kinerja / Absensi / Jadwal');

  await keMenu(t, 'Absensi');
  await bingkai(t).locator('#vHome:not(.hidden) #stats .glass').first().waitFor();
  await tanpaLogin(t); await tidakMelebar(t, 'absensi'); await jepret(t, 'tentor-absensi');
  await bingkai(t).locator('#vHome .cta-row[data-go="absen"]').click();
  await tunggu(t, /^\/pengajar\/absensi\/isi$/);
  assert.equal(await tabAktif(t), 'Isi absen');
  const f = bingkai(t);
  await f.locator('#segKlaim [data-v="Sesi Mengajar"]').click();
  await f.locator('#fMulai').fill('08:00'); await f.locator('#fSelesai').fill('09:30');
  await f.locator('#cJenis .chip >> text=Reguler Preklinik - Kelompok').click();
  // di tempat siswa: tombol Google Maps membuka rute dari FK Unair; km diisi tentor
  await f.locator('#cLokasi .chip', { hasText: /siswa|client/i }).first().click();
  await f.locator('#fAlamat').fill('Jalan Contoh 1');
  const [peta] = await Promise.all([t.context().waitForEvent('page'), f.locator('#btnMaps').click()]);
  const rute = new URL(peta.url());
  assert.equal(rute.pathname, '/maps/dir/');
  assert.equal(rute.searchParams.get('origin'), 'Fakultas Kedokteran Universitas Airlangga, Surabaya');
  assert.equal(rute.searchParams.get('destination'), 'Jalan Contoh 1, Surabaya');
  await peta.close();
  assert.equal(await f.locator('#fJarak').inputValue(), '');
  await f.locator('#cLokasi .chip >> text=Online').click();
  await f.locator('#cPpt .chip').first().click();
  await f.locator('#fKelas').fill('Kelas <b>Contoh</b>'); await f.locator('#fTopik').fill('Topik Uji'); await f.locator('#fJml').fill('3');
  await f.locator('#fLink').fill('https://contoh.id/rekaman');
  await f.locator('#fFile').setInputFiles({ name: 'bukti.png', mimeType: 'image/png', buffer: Buffer.from(await png().arrayBuffer()) });
  await f.locator('#thumbs .thumb').waitFor();
  await tidakMelebar(t, 'isi absen'); await jepret(t, 'tentor-isi-absen');
  await tab(t, 'Beranda').click(); await tab(t, 'Isi absen').click();
  assert.equal(await f.locator('#fTopik').inputValue(), 'Topik Uji'); // isian tidak hilang saat pindah tab
  await f.locator('#btnKirim').click();
  await f.locator('#vSukses:not(.hidden)').waitFor();
  const link = await f.locator('#sLink').inputValue();
  assert.match(link, /\/tentor\/evaluasi\.html\?s=[a-z0-9]+$/);
  ok('tentor: isi absen + foto bukti di dalam portal, dapat link evaluasi');

  await tab(t, 'Riwayat').click();
  await f.locator('#riwayatBox [data-edit]').click();
  await tunggu(t, /^\/pengajar\/absensi\/isi$/);
  assert.match(await f.locator('#thumbs .thumb-old a').getAttribute('href'), /^blob:/);
  await f.locator('#fTopik').fill('Topik Diedit');
  await f.locator('#btnKirim').click();
  await f.locator('#vSukses:not(.hidden)').waitFor();
  await tab(t, 'Riwayat').click();
  await f.locator('#riwayatBox >> text=Topik Diedit').waitFor();
  await t.reload();
  await tunggu(t, /^\/pengajar\/absensi\/riwayat$/);
  await bingkai(t).locator('#vRiwayat:not(.hidden) >> text=Topik Diedit').waitFor();
  await t.goBack(); await t.goForward();
  await tanpaLogin(t);
  ok('tentor: edit absen; refresh tetap di Riwayat tanpa masuk lagi');

  await keMenu(t, 'Jadwal');
  await t.getByRole('heading', { name: /Jadwal saya/ }).waitFor();
  await t.locator('#isi .item >> text=19.00–21.00').waitFor();
  assert.equal(await t.locator('[role=tab]').count(), 0);
  await tidakMelebar(t, 'jadwal saya');
  await jepret(t, 'tentor-jadwal');
  for (const ke of ['/hrd', '/pengajar/hrd/setelan', '/dashboard-tentor', '/tentor/hrd.html']) {
    await t.goto(dasar + ke);
    await t.getByText('Kamu tidak punya akses.').waitFor();
    assert.equal(await t.locator('iframe').count(), 0);
  }
  await jepret(t, 'tentor-ditolak');
  await t.getByRole('link', { name: 'Kembali ke beranda' }).click();
  await t.getByRole('heading', { name: /Halo, Alya/ }).waitFor();
  assert.equal(surat.length, surel, 'ada kode yang diminta lagi');
  ok('tentor: tidak punya akses HRD/jadwal tim, dengan pesan yang jelas');

  // ---------------------------------------------------------------- siswa
  const s = await orang(PONSEL);
  await s.goto(link.replace('/tentor/evaluasi.html', '/evaluasi'));
  await s.waitForURL('**/tentor/evaluasi.html?s=*');
  await s.waitForSelector('#sesiTentor >> text=Alya Contoh');
  await s.goto(link);
  await s.waitForSelector('#sesiTentor >> text=Alya Contoh');
  await s.fill('#namaSiswa', 'Siswa Uji');
  await s.evaluate(() => BOOT.pertanyaan.filter((x) => x.wajib).forEach((x) => { jawaban[x.no] = x.tipe === 'PILIHAN' ? x.pilihan[0] : x.tipe === 'BINTANG' || x.tipe === 'SKALA' ? 5 : 'Bagus'; }));
  await s.click('#btnKirim');
  await s.waitForSelector('#vThanks:not(.hidden)');
  ok('siswa: isi evaluasi lewat link/QR tanpa login');

  // ------------------------------------------------------------------ HRD
  const h = await orang(LAPTOP);
  await h.goto(dasar + '/hrd'); // tautan lama
  await tunggu(h, /^\/pengajar\/masuk\?ke=%2Fpengajar%2Fhrd$/);
  await pertamaKali(h, 'hrd@contoh.id');
  await tunggu(h, /^\/pengajar\/hrd\/persetujuan$/);
  assert.deepEqual(await menu(h), ['Jadwal', 'War', 'Kelas', 'HRD']);
  const surelHrd = surat.length;
  const g = bingkai(h);
  await g.locator('.row-a[data-id] .body').first().click();
  await g.locator('#bk img').waitFor();
  assert.ok((await g.locator('#detailBox').innerText()).includes('Kelas <b>Contoh</b>'));
  await jepret(h, 'hrd-persetujuan');
  await g.locator('#detailBox [data-act="Disetujui"]').click();
  await g.locator('#toast.show >> text=Disetujui').waitFor();
  await tab(h, 'Rekap gaji').click();
  await g.locator('#rList details >> text=Alya Contoh').waitFor();
  await jepret(h, 'hrd-rekap');
  await tab(h, 'Evaluasi').click();
  await g.locator('#eList > div').first().waitFor();
  await tanpaLogin(h);
  for (const [nama, judul] of [['Pelanggaran', 'Catatan Pelanggaran'], ['Penghargaan', 'Awards & Medali'], ['Akses', 'Tentor & Akses'], ['Setelan', 'Setelan HRD']]) {
    await tab(h, nama).click();
    await h.getByRole('heading', { name: judul }).waitFor();
    await h.locator('#isi .glass').first().waitFor();
    await tidakMelebar(h, nama); await jepret(h, 'hrd-' + nama.toLowerCase());
  }
  // kembali ke portal, lalu buka lagi: tidak ada login apa pun
  await h.click('a[aria-label="Beranda portal"]');
  await tunggu(h, /^\/pengajar\/hrd\/persetujuan$/);
  await keMenu(h, 'Jadwal'); await keMenu(h, 'HRD');
  await tab(h, 'Rekap gaji').click();
  await g.locator('#rList details >> text=Alya Contoh').waitFor();
  await h.reload();
  await tunggu(h, /^\/pengajar\/hrd\/rekap$/);
  await bingkai(h).locator('#vRekap:not(.hidden) #rList details').first().waitFor();
  await tanpaLogin(h);
  assert.equal(surat.length, surelHrd, 'ada kode yang diminta lagi');
  ok('HRD: ACC, rekap, evaluasi, setelan dalam satu menu; kembali & refresh tanpa login');

  // tentor melihat hasil ACC di kinerjanya, di sesi yang masih sama
  await keMenu(t, 'Kinerja');
  await t.getByRole('heading', { name: /Halo, Alya/ }).waitFor();
  await t.reload();
  await t.getByText('1 sesi').first().waitFor();
  await t.setViewportSize({ width: 390, height: 1900 }); await tidakMelebar(t, 'kinerja terisi'); await jepret(t, 'tentor-kinerja-terisi');
  await t.setViewportSize(PONSEL.viewport);
  const id = (await minta('GET', K + '/hrd/absen?status=Semua', { token: su })).daftar[0].id;
  for (const lama of [`/hrd?absen=${id}`, `/tentor/hrd.html?absen=${id}`]) {
    await h.goto(dasar + lama);
    await tunggu(h, new RegExp(`^/pengajar/hrd/persetujuan\\?absen=${id}$`));
    await bingkai(h).locator(`.row-a[data-id="${id}"]`).waitFor();
  }
  for (const [lama, baru] of [['/dashboard-tentor', 'jadwal/tentor'], ['/tentor/dashboard.html', 'jadwal/tentor'], ['/pengajar/hrd', 'hrd/persetujuan']]) {
    await h.goto(dasar + lama);
    await tunggu(h, new RegExp(`^/pengajar/${baru}$`));
  }
  for (const lama of ['/pengajar/absensi', '/absensi', '/tentor/absensi.html', '/pengajar']) {
    await h.goto(dasar + lama);
    if (lama === '/pengajar') await tunggu(h, /^\/pengajar\/hrd\/persetujuan$/);
    else await h.getByText('Kamu tidak punya akses.').waitFor();
  }
  await tanpaLogin(h);
  ok('tautan lama membuka halaman yang sesuai di portal; HRD murni tidak punya absensi');

  await keMenu(h, 'Jadwal');
  const d = bingkai(h);
  await d.locator('#daftar [data-n="Bima Contoh"]').click();
  await d.locator('#kN').fill('5');
  await d.locator('#btnKap').click();
  await d.locator('#toast.show >> text=Kapasitas tersimpan').waitFor();
  await jepret(h, 'hrd-jadwal');
  await tab(h, 'Reschedule').click();
  await d.locator('#rTentor').selectOption('Bima Contoh');
  await d.locator('#rJob').selectOption('manual');
  await d.locator('#rKelas').fill('Kelas RS'); await d.locator('#rTgl').fill(geser(hariIni, 2)); await d.locator('#rJam').fill('10:00');
  await d.locator('#rJam').dispatchEvent('change');
  await d.locator('#rAlasan .chip').last().evaluate((b) => b.click());
  await d.locator('#rHasil >> text=menunggu HRD').waitFor();
  await d.locator('#btnRs').click();
  await d.locator('#listRs .rs >> text=Kelas RS').waitFor();
  await d.locator('#listRs [data-ok="1"]').click();
  await d.locator('#toast.show >> text=/Total [1-9]/').waitFor();
  await tab(h, 'Cek nama').click();
  await tab(h, 'Sinkron').click();
  await d.locator('#btnSinkron').waitFor();
  assert.equal(await d.locator('#akBox #btnKeluar:visible').count(), 0);
  await d.locator('#akBox a[href="/pengajar/hrd/akses"]').click();
  await tunggu(h, /^\/pengajar\/hrd\/akses$/);
  await h.getByRole('heading', { name: 'Tentor & Akses' }).waitFor();
  assert.equal(await h.locator('iframe').count(), 0);
  ok('jadwal tim: kapasitas, reschedule, putusan poin, tautan akses pindah di portal');

  // ------------------------------------------------------------ peran ganda
  const b = await orang(PONSEL);
  await b.goto(dasar + '/pengajar');
  await pertamaKali(b, 'bima@contoh.id');
  await b.getByRole('heading', { name: /Halo, Bima/ }).waitFor();
  assert.deepEqual(await menu(b), ['Kinerja', 'Absensi', 'Jadwal', 'War', 'Kelas', 'HRD']);
  const surelGanda = surat.length;
  await keMenu(b, 'Absensi'); await bingkai(b).locator('#vHome:not(.hidden)').waitFor();
  await keMenu(b, 'HRD'); await bingkai(b).locator('#vAbsen:not(.hidden) #listBox').waitFor();
  await tidakMelebar(b, 'hrd ponsel'); await jepret(b, 'ganda-hrd');
  await keMenu(b, 'Jadwal'); await b.getByRole('heading', { name: /Jadwal saya/ }).waitFor();
  await tab(b, 'Semua tentor').click(); await bingkai(b).locator('#daftar .row').first().waitFor();
  await jepret(b, 'ganda-jadwal');
  await keMenu(b, 'Kinerja'); await b.getByRole('heading', { name: /Halo, Bima/ }).waitFor();
  await tanpaLogin(b);
  assert.equal(surat.length, surelGanda);
  await b.click('.theme-btn');
  await keMenu(b, 'Absensi'); await bingkai(b).locator('#vHome:not(.hidden)').waitFor();
  assert.equal(await bingkai(b).locator('html').getAttribute('data-theme'), 'light');
  await jepret(b, 'ganda-absensi-terang');
  ok('peran ganda: menu tentor + HRD dalam satu sesi, tema ikut');

  // ------------------------------------------------------------ Manager & CEO
  // HRD hanya melihat peran
  await h.goto(dasar + '/pengajar/hrd/akses');
  await h.getByText('Hanya CEO yang bisa mengubah peran.').waitFor();
  await h.locator('li', { hasText: 'citra@contoh.id' }).waitFor();
  assert.equal(await h.getByRole('button', { name: /Simpan peran|Cabut/ }).count(), 0);
  await jepret(h, 'hrd-peran-lihat');
  // CEO mengubah, kecuali Web Developer dan dirinya sendiri
  const ce = await orang(LAPTOP);
  await ce.goto(dasar + '/pengajar/hrd/akses');
  await pertamaKali(ce, 'citra@contoh.id');
  await ce.getByLabel('Email').fill('mira@contoh.id');
  assert.deepEqual(await ce.getByLabel('Peran').locator('option').allInnerTexts(), ['CEO', 'HRD', 'Manager']);
  await ce.getByLabel('Peran').selectOption({ label: 'Manager' });
  await ce.getByRole('button', { name: 'Simpan peran' }).click();
  const baris = (email) => ce.locator('li', { hasText: email });
  await baris('mira@contoh.id').getByText('Manager').waitFor();
  await baris('hrd@contoh.id').getByRole('button', { name: 'Cabut' }).waitFor();
  await baris('dewi@contoh.id').getByText('Web Developer').waitFor();
  for (const email of ['dewi@contoh.id', 'citra@contoh.id']) assert.equal(await baris(email).getByRole('button').count(), 0);
  await jepret(ce, 'ceo-peran');
  ok('peran hanya diubah CEO; Web Developer tidak bisa diberikan atau dicabut dari portal');
  const mg = await orang(LAPTOP);
  await mg.goto(dasar + '/pengajar');
  await pertamaKali(mg, 'mira@contoh.id');
  await tunggu(mg, /^\/pengajar\/hrd\/persetujuan$/);
  assert.deepEqual(await menu(mg), ['Jadwal', 'War', 'Kelas', 'HRD']);
  assert.deepEqual(await mg.getByRole('tab').allInnerTexts(), ['Persetujuan', 'Rekap gaji']);
  const m = bingkai(mg);
  await m.locator('#tabStatus > *', { hasText: 'Semua' }).click();
  await m.locator(`.row-a[data-id="${id}"] .body`).click();
  await m.locator('#detailBox [data-act="Disetujui"]').waitFor();
  assert.equal(await m.locator('#btnHapus:visible').count(), 0);
  await jepret(mg, 'manager-persetujuan');
  await tab(mg, 'Rekap gaji').click();
  await m.locator('#rList details >> text=Alya Contoh').waitFor();
  assert.equal(await m.locator('#btnTulisRekap:visible').count(), 0);
  for (const ke of ['/pengajar/hrd/setelan', '/pengajar/hrd/akses', '/pengajar/absensi']) {
    await mg.goto(dasar + ke);
    await mg.getByText('Kamu tidak punya akses.').waitFor();
  }
  await keMenu(mg, 'Jadwal'); await bingkai(mg).locator('#daftar .row').first().waitFor();
  await mg.goto(dasar + '/pengajar/akun');
  await mg.getByText('mira@contoh.id · Manager').waitFor();
  ok('Manager: jadwal tim, ACC & rekap saja; tanpa hapus, akses, atau setelan');

  await minta('POST', K + '/hrd/akses', { token: su, body: { email: 'mira@contoh.id', peran: 'CEO' } });
  await mg.goto(dasar + '/pengajar/hrd');
  await tab(mg, 'Setelan').waitFor();
  assert.equal(await mg.getByRole('tab').count(), 7);
  await mg.goto(dasar + '/pengajar/jadwal/sinkron');
  await bingkai(mg).locator('#akBox dd', { hasText: /^CEO$/ }).waitFor();
  ok('peran diganti jadi CEO: semua tab HRD terbuka, tampil sebagai CEO');

  // ------------------------------------------------------------- sesi habis
  // 1) token lewat masa berlaku
  await h.goto(dasar + '/pengajar/hrd/rekap');
  await bingkai(h).locator('#vRekap:not(.hidden)').waitFor();
  await h.evaluate(() => {
    const isi = btoa(JSON.stringify({ exp: 1, type: 'auth' })).replace(/=+$/, '');
    localStorage.setItem('kpg_staf_auth', JSON.stringify({ token: `x.${isi}.y`, record: {} }));
  });
  await h.reload();
  await tunggu(h, /^\/pengajar\/masuk\?ke=%2Fpengajar%2Fhrd%2Frekap$/);
  await pakaiSandi(h, 'hrd@contoh.id');
  await tunggu(h, /^\/pengajar\/hrd\/rekap$/);
  await bingkai(h).locator('#vRekap:not(.hidden)').waitFor();
  // 2) dicabut saat memakai halaman asli (di dalam bingkai)
  await cabutSesi('hrd@contoh.id');
  await tab(h, 'Evaluasi').click();
  await tunggu(h, /^\/pengajar\/masuk\?ke=%2Fpengajar%2Fhrd%2F/);
  await h.getByText('Sesimu sudah habis').waitFor();
  assert.equal(await h.locator('iframe').count(), 0);
  await jepret(h, 'sesi-habis');
  const balik = new URL(h.url()).searchParams.get('ke');
  await pakaiSandi(h, 'hrd@contoh.id');
  await tunggu(h, new RegExp(`^${balik}$`));
  // 3) dicabut saat memakai halaman portal
  await tab(h, 'Pelanggaran').click();
  await h.getByRole('heading', { name: 'Catatan Pelanggaran' }).waitFor();
  await cabutSesi('hrd@contoh.id');
  await tab(h, 'Akses').click();
  await tunggu(h, /^\/pengajar\/masuk\?ke=%2Fpengajar%2Fhrd%2Fakses$/);
  await pakaiSandi(h, 'hrd@contoh.id');
  await tunggu(h, /^\/pengajar\/hrd\/akses$/);
  ok('sesi habis: ke satu halaman masuk, lalu kembali ke halaman tujuan');

  await h.goto(dasar + '/pengajar/masuk');
  await tunggu(h, /^\/pengajar\/hrd\/persetujuan$/);
  const h2 = await h.context().newPage();
  await h2.goto(dasar + '/pengajar/akun');
  await h2.getByRole('button', { name: 'Keluar dari portal' }).click();
  await tunggu(h2, /^\/pengajar\/masuk$/);
  await tunggu(h, /^\/pengajar\/masuk/);
  await h.goto(dasar + '/tentor/hrd.html');
  await tunggu(h, /^\/pengajar\/masuk\?ke=%2Fpengajar%2Fhrd$/);
  ok('sudah masuk tidak diminta lagi; keluar berlaku di semua tab');

  assert.deepEqual(galat, []);
  console.log('\nSemua uji layar lolos.');
} catch (e) {
  console.error(galat.join('\n'), pb.log().slice(-1500));
  for (const c of browser.contexts()) for (const p of c.pages()) console.error(p.url(), (await p.innerText('body').catch(() => '')).slice(0, 300));
  throw e;
} finally {
  await browser.close();
  pb.tutup();
  google.tutup();
}
