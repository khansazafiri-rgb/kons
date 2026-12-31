// Setelan HRD: bagian yang tidak ada di Panel HRD asli (/tentor/hrd.html), dulu
// diketik langsung di spreadsheet. Hak akses diperiksa server di setiap rute.
import React, { useState } from 'react';
import { useData } from '@/lib/kepegawaian';
import { Bingkai, Status } from './ui';
import { Pelanggaran, Penghargaan } from './HrdRekap';
import HrdAkun from './HrdAkun';
import HrdSetelan from './HrdSetelan';

const TAB = [['pelanggaran', 'Pelanggaran'],
  ['penghargaan', 'Penghargaan'], ['akun', 'Tentor & akses'], ['setelan', 'Setelan & impor']];

export default function Hrd() {
  const d = useData('/hrd/boot');
  const [tab, setTab] = useState('pelanggaran');
  const boot = d.data;
  return (
    <Bingkai judul="Setelan HRD" keterangan="Pelanggaran, penghargaan, akses, tarif, dan impor." tab={boot && TAB} aktif={tab} onTab={setTab} lebar="max-w-6xl">
      <a href="/tentor/hrd.html" className="text-sm font-bold text-maroon-600 underline">Buka Panel HRD (ACC absen, rekap gaji, evaluasi)</a>
      <Status {...d} onUlang={d.muat} />
      {boot && !boot.aktif && tab !== 'setelan' && (
        <p className="text-sm font-semibold text-maroon-600">Modul belum diaktifkan. Buka tab Setelan untuk menyalakannya.</p>
      )}
      {boot && tab === 'pelanggaran' && <Pelanggaran boot={boot} />}
      {boot && tab === 'penghargaan' && <Penghargaan boot={boot} />}
      {boot && tab === 'akun' && <HrdAkun />}
      {boot && tab === 'setelan' && <HrdSetelan boot={boot} onUbah={d.muat} />}
    </Bingkai>
  );
}
