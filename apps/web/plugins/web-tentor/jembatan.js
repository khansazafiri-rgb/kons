// JEMBATAN: menggantikan google.script.run. Kode halaman asli tetap memanggil
// api('apiKirimAbsen', ...) dan sejenisnya; di sini diterjemahkan ke
// /api/pcv/kpg/* di PocketBase, dengan bentuk jawaban yang sama seperti dulu.
// Ditempel ke halaman oleh index.js. "__HALAMAN__" diisi saat dirakit.
(function () {
  const HAL = '__HALAMAN__';
  const AKAR = '/api/pcv/kpg', STAF = '/api/collections/kpg_staf';
  const KUNCI = 'kpg_staf_auth'; // sesi yang sama dengan portal /pengajar
  const LS_HAL = { absensi: 'pcv_token', hrd: 'pcv_admin_token', dashboard: 'pcv_dash_token' }[HAL];
  const HABIS = 'SESI_HABIS';
  const BOOT = window.PCV_BOOT = {};

  // ---------------------------------------------------------------- portal
  // Absensi, HRD, dan dashboard hanya hidup di dalam portal /pengajar: portal yang
  // memegang login, menu, dan pesan galat. Dibuka langsung (tautan lama), alihkan.
  let PORTAL = null;
  try { PORTAL = window.parent !== window ? window.parent.PCV_PORTAL || null : null; } catch (e) { PORTAL = null; }
  const ALAMAT = { absensi: '/pengajar/absensi', hrd: '/pengajar/hrd', dashboard: '/pengajar/jadwal/tentor' }[HAL];
  if (ALAMAT && !PORTAL) { location.replace(ALAMAT + location.search); return; }
  if (PORTAL) document.documentElement.classList.add('di-portal');

  // ---------------------------------------------------------------- sesi
  let sesi = null;
  try { sesi = JSON.parse(localStorage.getItem(KUNCI)); } catch (e) { sesi = null; }
  if (!sesi || !sesi.token) sesi = null;
  function simpanSesi(r) {
    sesi = r ? { token: r.token, record: r.record } : null;
    try { if (sesi) localStorage.setItem(KUNCI, JSON.stringify(sesi)); else localStorage.removeItem(KUNCI); } catch (e) { /* mode privat */ }
  }

  // ---------------------------------------------------------------- panggilan
  function Galat(pesan, status) { const e = new Error(pesan); e.status = status; return e; }
  async function minta(url, opsi) {
    const o = opsi || {}, h = {};
    if (sesi) h.Authorization = sesi.token;
    let body;
    if (o.form) body = o.form;
    else if (o.body) { h['Content-Type'] = 'application/json'; body = JSON.stringify(o.body); }
    let r;
    try { r = await fetch(url, { method: o.method || (body ? 'POST' : 'GET'), headers: h, body }); }
    catch (e) { throw Galat('Tidak bisa terhubung ke server. Cek internet lalu coba lagi.', 0); }
    if (o.blob && r.ok) return r.blob();
    const isi = await r.json().catch(() => ({}));
    if (r.ok) return isi;
    if (r.status === 429) throw Galat('Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.', 429);
    throw Galat(isi.message || 'Server sedang bermasalah. Coba lagi.', r.status);
  }
  const kpg = async (path, opsi) => {
    try { return await minta(AKAR + path, opsi); } catch (e) {
      if (e.status === 401) throw sesiHabis();
      throw e;
    }
  };
  function sesiHabis() {
    simpanSesi(null);
    if (PORTAL) PORTAL.sesiHabis();
    return Galat(HABIS, 401);
  }
  const kirim = (path, body) => kpg(path, { method: 'POST', body: body || {} });
  const q = encodeURIComponent;
  /** Penolakan dari server -> {ok:false, pesan}, seperti dulu. */
  const jawab = async (janji) => {
    try { return Object.assign({ ok: true }, await janji); } catch (e) {
      if (e.message !== HABIS && e.status >= 400 && e.status < 500) return { ok: false, pesan: e.message };
      throw e;
    }
  };

  // Kirim ulang karena sinyal putus memakai kunci yang sama, jadi tidak dobel.
  let ulang = { sidik: '', kunci: '' };
  function kunciKirim(d) {
    const sidik = JSON.stringify(d);
    if (ulang.sidik !== sidik) {
      ulang = { sidik, kunci: window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(16).slice(2) };
    }
    return ulang.kunci;
  }

  // ---------------------------------------------------------------- hak
  const bolehBuka = (s) => (HAL === 'absensi' ? s.aktif && s.tentor : HAL === 'hrd' ? s.acc : HAL === 'dashboard' ? s.lihat && (s.aktif || s.hrd) : false);
  function alasanTolak(s) {
    if (!s.aktif && !s.hrd) return 'Web ini belum dibuka. Hubungi HRD.';
    if (HAL === 'absensi') return s.tentor ? 'Absensi belum dibuka. HRD perlu menyalakannya dulu di Setelan.'
      : 'Email ini bukan email tentor. Hubungi HRD.';
    return HAL === 'hrd' ? 'Email ini tidak punya akses HRD.' : 'Email ini belum punya akses dashboard.';
  }

  // ---------------------------------------------------------------- keluar
  const keluar = async () => { simpanSesi(null); if (PORTAL) PORTAL.sesiHabis(); return { ok: true }; };

  // ---------------------------------------------------------------- tentor
  const linkEvaluasi = (kode) => (kode ? location.origin + '/tentor/evaluasi.html?s=' + q(kode) : '');
  const profil = async () => { const r = await kpg('/tentor/boot'); return { ok: true, profil: r.profil, tentorLain: r.tentorLain }; };
  const buktiAsli = {}; // blob URL -> nama file di server
  const urlBukti = (id, nama) => AKAR + '/bukti/' + q(id) + '/' + q(nama);
  const ambilBlob = async (url) => {
    try { return await minta(url, { blob: true }); } catch (e) {
      if (e.status === 401) throw sesiHabis();
      throw e;
    }
  };

  function formAbsen(d) {
    const isi = Object.assign({}, d), form = new FormData();
    delete isi.files;
    isi.buktiLama = (d.buktiLama || []).map((u) => buktiAsli[u] || u);
    isi.kunciKirim = kunciKirim(d);
    form.append('data', JSON.stringify(isi));
    (d.files || []).forEach((f) => {
      const biner = atob(f.b64), b = new Uint8Array(biner.length);
      for (let i = 0; i < biner.length; i++) b[i] = biner.charCodeAt(i);
      form.append('bukti', new Blob([b], { type: f.mime }), f.name);
    });
    return form;
  }

  // ---------------------------------------------------------------- HRD
  const dua = (n) => String(n).padStart(2, '0');
  function waktuLapor(t) {
    const ms = Date.parse(String(t || '').replace(' ', 'T'));
    if (!ms) return '';
    const d = new Date(ms + 252e5); // WIB
    return dua(d.getUTCDate()) + '/' + dua(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear() + ' ' + dua(d.getUTCHours()) + ':' + dua(d.getUTCMinutes());
  }
  const absenHrd = (a) => Object.assign({}, a, {
    lapor: waktuLapor(a.lapor), bukti: a.bukti.map((n) => urlBukti(a.id, n)).concat(a.buktiLink || []),
  });

  // ---------------------------------------------------------------- dashboard
  let kunciTentor = {};
  const keKunci = (nama) => (nama === '-' || !nama ? nama : kunciTentor[nama] || nama);
  const denganKunci = (d) => Object.assign({}, d, { tentor: keKunci(d.tentor) });

  const API = {
    apiKeluar: keluar, apiAdminKeluar: keluar,

    apiProfil: profil,
    apiKirimAbsen: (t, d) => jawab(kpg('/tentor/absen', { method: 'POST', form: formAbsen(d) })
      .then((r) => { ulang = { sidik: '', kunci: '' }; return Object.assign(r, { linkEvaluasi: linkEvaluasi(r.kodeEvaluasi) }); })),
    apiEditAbsen: (t, id, d) => jawab(kpg('/tentor/absen/' + q(id), { method: 'POST', form: formAbsen(d) })),
    apiAmbilAbsen: (t, id) => jawab(kpg('/tentor/absen/' + q(id)).then(async (data) => {
      data.bukti = await Promise.all(data.bukti.map(async (nama) => {
        const u = URL.createObjectURL(await ambilBlob(urlBukti(id, nama)));
        buktiAsli[u] = nama;
        return u;
      }));
      return { data };
    })),
    apiRiwayat: async () => {
      const r = await kpg('/tentor/riwayat');
      r.daftar.forEach((a) => { a.linkEvaluasi = linkEvaluasi(a.kodeEvaluasi); });
      return Object.assign({ ok: true }, r);
    },

    apiKirimEvaluasi: (d) => jawab(kirim('/evaluasi', Object.assign({ kunciKirim: kunciKirim(d) }, d))),

    apiAdminBoot: async () => {
      const r = await kpg('/hrd/boot');
      return Object.assign({ ok: true }, r, { email: r.nama, urlSheet: '/pengajar/hrd', urlWeb: '/tentor/absensi.html' });
    },
    apiAdminAbsen: async (t, f) => {
      const r = await kpg('/hrd/absen?' + new URLSearchParams(f));
      return Object.assign({ ok: true }, r, { daftar: r.daftar.map(absenHrd) });
    },
    apiAdminBukti: async (t, url) => {
      if (url.indexOf(AKAR) !== 0) return { ok: true, src: '', link: url };
      const b = await ambilBlob(url), u = URL.createObjectURL(b);
      return { ok: true, src: /^image\/(jpe?g|png|gif|webp)/.test(b.type) ? u : '', link: u };
    },
    apiAdminSimpan: (t, id, d) => jawab(kirim('/hrd/absen/' + q(id), d).then((r) => ({ absen: absenHrd(r.absen) }))),
    apiAdminHapus: (t, id) => jawab(kpg('/hrd/absen/' + q(id), { method: 'DELETE' })),
    apiAdminSetujuiBanyak: (t, ids) => kirim('/hrd/setujui', { ids }),
    apiAdminRekap: async (t, per, tulis) => {
      const r = await jawab(kpg('/hrd/rekap?periode=' + q(per || '')));
      if (tulis && r.ok) await kirim('/hrd/google/laporan', {});
      return r;
    },
    apiAdminEvaluasi: () => kpg('/hrd/evaluasi'),
    apiAdminValidEvaluasi: (t, id, valid) => jawab(kirim('/hrd/evaluasi/' + q(id), { valid })),

    apiData: async () => {
      const d = await kpg('/dash').catch((e) => {
        if (e.status !== 403) throw e;
        if (PORTAL) PORTAL.ditolak(e.message);
        throw Galat(HABIS, 403);
      });
      Object.assign(BOOT, d.boot);
      kunciTentor = {};
      d.tentor.forEach((x) => { kunciTentor[x.nama] = x.kunci; });
      d.aku.email = (sesi && sesi.record && sesi.record.email) || d.aku.nama;
      d.sinkron = Object.assign({}, d.sinkron, { waktu: Date.parse((d.sinkron || {}).waktu) || 0 });
      if (d.aku.peran === 'HRD') d.urlSheet = '/pengajar/hrd/akses';
      return JSON.stringify(d);
    },
    apiKapasitas: (t, nama, nilai, catatan) => jawab(kirim('/dash/kapasitas', { tentor: keKunci(nama), nilai, catatan })),
    apiAlias: (t, tulis, nama) => jawab(kirim('/dash/alias', { tulis, tentor: keKunci(nama) })),
    apiNilai: (t, d) => kirim('/dash/nilai', denganKunci(d)),
    apiReschedule: (t, d) => jawab(kirim('/dash/reschedule', denganKunci(d))),
    apiBatalRs: (t, id) => jawab(kirim('/dash/reschedule/' + q(id) + '/batal')),
    apiPutuskan: (t, id, setuju, poin, catatan) => jawab(kirim('/dash/reschedule/' + q(id) + '/putuskan', { setuju, poin, catatan })),
    apiSinkron: () => jawab(kirim('/dash/sinkron')),
  };

  // google.script.run.withSuccessHandler(a).withFailureHandler(b)[fn](...)
  function jalur(ok, gagal) {
    return new Proxy({}, { get: (_, fn) => {
      if (fn === 'withSuccessHandler') return (f) => jalur(f, gagal);
      if (fn === 'withFailureHandler') return (f) => jalur(ok, f);
      return (...a) => { Promise.resolve().then(() => API[fn](...a)).then(ok, gagal); };
    } });
  }
  window.google = { script: { run: jalur(() => {}, () => {}) } };

  // ---------------------------------------------------------------- menu portal
  /**
   * Menu bawah halaman disembunyikan; portal yang menampilkannya sebagai tab.
   * Pindah tab = menekan tombol aslinya, dan perpindahan dari dalam halaman
   * (mis. "Isi absen sekarang") dilaporkan balik supaya tabnya ikut.
   */
  function sambungkanMenu() {
    const nav = document.getElementById('nav');
    const aktif = () => { const b = nav.querySelector('button.on'); return b ? b.dataset.go : null; };
    let siap = false;
    window.PCV_BUKA = (tampilan, paksa) => {
      const b = nav.querySelector('button[data-go="' + tampilan + '"]');
      if (b && (paksa || aktif() !== tampilan)) b.click();
    };
    function lapor() {
      if (nav.classList.contains('hidden')) return;
      if (!siap) {
        siap = true;
        const diminta = PORTAL.siap(HAL);
        if (diminta && diminta !== aktif()) { window.PCV_BUKA(diminta); return; }
      }
      const titik = {};
      nav.querySelectorAll('button[data-go]').forEach((b) => {
        const t = b.querySelector('.dot:not(.hidden)');
        if (t) titik[b.dataset.go] = t.textContent.trim() || '•';
      });
      PORTAL.tampilan(HAL, aktif(), titik);
    }
    new MutationObserver(lapor).observe(nav, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'] });
    lapor();
    // Tautan ke portal dari dalam halaman pindah di kerangkanya, bukan di bingkai.
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="/pengajar"]');
      if (a) { e.preventDefault(); PORTAL.pergi(a.getAttribute('href')); }
    });
  }

  // ---------------------------------------------------------------- mulai
  /** Sesinya milik portal: di sini hanya diperiksa dan disegarkan. */
  async function siapkanSesi() {
    if (!sesi) throw sesiHabis();
    try {
      simpanSesi(await minta(STAF + '/auth-refresh', { method: 'POST' }));
    } catch (e) {
      if (!e.status || e.status >= 500 || e.status === 429) throw e; // gangguan, bukan ditolak
      throw sesiHabis();
    }
    const s = await kpg('/saya');
    if (!bolehBuka(s)) { PORTAL.ditolak(alasanTolak(s)); return false; }
    // Manager tidak boleh menghapus absen atau menulis ke sheet: tombolnya disembunyikan.
    if (!s.hrd) document.documentElement.classList.add('bukan-hrd');
    try { localStorage.setItem(LS_HAL, 'staf'); } catch (e) { /* mode privat */ }
    return true;
  }

  async function mulai() {
    const cari = new URLSearchParams(location.search);
    const isi = HAL === 'evaluasi' ? await minta(AKAR + '/evaluasi?' + new URLSearchParams({ s: cari.get('s') || '', t: cari.get('t') || '' }))
      : HAL === 'dashboard' ? {} : await minta(AKAR + '/halaman');
    Object.assign(BOOT, isi);
    if (LS_HAL && !(await siapkanSesi())) return;
    // Halaman kembali ke layar login (tersembunyi) kalau data awalnya gagal dimuat.
    const vLogin = PORTAL && document.getElementById('vLogin');
    if (vLogin) {
      new MutationObserver(() => {
        if (!vLogin.classList.contains('hidden') && sesi) PORTAL.galat('Data belum bisa dimuat. Cek internet lalu coba lagi.');
      }).observe(vLogin, { attributes: true, attributeFilter: ['class'] });
    }
    const s = document.createElement('script');
    s.textContent = document.getElementById('kodeHalaman').textContent;
    document.body.appendChild(s);
    if (PORTAL) { sambungkanMenu(); PORTAL.mulai(); }
  }
  mulai().catch((e) => {
    if (e.message === HABIS) return;
    if (PORTAL) { PORTAL.galat(e.message); return; }
    const k = document.createElement('div');
    k.className = 'wrap';
    k.innerHTML = '<div class="glass" style="margin-top:28vh;text-align:center"><p></p><button class="btn btn-primary" type="button">Coba lagi</button></div>';
    k.querySelector('p').textContent = e.message;
    k.querySelector('button').onclick = () => location.reload();
    document.querySelectorAll('.wrap').forEach((w) => w.classList.add('hidden'));
    document.body.appendChild(k);
  });
})();
