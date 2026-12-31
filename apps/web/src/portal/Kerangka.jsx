// Kerangka portal: pemeriksaan sesi, kepala, tab, dan menu bawah.
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api, pesanGalat } from '@/lib/kepegawaian';
import pbs from './sesi';
import { useTampilan } from './tampilan';
import { MENU, TAB, alamatTab, tabUntuk } from './menu';
import { perintah } from './Bingkai';
import { Galat, Logo, Memuat, Pemberitahuan, TombolTema } from './Potongan';

const Konteks = createContext(null);
export const useStaf = () => useContext(Konteks);

export default function Kerangka() {
  const lokasi = useLocation();
  const navigate = useNavigate();
  const tampilan = useTampilan();
  const [saya, setSaya] = useState(null);
  const [keadaan, setKeadaan] = useState(() => (pbs.authStore.isValid ? 'memeriksa' : 'keluar'));
  const [galat, setGalat] = useState('');
  const [ulang, setUlang] = useState(0);
  const [titik, setTitik] = useState({});
  const sengaja = useRef(false);
  const pernahMasuk = useRef(pbs.authStore.token !== '');

  // Sesi dicabut (401), keluar di tab lain, atau dibuang halaman di bingkai.
  useEffect(() => pbs.authStore.onChange(() => { if (!pbs.authStore.isValid) setKeadaan('keluar'); }), []);
  // Token yang lewat masa berlakunya ketahuan saat pindah menu.
  useEffect(() => { if (!pbs.authStore.isValid) setKeadaan('keluar'); }, [lokasi.pathname]);

  useEffect(() => {
    if (!pbs.authStore.isValid) return undefined;
    let batal = false;
    (async () => {
      try {
        await pbs.collection('kpg_staf').authRefresh();
        const s = await api('/saya');
        if (batal) return;
        setSaya(s);
        setKeadaan('masuk');
      } catch (e) {
        if (batal) return;
        if ([401, 403, 404].includes(e?.status)) {
          pbs.authStore.clear();
          setKeadaan('keluar');
        } else {
          setGalat(pesanGalat(e));
          setKeadaan('galat');
        }
      }
    })();
    return () => { batal = true; };
  }, [ulang]);

  if (keadaan === 'keluar') {
    const ke = sengaja.current ? '' : `?ke=${encodeURIComponent(lokasi.pathname + lokasi.search)}`;
    return <Navigate to={`/pengajar/masuk${ke}`} state={{ habis: !sengaja.current && pernahMasuk.current }} replace />;
  }
  if (keadaan === 'memeriksa') return <><div className="sky" /><Memuat /></>;
  if (keadaan === 'galat') {
    return <><div className="sky" /><Galat pesan={galat} onUlang={() => { setKeadaan('memeriksa'); setUlang((n) => n + 1); }} /></>;
  }

  const keluar = () => { sengaja.current = true; pbs.authStore.clear(); };
  const [, , seksi = 'kinerja', slug = ''] = lokasi.pathname.split('/');
  const menu = MENU.filter((m) => m.boleh(saya));
  const tab = saya.aktif || saya.hrd ? tabUntuk(seksi, saya) : [];
  const huruf = (saya.tentor?.nama || saya.email || '?').charAt(0).toUpperCase();

  return (
    <Konteks.Provider value={{ saya, keluar, setTitik }}>
      <div className="portal">
        <div className="sky" />
        <header className="portal-kepala">
          <div className="wrap wide">
            <div className="topbar">
              <Link to="/pengajar" className="logo-dot" aria-label="Beranda portal"><Logo tampilan={tampilan} /></Link>
              <div className="pill">Portal Pengajar <small className="hidden sm:inline">{tampilan.brand || 'PCV Classroom'}</small></div>
              <div className="spacer" />
              <TombolTema />
              <Link to="/pengajar/akun" className="avatar" aria-label={`Akun ${saya.email}`} title={saya.email}>{huruf}</Link>
            </div>
            {tab.length > 1 && (
              <div className="portal-tab" role="tablist" aria-label="Bagian">
                {tab.map((t) => {
                  const aktif = slug === t.slug;
                  const n = titik[t.bingkai];
                  return (
                    <button key={t.slug} type="button" role="tab" aria-selected={aktif} className={`chip ${aktif ? 'on' : ''}`}
                      onClick={() => { if (aktif) perintah(t.bingkai, true); else navigate(alamatTab(seksi, t.slug)); }}>
                      {t.teks}{n && seksi === 'jadwal' && <em className="titik">{n}</em>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </header>

        <main className="portal-isi" id="isi">
          {saya.aktif || saya.hrd ? <Outlet /> : (
            <Pemberitahuan label="Portal Pengajar" judul="Belum dibuka." aksi={<button type="button" className="btn btn-ghost" onClick={keluar}>Keluar</button>}>
              HRD belum menyalakan portal ini. Coba lagi nanti atau hubungi HRD.
            </Pemberitahuan>
          )}
        </main>

        {(saya.aktif || saya.hrd) && menu.length > 0 && (
          <nav className="nav" aria-label="Menu portal">
            {menu.map((m) => {
              const aktif = m.id === seksi;
              return (
                <button key={m.id} type="button" className={aktif ? 'on' : ''} aria-label={m.teks} aria-current={aktif ? 'page' : undefined}
                  onClick={() => navigate(TAB[m.id] && aktif ? alamatTab(m.id, tabUntuk(m.id, saya)[0]?.slug) : m.ke)}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={m.ikon} /></svg>
                  <span>{m.teks}</span>
                </button>
              );
            })}
          </nav>
        )}
      </div>
    </Konteks.Provider>
  );
}
