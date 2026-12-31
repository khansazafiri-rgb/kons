// Alat bantu test modul kepegawaian: PocketBase sementara + Google tiruan.
import { spawn, execFileSync } from 'node:child_process';
import http from 'node:http';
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
      if (m) return kirim(200, { items: dunia.events[decodeURIComponent(m[1])] || [] });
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

export async function pocketbaseSementara(port, google, tambahan = []) {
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
    minta, su, akun, sambungkanGoogle, dasar, log: () => log,
    tutup: () => { server.kill(); rmSync(data, { recursive: true, force: true }); },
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
