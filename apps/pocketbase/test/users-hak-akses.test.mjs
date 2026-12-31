// TEST HAK AKSES AKUN (collection users) terhadap PocketBase sungguhan.
// `node test/users-hak-akses.test.mjs`
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const DIR = dirname(fileURLToPath(import.meta.url));
const AKAR = join(DIR, '..');
const data = mkdtempSync(join(tmpdir(), 'pcv-akses-'));
const argumen = [`--dir=${data}`, `--migrationsDir=${join(AKAR, 'pb_migrations')}`, `--hooksDir=${join(AKAR, 'pb_hooks')}`];
const BIN = join(AKAR, 'pocketbase');
const URL_PB = 'http://127.0.0.1:8197';

execFileSync(BIN, ['superuser', 'upsert', 'uji@contoh.id', 'UjiSandi12345', ...argumen], { stdio: 'pipe' });
const server = spawn(BIN, ['serve', '--http=127.0.0.1:8197', '--hooksWatch=false', ...argumen], { stdio: 'pipe' });
let log = '';
server.stdout.on('data', (d) => { log += d; });
server.stderr.on('data', (d) => { log += d; });

async function minta(method, path, { token, body, headers } = {}) {
  const r = await fetch(URL_PB + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: token } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const teks = await r.text();
  return { status: r.status, data: teks ? JSON.parse(teks) : null };
}

let lulus = 0;
const uji = async (nama, fn) => { await fn(); lulus += 1; console.log('  ok   ' + nama); };

try {
  for (let i = 0; ; i++) {
    try { if ((await fetch(URL_PB + '/api/health')).ok) break; } catch (_) { /* belum siap */ }
    if (i > 100) throw new Error('PocketBase tidak menyala:\n' + log);
    await new Promise((r) => setTimeout(r, 100));
  }
  const su = (await minta('POST', '/api/collections/_superusers/auth-with-password',
    { body: { identity: 'uji@contoh.id', password: 'UjiSandi12345' } })).data.token;
  const mk = (await minta('POST', '/api/collections/subjects/records', { token: su, body: { name: 'Anatomi' } })).data;

  let n = 0;
  const daftar = async (tambahan = {}) => {
    n += 1;
    const body = { email: `u${n}@contoh.id`, userId: `user${n}`, name: 'Contoh', password: 'Sandi12345', passwordConfirm: 'Sandi12345',
      role: 'student', disabled: true, signupPending: true, studentType: 'reguler', ...tambahan };
    const r = await minta('POST', '/api/collections/users/records', { body });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    const login = await minta('POST', '/api/collections/users/auth-with-password', { body: { identity: body.email, password: 'Sandi12345' } });
    return { id: r.data.id, token: login.data.token, email: body.email };
  };
  const lihat = async (id) => (await minta('GET', `/api/collections/users/records/${id}`, { token: su })).data;
  const ubah = (akun, body, token = akun.token) => minta('PATCH', `/api/collections/users/records/${akun.id}`, { token, body });

  const siswa = await daftar();

  await uji('tidak bisa menaikkan peran atau mengaktifkan akun sendiri', async () => {
    for (const body of [
      { role: 'super_admin' }, { role: 'admin' }, { role: 'teacher' }, { disabled: false }, { signupPending: false },
      { disabled: false, signupPending: false }, { teachingSubjects: [mk.id] }, { 'teachingSubjects+': mk.id },
      { '+teachingSubjects': mk.id }, { studentType: 'web' }, { activeUntil: '2030-01-01' }, { webAccess: { mapel: {} } },
      { aksesKhusus: { x: 1 } }, { dariLes: true }, { deletedAt: '2026-01-01' }, { userId: 'orangLain' },
      { name: 'Boleh', role: 'super_admin' },
    ]) {
      const r = await ubah(siswa, body);
      assert.notEqual(r.status, 200, 'lolos: ' + JSON.stringify(body));
    }
    const r = await lihat(siswa.id);
    assert.equal(r.role, 'student'); assert.equal(r.disabled, true); assert.equal(r.signupPending, true);
    assert.equal(r.userId, 'user1'); assert.deepEqual(r.teachingSubjects, []); assert.equal(r.studentType, 'reguler');
  });

  await uji('biodata, jejak aktivitas, dan streak tetap bisa disimpan sendiri', async () => {
    const r = await ubah(siswa, { name: 'Nama Baru', phone: '08120000000', semester: 3, asalKuliah: 'FK Contoh',
      lastActivityText: 'latihan', streak: 2, lastActive: '2026-10-01' });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.name, 'Nama Baru');
  });

  await uji('lastActivityAt selalu memakai jam server', async () => {
    const r = await ubah(siswa, { lastActivityAt: '2020-01-01T00:00:00.000Z' });
    assert.equal(r.status, 200);
    assert.ok(Date.now() - Date.parse(r.data.lastActivityAt.replace(' ', 'T')) < 60000, r.data.lastActivityAt);
  });

  await uji('kunci perangkat: bisa mendaftarkan 1, tidak bisa mengosongkan atau menukar', async () => {
    assert.equal((await ubah(siswa, { deviceIds: ['dev_pertama'] })).status, 200);
    for (const deviceIds of [[], ['dev_teman'], ['dev_pertama', 'dev_teman']]) {
      assert.equal((await ubah(siswa, { deviceIds })).status, 400, JSON.stringify(deviceIds));
    }
    assert.equal((await ubah(siswa, { deviceIds: ['dev_pertama'] })).status, 200, 'kirim ulang yang sama harus lolos');
  });

  await uji('tipe "web" punya 2 slot; akun menganggur boleh mengganti slot terlama', async () => {
    const web = await daftar({ studentType: 'web' });
    assert.equal((await ubah(web, { deviceIds: ['a_111111'] })).status, 200);
    assert.equal((await ubah(web, { deviceIds: ['a_111111', 'b_222222'] })).status, 200);
    assert.equal((await ubah(web, { deviceIds: ['b_222222', 'c_333333'] })).status, 400);
    await minta('PATCH', `/api/collections/users/records/${web.id}`, { token: su, body: { lastActivityAt: '2026-01-01T00:00:00.000Z' } });
    assert.equal((await ubah(web, { deviceIds: ['b_222222', 'c_333333'] })).status, 200);
  });

  await uji('pendaftaran publik tidak bisa menitipkan hak akses', async () => {
    const nakal = await daftar({ teachingSubjects: [mk.id], activeUntil: '2030-01-01', webAccess: { mapel: { [mk.id]: true } },
      aksesKhusus: { semua: true }, dariLes: true, deviceIds: ['x', 'y', 'z'] });
    const r = await lihat(nakal.id);
    assert.deepEqual(r.teachingSubjects, []); assert.equal(r.activeUntil, ''); assert.equal(r.webAccess, null);
    assert.equal(r.aksesKhusus, null); assert.equal(r.dariLes, false); assert.deepEqual(r.deviceIds, []);
  });

  await uji('admin tetap bisa mengubah akun lain', async () => {
    const a = await daftar();
    await minta('PATCH', `/api/collections/users/records/${a.id}`, { token: su, body: { role: 'admin', disabled: false, signupPending: false } });
    const r = await ubah(siswa, { role: 'teacher', disabled: false, signupPending: false, teachingSubjects: [mk.id], deviceIds: [] }, a.token);
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.role, 'teacher'); assert.deepEqual(r.data.deviceIds, []);
  });

  await uji('akun lain tidak bisa mengubah akun orang', async () => {
    const lain = await daftar();
    assert.equal((await ubah(siswa, { name: 'Diusili' }, lain.token)).status, 404);
  });

  console.log(`\n${lulus} uji lulus.`);
} catch (err) {
  console.error(log.slice(-4000));
  throw err;
} finally {
  server.kill();
  rmSync(data, { recursive: true, force: true });
}
