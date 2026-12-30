// Uji alur catatan Web Olimp dari checkout sampai unduh, terhadap PocketBase
// sungguhan (folder data sementara) dan Telegram/Google tiruan.
//   node test/olimp-catatan.test.mjs
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument, degrees } from 'pdf-lib';
import { hitungHarga } from '../../web/src/lib/hargaCatatan.js';

const akar = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = mkdtempSync(path.join(os.tmpdir(), 'uji-catatan-'));
const PORT = 18090 + Math.floor(Math.random() * 900);
const URL_PB = `http://127.0.0.1:${PORT}`;

const masuk = []; // permintaan ke Telegram/Google tiruan
let driveMati = false;
const tiruan = http.createServer((q, r) => {
  const b = [];
  q.on('data', (c) => b.push(c));
  q.on('end', () => {
    masuk.push({ url: q.url, isi: Buffer.concat(b) });
    r.setHeader('content-type', 'application/json');
    if (q.url.startsWith('/token')) return r.end('{"access_token":"t","expires_in":3600}');
    if (q.url.startsWith('/bot')) return r.end('{"ok":true,"result":{"message_id":1}}');
    if (driveMati) { r.statusCode = 500; return r.end('{}'); }
    if (q.url.startsWith('/upload')) return r.end('{"id":"F1","webViewLink":"https://drive.google.com/file/d/F1/view"}');
    if (q.url.includes('files?') && q.method === 'GET') return r.end('{"files":[]}');
    return r.end('{"id":"D1","name":"Bukti","capabilities":{"canAddChildren":true}}');
  });
});
await new Promise((ok) => { tiruan.listen(0, '127.0.0.1', ok); });
const T = `http://127.0.0.1:${tiruan.address().port}`;

const opsi = [`--dir=${data}`, `--migrationsDir=${akar}/pb_migrations`, `--hooksDir=${akar}/pb_hooks`, '--hooksWatch=false'];
const env = { ...process.env, PCV_UJI_GOOGLE_TOKEN: `${T}/token`, PCV_UJI_GOOGLE_API: T, PCV_UJI_TELEGRAM: T };
execFileSync(`${akar}/pocketbase`, ['superuser', 'upsert', 'uji@uji.test', 'rahasia12345', ...opsi], { env, stdio: 'pipe' });
const pb = spawn(`${akar}/pocketbase`, ['serve', `--http=127.0.0.1:${PORT}`, ...opsi], { env });
let log = '';
pb.stdout.on('data', (d) => { log += d; });
pb.stderr.on('data', (d) => { log += d; });

const minta = async (cara, jalur, { token, body, status = 200 } = {}) => {
  const form = body instanceof FormData;
  const r = await fetch(URL_PB + jalur, {
    method: cara,
    headers: { ...(token ? { Authorization: token } : {}), ...(body && !form ? { 'Content-Type': 'application/json' } : {}) },
    body: form ? body : body && JSON.stringify(body),
  });
  const pdf = (r.headers.get('content-type') || '').includes('pdf');
  const isi = pdf ? Buffer.from(await r.arrayBuffer()) : await r.json().catch(() => null);
  assert.equal(r.status, status, `${cara} ${jalur}: ${r.status} ${JSON.stringify(isi)}`);
  return isi;
};

const contohPdf = async () => {
  const d = await PDFDocument.create();
  d.addPage([595, 842]).drawText('Isi catatan', { x: 60, y: 700 });
  d.addPage([842, 595]);
  d.addPage([595, 842]).setRotation(degrees(90));
  return new Blob([await d.save()], { type: 'application/pdf' });
};
// JPEG kecil dengan byte >= 0x80, untuk memastikan unggahan Drive utuh.
const gambar = Buffer.concat([Buffer.from('ffd8ffe000104a46494600010100000100010000', 'hex'), Buffer.from([...Array(256).keys()]), Buffer.from('ffd9', 'hex')]);

try {
  for (let i = 0; ; i += 1) {
    try { await fetch(`${URL_PB}/api/health`); break; } catch (e) { if (i > 60) throw new Error(`PocketBase tidak menyala: ${log}`); }
    await new Promise((ok) => { setTimeout(ok, 250); });
  }

  // --- harga: layar dan server harus sama ---
  const harga = [{ min: 1, total: 25000 }, { min: 3, total: 60000 }, { min: 5, total: 90000 }, { min: 10, total: 150000 }];
  const total = (h, n) => hitungHarga(h, n)?.total ?? null;
  assert.deepEqual([1, 2, 3, 4, 5, 7, 8, 9, 10, 13].map((n) => total(harga, n)), [25000, 50000, 60000, 85000, 90000, 140000, 150000, 175000, 150000, 210000]);
  assert.deepEqual(hitungHarga(harga, 8).paket, [5, 3]);
  assert.equal(total([{ min: 1, total: 40000 }, { min: 3, total: 100000 }], 4), 140000);
  // Termurah, bukan paket terbesar dulu: 6 = 3 + 3, bukan 5 + 1.
  assert.deepEqual(hitungHarga([{ min: 1, total: 40 }, { min: 3, total: 60 }, { min: 5, total: 110 }], 6), { total: 120, paket: [3, 3] });
  // Paket besar yang malah lebih mahal tidak dipakai.
  assert.deepEqual(hitungHarga([{ min: 1, total: 10 }, { min: 3, total: 100 }], 3).paket, [1, 1, 1]);
  assert.equal(hitungHarga([{ min: 3, total: 100000 }], 4), null);
  assert.equal(hitungHarga(harga, 0), null);

  // --- siapkan admin, catatan, setelan ---
  const root = (await minta('POST', '/api/collections/_superusers/auth-with-password', { body: { identity: 'uji@uji.test', password: 'rahasia12345' } })).token;
  await minta('POST', '/api/collections/users/records', { token: root, body: { email: 'sa@uji.test', userId: 'sauji', password: 'rahasia12345', passwordConfirm: 'rahasia12345', name: 'Super', role: 'super_admin', verified: true } });
  const admin = (await minta('POST', '/api/collections/users/impersonate/' + (await minta('GET', '/api/collections/users/records?filter=(role=%27super_admin%27%26%26userId=%27sauji%27)', { token: root })).items[0].id, { token: root, body: {} })).token;
  const bidang = (await minta('POST', '/api/collections/olimp_subjects/records', { token: root, body: { name: 'Uji Kardio', code: 'UJI', order: 1 } })).id;
  const lomba = {};
  for (const [slug, h] of [['aorta', harga], ['next', [{ min: 1, total: 40000 }]]]) {
    lomba[slug] = (await minta('POST', '/api/collections/olimp_note_lomba/records', { token: admin, body: { nama: `Lomba ${slug}`, slug, status: 'DRAF', harga: h } })).id;
  }
  const buatKelompok = async (l, judul, isi) => {
    const id = (await minta('POST', '/api/collections/olimp_notes/records', { token: admin, body: { lomba: l, title: judul, status: 'PUBLISHED' } })).id;
    const pdf = [];
    for (const nama of isi) {
      const f = new FormData();
      f.append('lomba', l); f.append('judul', nama); f.append('pageCount', '3'); f.append('pdf', await contohPdf(), 'c.pdf');
      const rec = await minta('POST', '/api/collections/olimp_note_files/records', { token: admin, body: f }); // belum dikelompokkan
      await minta('GET', `/api/olimp/catatan-unduh/${rec.id}?uji=1`, { token: admin });
      await minta('PATCH', `/api/collections/olimp_note_files/records/${rec.id}`, { token: admin, body: { note: id } });
      pdf.push(rec.id);
    }
    return { id, pdf };
  };
  const catatan = []; const berkas = [];
  for (let i = 1; i <= 4; i += 1) {
    const k = await buatKelompok(lomba.aorta, `Catatan ${i}`, i === 1 ? ['Materi', 'Soal', 'Pembahasan'] : [`Materi ${i}`]);
    catatan.push(k.id); berkas.push(k.pdf);
  }
  await buatKelompok(lomba.aorta, 'Kelompok kosong', []);
  const kelompokLain = await buatKelompok(lomba.next, 'Catatan lain', ['Lain']);
  const catatanLain = kelompokLain.id;
  await minta('DELETE', `/api/collections/olimp_note_lomba/records/${lomba.next}`, { token: admin, status: 400 }); // masih berisi

  const rental = (await minta('GET', '/api/collections/rental_settings/records', { token: root })).items[0];
  await minta('PATCH', `/api/collections/rental_settings/records/${rental.id}`, { token: root, body: { googleEnabled: true, googleClientId: 'a', googleClientSecret: 'b', googleRefreshToken: 'c' } });
  const setelan = (await minta('GET', '/api/collections/olimp_note_settings/records', { token: admin })).items[0];

  const pesan = (isi, opt = {}, bukti = true) => {
    const f = new FormData();
    f.append('data', JSON.stringify({ lomba: 'aorta', nama: 'Budi & Anak', kampus: 'FK Unair', wa: '081234567890', bidang: 'Kardio', email: 'Budi@Gmail.com', password: 'rahasia123', ...isi }));
    if (bukti) f.append('bukti', new Blob([gambar], { type: 'image/jpeg' }), 'tf.jpg');
    return minta('POST', '/api/olimp/catatan-pesan', { ...opt, body: f });
  };
  await pesan({ catatan }, { status: 400 }); // masih ditutup
  await minta('PATCH', `/api/collections/olimp_note_settings/records/${setelan.id}`, { token: admin, body: { bank: 'BCA', nomorRekening: '123', atasNama: 'PCV', telegramBotToken: 'BOT', telegramChatIds: '-100', driveFolderId: 'INDUK' } });
  assert.deepEqual((await minta('GET', '/api/olimp/catatan-lomba')).lomba, []); // draf tidak tampil
  await minta('GET', '/api/olimp/catatan-katalog?lomba=aorta', { status: 404 });
  await pesan({ catatan }, { status: 400 });
  for (const id of Object.values(lomba)) await minta('PATCH', `/api/collections/olimp_note_lomba/records/${id}`, { token: admin, body: { status: 'BUKA' } });
  const daftar = (await minta('GET', '/api/olimp/catatan-lomba')).lomba;
  assert.deepEqual(daftar.map((l) => [l.slug, l.jumlah, l.mulai, l.buka]).sort(), [['aorta', 4, 25000, true], ['next', 1, 40000, true]]);
  const publik = await minta('GET', '/api/olimp/catatan-katalog?lomba=aorta');
  assert.equal(publik.catatan.length, 4, 'catatan lomba lain ikut tampil');
  assert.equal(publik.buka, true);
  assert.ok(!JSON.stringify(publik).includes('BOT'), 'token bot bocor ke etalase');
  const uji = await minta('POST', '/api/olimp/catatan-sambungan', { token: admin });
  assert.match(uji.telegram, /terkirim/); assert.match(uji.drive, /siap/);
  // Seperti server yang sudah tersetel sebelum ada tombol: webhook harus terpasang sendiri.
  await minta('PATCH', `/api/collections/olimp_note_settings/records/${setelan.id}`, { token: root, body: { telegramWebhookUntuk: '' } });
  masuk.length = 0;

  // --- checkout ---
  await pesan({ catatan: catatan.slice(0, 2) }, { status: 400 }, false);
  await pesan({ catatan: ['tidakada0000000'] }, { status: 400 });
  await pesan({ catatan: [] }, { status: 400 });
  await pesan({ catatan: [catatan[0], catatanLain] }, { status: 400 }); // campur dua lomba
  const o1 = await pesan({ catatan: [...catatan, catatan[0]], total: 1 });
  assert.equal(o1.total, 85000);
  assert.equal(o1.nomor, 'CTT-0001');
  const wa = new URL(o1.wa).searchParams.get('text');
  assert.ok(wa.includes('CTT-0001') && wa.includes('order ke-1') && wa.includes('Lomba aorta') && wa.includes('Rp85.000') && wa.includes(`/catatan/pesanan/${o1.id}`), wa);
  await pesan({ catatan: [catatan[0]] }, { status: 400 }); // email sudah punya akun

  const login = (e) => minta('POST', '/api/collections/olimp_users/auth-with-password', { body: { identity: e, password: 'rahasia123' } });
  const budi = await login('budi@gmail.com');
  assert.equal(budi.record.status, 'catatan');
  await pesan({ catatan: [catatan[0]] }, { token: budi.token, status: 400 }); // masih menunggu

  // --- sebelum diterima: tertutup ---
  await minta('GET', `/api/olimp/catatan-unduh/${berkas[0][0]}`, { token: budi.token, status: 403 });
  await minta('GET', `/api/olimp/catatan-unduh/${berkas[0][0]}`, { status: 401 });
  await minta('POST', `/api/olimp/catatan-pesanan/${o1.id}/proses`, { token: budi.token, body: { aksi: 'terima' }, status: 403 });
  for (const c of ['olimp_note_orders', 'olimp_note_settings', 'olimp_note_lomba', 'olimp_notes', 'olimp_note_files']) {
    const l = await minta('GET', `/api/collections/${c}/records`, { token: budi.token, status: 403 }).catch(async () => minta('GET', `/api/collections/${c}/records`, { token: budi.token }));
    assert.ok(!l.items?.length, `${c} terbaca pembeli`);
  }
  await minta('POST', '/api/collections/olimp_note_access/records', { token: budi.token, body: { user: budi.record.id, note: catatan[0] }, status: 403 }).catch(() => minta('POST', '/api/collections/olimp_note_access/records', { token: budi.token, body: { user: budi.record.id, note: catatan[0] }, status: 400 }));

  // --- Telegram & Drive lewat cron ---
  const cron = () => fetch(`${URL_PB}/api/crons/olimpCatatanKirim`, { method: 'POST', headers: { Authorization: root } });
  const tungguSampai = async (cek) => { for (let i = 0; i < 40; i += 1) { if (await cek()) return; await new Promise((ok) => { setTimeout(ok, 250); }); } throw new Error(`tidak terjadi. ${log}`); };
  const baris = () => minta('GET', `/api/collections/olimp_note_orders/records/${o1.id}`, { token: admin });
  driveMati = true;
  await cron();
  await tungguSampai(async () => (await baris()).galatSambungan.includes('Drive'));
  assert.equal(masuk.filter((m) => m.url.startsWith('/bot')).length, 0, 'Telegram seharusnya menunggu link Drive');
  driveMati = false;
  await cron();
  await tungguSampai(async () => (await baris()).telegramTerkirim);
  await cron();
  await new Promise((ok) => { setTimeout(ok, 500); });
  const hook = JSON.parse(masuk.filter((m) => m.url === '/botBOT/setWebhook').pop().isi);
  assert.match(hook.url, /\/api\/olimp\/catatan-telegram$/);
  const tg = masuk.filter((m) => m.url.startsWith('/botBOT/sendMessage'));
  assert.equal(tg.length, 1, 'notifikasi dobel');
  const isiTg = JSON.parse(tg[0].isi);
  assert.equal(isiTg.chat_id, '-100');
  assert.deepEqual(isiTg.reply_markup.inline_keyboard[0].map((t) => t.callback_data), [`ctt:terima:${o1.id}`, `ctt:tolak:${o1.id}`]);
  for (const t of ['Budi &amp; Anak', 'FK Unair', '081234567890', 'budi@gmail.com', 'Lomba aorta', 'CTT-0001', '(paket 3 + 1)', 'drive.google.com/file/d/F1']) assert.ok(isiTg.text.includes(t), t);
  assert.ok(masuk.find((m) => m.url.startsWith('/upload') && m.isi.includes(gambar)), 'bukti rusak saat diunggah ke Drive');

  // --- terima, lalu unduh ---
  await minta('POST', `/api/olimp/catatan-pesanan/${o1.id}/proses`, { token: admin, body: { aksi: 'terima' } });
  const suntingan = () => JSON.parse(masuk.filter((m) => m.url === '/botBOT/editMessageText').pop().isi);
  assert.deepEqual(suntingan().reply_markup.inline_keyboard, [], 'tombol masih ada setelah diterima di dashboard');
  assert.match(suntingan().text, /DITERIMA.*oleh Super/);
  await minta('POST', `/api/olimp/catatan-pesanan/${o1.id}/proses`, { token: admin, body: { aksi: 'terima' }, status: 400 });
  await minta('PATCH', `/api/collections/olimp_users/records/${budi.record.id}`, { token: budi.token, body: { name: 'Nama Palsu' } });
  const pdf = await minta('GET', `/api/olimp/catatan-unduh/${berkas[0][0]}`, { token: budi.token });
  const hasil = await PDFDocument.load(pdf);
  const jawaban = await PDFDocument.load(await minta('GET', `/api/olimp/catatan-unduh/${berkas[0][1]}`, { token: budi.token }));
  assert.match(jawaban.getSubject(), /Budi & Anak/);
  assert.deepEqual((await minta('GET', '/api/olimp/catatan-pesanan', { token: budi.token })).orders[0].items.map((x) => x.files.length), [3, 1, 1, 1]);
  assert.equal(hasil.getPageCount(), 3);
  assert.equal(hasil.getSubject(), 'Budi & Anak - budi@gmail.com - CTT-0001');
  if (process.env.SIMPAN_PDF) (await import('node:fs')).writeFileSync(process.env.SIMPAN_PDF, pdf);

  // --- pembeli kedua: nomor urut naik, tidak bisa membuka punya orang, ditolak ---
  const o2 = await pesan({ catatan: catatan.slice(0, 2), email: 'ani@gmail.com', nama: 'Ani 😀 李' });
  assert.equal(o2.nomor, 'CTT-0002'); assert.equal(o2.total, 50000);
  const ani = await login('ani@gmail.com');
  await minta('GET', `/api/olimp/catatan-unduh/${berkas[0][0]}`, { token: ani.token, status: 403 });
  await minta('GET', `/api/olimp/catatan-unduh/${berkas[0][1]}`, { token: ani.token, status: 403 });
  await minta('POST', `/api/olimp/catatan-pesanan/${o2.id}/proses`, { token: admin, body: { aksi: 'tolak', alasan: 'Buktinya buram' } });
  await minta('GET', `/api/olimp/catatan-unduh/${berkas[0][0]}`, { token: ani.token, status: 403 });
  const punyaAni = (await minta('GET', '/api/olimp/catatan-pesanan', { token: ani.token })).orders;
  assert.deepEqual(punyaAni.map((o) => [o.nomor, o.status, o.alasan]), [['CTT-0002', 'ditolak', 'Buktinya buram']]);
  // Setelah ditolak boleh memesan lagi; nama non-Latin tidak menggagalkan watermark.
  const o3 = await pesan({ catatan: catatan.slice(0, 1), nama: 'Ani 😀 李' }, { token: ani.token });
  await minta('POST', `/api/olimp/catatan-pesanan/${o3.id}/proses`, { token: admin, body: { aksi: 'terima' } });
  await minta('GET', `/api/olimp/catatan-unduh/${berkas[0][0]}`, { token: ani.token });

  // --- tombol Telegram ---
  const tekan = async (isi, { rahasia = hook.secret_token, chat = -100 } = {}) => {
    masuk.length = 0;
    const r = await fetch(`${URL_PB}/api/olimp/catatan-telegram`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': rahasia }, body: JSON.stringify({ callback_query: { id: 'q', data: isi, from: { id: 7, first_name: 'Rina' }, message: { message_id: 1, chat: { id: chat } } } }) });
    assert.equal(r.status, 200);
    const j = masuk.find((m) => m.url.endsWith('/answerCallbackQuery'));
    return j ? JSON.parse(j.isi).text : null;
  };
  const cici = await pesan({ catatan: catatan.slice(0, 2), email: 'cici@gmail.com', nama: 'Cici' });
  const status = async (id) => (await minta('GET', `/api/collections/olimp_note_orders/records/${id}`, { token: admin })).status;
  assert.equal(await tekan(`ctt:terima:${cici.id}`, { rahasia: 'salah' }), null);
  assert.match(await tekan(`ctt:terima:${cici.id}`, { chat: -999 }), /tidak terdaftar/);
  assert.equal(await status(cici.id), 'menunggu');
  await tekan(`ctt:tolak:${cici.id}`);
  assert.equal(await status(cici.id), 'menunggu', 'menolak harus memilih alasan dulu');
  assert.match(await tekan(`ctt:terima:${cici.id}`), /diterima/);
  assert.equal(await status(cici.id), 'diterima');
  assert.match(await tekan(`ctt:alasan:${cici.id}:0`), /sudah diterima oleh Rina/);
  const tCici = (await login('cici@gmail.com')).token;
  await minta('GET', `/api/olimp/catatan-unduh/${berkas[1][0]}`, { token: tCici });
  const dedi = await pesan({ catatan: [catatan[0]], email: 'dedi@gmail.com', nama: 'Dedi' });
  await tekan(`ctt:alasan:${dedi.id}:1`);
  assert.equal((await minta('GET', '/api/olimp/catatan-pesanan', { token: (await login('dedi@gmail.com')).token })).orders[0].alasan, 'Nominal transfer tidak sesuai');

  // --- ubah pilihan pesanan ---
  const ubah = (id, isi, opt = { token: admin }) => minta('POST', `/api/olimp/catatan-pesanan/${id}/ubah`, { ...opt, body: { catatan: isi } });
  await ubah(cici.id, [catatan[2]], { token: tCici, status: 403 });
  await ubah(cici.id, [catatanLain], { token: admin, status: 400 }); // lomba lain
  await ubah(dedi.id, [catatan[1]], { token: admin, status: 400 }); // sudah ditolak
  await ubah(cici.id, [catatan[0], catatan[2]]);
  await minta('GET', `/api/olimp/catatan-unduh/${berkas[1][0]}`, { token: tCici, status: 403 });
  await minta('GET', `/api/olimp/catatan-unduh/${berkas[2][0]}`, { token: tCici });
  let isiCici = await minta('GET', `/api/collections/olimp_note_orders/records/${cici.id}`, { token: admin });
  assert.deepEqual([isiCici.total, isiCici.totalAwal], [50000, 0]);
  await ubah(cici.id, catatan.slice(0, 3));
  isiCici = await minta('GET', `/api/collections/olimp_note_orders/records/${cici.id}`, { token: admin });
  assert.deepEqual([isiCici.total, isiCici.totalAwal, isiCici.jumlah, isiCici.rincianHarga], [60000, 50000, 3, '3']);
  assert.ok(!('telegramWebhookSecret' in (await minta('GET', '/api/collections/olimp_note_settings/records', { token: admin })).items[0]), 'rahasia webhook bocor');

  // --- lomba kedua: harga dan aksesnya sendiri ---
  await minta('GET', `/api/olimp/catatan-unduh/${kelompokLain.pdf[0]}`, { token: budi.token, status: 403 });
  const o4 = await pesan({ lomba: 'next', catatan: [catatanLain] }, { token: budi.token });
  assert.deepEqual([o4.total, o4.lomba.slug, o4.nomor], [40000, 'next', 'CTT-0006']);
  // Akses satu lomba penuh tidak ikut membuka lomba lain.
  await minta('POST', '/api/collections/olimp_note_access/records', { token: admin, body: { user: ani.record.id, lomba: lomba.aorta } });
  await minta('GET', `/api/olimp/catatan-unduh/${berkas[3][0]}`, { token: ani.token });
  await minta('GET', `/api/olimp/catatan-unduh/${kelompokLain.pdf[0]}`, { token: ani.token, status: 403 });
  // PDF yang dilepas dari kelompoknya tertutup untuk pembeli; dibubarkan = PDF-nya tetap ada.
  await minta('PATCH', `/api/collections/olimp_note_files/records/${berkas[0][2]}`, { token: admin, body: { note: '' } });
  await minta('GET', `/api/olimp/catatan-unduh/${berkas[0][2]}`, { token: budi.token, status: 403 });
  await minta('DELETE', `/api/collections/olimp_notes/records/${catatanLain}`, { token: admin, status: 204 });
  assert.equal((await minta('GET', `/api/collections/olimp_note_files/records/${kelompokLain.pdf[0]}`, { token: admin })).note, '');
  // Lomba ditutup: tidak bisa dibeli, yang sudah dibeli tetap bisa diunduh.
  await minta('PATCH', `/api/collections/olimp_note_lomba/records/${lomba.aorta}`, { token: admin, body: { status: 'TUTUP' } });
  await pesan({ catatan: [catatan[1]] }, { token: ani.token, status: 400 });
  await minta('GET', `/api/olimp/catatan-unduh/${berkas[0][0]}`, { token: budi.token });

  console.log('olimp-catatan: semua uji lolos');
} finally {
  pb.kill();
  tiruan.close();
  rmSync(data, { recursive: true, force: true });
}
