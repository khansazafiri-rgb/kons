// Panel HRD. Hak akses diperiksa server di setiap rute (kpg_akses).
import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useData } from '@/lib/kepegawaian';
import { Bingkai, Status } from './ui';
import HrdAbsen from './HrdAbsen';
import { Evaluasi, Pelanggaran, Penghargaan, Rekap } from './HrdRekap';
import HrdAkun from './HrdAkun';
import HrdSetelan from './HrdSetelan';

const TAB = [['absen', 'Absen'], ['rekap', 'Rekap gaji'], ['evaluasi', 'Evaluasi'], ['pelanggaran', 'Pelanggaran'],
  ['penghargaan', 'Penghargaan'], ['akun', 'Tentor & akses'], ['setelan', 'Setelan & impor']];

export default function Hrd() {
  const d = useData('/hrd/boot');
  const [tab, setTab] = useState('absen');
  // Tautan "Bukti" di laporan Google Sheets: /hrd?absen=<ID>
  const [param] = useSearchParams();
  const boot = d.data;
  return (
    <Bingkai judul="Panel HRD" keterangan="Absensi, gaji, evaluasi, dan pelanggaran tentor." tab={boot && TAB} aktif={tab} onTab={setTab} lebar="max-w-6xl">
      <Status {...d} onUlang={d.muat} />
      {boot && !boot.aktif && tab !== 'setelan' && (
        <p className="text-sm font-semibold text-maroon-600">Modul belum diaktifkan. Buka tab Setelan untuk menyalakannya.</p>
      )}
      {boot && tab === 'absen' && <HrdAbsen boot={boot} buka={param.get('absen') || ''} />}
      {boot && tab === 'rekap' && <Rekap boot={boot} />}
      {boot && tab === 'evaluasi' && <Evaluasi />}
      {boot && tab === 'pelanggaran' && <Pelanggaran boot={boot} />}
      {boot && tab === 'penghargaan' && <Penghargaan boot={boot} />}
      {boot && tab === 'akun' && <HrdAkun />}
      {boot && tab === 'setelan' && <HrdSetelan boot={boot} onUbah={d.muat} />}
    </Bingkai>
  );
}
