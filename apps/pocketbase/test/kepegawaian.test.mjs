// TEST MODUL KEPEGAWAIAN terhadap PocketBase sungguhan + Google tiruan.
// `node test/kepegawaian.test.mjs`
import assert from 'node:assert/strict';
import { googleTiruan, pocketbaseSementara, hariIniWib, geser, formAbsen, png } from './kepegawaian-bantu.mjs';

const google = await googleTiruan();
const pb = await pocketbaseSementara(8198, google);
const { minta, su } = pb;
const K = '/api/pcv/kpg';

let lulus = 0;
const uji = async (nama, fn) => { await fn(); lulus += 1; console.log('  ok   ' + nama); };

const hariIni = hariIniWib();
const PERIODE = [['Periode Uji', 'Semester Uji', geser(hariIni, -60), geser(hariIni, 30)]];

const staff = [
  ['PCV Staff Database'],
  [''],
  ['No', 'Nama', 'Universitas', 'Mengajar Sejak', 'Tahun', 'Offline', 'Email', 'Cluster 1', 'Aktif', 'Bank', 'No. Rekening', 'Nama Rekening'],
  ['1', 'Alya Contoh', 'FK Contoh', 'Agustus 2024', '2022', 'Ya', 'alya@contoh.id', 'Anatomi', 'Ya', 'BANK CONTOH', '111-222', 'Alya Contoh'],
  ['2', 'Bima Contoh', 'FK Contoh', 'Februari 2025', '2023', 'Ya', 'bima@contoh.id', 'Fisiologi', 'Ya', 'BANK CONTOH', '333', 'Bima Contoh'],
];

try {
  google.dunia.sheets.STAF = { 'Database Tentor PCV': staff };
  google.dunia.sheets.LAPORAN = { Sheet1: [] };
  await pb.sambungkanGoogle();

  const hrd = await pb.staf('hrd@contoh.id');
  const admin = await pb.akun('admin@contoh.id', { role: 'super_admin' });
  const alya = await pb.staf('alya@contoh.id');
  const bima = await pb.staf('bima@contoh.id');
  const siswa = await pb.akun('siswa@contoh.id');
  const manager = await pb.staf('manager@contoh.id');

  await uji('modul mati sejak awal: web lama tidak berubah', async () => {
    assert.equal((await minta('GET', K + '/saya', { token: alya.token })).aktif, false);
    await minta('GET', K + '/tentor/boot', { token: alya.token, status: 404 });
    await minta('GET', K + '/evaluasi', { status: 404 });
    await minta('POST', K + '/evaluasi', { body: {}, status: 404 });
  });

  await uji('tabel modul tertutup dari API record biasa', async () => {
    for (const c of ['kpg_setelan', 'kpg_tentor', 'kpg_absen', 'kpg_rekap', 'kpg_pelanggaran']) {
      await minta('GET', `/api/collections/${c}/records`, { token: admin.token, status: 403 });
      await minta('POST', `/api/collections/${c}/records`, { token: admin.token, body: {}, status: 403 });
    }
    // akun web (termasuk admin) tidak melihat daftar staf
    assert.equal((await minta('GET', '/api/collections/kpg_staf/records', { token: admin.token })).totalItems, 0);
  });

  await uji('peran web (admin/super_admin) tidak otomatis jadi HRD; superuser menunjuk HRD', async () => {
    await minta('GET', K + '/hrd/boot', { token: admin.token, status: 404 });
    await minta('POST', K + '/hrd/akses', { token: admin.token, body: { email: admin.email, peran: 'HRD' }, status: 404 });
    await minta('POST', K + '/hrd/akses', { token: su, body: { email: hrd.email, peran: 'HRD' } });
    assert.equal((await minta('GET', K + '/saya', { token: hrd.token })).hrd, true);
  });

  await uji('HRD menyiapkan modul: setelan, periode, Staff Database; hak tentor mengikuti email', async () => {
    await minta('POST', K + '/hrd/setelan', { token: hrd.token, body: { aktif: true,
      google: { staffSheetId: 'STAF', reportSheetId: 'LAPORAN' }, periode: PERIODE,
      cfg: { 'Minimal Mengajar Berlaku untuk Semester (pisahkan ;)': 'Semester Uji' } } });
    const h = await minta('POST', K + '/hrd/google/staff', { token: hrd.token, body: {} });
    assert.equal(h.baru, 2);
    const ulang = await minta('POST', K + '/hrd/google/staff', { token: hrd.token, body: {} });
    assert.equal(ulang.baru, 0); assert.equal(ulang.berubah, 0);
    const { daftar } = await minta('GET', K + '/hrd/tentor', { token: hrd.token });
    assert.deepEqual(daftar.map((t) => t.nama), ['Alya Contoh', 'Bima Contoh']);
    assert.equal(daftar[0].norek, '111222');
    assert.equal(daftar[0].akun.sudahMasuk, true);
    // akun web (siswa/admin) tidak berlaku di portal pengajar
    await minta('GET', K + '/tentor/boot', { token: admin.token, status: 401 });
    assert.equal((await minta('GET', K + '/tentor/boot', { token: alya.token })).profil.nama, 'Alya Contoh');
  });

  await uji('izin tiap peran', async () => {
    await minta('POST', K + '/hrd/akses', { token: su, body: { email: manager.email, peran: 'MANAGER' } });
    for (const [siapa, token] of [['tentor', alya.token], ['siswa', siswa.token], ['admin web', admin.token]]) {
      for (const [m, p] of [['GET', '/hrd/boot'], ['GET', '/hrd/absen'], ['GET', '/hrd/rekap'], ['GET', '/hrd/tentor'],
        ['POST', '/hrd/absen/ABS-00001'], ['DELETE', '/hrd/absen/ABS-00001'], ['POST', '/hrd/setujui'],
        ['POST', '/hrd/pelanggaran'], ['POST', '/hrd/akses'], ['POST', '/hrd/setelan'], ['POST', '/hrd/google/laporan']]) {
        const r = await minta(m, K + p, { token, body: m === 'GET' ? undefined : {}, status: null });
        const harus = siapa === 'siswa' || siapa === 'admin web' ? 401 : 403;
        assert.equal(r.status, harus, `${siapa} ${m} ${p} -> ${r.status}`);
      }
    }
    await minta('GET', K + '/hrd/boot', { status: 401 });
    await minta('GET', K + '/tentor/riwayat', { status: 401 });
    await minta('GET', K + '/tentor/riwayat', { token: siswa.token, status: 401 });
    await minta('GET', K + '/tentor/riwayat', { token: manager.token, status: 403 });
    // Manager: ACC absen & rekap gaji (dan jadwal), bukan akses, setelan, atau hapus.
    for (const p of ['/hrd/boot', '/hrd/absen', '/dash']) await minta('GET', K + p, { token: manager.token });
    await minta('GET', K + '/hrd/rekap', { token: manager.token, status: null });
    await minta('POST', K + '/hrd/setujui', { token: manager.token, body: { ids: [] } });
    await minta('POST', K + '/hrd/absen/ABS-99999', { token: manager.token, body: { status: 'Disetujui' }, status: 404 });
    for (const [m, p] of [['GET', '/hrd/tentor'], ['GET', '/hrd/akses'], ['GET', '/hrd/setelan'], ['GET', '/hrd/evaluasi'],
      ['GET', '/hrd/pelanggaran'], ['DELETE', '/hrd/absen/ABS-99999'], ['POST', '/hrd/akses'], ['POST', '/hrd/setelan'],
      ['POST', '/hrd/google/laporan'], ['POST', '/dash/reschedule/RS-0001/putuskan']]) {
      await minta(m, K + p, { token: manager.token, body: m === 'GET' ? undefined : {}, status: 403 });
    }
    // peran tidak bisa dipilih sendiri lewat API record
    await minta('PATCH', '/api/collections/kpg_staf/records/' + manager.id, { token: manager.token, body: { peran: 'CEO' }, status: 403 });
    // HRD melihat daftar peran, tapi hanya CEO (dan Web Developer) yang mengubah
    const atur = (token, email, peran, status = 200) => minta('POST', K + '/hrd/akses', { token, body: { email, peran }, status });
    await minta('GET', K + '/hrd/akses', { token: hrd.token });
    await atur(hrd.token, manager.email, 'CEO', 403);
    await atur(hrd.token, hrd.email, 'CEO', 403);
    await atur(hrd.token, hrd.email, '', 403);
    assert.equal((await minta('GET', K + '/saya', { token: hrd.token })).aturPeran, false);

    await atur(su, manager.email, 'CEO');
    await minta('GET', K + '/hrd/setelan', { token: manager.token });
    await atur(manager.token, 'baru@contoh.id', 'MANAGER');
    await atur(manager.token, manager.email, 'HRD', 400); // tidak bisa mengubah perannya sendiri

    // Web Developer: setara CEO, tapi hanya diberikan & dicabut lewat PocketBase
    await atur(manager.token, 'baru@contoh.id', 'WEB_DEVELOPER', 400);
    await atur(su, 'baru@contoh.id', 'WEB_DEVELOPER', 400);
    const R = '/api/collections/kpg_staf/records';
    const idBaru = (await minta('GET', `${R}?filter=${encodeURIComponent('email="baru@contoh.id"')}`, { token: su })).items[0].id;
    await minta('PATCH', `${R}/${idBaru}`, { token: su, body: { peran: 'WEB_DEVELOPER' } });
    await atur(manager.token, 'baru@contoh.id', '', 400);
    await atur(manager.token, 'baru@contoh.id', 'MANAGER', 400);
    const dev = await pb.staf('baru@contoh.id');
    const hakDev = await minta('GET', K + '/saya', { token: dev.token });
    assert.deepEqual([hakDev.peran, hakDev.hrd, hakDev.aturPeran], ['WEB_DEVELOPER', true, true]);
    await minta('GET', K + '/hrd/setelan', { token: dev.token });
    await atur(dev.token, manager.email, ''); // boleh mencabut CEO
    await minta('GET', K + '/hrd/boot', { token: manager.token, status: 401 }); // hilang seketika
  });

  const isiAbsen = (tambahan = {}) => ({
    klaim: 'Sesi Mengajar', tanggal: geser(hariIni, -2), jamMulai: '19:00', jamSelesai: '20:30',
    jenisKelas: 'Reguler Preklinik - Kelompok', lokasi: 'Online', link: 'https://zoom.example/rec', ppt: 'PPT Standarisasi PCV Classroom',
    review: 'Tidak', formasi: 'Sendiri', kelas: 'Kelas Contoh 1', topik: '=HYPERLINK("http://jahat","x")', jmlSiswa: '10',
    tambahan: 'Tidak', ...tambahan });
  let abs1;

  await uji('tentor absen; kirim ulang tidak membuat absen ganda; nominal tidak dibocorkan', async () => {
    const form = () => formAbsen(isiAbsen({ kunciKirim: 'kirim-1' }));
    abs1 = await minta('POST', K + '/tentor/absen', { token: alya.token, form: form() });
    assert.equal(abs1.id, 'ABS-00001'); assert.equal(abs1.nominal, undefined);
    assert.equal((await minta('POST', K + '/tentor/absen', { token: alya.token, form: form() })).id, 'ABS-00001');
    await minta('POST', K + '/tentor/absen', { token: bima.token, form: form(), status: 400 });
    const r = await minta('GET', K + '/tentor/riwayat', { token: alya.token });
    assert.equal(r.daftar.length, 1); assert.equal(r.daftar[0].nominal, null); assert.equal(r.daftar[0].status, 'Menunggu ACC');
  });

  await uji('aturan isian lama berlaku: bukti wajib, batas 10 hari', async () => {
    await minta('POST', K + '/tentor/absen', { token: alya.token, form: formAbsen(isiAbsen(), []), status: 400 });
    await minta('POST', K + '/tentor/absen', { token: alya.token, form: formAbsen(isiAbsen({ tanggal: geser(hariIni, -12) })), status: 400 });
    await minta('POST', K + '/tentor/absen', { token: alya.token, form: formAbsen(isiAbsen({ tanggal: geser(hariIni, 1) })), status: 400 });
  });

  await uji('file bukti hanya untuk pemilik dan HRD; absen orang lain tidak bisa dibuka', async () => {
    const d = await minta('GET', K + '/tentor/absen/ABS-00001', { token: alya.token });
    const url = `${K}/bukti/ABS-00001/${d.bukti[0]}`;
    assert.ok((await minta('GET', url, { token: alya.token })).length > 0);
    await minta('GET', url, { token: hrd.token });
    await minta('GET', url, { token: bima.token, status: 404 });
    await minta('GET', url, { status: 401 });
    await minta('GET', `/api/files/kpg_absen/${d.pbId}/${d.bukti[0]}`, { status: 404 });
    await minta('GET', K + '/tentor/absen/ABS-00001', { token: bima.token, status: 404 });
    await minta('POST', K + '/tentor/absen/ABS-00001', { token: bima.token, form: formAbsen(isiAbsen()), status: 404 });
  });

  await uji('edit: riwayat perubahan tercatat, bukti lama dipertahankan', async () => {
    const d = await minta('GET', K + '/tentor/absen/ABS-00001', { token: alya.token });
    await minta('POST', K + '/tentor/absen/ABS-00001', { token: alya.token,
      form: formAbsen(isiAbsen({ topik: 'Farmako 1', buktiLama: d.bukti }), [png()]) });
    const x = await minta('GET', K + '/tentor/absen/ABS-00001', { token: alya.token });
    assert.equal(x.topik, 'Farmako 1'); assert.equal(x.bukti.length, 2);
    const h = await minta('GET', K + '/hrd/absen', { token: hrd.token });
    assert.match(h.daftar[0].riwayatEdit, /Topik:.*→ Farmako 1; foto bukti \+1/);
  });

  await uji('evaluasi siswa: valid, duplikat ditolak, 1 perangkat banyak nama ditandai', async () => {
    const boot = await minta('GET', `${K}/evaluasi?s=${abs1.kodeEvaluasi}`);
    assert.equal(boot.sesi.tentor, 'Alya Contoh');
    const isi = (namaSiswa, perangkat, kunciKirim) => ({ kodeSesi: abs1.kodeEvaluasi, namaSiswa, perangkat, kunciKirim,
      jawaban: { 1: '5', 2: 'Sangat Baik' } });
    await minta('POST', K + '/evaluasi', { body: isi('Rani', 'p1', 'ev-1') });
    await minta('POST', K + '/evaluasi', { body: isi('Rani', 'p1', 'ev-1') }); // kirim ulang: diam-diam berhasil
    await minta('POST', K + '/evaluasi', { body: isi('rani', 'p9', 'ev-2'), status: 400 });
    await minta('POST', K + '/evaluasi', { body: isi('Dodi', 'p1', 'ev-3') });
    const { daftar, total } = await minta('GET', K + '/hrd/evaluasi', { token: hrd.token });
    assert.equal(total, 1); assert.equal(daftar[0].siswa, 'Dodi');
    await minta('POST', `${K}/hrd/evaluasi/${daftar[0].id}`, { token: hrd.token, body: { valid: 'Tidak' } });
  });

  await uji('ACC: nominal sesuai kontrak, rekap tersimpan; ACC dua kali tidak menggandakan', async () => {
    await minta('POST', K + '/hrd/absen/ABS-00001', { token: hrd.token, body: { status: 'Perlu Revisi' }, status: 400 });
    const a = await minta('POST', K + '/hrd/absen/ABS-00001', { token: hrd.token, body: { status: 'Disetujui', qc: '9' } });
    assert.equal(a.absen.nominal, 100000); // PPT standar, QC>=8, 90 menit, online
    await minta('POST', K + '/hrd/absen/ABS-00001', { token: hrd.token, body: { status: 'Disetujui', qc: '9' } });
    assert.equal((await minta('POST', K + '/hrd/setujui', { token: hrd.token, body: { ids: ['ABS-00001'] } })).jumlah, 0);
    const { rows } = await minta('GET', K + '/hrd/rekap?periode=Periode%20Uji', { token: hrd.token });
    const x = rows.find((r) => r.nama === 'Alya Contoh');
    assert.equal(x.sesi, 1); assert.equal(x.total, 100000); assert.equal(x.rating5, 1); assert.equal(x.norek, '111222');
    const r = await minta('GET', K + '/tentor/riwayat', { token: alya.token });
    assert.equal(r.daftar[0].nominal, 100000);
    await minta('GET', K + '/tentor/absen/ABS-00001', { token: alya.token, status: 400 });
  });

  await uji('pelanggaran manual: kirim ulang tidak menggandakan poin', async () => {
    const isi = { tentor: 'alya contoh', jenis: 'Terlambat > 30 menit tanpa pemberitahuan', tanggal: hariIni, kunciKirim: 'pel-1' };
    await minta('POST', K + '/hrd/pelanggaran', { token: hrd.token, body: isi });
    await minta('POST', K + '/hrd/pelanggaran', { token: hrd.token, body: isi });
    const { daftar } = await minta('GET', K + '/hrd/pelanggaran', { token: hrd.token });
    assert.equal(daftar.length, 1); assert.equal(daftar[0].poin, 2); assert.equal(daftar[0].denda, 25000);
    const { rows } = await minta('GET', K + '/hrd/rekap?periode=Periode%20Uji', { token: hrd.token });
    const x = rows.find((r) => r.nama === 'Alya Contoh');
    assert.equal(x.poin, 2); assert.equal(x.potongan, 25000); assert.equal(x.total, 75000);
  });

  await uji('Google gagal: keputusan HRD tetap tersimpan, laporan dikirim saat pulih tanpa baris ganda', async () => {
    google.dunia.mati = true;
    await minta('POST', K + '/tentor/absen', { token: alya.token, form: formAbsen(isiAbsen({ tanggal: geser(hariIni, -3) })) });
    await minta('POST', K + '/hrd/absen/ABS-00002', { token: hrd.token, body: { status: 'Disetujui' } });
    let h = await minta('POST', K + '/hrd/google/laporan', { token: hrd.token, body: {} });
    assert.equal(h.terkirim.length, 0); assert.ok(h.gagal.length >= 3, JSON.stringify(h));
    let boot = await minta('GET', K + '/hrd/boot', { token: hrd.token });
    assert.ok(boot.antrean.find((a) => a.tab === 'Absensi' && a.tertunda && a.percobaan === 1 && a.galat));
    assert.equal((await minta('GET', K + '/hrd/absen?status=Disetujui', { token: hrd.token })).total, 2);

    // gagal di tengah (tab sudah dibuat, penulisan gagal) lalu pulih
    google.dunia.mati = false; google.dunia.matiTulis = true;
    h = await minta('POST', K + '/hrd/google/laporan', { token: hrd.token, body: {} });
    assert.equal(h.terkirim.length, 0);
    google.dunia.matiTulis = false;
    h = await minta('POST', K + '/hrd/google/laporan', { token: hrd.token, body: {} });
    assert.equal(h.gagal.length, 0, JSON.stringify(h)); assert.ok(h.terkirim.includes('Absensi'));
    await minta('POST', K + '/hrd/google/laporan', { token: hrd.token, body: { semua: true } });

    const lap = google.dunia.sheets.LAPORAN;
    const ids = lap['PCV Absensi'].slice(1).map((r) => r[0]);
    assert.deepEqual([...ids].sort(), ['ABS-00001', 'ABS-00002']);
    assert.equal(lap['PCV Pelanggaran'].length, 2);
    assert.equal(lap['PCV Evaluasi'].length, 3);
    const rekap = lap['PCV Rekap Gaji'];
    assert.equal(rekap.filter((r) => r[1] === 'Alya Contoh').length, 1);
    assert.equal(rekap.filter((r) => r[1] === 'TOTAL').length, 1);
    // isian "=HYPERLINK" ditulis sebagai teks (valueInputOption=RAW diperiksa tiruan)
    assert.ok(lap['PCV Absensi'].some((r) => String(r[19]).startsWith('=HYPERLINK')));
    boot = await minta('GET', K + '/hrd/boot', { token: hrd.token });
    assert.ok(boot.antrean.every((a) => !a.tertunda && !a.galat));
  });

  await uji('hapus absen: rating sesinya tidak dihitung, laporan ikut menyusut', async () => {
    await minta('DELETE', K + '/hrd/absen/ABS-00001', { token: hrd.token });
    const { rows } = await minta('GET', K + '/hrd/rekap?periode=Periode%20Uji', { token: hrd.token });
    const x = rows.find((r) => r.nama === 'Alya Contoh');
    assert.equal(x.sesi, 1); assert.equal(x.rating5, 0);
    await minta('POST', K + '/hrd/google/laporan', { token: hrd.token, body: {} });
    assert.equal(google.dunia.sheets.LAPORAN['PCV Absensi'].length, 2);
    // nomor yang terhapus tidak dipakai ulang
    const n = await minta('POST', K + '/tentor/absen', { token: alya.token, form: formAbsen(isiAbsen({ tanggal: geser(hariIni, -4) })) });
    assert.equal(n.id, 'ABS-00003');
  });

  await uji('tarif & periode dari sheet: diperiksa dulu, yang salah tidak diterapkan', async () => {
    const seri = (kunci) => (Date.parse(kunci + 'T00:00:00Z') - Date.UTC(1899, 11, 30)) / 86400000;
    const tarifAsli = [['Kode', 'Keterangan', 'Dari', 'Sampai', 'Nominal'],
      ...(await import('./kepegawaian-contoh.mjs')).TARIF];
    const pengaturan = [['PENGATURAN'], [''], ['Aturan', 'Nilai', '', 'Nama Periode', 'Semester', 'Mulai', 'Selesai'],
      ['Bonus Pertemuan (Rp)', 60000, '', 'Periode Uji', 'Semester Uji', seri(PERIODE[0][2]), seri(PERIODE[0][3])]];
    google.dunia.sheets.KONFIG = { Pengaturan: pengaturan, Tarif: tarifAsli.map((r) => r.slice()) };
    // URL spreadsheet utuh diterima, yang disimpan hanya ID-nya
    google.dunia.sheets.KONFIG_CONTOH_0000000001 = google.dunia.sheets.KONFIG;
    await minta('POST', K + '/hrd/setelan', { token: hrd.token,
      body: { google: { configSheetId: 'https://docs.google.com/spreadsheets/d/KONFIG_CONTOH_0000000001/edit#gid=0' } } });
    assert.equal((await minta('GET', K + '/hrd/setelan', { token: hrd.token })).google.configSheetId, 'KONFIG_CONTOH_0000000001');

    google.dunia.sheets.KONFIG.Tarif.push(['PREKLINIK_STD_K2', 'bertumpuk', 80, 100, 1]);
    let h = await minta('POST', K + '/hrd/google/konfigurasi', { token: hrd.token, body: { terapkan: true } });
    assert.equal(h.ok, false); assert.match(h.galat.join(' '), /bertumpuk/);
    google.dunia.sheets.KONFIG.Tarif.pop();

    const naik = google.dunia.sheets.KONFIG.Tarif.find((r) => r[0] === 'PREKLINIK_STD_K1' && r[2] === 60);
    naik[4] = 80000;
    h = await minta('POST', K + '/hrd/google/konfigurasi', { token: hrd.token, body: {} });
    assert.equal(h.ok, true); assert.equal(h.diterapkan, false); assert.ok(h.dampak.absenBerubah >= 1, JSON.stringify(h.dampak));
    const sebelum = (await minta('GET', K + '/hrd/setelan', { token: hrd.token })).cfg['Bonus Pertemuan (Rp)'];
    assert.equal(sebelum, 50000, 'periksa saja tidak boleh mengubah apa pun');
    assert.equal((await minta('GET', K + '/hrd/absen', { token: hrd.token })).daftar.find((a) => a.id === 'ABS-00002').nominal, 75000);

    naik[4] = 90000;
    await minta('POST', K + '/hrd/google/konfigurasi', { token: hrd.token, body: { terapkan: true, sidik: h.sidik }, status: 400 });
    h = await minta('POST', K + '/hrd/google/konfigurasi', { token: hrd.token, body: {} });
    h = await minta('POST', K + '/hrd/google/konfigurasi', { token: hrd.token, body: { terapkan: true, sidik: h.sidik } });
    assert.equal(h.diterapkan, true);
    assert.equal((await minta('GET', K + '/hrd/absen', { token: hrd.token })).daftar.find((a) => a.id === 'ABS-00002').nominal, 90000);
    assert.equal((await minta('GET', K + '/hrd/setelan', { token: hrd.token })).cfg['Bonus Pertemuan (Rp)'], 60000);
  });

  await uji('ganti email di Staff Database mencabut akses email lama', async () => {
    staff[3][6] = 'alya.baru@contoh.id';
    const h = await minta('POST', K + '/hrd/google/staff', { token: hrd.token, body: {} });
    assert.equal(h.berubah, 1);
    await minta('GET', K + '/tentor/boot', { token: alya.token, status: 401 }); // email lama tidak berlaku lagi
    const t = (await minta('GET', K + '/hrd/tentor', { token: hrd.token })).daftar[0];
    assert.deepEqual(t.emailLama, ['alya@contoh.id']);
    // Staff Database yang rusak tidak menimpa data
    const simpan = staff.splice(3);
    await minta('POST', K + '/hrd/google/staff', { token: hrd.token, body: {}, status: 400 });
    staff.push(...simpan);
  });

  await uji('tentor yang dinonaktifkan di Staff Database tidak bisa memakai portal', async () => {
    staff[4][8] = 'Tidak';
    await minta('POST', K + '/hrd/google/staff', { token: hrd.token, body: {} });
    await minta('GET', K + '/tentor/riwayat', { token: bima.token, status: 401 });
  });

  console.log(`\n${lulus} uji lulus.`);
} catch (err) {
  console.error(pb.log().slice(-5000));
  console.error('Panggilan Google terakhir:', google.dunia.catatan.slice(-10));
  throw err;
} finally {
  pb.tutup();
  google.tutup();
}
