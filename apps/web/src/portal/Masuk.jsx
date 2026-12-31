// Satu-satunya halaman masuk portal. Pertama kali / lupa sandi: kode lewat email
// lalu membuat kata sandi; berikutnya cukup kata sandi.
import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { kirim as kirimKpg, pesanGalat } from '@/lib/kepegawaian';
import pbs, { tujuanAman } from './sesi';
import { useTampilan } from './tampilan';
import { Logo, Memuat, PANAH, TombolTema } from './Potongan';

const staf = () => pbs.collection('kpg_staf');

export default function Masuk() {
  const tampilan = useTampilan();
  const navigate = useNavigate();
  const [cari] = useSearchParams();
  const habis = useLocation().state?.habis;
  const [langkah, setLangkah] = useState(() => (pbs.authStore.isValid ? 'memeriksa' : 'masuk'));
  const [f, setF] = useState({ email: '', sandi: '', kode: '', baru: '', ulang: '' });
  const [otpId, setOtpId] = useState('');
  const [galat, setGalat] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const email = f.email.trim().toLowerCase();
  const selesai = () => navigate(tujuanAman(cari.get('ke')), { replace: true });
  const pindah = (ke) => { setGalat(''); setLangkah(ke); };

  // Sudah masuk: tidak diminta apa pun lagi.
  useEffect(() => {
    if (langkah !== 'memeriksa') return;
    staf().authRefresh().then(selesai, (e) => {
      if ([401, 403, 404].includes(e?.status)) pbs.authStore.clear();
      else setGalat(pesanGalat(e));
      setLangkah('masuk');
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const kirim = (fn, pesan400) => async (e) => {
    e.preventDefault();
    setSibuk(true);
    setGalat('');
    try {
      await fn();
    } catch (err) {
      if (err?.status === 429) setGalat('Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.');
      else setGalat(err?.status === 400 && pesan400 ? pesan400 : pesanGalat(err));
    }
    setSibuk(false);
  };
  const masuk = kirim(async () => {
    pbs.authStore.clear();
    await staf().authWithPassword(email, f.sandi);
    selesai();
  }, 'Email atau kata sandi salah. Belum punya sandi? Pakai tautan di bawah.');
  const mintaKode = kirim(async () => {
    pbs.authStore.clear();
    const r = await staf().requestOTP(email);
    setOtpId(r.otpId);
    setF((x) => ({ ...x, kode: '' }));
    pindah('kode');
  });
  const cekKode = kirim(async () => {
    await staf().authWithOTP(otpId, f.kode.replace(/\D/g, ''));
    pindah('sandi');
  }, 'Kode salah atau sudah kedaluwarsa.');
  const simpanSandi = kirim(async () => {
    if (f.baru !== f.ulang) throw new Error('Kedua kata sandi tidak sama.');
    const r = await kirimKpg('/staf/sandi', { sandi: f.baru });
    pbs.authStore.save(r.token, r.record);
    selesai();
  });

  const kepala = (nomor) => <div className="card-head"><span>Portal Pengajar</span><b>{nomor}</b></div>;
  const tombol = (teks) => <button className="btn btn-primary" type="submit" disabled={sibuk}>{sibuk ? <span className="spin" /> : null}{teks} {PANAH}</button>;
  const tautan = (teks, ke) => <div className="center" style={{ marginTop: 14 }}><button type="button" className="link-btn" onClick={() => pindah(ke)}>{teks}</button></div>;

  return (
    <>
      <div className="sky" />
      <div className="wrap">
        <div className="topbar">
          <div className="logo-dot"><Logo tampilan={tampilan} /></div>
          <div className="pill">{tampilan.brand || 'PCV Classroom'}</div>
          <div className="spacer" />
          <TombolTema />
        </div>
        <h1 className="greet">Selamat datang,<br /><b>Tim PCV</b> 👋</h1>
        <div className="glass">
          {habis && !galat && <p className="banner" role="status">Sesimu sudah habis. Masuk lagi, lalu kamu kembali ke halaman tadi.</p>}
          {galat && <p className="tgl-info" role="alert" id="galat" style={{ margin: '0 0 14px' }}>{galat}</p>}
          {langkah === 'memeriksa' && <Memuat />}

          {langkah === 'masuk' && (
            <form id="fMasuk" onSubmit={masuk}>
              {kepala('+Login')}
              <div className="headline" style={{ fontSize: 28 }}>Masuk dengan<br />email PCV kamu.</div>
              <div className="field" style={{ marginTop: 18 }}><input type="email" id="inEmail" placeholder="nama@gmail.com" autoComplete="username" aria-label="Email" required value={f.email} onChange={set('email')} /></div>
              <div className="field"><input type="password" id="inSandi" placeholder="Kata sandi" autoComplete="current-password" aria-label="Kata sandi" required value={f.sandi} onChange={set('sandi')} /></div>
              {tombol('Masuk')}
              {tautan('Pertama kali masuk / lupa sandi', 'email')}
            </form>
          )}
          {langkah === 'email' && (
            <form id="fEmail" onSubmit={mintaKode}>
              {kepala('1 / 3')}
              <div className="headline" style={{ fontSize: 28 }}>Minta kode<br />lewat email.</div>
              <p className="muted small" style={{ margin: '0 0 18px' }}>Kami kirim kode 6 digit ke email yang terdaftar di HRD.</p>
              <div className="field"><input type="email" id="inEmail2" placeholder="nama@gmail.com" autoComplete="username" aria-label="Email" required value={f.email} onChange={set('email')} /></div>
              {tombol('Kirim kode')}
              {tautan('Sudah punya kata sandi', 'masuk')}
            </form>
          )}
          {langkah === 'kode' && (
            <form id="fKode" onSubmit={cekKode}>
              {kepala('2 / 3')}
              <p className="small">Kalau {email} terdaftar, kode 6 digit sudah dikirim ke sana. Cek juga folder Spam. Berlaku 10 menit.</p>
              <div className="field"><input type="text" id="inKode" className="otp" maxLength={6} inputMode="numeric" autoComplete="one-time-code" placeholder="••••••" aria-label="Kode" required value={f.kode} onChange={set('kode')} /></div>
              {tombol('Lanjut')}
              {tautan('Ganti email / kirim ulang kode', 'email')}
            </form>
          )}
          {langkah === 'sandi' && (
            <form id="fSandi" onSubmit={simpanSandi}>
              {kepala('3 / 3')}
              <div className="headline" style={{ fontSize: 28 }}>Buat kata<br />sandimu.</div>
              <p className="muted small" style={{ margin: '0 0 18px' }}>Untuk {email}. Lain kali cukup masuk pakai sandi ini.</p>
              <div className="field"><input type="password" id="inBaru" placeholder="Kata sandi baru (min. 8)" minLength={8} maxLength={70} autoComplete="new-password" aria-label="Kata sandi baru" required value={f.baru} onChange={set('baru')} /></div>
              <div className="field"><input type="password" id="inUlang" placeholder="Ulangi kata sandi" minLength={8} maxLength={70} autoComplete="new-password" aria-label="Ulangi kata sandi" required value={f.ulang} onChange={set('ulang')} /></div>
              {tombol('Simpan & masuk')}
            </form>
          )}
        </div>
        {tampilan.waHrd && <div className="foot">Butuh bantuan? <a href={`https://wa.me/${tampilan.waHrd}`} target="_blank" rel="noopener noreferrer">Hubungi HRD</a></div>}
      </div>
    </>
  );
}
