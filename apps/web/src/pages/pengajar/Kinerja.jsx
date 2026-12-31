// Dashboard kinerja tentor: angka milik sendiri, dari absen yang sudah di-ACC HRD.
import React, { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { rupiah, tanggal, useData, waktu } from '@/lib/kepegawaian';
import { Angka, Bingkai, Chip, Kartu, Lencana, Status } from '../kepegawaian/ui';
import { useStaf } from './Portal';

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const namaBulan = (k) => `${BULAN[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}`;
const jam = (menit) => (Math.round((menit / 60) * 10) / 10).toLocaleString('id-ID');

const UKURAN = {
  sesi: { label: 'Sesi mengajar', nilai: (b) => b.sesi, teks: (v) => `${v} sesi` },
  jam: { label: 'Jam mengajar', nilai: (b) => b.menit / 60, teks: (v) => `${(Math.round(v * 10) / 10).toLocaleString('id-ID')} jam` },
  honor: { label: 'Honor', nilai: (b) => b.honor || 0, teks: rupiah },
};

/** Grafik batang 12 bulan, satu ukuran sekali tampil (satu sumbu). */
function GrafikBulanan({ bulan, tampilNominal }) {
  const [ukuran, setUkuran] = useState('sesi');
  const [sorot, setSorot] = useState(null);
  const [tabel, setTabel] = useState(false);
  const u = UKURAN[ukuran];
  const nilai = bulan.map(u.nilai);
  const puncak = Math.max(...nilai, 0);
  const pilihan = [['sesi', 'Sesi'], ['jam', 'Jam'], ...(tampilNominal ? [['honor', 'Honor']] : [])];
  const i = sorot ?? bulan.length - 1;

  return (
    <Kartu judul="12 bulan terakhir" aksi={<Chip opsi={pilihan} nilai={ukuran} onPilih={setUkuran} />}>
      <p className="text-sm text-stone-500" aria-live="polite">
        {namaBulan(bulan[i].bulan)}: <b className="text-stone-800">{u.teks(nilai[i])}</b>
      </p>
      <p className="mt-2 text-right text-[10px] text-stone-400">{puncak ? `tertinggi ${u.teks(puncak)}` : 'belum ada yang di-ACC'}</p>
      <div className="flex h-36 items-end gap-0.5 border-b border-alba-300 border-t border-t-alba-200" onMouseLeave={() => setSorot(null)}>
        {bulan.map((b, n) => (
          <button key={b.bulan} type="button" aria-label={`${namaBulan(b.bulan)}: ${u.teks(nilai[n])}`}
            onMouseEnter={() => setSorot(n)} onFocus={() => setSorot(n)} onClick={() => setSorot(n)}
            className="flex h-full min-w-0 flex-1 items-end justify-center">
            <span className={`block w-full max-w-6 rounded-t ${n === i ? 'bg-maroon-600 dark:bg-[#e06c62]' : 'bg-maroon-400 dark:bg-[#b9544c]'}`}
              style={{ height: puncak && nilai[n] ? `${Math.max((nilai[n] / puncak) * 100, 2)}%` : 0 }} />
          </button>
        ))}
      </div>
      <div className="mt-1 flex gap-0.5 text-center text-[10px] text-stone-400" aria-hidden>
        {bulan.map((b) => <span key={b.bulan} className="min-w-0 flex-1">{BULAN[Number(b.bulan.slice(5, 7)) - 1]}</span>)}
      </div>
      <button type="button" className="mt-3 text-xs font-bold text-maroon-600 underline" aria-expanded={tabel} onClick={() => setTabel(!tabel)}>
        {tabel ? 'Sembunyikan tabel' : 'Lihat sebagai tabel'}
      </button>
      {tabel && (
        <table className="mt-2 w-full text-left text-xs">
          <thead className="text-stone-400">
            <tr><th className="py-1">Bulan</th><th>Sesi</th><th>Jam</th><th>Tugas</th>{tampilNominal && <th className="text-right">Honor</th>}</tr>
          </thead>
          <tbody className="divide-y divide-alba-200 tabular-nums text-stone-700">
            {bulan.map((b) => (
              <tr key={b.bulan}>
                <td className="py-1">{namaBulan(b.bulan)}</td><td>{b.sesi}</td><td>{jam(b.menit)}</td><td>{b.tugas}</td>
                {tampilNominal && <td className="text-right">{rupiah(b.honor)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Kartu>
  );
}

function Batang({ label, nilai, dari, ket }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="min-w-0 text-stone-700">{label}</span>
        <span className="shrink-0 font-bold tabular-nums text-stone-800">{ket ?? `${nilai} / ${dari}`}</span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-maroon-100 dark:bg-[#4a2321]" role="img" aria-label={`${label}: ${ket ?? `${nilai} dari ${dari}`}`}>
        <div className="h-2 rounded-full bg-maroon-400 dark:bg-[#d9736a]" style={{ width: `${dari ? Math.min((nilai / dari) * 100, 100) : 0}%` }} />
      </div>
    </div>
  );
}

function Isi({ d }) {
  const { profil, ringkas: r, total, rating } = d;
  const terbanyak = d.jenis[0]?.sesi || 0;
  const kePaket = r.kelipatan ? r.kumSemester % r.kelipatan : 0;

  return (
    <>
      <section aria-label="Periode berjalan">
        <h2 className="mb-2 text-sm font-bold text-stone-500">{r.periode}{r.rentang ? ` · ${r.rentang.split(' s/d ').map(tanggal).join(' – ')}` : ''}</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Angka label="Sesi di-ACC" nilai={r.sesiOk} />
          <Angka label="Menunggu ACC" nilai={r.menunggu} ket={r.menunggu ? 'Belum masuk hitungan' : ''} />
          <Angka label="Rating" nilai={r.rating ?? '-'} ket={r.nRating ? `${r.nRating} penilaian, ${r.rating5} bintang lima` : 'Belum ada penilaian'} />
          {r.tampilNominal ? <Angka label="Honor di-ACC" nilai={rupiah(r.honorOk)} /> : <Angka label="Poin pelanggaran" nilai={r.poin} />}
        </div>
      </section>

      <Kartu judul="Target semester ini">
        <div className="space-y-3">
          {r.kelipatan > 0 && <Batang label={`Menuju bonus pertemuan berikutnya (tiap ${r.kelipatan} sesi reguler)`} nilai={kePaket} dari={r.kelipatan} />}
          {r.minimal > 0 && <Batang label="Minimal mengajar semester" nilai={r.kelasSemester} dari={r.minimal} />}
          {r.tampilNominal && <p className="text-xs text-stone-500">Poin pelanggaran periode ini: <b>{r.poin}</b></p>}
        </div>
      </Kartu>

      <section aria-label="Sejak awal tercatat">
        <h2 className="mb-2 text-sm font-bold text-stone-500">Selama ini{total.sejak ? ` · sejak ${tanggal(total.sejak)}` : ''}</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Angka label="Sudah absen" nilai={`${total.absen}×`} ket={total.ditolak ? `${total.ditolak} ditolak` : ''} />
          <Angka label="Sesi mengajar" nilai={total.sesi} ket={total.tugas ? `+ ${total.tugas} tugas tambahan` : ''} />
          <Angka label="Jam mengajar" nilai={jam(total.menit)} />
          <Angka label="Rating rata-rata" nilai={rating.rata ?? '-'} ket={rating.n ? `${rating.n} penilaian` : ''} />
        </div>
      </section>

      <GrafikBulanan bulan={d.bulan} tampilNominal={r.tampilNominal} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Kartu judul="Jenis kelas semester ini">
          {!d.jenis.length && <p className="text-sm text-stone-500">Belum ada sesi yang di-ACC.</p>}
          <div className="space-y-3">
            {d.jenis.map((j) => <Batang key={j.nama} label={j.nama} nilai={j.sesi} dari={terbanyak} ket={`${j.sesi} sesi`} />)}
          </div>
        </Kartu>
        <Kartu judul="Jadwal mendatang" aksi={<Link to="/pengajar/absensi" className="text-xs font-bold text-maroon-600 underline">Isi absen</Link>}>
          {!d.jadwal.length && <p className="text-sm text-stone-500">Tidak ada jadwal yang terbaca atas namamu.</p>}
          <ul className="divide-y divide-alba-200">
            {d.jadwal.map((j) => (
              <li key={`${j.mulai}-${j.kelas}-${j.topik}`} className="py-2 text-sm">
                <p className="font-bold text-stone-800">{waktu(j.mulai)}</p>
                <p className="text-xs text-stone-500">{[j.kelas, j.topik, j.lokasi].filter(Boolean).join(' · ')} {j.jenis && <Lencana>{j.jenis}</Lencana>}</p>
              </li>
            ))}
          </ul>
        </Kartu>
      </div>

      {profil.semester && <p className="text-xs text-stone-400">Semester mengajar ke-{profil.semester}{profil.mengajarSejak ? `, sejak ${profil.mengajarSejak}` : ''}.</p>}
    </>
  );
}

function Dashboard() {
  const d = useData('/tentor/kinerja');
  const { saya } = useStaf();
  return (
    <Bingkai judul={`Halo, ${String(saya.tentor?.nama || '').split(' ')[0]}`} keterangan="Ringkasan kinerjamu. Angka hanya menghitung absen yang sudah di-ACC HRD.">
      <Status {...d} onUlang={d.muat} />
      {d.data && <Isi d={d.data} />}
    </Bingkai>
  );
}

// Halaman awal portal: yang bukan tentor diarahkan ke tugasnya.
export default function Kinerja() {
  const { saya } = useStaf();
  if (saya.tentor) return <Dashboard />;
  return <Navigate to={`/pengajar/${saya.hrd ? 'hrd' : saya.lihat ? 'jadwal' : 'akun'}`} replace />;
}
