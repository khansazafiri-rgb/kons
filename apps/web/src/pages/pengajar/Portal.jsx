// Kerangka portal pengajar (/pengajar): sesi sendiri, menu sendiri, tanpa
// header/footer web siswa. Hak tiap halaman tetap diperiksa server.
import React, { Suspense, createContext, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { BarChart3, CalendarDays, ClipboardCheck, LogOut, ShieldCheck, UserRound } from 'lucide-react';
import pbs from '@/lib/staffClient';
import { api, pesanGalat } from '@/lib/kepegawaian';

const Konteks = createContext(null);
export const useStaf = () => useContext(Konteks);

/** Judul tab & larangan indeks mesin pencari selama di portal. */
export function useKepalaPortal() {
  useEffect(() => {
    const judul = document.title;
    // Portal selalu terang; tema gelap web siswa dikembalikan saat keluar.
    const gelap = document.documentElement.classList.contains('dark');
    document.documentElement.classList.remove('dark');
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    document.title = 'PCV Pengajar';
    return () => {
      document.title = judul;
      meta.remove();
      if (gelap) document.documentElement.classList.add('dark');
    };
  }, []);
}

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
  if (keadaan === 'memeriksa') return <p className="grid min-h-screen animate-pulse place-items-center bg-stone-100 text-sm font-semibold text-stone-400">Memuat…</p>;
  if (keadaan === 'galat') {
    return (
      <div className="grid min-h-screen place-items-center bg-stone-100 px-6 text-center">
        <p className="text-sm text-stone-600">{galat} <button type="button" className="font-bold underline" onClick={() => { setKeadaan('memeriksa'); setUlang((n) => n + 1); }}>Coba lagi</button></p>
      </div>
    );
  }
  // Belum membuat kata sandi: selesaikan dulu di halaman masuk.
  if (!pbs.authStore.record?.sandiDibuat) return <Navigate to={tujuan} replace />;

  const menu = menuUntuk(saya);
  const keluar = () => { pbs.authStore.clear(); setKeadaan('keluar'); };
  const kelas = ({ isActive }) => `flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-bold ${isActive ? 'bg-white/10 text-gold-200' : 'text-stone-300 hover:bg-white/5'}`;

  return (
    <Konteks.Provider value={{ saya, keluar }}>
      <div className="min-h-screen bg-stone-100 lg:flex">
        <aside className="hidden w-60 shrink-0 flex-col bg-stone-900 p-4 lg:sticky lg:top-0 lg:flex lg:h-screen">
          <Link to="/pengajar" className="font-display text-lg font-semibold text-alba-50">PCV Pengajar</Link>
          <p className="text-[11px] text-stone-400">Portal internal staf</p>
          <nav aria-label="Menu portal" className="mt-6 flex flex-col gap-1">
            {menu.map(({ to, label, Ikon, end }) => (
              <NavLink key={to} to={to} end={end} className={kelas}><Ikon size={17} aria-hidden />{label}</NavLink>
            ))}
          </nav>
          <div className="mt-auto">
            <p className="truncate text-[11px] text-stone-400" title={saya.email}>{saya.email}</p>
            <button type="button" onClick={keluar} className="mt-1 flex items-center gap-2 py-1.5 text-[13px] font-bold text-stone-300 hover:text-alba-50"><LogOut size={15} aria-hidden />Keluar</button>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="flex items-center justify-between bg-stone-900 px-4 py-3 lg:hidden">
            <Link to="/pengajar" className="font-display text-base font-semibold text-alba-50">PCV Pengajar</Link>
            <button type="button" onClick={keluar} className="text-xs font-bold text-stone-300">Keluar</button>
          </header>
          <main id="isi" className="pb-24 lg:pb-8">
            <Suspense fallback={<p className="animate-pulse p-6 text-sm font-semibold text-stone-400">Memuat…</p>}><Outlet /></Suspense>
          </main>
        </div>

        <nav aria-label="Menu portal (ponsel)" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-stone-700 bg-stone-900 pb-[env(safe-area-inset-bottom)] lg:hidden">
          {menu.map(({ to, label, Ikon, end }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) => `flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-bold ${isActive ? 'text-gold-200' : 'text-stone-400'}`}>
              <Ikon size={19} aria-hidden /><span className="max-w-full truncate px-1">{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </Konteks.Provider>
  );
}
