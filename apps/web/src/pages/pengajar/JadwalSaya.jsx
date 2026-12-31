// Jadwal tentor yang sedang masuk, dari kalender kelas & jadwal privat.
import React from 'react';
import { useData } from '@/lib/kepegawaian';
import { Bingkai, Status } from '../kepegawaian/ui';

const bagian = (ms, opsi) => new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', ...opsi }).format(new Date(ms));
export const jamWib = (ms) => bagian(ms, { hour: '2-digit', minute: '2-digit' });

export function DaftarJadwal({ jadwal }) {
  if (!jadwal.length) return <p className="muted small">Tidak ada jadwal mendatang yang terbaca atas namamu.</p>;
  return (
    <div>
      {jadwal.map((j) => (
        <div className="item" key={`${j.mulai}-${j.kelas}-${j.topik}`}>
          <div className="date"><b>{bagian(j.mulai, { day: 'numeric' })}</b><span>{bagian(j.mulai, { month: 'short' })}</span></div>
          <div className="body">
            <div className="t">{j.kelas}</div>
            <div className="s">{bagian(j.mulai, { weekday: 'long' })} {jamWib(j.mulai)}–{jamWib(j.selesai)}{[j.topik, j.lokasi].filter(Boolean).map((x) => ` · ${x}`)}</div>
          </div>
          {j.jenis && <div className="r"><span className="badge b-wait">{j.jenis}</span></div>}
        </div>
      ))}
    </div>
  );
}

export default function JadwalSaya() {
  const d = useData('/tentor/kinerja');
  return (
    <Bingkai judul="Jadwal" sorot="saya" keterangan="10 jadwal terdekat. Waktu Indonesia Barat.">
      <Status {...d} onUlang={d.muat} />
      {d.data && <section className="glass"><DaftarJadwal jadwal={d.data.jadwal} /></section>}
    </Bingkai>
  );
}
