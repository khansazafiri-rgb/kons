// Panel HRD: siapa yang bisa masuk portal pengajar, dan akses HRD / Input / Lihat.
import React, { useState } from 'react';
import { kirim, pesanGalat, useData } from '@/lib/kepegawaian';
import { Isian, Kartu, KELAS_ISIAN, Lencana, Pesan, Status, Tombol } from './ui';

function BarisTentor({ t }) {
  return (
    <li className="py-2.5 text-sm">
      <p className="font-bold text-stone-800">{t.nama} {!t.aktif && <Lencana>nonaktif</Lencana>}</p>
      <p className="text-xs text-stone-500">{t.email || 'tanpa email'}{t.semester ? ` · semester ${t.semester}` : ''}</p>
      <div className="mt-1">
        {!t.aktif ? <Lencana>tidak bisa masuk</Lencana>
          : !t.email ? <Lencana warna="bg-red-100 text-red-700">Isi email di Staff Database</Lencana>
            : t.emailGanda ? <Lencana warna="bg-red-100 text-red-700">Email dipakai dua tentor</Lencana>
              : t.akun?.sandiDibuat ? <Lencana warna="bg-green-100 text-green-800">Sudah punya sandi</Lencana>
                : t.akun?.sudahMasuk ? <Lencana warna="bg-gold-100 text-gold-600">Belum membuat sandi</Lencana>
                  : <Lencana>Belum pernah masuk</Lencana>}
      </div>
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
  const atur = (isi) => jalankan(async () => {
    await kirim('/hrd/akses', isi);
    setF((x) => ({ ...x, email: '' }));
  }, akses.muat);
  const belum = tentor.data?.daftar.filter((t) => t.aktif && !t.akun?.sudahMasuk).length || 0;

  return (
    <>
      <Pesan jenis="galat">{galat}</Pesan>
      <Kartu judul="Akses panel">
        <p className="mb-3 text-xs text-stone-500">HRD: seluruh panel ini. Input: mencatat reschedule di Jadwal Tentor. Lihat: hanya membaca.</p>
        <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); atur(f); }}>
          <Isian label="Email">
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
            <li key={a.email} className="flex items-center justify-between gap-2 py-2">
              <span className="min-w-0 break-all text-stone-700">{a.email} <Lencana>{a.peran}</Lencana> {!a.sudahMasuk && <span className="text-xs text-stone-400">belum pernah masuk</span>}</span>
              <Tombol kecil gaya="bahaya" onClick={() => window.confirm(`Cabut akses ${a.email}?`) && atur({ email: a.email, peran: '' })}>Cabut</Tombol>
            </li>
          ))}
        </ul>
      </Kartu>
      <Kartu judul={`Tentor (${belum} belum pernah masuk)`}>
        <p className="mb-2 text-xs text-stone-500">
          Tentor masuk di {window.location.origin}/pengajar memakai email di Staff Database: minta kode lewat email, lalu membuat kata sandi. Email diubah di Staff Database, lalu sinkronkan di Setelan.
        </p>
        <Status {...tentor} onUlang={tentor.muat} />
        <ul className="divide-y divide-alba-200">
          {tentor.data?.daftar.map((t) => <BarisTentor key={t.kunci} t={t} />)}
        </ul>
      </Kartu>
    </>
  );
}
