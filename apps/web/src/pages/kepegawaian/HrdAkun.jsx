// Panel HRD: peran staf (hanya CEO & Web Developer yang mengubah) dan status masuk tiap tentor.
import React, { useState } from 'react';
import { kirim, pesanGalat, useData } from '@/lib/kepegawaian';
import { Isian, Kartu, Lencana, Pesan, Status, Tombol } from './ui';
import { NAMA_PERAN, PERAN_PORTAL } from '@/portal/menu';
import { useStaf } from '@/portal/Kerangka';

function BarisTentor({ t }) {
  return (
    <li className="py-2.5 text-sm">
      <p className="font-bold ">{t.nama} {!t.aktif && <Lencana>nonaktif</Lencana>}</p>
      <p className="text-xs muted">{t.email || 'tanpa email'}{t.semester ? ` · semester ${t.semester}` : ''}</p>
      <div className="mt-1">
        {!t.aktif ? <Lencana>tidak bisa masuk</Lencana>
          : !t.email ? <Lencana jenis="no">Isi email di Staff Database</Lencana>
            : t.emailGanda ? <Lencana jenis="no">Email dipakai dua tentor</Lencana>
              : t.akun?.sandiDibuat ? <Lencana jenis="ok">Sudah punya sandi</Lencana>
                : t.akun?.sudahMasuk ? <Lencana jenis="rev">Belum membuat sandi</Lencana>
                  : <Lencana>Belum pernah masuk</Lencana>}
      </div>
    </li>
  );
}

export default function HrdAkun() {
  const { saya } = useStaf();
  const tentor = useData('/hrd/tentor');
  const akses = useData('/hrd/akses');
  const [f, setF] = useState({ email: '', peran: 'MANAGER' });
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
      <Kartu judul="Peran">
        <p className="mb-3 text-xs muted">CEO dan HRD: seluruh panel HRD. Manager: jadwal tentor, ACC absen, dan rekap gaji. Tentor otomatis dari Staff Database. {saya.aturPeran ? 'Web Developer diatur lewat PocketBase.' : 'Hanya CEO yang bisa mengubah peran.'}</p>
        {saya.aturPeran && (
          <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); atur(f); }}>
            <Isian label="Email">
              <input type="email" required value={f.email} onChange={(e) => setF((x) => ({ ...x, email: e.target.value }))} />
            </Isian>
            <Isian label="Peran">
              <select value={f.peran} onChange={(e) => setF((x) => ({ ...x, peran: e.target.value }))}>
                {PERAN_PORTAL.map((p) => <option key={p} value={p}>{NAMA_PERAN[p]}</option>)}
              </select>
            </Isian>
            <Tombol type="submit">Simpan peran</Tombol>
          </form>
        )}
        <Status {...akses} onUlang={akses.muat} />
        <ul className="mt-3 divide-y divide-[var(--line)] text-sm">
          {akses.data?.daftar.map((a) => (
            <li key={a.email} className="flex items-center justify-between gap-2 py-2">
              <span className="min-w-0 break-all ">{a.email} <Lencana>{NAMA_PERAN[a.peran] || a.peran}</Lencana> {!a.sudahMasuk && <span className="text-xs muted">belum pernah masuk</span>}</span>
              {saya.aturPeran && a.peran !== 'WEB_DEVELOPER' && a.email !== saya.email && (
                <Tombol kecil gaya="bahaya" onClick={() => window.confirm(`Cabut peran ${NAMA_PERAN[a.peran]} dari ${a.email}?`) && atur({ email: a.email, peran: '' })}>Cabut</Tombol>
              )}
            </li>
          ))}
        </ul>
      </Kartu>
      <Kartu judul={`Tentor (${belum} belum pernah masuk)`}>
        <p className="mb-2 text-xs muted">
          Tentor masuk di {window.location.origin}/pengajar memakai email di Staff Database: minta kode lewat email, lalu membuat kata sandi. Email diubah di Staff Database, lalu sinkronkan di Setelan.
        </p>
        <Status {...tentor} onUlang={tentor.muat} />
        <ul className="divide-y divide-[var(--line)]">
          {tentor.data?.daftar.map((t) => <BarisTentor key={t.kunci} t={t} />)}
        </ul>
      </Kartu>
    </>
  );
}
