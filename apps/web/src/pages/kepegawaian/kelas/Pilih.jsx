// Isian ketik-lalu-pilih. opsi: [{id, teks, ket?, grup?, isi?}]. Bebas = teks di luar daftar diterima.
import React, { useId, useMemo, useState } from 'react';

const cocok = (o, q) => q.toLowerCase().split(/\s+/).every((w) => `${o.teks} ${o.ket || ''} ${o.cari || ''}`.toLowerCase().includes(w));

export default function Pilih({ label, nilai, opsi, onTeks, onPilih, placeholder, ket, wajib = true }) {
  const id = useId();
  const [buka, setBuka] = useState(false);
  const [aktif, setAktif] = useState(-1);
  const [ketik, setKetik] = useState(false);
  const daftar = useMemo(() => (ketik && nilai.trim() ? opsi.filter((o) => cocok(o, nilai.trim())) : opsi).slice(0, 60), [opsi, nilai, ketik]);
  const pilih = (o) => { onPilih(o); setBuka(false); setAktif(-1); setKetik(false); };
  const tombol = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setBuka(true);
      const n = Math.max(0, Math.min(daftar.length - 1, aktif + (e.key === 'ArrowDown' ? 1 : -1)));
      setAktif(n);
      document.getElementById(`${id}-${n}`)?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && buka && daftar[aktif]) { e.preventDefault(); pilih(daftar[aktif]); } else if (e.key === 'Escape' && buka) { e.preventDefault(); e.stopPropagation(); setBuka(false); }
  };
  return (
    <div className="kelas-pilih">
      <label className="mb-2 block text-sm font-semibold" htmlFor={id}>{label}</label>
      <input id={id} type="text" role="combobox" autoComplete="off" aria-expanded={buka} aria-controls={`${id}-daftar`} aria-autocomplete="list"
        aria-activedescendant={buka && aktif >= 0 ? `${id}-${aktif}` : undefined} required={wajib} placeholder={placeholder} value={nilai}
        onChange={(e) => { onTeks(e.target.value); setKetik(true); setBuka(true); setAktif(-1); }}
        onFocus={() => setBuka(true)} onClick={() => setBuka(true)} onBlur={() => { setBuka(false); setKetik(false); }} onKeyDown={tombol} />
      {buka && daftar.length > 0 && (
        <ul id={`${id}-daftar`} role="listbox" aria-label={label}>
          {daftar.map((o, i) => (
            <React.Fragment key={`${o.grup || ''}${o.id}`}>
              {o.grup && o.grup !== daftar[i - 1]?.grup && <li role="presentation" className="kelas-grup">{o.grup}</li>}
              <li id={`${id}-${i}`} role="option" aria-selected={i === aktif} onMouseDown={(e) => { e.preventDefault(); pilih(o); }}>
                <span>{o.teks}</span>{o.ket && <small>{o.ket}</small>}
              </li>
            </React.Fragment>
          ))}
        </ul>
      )}
      {ket && <span className="help block">{ket}</span>}
    </div>
  );
}
