// Nama, logo, warna, dan tema bawaan: dari Setelan yang sama dengan halaman tentor.
import { useEffect, useState } from 'react';
import { api } from '@/lib/kepegawaian';

const simpanan = () => { try { return localStorage.getItem('pcv_tema'); } catch { return null; } };

let janji = null;
function muat() {
  janji ||= api('/halaman').then((r) => {
    const t = r.tampilan || {};
    const gaya = document.documentElement.style;
    if (t.warnaUtama) gaya.setProperty('--brand', t.warnaUtama);
    if (t.warnaAksen) gaya.setProperty('--accent', t.warnaAksen);
    if (!simpanan() && t.temaDefault === 'Terang') document.documentElement.setAttribute('data-theme', 'light');
    if (!simpanan() && t.temaDefault === 'Gelap') document.documentElement.setAttribute('data-theme', 'dark');
    return t;
  }).catch(() => { janji = null; return {}; });
  return janji;
}

export function useTampilan() {
  const [t, setT] = useState({});
  useEffect(() => { let pakai = true; muat().then((x) => pakai && setT(x)); return () => { pakai = false; }; }, []);
  return t;
}

/** Ganti tema kerangka sekaligus halaman di dalam bingkai. */
export function gantiTema() {
  const t = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', t);
  try { localStorage.setItem('pcv_tema', t); } catch { /* mode privat */ }
  document.querySelector('iframe.portal-bingkai')?.contentDocument?.documentElement.setAttribute('data-theme', t);
}
