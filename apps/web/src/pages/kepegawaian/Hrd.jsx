// Bagian HRD yang tidak ada di halaman HRD asli (dulu diketik di spreadsheet).
// Persetujuan, rekap, dan evaluasi memakai halaman aslinya (src/portal/Halaman.jsx).
import React from 'react';
import { useData } from '@/lib/kepegawaian';
import { Bingkai, Pesan, Status } from './ui';
import { Pelanggaran, Penghargaan } from './HrdRekap';
import HrdAkun from './HrdAkun';
import HrdSetelan from './HrdSetelan';

const JUDUL = { pelanggaran: ['Catatan', 'Pelanggaran'], penghargaan: ['Awards &', 'Medali'], akses: ['Tentor &', 'Akses'], setelan: ['Setelan', 'HRD'] };

export default function Hrd({ tab }) {
  const d = useData('/hrd/boot');
  const boot = d.data;
  const [judul, sorot] = JUDUL[tab];
  return (
    <Bingkai judul={judul} sorot={sorot}>
      <Status {...d} onUlang={d.muat} />
      {boot && !boot.aktif && tab !== 'setelan' && <Pesan>Modul belum diaktifkan. Buka tab Setelan untuk menyalakannya.</Pesan>}
      {boot && tab === 'pelanggaran' && <Pelanggaran boot={boot} />}
      {boot && tab === 'penghargaan' && <Penghargaan boot={boot} />}
      {boot && tab === 'akses' && <HrdAkun />}
      {boot && tab === 'setelan' && <HrdSetelan boot={boot} onUbah={d.muat} />}
    </Bingkai>
  );
}
