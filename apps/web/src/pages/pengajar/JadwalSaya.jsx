// Jadwal tentor yang sedang masuk, dari kalender kelas & jadwal privat.
import React from 'react';
import { Link } from 'react-router-dom';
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

const kunciHari = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date(ms));
function kapan(ms) {
  const n = Math.round((Date.parse(kunciHari(ms)) - Date.parse(kunciHari(Date.now()))) / 86400000);
  return n <= 0 ? 'Hari ini' : n === 1 ? 'Besok' : `${n} hari lagi`;
}

/** Kartu paling atas di beranda tentor: kelas terdekat dan sesi yang belum diabsen. */
export function KelasBerikutnya({ jadwal, belumAbsen }) {
  const j = jadwal[0], jalan = j && j.mulai <= Date.now();
  return (
    <section className="glass" aria-label="Kelas berikutnya">
      <p className="eyebrow">{jalan ? 'Kelasmu sedang berjalan' : 'Kelasmu berikutnya'}</p>
      {!j && <p className="mt-2 muted">Belum ada jadwal mendatang atas namamu.</p>}
      {j && (
        <>
          <p className="headline">{jalan ? 'Sekarang' : kapan(j.mulai)}, {jamWib(j.mulai)} WIB</p>
          <p><b>{j.kelas}</b>{j.topik && <><br />{j.topik}</>}</p>
          <p className="muted small mt-1">{bagian(j.mulai, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, sampai {jamWib(j.selesai)} WIB
            {j.lokasi && !/^https?:/.test(j.lokasi) && <><br />{j.lokasi}{j.km ? `, ${j.km.replace('.', ',')} km dari FK UNAIR` : ''}</>}</p>
          <div className="mini-actions">
            {j.zoom && <a className="btn btn-sm btn-primary" href={j.zoom} target="_blank" rel="noopener noreferrer">Buka Zoom</a>}
            {j.loc === 'siswa' && j.lokasi && (
              <a className="btn btn-sm btn-primary" target="_blank" rel="noopener noreferrer" href={/^https?:/.test(j.lokasi) ? j.lokasi : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(j.lokasi)}`}>Buka lokasi</a>
            )}
            <Link className="btn btn-sm btn-ghost" to="/pengajar/jadwal/saya">Lihat semua jadwal</Link>
          </div>
        </>
      )}
      {belumAbsen.length > 0 && (
        <p className="hrd-note mt-3">Belum ada absen untuk {belumAbsen.map((x) => `${x.kelas} (${bagian(x.mulai, { weekday: 'short', day: 'numeric', month: 'short' })})`).join(', ')}. <Link className="link-btn" to="/pengajar/absensi/isi">Isi absen</Link></p>
      )}
    </section>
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
