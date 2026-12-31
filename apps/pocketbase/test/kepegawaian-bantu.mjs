// Alat bantu test modul kepegawaian: PocketBase sementara + Google tiruan.
import { spawn, execFileSync } from 'node:child_process';
import http from 'node:http';
import { createServer as createServerTcp } from 'node:net';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const AKAR = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Google tiruan: Sheets, Calendar, Drive. `dunia` boleh diubah test kapan saja. */
export async function googleTiruan() {
  const dunia = {
    sheets: {},      // id -> { judulTab: [[...]] }
    kalender: [],    // [{id, summary}]
    events: {},      // idKalender -> [event]
    files: [],       // [{id,name,createdTime,modifiedTime}]
    mati: false,     // true = semua panggilan API gagal 500
    matiTulis: false,
    catatan: [],
    undangan: [],    // tulis ke Calendar: {cara, kalender, id, kirim}
  };
  const tabDari = (rentang) => rentang.replace(/![^!]*$/, '').replace(/^'|'$/g, '').replace(/''/g, "'");
  const server = http.createServer((req, res) => {
    let badan = '';
    req.on('data', (d) => { badan += d; });
    req.on('end', () => {
      const u = new URL(req.url, 'http://x');
      const kirim = (status, isi) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(isi)); };
      if (u.pathname === '/token') return kirim(200, { access_token: 'tiruan', expires_in: 3600 });
      dunia.catatan.push(req.method + ' ' + decodeURIComponent(u.pathname));
      if (dunia.mati || (dunia.matiTulis && req.method !== 'GET')) return kirim(500, { error: { message: 'Google sedang gangguan (tiruan)' } });

      if (u.pathname === '/calendar/v3/users/me/calendarList') return kirim(200, { items: dunia.kalender });
      let m = u.pathname.match(/^\/calendar\/v3\/calendars\/([^/]+)\/events$/);
      if (m && req.method === 'GET') return kirim(200, { items: dunia.events[decodeURIComponent(m[1])] || [] });
      m = u.pathname.match(/^\/calendar\/v3\/calendars\/([^/]+)\/events(?:\/([^/]+))?$/);
      if (m) {
        const isi = dunia.events[decodeURIComponent(m[1])] ||= [], id = m[2] || JSON.parse(badan).id, i = isi.findIndex((x) => x.id === id);
        dunia.undangan.push({ cara: req.method, kalender: decodeURIComponent(m[1]), id, kirim: u.searchParams.get('sendUpdates') });
        if (req.method === 'POST') {
          if (i >= 0) return kirim(409, { error: { message: 'sudah ada' } });
          isi.push({ ...JSON.parse(badan), updated: new Date().toISOString() });
          return kirim(200, isi.at(-1));
        }
        if (i < 0) return kirim(404, { error: { message: 'acara tidak ada' } });
        if (req.method === 'DELETE') { isi.splice(i, 1); res.writeHead(204); return res.end(); }
        Object.assign(isi[i], JSON.parse(badan), { id, updated: new Date().toISOString() });
        return kirim(200, isi[i]);
      }
      if (u.pathname === '/drive/v3/files') return kirim(200, { files: dunia.files });

      m = u.pathname.match(/^\/v4\/spreadsheets\/([^/:]+)(.*)$/);
      if (!m) return kirim(404, { error: { message: 'tidak dikenal ' + u.pathname } });
      const id = decodeURIComponent(m[1]), sisa = decodeURIComponent(m[2]);
      const buku = dunia.sheets[id];
      if (!buku) return kirim(404, { error: { message: 'spreadsheet tidak ada' } });
      if (sisa === '') {
        return kirim(200, { sheets: Object.keys(buku).map((title, i) => ({ properties: { title, sheetId: i,
          gridProperties: { rowCount: Math.max(1000, buku[title].length), columnCount: 60 } } })) });
      }
      if (sisa === ':batchUpdate') {
        for (const r of JSON.parse(badan).requests) if (r.addSheet) buku[r.addSheet.properties.title] = [];
        return kirim(200, {});
      }
      if (sisa === '/values:batchGet') {
        return kirim(200, { valueRanges: u.searchParams.getAll('ranges').map((r) => ({ values: buku[tabDari(r)] || [] })) });
      }
      m = sisa.match(/^\/values\/(.+?)(:clear)?$/);
      if (!m) return kirim(404, {});
      const rentang = m[1];
      const tab = rentang.includes('!') ? tabDari(rentang) : rentang.replace(/^'|'$/g, '');
      if (!buku[tab]) return kirim(400, { error: { message: 'tab tidak ada: ' + tab } });
      if (m[2]) {
        const mulai = Number(rentang.match(/!A(\d+)/)[1]);
        buku[tab].length = Math.min(buku[tab].length, mulai - 1);
        return kirim(200, {});
      }
      if (req.method === 'PUT') {
        assert.equal(u.searchParams.get('valueInputOption'), 'RAW');
        const nilai = JSON.parse(badan).values;
        nilai.forEach((r, i) => { buku[tab][i] = r; });
        return kirim(200, {});
      }
      return kirim(200, { values: buku[tab] });
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { dunia, url: 'http://127.0.0.1:' + server.address().port, tutup: () => server.close() };
}

/** Server SMTP tiruan: email ditampung di memori, tidak ada yang benar-benar terkirim. */
export async function smtpTiruan() {
  const surat = [];
  const server = createServerTcp((c) => {
    let buf = '', data = null, ke = [];
    c.setEncoding('utf8');
    c.on('error', () => {});
    c.write('220 tiruan\r\n');
    c.on('data', (potong) => {
      buf += potong;
      let i;
      while ((i = buf.indexOf('\r\n')) >= 0) {
        const baris = buf.slice(0, i);
        buf = buf.slice(i + 2);
        if (data !== null) {
          if (baris === '.') {
            // badan email quoted-printable
            const isi = data.replace(/=\n/g, '').replace(/=([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
            surat.push({ ke, isi });
            data = null; ke = [];
            c.write('250 ok\r\n');
          } else data += baris.replace(/^\./, '') + '\n';
        } else if (/^DATA/i.test(baris)) { data = ''; c.write('354 lanjut\r\n'); }
        else if (/^RCPT TO:/i.test(baris)) { ke.push(baris.replace(/^RCPT TO:\s*<([^>]*)>.*$/i, '$1')); c.write('250 ok\r\n'); }
        else if (/^QUIT/i.test(baris)) { c.write('221 dah\r\n'); c.end(); }
        else c.write('250 ok\r\n');
      }
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { surat, port: server.address().port, tutup: () => server.close() };
}

export async function pocketbaseSementara(port, google, tambahan = []) {
  const smtp = await smtpTiruan();
  const data = mkdtempSync(join(tmpdir(), 'pcv-kpg-'));
  const argumen = [`--dir=${data}`, `--migrationsDir=${join(AKAR, 'pb_migrations')}`, `--hooksDir=${join(AKAR, 'pb_hooks')}`];
  const bin = join(AKAR, 'pocketbase');
  execFileSync(bin, ['superuser', 'upsert', 'uji@contoh.id', 'UjiSandi12345', ...argumen], { stdio: 'pipe' });
  const env = { ...process.env, PCV_UJI_GOOGLE_TOKEN: google.url + '/token', PCV_UJI_GOOGLE_API: google.url, PCV_UJI_SHEETS: google.url };
  const server = spawn(bin, ['serve', `--http=127.0.0.1:${port}`, '--hooksWatch=false', ...tambahan, ...argumen], { stdio: 'pipe', env });
  let log = '';
  server.stdout.on('data', (d) => { log += d; });
  server.stderr.on('data', (d) => { log += d; });
  const dasar = `http://127.0.0.1:${port}`;

  async function minta(method, path, { token, body, form, status = 200 } = {}) {
    const r = await fetch(dasar + path, {
      method,
      headers: { ...(form ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: token } : {}) },
      body: form || (body ? JSON.stringify(body) : undefined),
    });
    const buf = Buffer.from(await r.arrayBuffer());
    let isi = null;
    try { isi = JSON.parse(buf.toString()); } catch (_) { isi = buf; }
    if (status !== null) assert.equal(r.status, status, `${method} ${path} -> ${r.status} ${buf.toString().slice(0, 600)}`);
    return status === null ? { status: r.status, data: isi } : isi;
  }

  for (let i = 0; ; i++) {
    try { if ((await fetch(dasar + '/api/health')).ok) break; } catch (_) { /* belum siap */ }
    if (i > 150) throw new Error('PocketBase tidak menyala:\n' + log);
    await new Promise((r) => setTimeout(r, 100));
  }
  const su = (await minta('POST', '/api/collections/_superusers/auth-with-password',
    { body: { identity: 'uji@contoh.id', password: 'UjiSandi12345' } })).token;

  await minta('PATCH', '/api/settings', { token: su, body: {
    smtp: { enabled: true, host: '127.0.0.1', port: smtp.port, username: '', password: '', tls: false, authMethod: '' } } });

  /** Akun portal pengajar (kpg_staf) tanpa lewat alur kode email. */
  async function staf(email) {
    const R = '/api/collections/kpg_staf/records';
    const isi = { password: 'Sandi12345', passwordConfirm: 'Sandi12345', verified: true };
    const ada = await minta('GET', `${R}?filter=${encodeURIComponent(`email="${email}"`)}`, { token: su });
    const u = ada.items[0]
      ? await minta('PATCH', `${R}/${ada.items[0].id}`, { token: su, body: isi })
      : await minta('POST', R, { token: su, body: { email, ...isi } });
    // Server menolak membuat token untuk email yang belum terdaftar, sedangkan test
    // membuat akun sebelum data tentornya ada: beri peran sebentar saja.
    await minta('PATCH', `${R}/${u.id}`, { token: su, body: { peran: u.peran || 'MANAGER' } });
    const t = await minta('POST', `/api/collections/kpg_staf/impersonate/${u.id}`, { token: su, body: {} });
    if (!u.peran) await minta('PATCH', `${R}/${u.id}`, { token: su, body: { peran: '' } });
    return { id: u.id, email, token: t.token };
  }

  let n = 0;
  async function akun(email, tambahan = {}) {
    n += 1;
    const u = await minta('POST', '/api/collections/users/records', { token: su, body: {
      email, userId: 'kpg' + n, name: 'Akun ' + n, password: 'Sandi12345', passwordConfirm: 'Sandi12345', role: 'student' } });
    // pengajar/admin tidak bisa dibuat langsung (wajib undangan): ubah setelah dibuat
    if (tambahan.role) await minta('PATCH', '/api/collections/users/records/' + u.id, { token: su, body: tambahan });
    const t = await minta('POST', `/api/collections/users/impersonate/${u.id}`, { token: su, body: {} });
    return { id: u.id, email, token: t.token };
  }
  async function sambungkanGoogle() {
    const ada = await minta('GET', '/api/collections/rental_settings/records?perPage=1', { token: su });
    const isi = { companyName: 'Uji', googleEnabled: true, googleClientId: 'id-contoh', googleClientSecret: 'rahasia-contoh',
      googleRefreshToken: 'refresh-contoh' };
    if (ada.items.length) await minta('PATCH', '/api/collections/rental_settings/records/' + ada.items[0].id, { token: su, body: isi });
    else await minta('POST', '/api/collections/rental_settings/records', { token: su, body: isi });
  }

  return {
    minta, su, akun, staf, surat: smtp.surat, sambungkanGoogle, dasar, log: () => log,
    tutup: () => { server.kill(); smtp.tutup(); rmSync(data, { recursive: true, force: true }); },
  };
}

export const hariIniWib = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
export const geser = (kunci, n) => {
  const [y, m, d] = kunci.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

/** Berkas PNG 1x1 yang sah. */
export const png = () => new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')], { type: 'image/png' });

export function formAbsen(isi, berkas = [png()]) {
  const f = new FormData();
  f.append('data', JSON.stringify(isi));
  berkas.forEach((b, i) => f.append('bukti', b, `bukti${i}.png`));
  return f;
}
