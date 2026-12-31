// Halaman tentor/HRD asli di dalam portal. Kontraknya (window.PCV_PORTAL) dipakai
// plugins/web-tentor/jembatan.js; perintah ke halaman lewat PCV_BUKA(tampilan).
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import pbs from './sesi';
import { Galat, Memuat, Pemberitahuan } from './Potongan';

export const perintah = (tampilan, paksa) => document.querySelector('iframe.portal-bingkai')?.contentWindow?.PCV_BUKA?.(tampilan, paksa);

export default function Bingkai({ hal, judul, tampilan, cari = '', onTampilan }) {
  const navigate = useNavigate();
  const [keadaan, setKeadaan] = useState({ jenis: 'memuat' });
  const [ke, setKe] = useState(0);
  // Alamat bingkai tetap selama halaman yang sama, supaya isian tidak hilang saat pindah tab.
  const [alamat] = useState(() => `/tentor/${hal}.html${cari}`);
  const terkini = useRef({});
  terkini.current = { tampilan, onTampilan, navigate };

  useLayoutEffect(() => {
    window.PCV_PORTAL = {
      mulai: () => setKeadaan({ jenis: 'siap' }),
      siap: () => terkini.current.tampilan,
      tampilan: (_, v, titik) => terkini.current.onTampilan(v, titik),
      sesiHabis: () => pbs.authStore.clear(),
      ditolak: (pesan) => setKeadaan({ jenis: 'ditolak', pesan }),
      galat: (pesan) => setKeadaan({ jenis: 'galat', pesan }),
      pergi: (href) => terkini.current.navigate(href),
    };
    return () => { delete window.PCV_PORTAL; };
  }, []);

  useEffect(() => { perintah(tampilan); }, [tampilan]);

  const ulang = () => { setKeadaan({ jenis: 'memuat' }); setKe((n) => n + 1); };
  return (
    <>
      {keadaan.jenis === 'memuat' && <div className="portal-tunggu"><Memuat /></div>}
      {keadaan.jenis === 'galat' && <Galat pesan={keadaan.pesan} onUlang={ulang} />}
      {keadaan.jenis === 'ditolak' && (
        <Pemberitahuan label="Akses" judul="Tidak bisa dibuka." aksi={<button type="button" className="btn btn-ghost" onClick={ulang}>Periksa lagi</button>}>
          {keadaan.pesan}
        </Pemberitahuan>
      )}
      {(keadaan.jenis === 'memuat' || keadaan.jenis === 'siap') && <iframe key={ke} className="portal-bingkai" title={judul} src={alamat} />}
    </>
  );
}
