// Potongan bersama kerangka portal: logo, tema, dan judul tab.
import React, { useEffect, useState } from 'react';
import { GraduationCap, Moon, Sun } from 'lucide-react';

/** Logo sebentuk dengan logo PCV & Web Olimp, supaya jelas ini "web" pengajar. */
export function LogoPengajar({ light = false }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className={`flex h-8 w-8 items-center justify-center rounded-lg shadow-sm ${light ? 'bg-gold-400 text-maroon-900' : 'bg-maroon-600 text-gold-200'}`}>
        <GraduationCap size={17} aria-hidden />
      </span>
      <span className="font-display text-base font-semibold tracking-tight">
        <span className={light ? 'text-alba-50' : 'text-maroon-600'}>PCV</span>{' '}
        <span className={light ? 'text-gold-200' : 'text-stone-800'}>Pengajar</span>
      </span>
    </span>
  );
}

/** Tema terang/gelap, satu pilihan dengan web siswa & Web Olimp (pcv_theme). */
export function TombolTema() {
  const [dark, setDark] = useState(() => localStorage.getItem('pcv_theme') === 'dark');
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('pcv_theme', dark ? 'dark' : 'light');
  }, [dark]);
  return (
    <button type="button" onClick={() => setDark((d) => !d)}
      title={dark ? 'Mode terang' : 'Mode gelap'} aria-label={dark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-alba-300 text-stone-500 transition-colors hover:border-maroon-300 hover:bg-maroon-50 hover:text-maroon-600 sm:h-8 sm:w-8">
      {dark ? <Sun size={14} /> : <Moon size={14} />}
    </button>
  );
}

/** Judul tab & larangan indeks mesin pencari selama di portal. */
export function useKepalaPortal() {
  useEffect(() => {
    const judul = document.title;
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    document.title = 'PCV Pengajar';
    return () => { document.title = judul; meta.remove(); };
  }, []);
}
