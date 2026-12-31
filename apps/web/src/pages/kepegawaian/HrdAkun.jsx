// Panel HRD: menautkan tentor ke akun PCV, dan memberi akses HRD / Input / Lihat.
import React, { useState } from 'react';
import { kirim, pesanGalat, useData } from '@/lib/kepegawaian';
import { Isian, Kartu, KELAS_ISIAN, Lencana, Pesan, Status, Tombol } from './ui';

function BarisTentor({ t, onTaut }) {
  const [email, setEmail] = useState('');
  return (
    <li className="py-3 text-sm">
      <p className="font-bold text-stone-800">{t.nama} {!t.aktif && <Lencana>nonaktif</Lencana>}</p>
      <p className="text-xs text-stone-500">{t.email || 'tanpa email'}{t.semester ? ` · semester ${t.semester}` : ''}</p>
      {t.tertaut ? (
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <Lencana warna="bg-green-100 text-green-800">Tertaut: {t.tertaut.email}</Lencana>
          <Tombol kecil gaya="garis" onClick={() => window.confirm(`Putus tautan akun ${t.nama}?`) && onTaut(t.kunci, '')}>Putus</Tombol>
        </div>
      ) : (
        <div className="mt-1.5 space-y-1.5">
          {t.calon && (
            <p className="text-xs text-stone-600">
              Ada akun dengan email itu: {t.calon.nama || t.calon.email} · {t.calon.peran}
              {t.calon.terverifikasi ? ' · email terverifikasi' : ' · email BELUM terverifikasi'}
              {t.calon.menunggu ? ' · pendaftaran menunggu ACC' : ''}
              <Tombol kecil className="ml-2" onClick={() => window.confirm(
                `Tautkan ${t.nama} ke akun ${t.calon.email}? Pemilik akun itu akan bisa melihat honor dan rating tentor ini.`,
              ) && onTaut(t.kunci, t.calon.id)}>Tautkan</Tombol>
            </p>
          )}
          <div className="flex gap-2">
            <input aria-label={`Email akun untuk ${t.nama}`} type="email" className={`${KELAS_ISIAN} max-w-xs`} placeholder="email akun PCV lain"
              value={email} onChange={(e) => setEmail(e.target.value)} />
            <Tombol kecil gaya="garis" disabled={!email} onClick={() => onTaut(t.kunci, email.trim())}>Tautkan</Tombol>
          </div>
        </div>
      )}
    </li>
  );
}

export default function HrdAkun() {
  const tentor = useData('/hrd/tentor');
  const akses = useData('/hrd/akses');
  const [f, setF] = useState({ email: '', peran: 'INPUT' });
  const [galat, setGalat] = useState('');

  const jalankan = async (fn, ulang) => {
    try {
      await fn();
      setGalat('');
      ulang();
    } catch (e) {
      setGalat(pesanGalat(e));
    }
  };
  const taut = (kunci, user) => jalankan(() => kirim('/hrd/tautkan', { tentor: kunci, user }), tentor.muat);
  const atur = (isi) => jalankan(async () => {
    await kirim('/hrd/akses', isi);
    setF((x) => ({ ...x, email: '' }));
  }, akses.muat);
  const belum = tentor.data?.daftar.filter((t) => !t.tertaut).length || 0;

  return (
    <>
      <Pesan jenis="galat">{galat}</Pesan>
      <Kartu judul="Akses panel">
        <p className="mb-3 text-xs text-stone-500">HRD: seluruh panel ini. Input: mencatat reschedule di Dashboard Tentor. Lihat: hanya membaca dashboard.</p>
        <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); atur(f); }}>
          <Isian label="Email akun PCV">
            <input type="email" required className={KELAS_ISIAN} value={f.email} onChange={(e) => setF((x) => ({ ...x, email: e.target.value }))} />
          </Isian>
          <Isian label="Peran">
            <select className={KELAS_ISIAN} value={f.peran} onChange={(e) => setF((x) => ({ ...x, peran: e.target.value }))}>
              <option value="HRD">HRD</option><option value="INPUT">Input</option><option value="LIHAT">Lihat</option>
            </select>
          </Isian>
          <Tombol type="submit">Beri akses</Tombol>
        </form>
        <Status {...akses} onUlang={akses.muat} />
        <ul className="mt-3 divide-y divide-alba-200 text-sm">
          {akses.data?.daftar.map((a) => (
            <li key={a.user} className="flex items-center justify-between gap-2 py-2">
              <span className="text-stone-700">{a.nama || a.email} <span className="text-xs text-stone-400">{a.email}</span> <Lencana>{a.peran}</Lencana></span>
              <Tombol kecil gaya="bahaya" onClick={() => window.confirm(`Cabut akses ${a.email || a.nama}?`) && atur({ user: a.user, peran: '' })}>Cabut</Tombol>
            </li>
          ))}
        </ul>
      </Kartu>
      <Kartu judul={`Akun tentor (${belum} belum tertaut)`}>
        <p className="mb-2 text-xs text-stone-500">
          Tentor baru bisa absen setelah ditautkan ke akun PCV miliknya. Pastikan akunnya benar, karena siapa pun bisa mendaftar dengan email yang belum diverifikasi.
        </p>
        <Status {...tentor} onUlang={tentor.muat} />
        <ul className="divide-y divide-alba-200">
          {tentor.data?.daftar.map((t) => <BarisTentor key={t.kunci} t={t} onTaut={taut} />)}
        </ul>
      </Kartu>
    </>
  );
}
