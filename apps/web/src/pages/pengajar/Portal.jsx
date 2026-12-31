// Kerangka portal pengajar (/pengajar): sesi sendiri dan menu sendiri, tanpa
// header web siswa. Bentuknya mengikuti OlimpShell, di atas latar kaca yang sama
// (index.css, blok GLASSMORPHISM). Hak tiap halaman tetap diperiksa server.
import React, { Suspense, createContext, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { BarChart3, CalendarDays, ClipboardCheck, LogOut, ShieldCheck, UserRound } from 'lucide-react';
import pbs from '@/lib/staffClient';
import { api, pesanGalat } from '@/lib/kepegawaian';
import { LogoPengajar, TombolTema, useKepalaPortal } from './kepala';

const Konteks = createContext(null);
export const useStaf = () => useContext(Konteks);

const menuUntuk = (saya) => [
  saya.tentor && { to: '/pengajar', label: 'Kinerja', Ikon: BarChart3, end: true },
  saya.tentor && { to: '/pengajar/absensi', label: 'Absensi', Ikon: ClipboardCheck },
  saya.lihat && { to: '/pengajar/jadwal', label: 'Jadwal tentor', Ikon: CalendarDays },
  saya.hrd && { to: '/pengajar/hrd', label: 'HRD', Ikon: ShieldCheck },
  { to: '/pengajar/akun', label: 'Akun', Ikon: UserRound },
].filter(Boolean);

export default function Portal() {
  useKepalaPortal();
  const lokasi = useLocation();
  const [saya, setSaya] = useState(null);
  const [keadaan, setKeadaan] = useState('memeriksa'); // memeriksa | masuk | keluar | galat
  const [galat, setGalat] = useState('');
  const [ulang, setUlang] = useState(0);

  useEffect(() => {
    let batal = false;
    (async () => {
      if (!pbs.authStore.isValid) return setKeadaan('keluar');
      try {
        await pbs.collection('kpg_staf').authRefresh();
        const s = await api('/saya');
        if (batal) return undefined;
        setSaya(s);
        setKeadaan('masuk');
      } catch (e) {
        if (batal) return undefined;
        if ([401, 403, 404].includes(e?.status)) {
          pbs.authStore.clear();
          setKeadaan('keluar');
        } else {
          setGalat(pesanGalat(e));
          setKeadaan('galat');
        }
      }
      return undefined;
    })();
    return () => { batal = true; };
  }, [ulang]);

  const tujuan = `/pengajar/masuk?ke=${encodeURIComponent(lokasi.pathname + lokasi.search)}`;
  if (keadaan === 'keluar') return <Navigate to={tujuan} replace />;
  if (keadaan === 'memeriksa') {
    return <div className="grid min-h-screen place-items-center bg-alba-50"><p className="animate-pulse text-sm font-semibold text-stone-400">Memuat…</p></div>;
  }
  if (keadaan === 'galat') {
    return (
      <div className="grid min-h-screen place-items-center bg-alba-50 px-6 text-center">
        <p className="text-sm text-stone-600">{galat} <button type="button" className="font-bold underline" onClick={() => { setKeadaan('memeriksa'); setUlang((n) => n + 1); }}>Coba lagi</button></p>
      </div>
    );
  }
  // Belum membuat kata sandi: selesaikan dulu di halaman masuk.
  if (!pbs.authStore.record?.sandiDibuat) return <Navigate to={tujuan} replace />;

  const menu = menuUntuk(saya);
  const keluar = () => { pbs.authStore.clear(); setKeadaan('keluar'); };
  const linkCls = ({ isActive }) =>
    `inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 transition-colors ${
      isActive ? 'bg-maroon-600 text-alba-50 shadow-sm' : 'text-stone-600 hover:bg-maroon-50 hover:text-maroon-600'
    }`;
  const tautan = menu.map(({ to, label, Ikon, end }) => (
    <NavLink key={to} to={to} end={end} className={linkCls}><Ikon size={14} aria-hidden />{label}</NavLink>
  ));

  return (
    <Konteks.Provider value={{ saya, keluar }}>
      <div className="min-h-screen bg-alba-50">
        <header className="kaca sticky top-0 z-20 border-b border-alba-200">
          {/* Garis emas tipis, penanda yang sama dengan Web Olimp: ini bukan web siswa. */}
          <div className="h-1 bg-gradient-to-r from-maroon-600 via-gold-400 to-maroon-600" />
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-8">
              <Link to="/pengajar" aria-label="Beranda portal pengajar"><LogoPengajar /></Link>
              <nav aria-label="Menu portal" className="hidden items-center gap-1 text-sm font-semibold md:flex">{tautan}</nav>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden max-w-[14rem] truncate text-xs font-semibold text-stone-500 lg:inline" title={saya.email}>{saya.email}</span>
              <TombolTema />
              <button type="button" onClick={keluar} title="Keluar"
                className="flex h-10 items-center gap-1.5 rounded-full border border-alba-300 px-3.5 text-xs font-semibold text-stone-600 transition-colors hover:border-maroon-300 hover:bg-maroon-50 hover:text-maroon-600 sm:h-8">
                <LogOut size={13} aria-hidden /><span className="hidden sm:inline">Keluar</span>
              </button>
            </div>
          </div>
          <nav aria-label="Menu portal (ponsel)" className="tanpa-scrollbar flex items-center gap-1 overflow-x-auto px-4 pb-2.5 text-xs font-semibold md:hidden">{tautan}</nav>
        </header>
        <main id="isi" className="pb-10">
          <Suspense fallback={<p className="animate-pulse p-6 text-sm font-semibold text-stone-400">Memuat…</p>}><Outlet /></Suspense>
        </main>
      </div>
    </Konteks.Provider>
  );
}
