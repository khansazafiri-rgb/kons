// War tentor: tentor mendaftar per bab, tim jadwal memilih pemenang lalu mengumumkan.
// Datanya satu: GET /war (isinya mengikuti hak akun).
import React, { useState } from 'react';
import { useData } from '@/lib/kepegawaian';
import { Bingkai, Chip, Kartu, Status } from '../ui';
import Daftar from './Daftar';
import PilihPemenang from './PilihPemenang';
import Periode from './Periode';
import Jadwal from './Jadwal';

const JUDUL = { daftar: ['War', 'tentor'], pilih: ['Pilih', 'tentor'], jadwal: ['Jadwal', 'kelompok'], periode: ['Periode', '& bab'] };

export default function War({ tab }) {
  const [id, setId] = useState('');
  const d = useData(`/war${id ? `?id=${id}` : ''}`);
  const data = d.data;
  const kosong = data && !data.war && tab !== 'periode';
  return (
    <Bingkai judul={JUDUL[tab][0]} sorot={JUDUL[tab][1]}>
      <Status {...d} onUlang={d.muat} />
      {data && data.periode.length > 1 && (
        <div className="mb-4"><Chip opsi={data.periode.map((p) => [p.id, p.nama])} nilai={data.war?.id} onPilih={setId} /></div>
      )}
      {kosong && (
        <Kartu><p className="muted small">{tab === 'daftar' ? 'Belum ada war tentor yang dibuka.' : 'Belum ada periode. Buat dulu di tab Periode & bab.'}</p></Kartu>
      )}
      {data?.war && tab === 'daftar' && <Daftar d={data} muat={d.muat} />}
      {data?.war && tab === 'pilih' && <PilihPemenang key={data.war.id} d={data} muat={d.muat} />}
      {data?.war && tab === 'jadwal' && <Jadwal key={data.war.id} d={data} />}
      {data && tab === 'periode' && <Periode d={data} muat={d.muat} onPilih={setId} />}
    </Bingkai>
  );
}
