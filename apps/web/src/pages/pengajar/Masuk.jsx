// Masuk portal pengajar: kata sandi, atau (pertama kali / lupa sandi) kode email
// lalu membuat kata sandi.
import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import pbs from '@/lib/staffClient';
import { kirim, pesanGalat } from '@/lib/kepegawaian';
import { LogoPengajar, TombolTema, useKepalaPortal } from './kepala';
import { Isian, KELAS_ISIAN, Pesan, Tombol } from '../kepegawaian/ui';

const staf = () => pbs.collection('kpg_staf');

export default function Masuk() {
  useKepalaPortal();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const ke = params.get('ke') || '';
  const tujuan = /^\/pengajar(\/(?!masuk)|\?|$)/.test(ke) ? ke : '/pengajar';
  // Sudah lewat kode tapi belum membuat sandi (mis. halaman dimuat ulang).
  const [langkah, setLangkah] = useState(pbs.authStore.isValid && !pbs.authStore.record?.sandiDibuat ? 'baru' : 'sandi');
  const [email, setEmail] = useState('');
  const [sandi, setSandi] = useState('');
  const [sandi2, setSandi2] = useState('');
  const [kode, setKode] = useState('');
  const [otpId, setOtpId] = useState('');
  const [galat, setGalat] = useState('');
  const [sibuk, setSibuk] = useState(false);

  const jalankan = async (e, fn, pesan) => {
    e.preventDefault();
    setSibuk(true);
    setGalat('');
    try {
      await fn();
    } catch (err) {
      setGalat((pesan && pesan(err)) || pesanGalat(err));
    } finally {
      setSibuk(false);
    }
  };
  const alamat = () => email.trim().toLowerCase();
  const ganti = (l) => { setGalat(''); setSandi(''); setSandi2(''); setKode(''); setLangkah(l); };
  const terlaluSering = (err) => err?.status === 429 && 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.';

  const masukSandi = (e) => jalankan(e, async () => {
    await staf().authWithPassword(alamat(), sandi);
    navigate(tujuan, { replace: true });
  }, (err) => terlaluSering(err) || (err?.status === 400 && 'Email atau kata sandi salah. Belum punya sandi? Pakai tombol di bawah.'));

  const mintaKode = (e) => jalankan(e, async () => {
    const r = await staf().requestOTP(alamat());
    setOtpId(r.otpId);
    ganti('kode');
  }, terlaluSering);

  const cekKode = (e) => jalankan(e, async () => {
    await staf().authWithOTP(otpId, kode.trim());
    ganti('baru');
  }, (err) => terlaluSering(err) || (err?.status === 400 && 'Kode salah atau sudah kedaluwarsa.'));

  const simpanSandi = (e) => jalankan(e, async () => {
    if (sandi !== sandi2) throw new Error('Kedua kata sandi tidak sama.');
    const r = await kirim('/staf/sandi', { sandi });
    pbs.authStore.save(r.token, r.record);
    navigate(tujuan, { replace: true });
  });

  const punyaSandi = !!pbs.authStore.record?.sandiDibuat;
  const tautan = 'mt-3 min-h-[44px] w-full text-center text-xs font-bold text-maroon-600 underline';

  return (
    // Susunannya mengikuti halaman login utama (LoginPage).
    <div className="grid min-h-screen bg-alba-50 lg:grid-cols-[1.1fr_1fr]">
      <div className="hidden flex-col justify-between bg-maroon-texture p-12 text-alba-50 lg:flex">
        <LogoPengajar light />
        <div>
          <h2 className="mb-5 max-w-md font-display text-4xl font-semibold leading-snug">Ruang kerja pengajar & staf PCV.</h2>
          <ul className="max-w-sm space-y-3 text-sm text-alba-200">
            {['Absensi mengajar dan status persetujuannya', 'Ringkasan kinerja dan jadwal mendatang', 'Panel HRD untuk yang diberi akses'].map((t) => (
              <li key={t} className="flex gap-3">
                <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-400" />{t}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-alba-200/80">© {new Date().getFullYear()} PCV Classroom, Surabaya</p>
      </div>

      <main id="isi" className="relative flex items-center justify-center px-5 py-10 sm:px-6">
        <div className="absolute right-4 top-4"><TombolTema /></div>
        <div className="w-full max-w-sm">
          <div className="mb-6 lg:hidden"><LogoPengajar /></div>
          <h1 className="font-display text-2xl font-semibold text-stone-800">Masuk ke Portal Pengajar</h1>
          <p className="mb-6 mt-1.5 text-sm text-stone-600">Khusus pengajar & staf PCV Classroom. Siswa masuk lewat web siswa.</p>
          <div className="space-y-3">
          <Pesan jenis="galat">{galat}</Pesan>

          {langkah === 'sandi' && (
            <form onSubmit={masukSandi} className="space-y-3">
              <Isian label="Email"><input type="email" required autoComplete="username" className={KELAS_ISIAN} value={email} onChange={(e) => setEmail(e.target.value)} /></Isian>
              <Isian label="Kata sandi"><input type="password" required autoComplete="current-password" className={KELAS_ISIAN} value={sandi} onChange={(e) => setSandi(e.target.value)} /></Isian>
              <Tombol type="submit" className="w-full" disabled={sibuk}>Masuk</Tombol>
              <button type="button" className={tautan} onClick={() => ganti('email')}>Pertama kali masuk / lupa sandi</button>
            </form>
          )}

          {langkah === 'email' && (
            <form onSubmit={mintaKode} className="space-y-3">
              <p className="text-sm text-stone-600">Masukkan email yang terdaftar di PCV. Kami kirim kode 6 angka ke sana.</p>
              <Isian label="Email"><input type="email" required autoFocus autoComplete="username" className={KELAS_ISIAN} value={email} onChange={(e) => setEmail(e.target.value)} /></Isian>
              <Tombol type="submit" className="w-full" disabled={sibuk}>{sibuk ? 'Mengirim…' : 'Kirim kode'}</Tombol>
              <button type="button" className={tautan} onClick={() => ganti('sandi')}>Kembali</button>
            </form>
          )}

          {langkah === 'kode' && (
            <form onSubmit={cekKode} className="space-y-3">
              <p className="text-sm text-stone-600">Kalau <b>{alamat()}</b> terdaftar, kode sudah dikirim. Cek juga folder spam. Berlaku 10 menit.</p>
              <Isian label="Kode 6 angka">
                <input inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus
                  className={`${KELAS_ISIAN} text-center text-xl tracking-[0.4em]`} value={kode} onChange={(e) => setKode(e.target.value.replace(/\D/g, ''))} />
              </Isian>
              <Tombol type="submit" className="w-full" disabled={sibuk || kode.length !== 6}>Lanjut</Tombol>
              <button type="button" className={tautan} onClick={() => ganti('email')}>Tidak dapat kode? Kirim ulang</button>
            </form>
          )}

          {langkah === 'baru' && (
            <form onSubmit={simpanSandi} className="space-y-3">
              <p className="text-sm text-stone-600">Buat kata sandi untuk <b>{pbs.authStore.record?.email}</b>. Lain kali cukup masuk pakai sandi ini.</p>
              <Isian label="Kata sandi baru" ket="Minimal 8 karakter."><input type="password" required minLength={8} maxLength={70} autoComplete="new-password" className={KELAS_ISIAN} value={sandi} onChange={(e) => setSandi(e.target.value)} /></Isian>
              <Isian label="Ulangi kata sandi"><input type="password" required minLength={8} maxLength={70} autoComplete="new-password" className={KELAS_ISIAN} value={sandi2} onChange={(e) => setSandi2(e.target.value)} /></Isian>
              <Tombol type="submit" className="w-full" disabled={sibuk}>Simpan & masuk</Tombol>
              {punyaSandi && <button type="button" className={tautan} onClick={() => navigate(tujuan, { replace: true })}>Lewati, pakai sandi lama</button>}
            </form>
          )}
          </div>
        </div>
      </main>
    </div>
  );
}
