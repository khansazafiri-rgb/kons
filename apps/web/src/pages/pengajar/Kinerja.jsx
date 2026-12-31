// Dashboard kinerja tentor: angka milik sendiri, dari absen yang sudah di-ACC HRD.
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { rupiah, tanggal, useData } from '@/lib/kepegawaian';
import { Angka, Bingkai, Chip, Kartu, Status } from '../kepegawaian/ui';
import { useStaf } from '@/portal/Kerangka';
import { DaftarJadwal, KelasBerikutnya } from './JadwalSaya';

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
      <p className="text-sm muted" aria-live="polite">
        {namaBulan(bulan[i].bulan)}: <b>{u.teks(nilai[i])}</b>
      </p>
      <p className="mt-2 text-right text-[10px] muted">{puncak ? `tertinggi ${u.teks(puncak)}` : 'belum ada yang di-ACC'}</p>
      <div className="flex h-36 items-end gap-0.5 border-b border-[var(--line)] border-t border-t-[var(--line)]" onMouseLeave={() => setSorot(null)}>
        {bulan.map((b, n) => (
          <button key={b.bulan} type="button" aria-label={`${namaBulan(b.bulan)}: ${u.teks(nilai[n])}`}
            onMouseEnter={() => setSorot(n)} onFocus={() => setSorot(n)} onClick={() => setSorot(n)}
            className="flex h-full min-w-0 flex-1 items-end justify-center">
            <span className={`block w-full max-w-6 rounded-t ${n === i ? 'bg-[var(--glow)]' : 'bg-[var(--red-hi)]'}`}
              style={{ height: puncak && nilai[n] ? `${Math.max((nilai[n] / puncak) * 100, 2)}%` : 0 }} />
          </button>
        ))}
      </div>
      <div className="mt-1 flex gap-0.5 text-center text-[10px] muted" aria-hidden>
        {bulan.map((b) => <span key={b.bulan} className="min-w-0 flex-1">{BULAN[Number(b.bulan.slice(5, 7)) - 1]}</span>)}
      </div>
      <button type="button" className="mt-3 text-xs font-bold text-[var(--tautan)] underline" aria-expanded={tabel} onClick={() => setTabel(!tabel)}>
        {tabel ? 'Sembunyikan tabel' : 'Lihat sebagai tabel'}
      </button>
      {tabel && (
        <table className="mt-2 w-full text-left text-xs">
          <thead className="muted">
            <tr><th className="py-1">Bulan</th><th>Sesi</th><th>Jam</th><th>Tugas</th>{tampilNominal && <th className="text-right">Honor</th>}</tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)] tabular-nums ">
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
        <span className="min-w-0 ">{label}</span>
        <span className="shrink-0 font-bold tabular-nums ">{ket ?? `${nilai} / ${dari}`}</span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-[var(--line)]" role="img" aria-label={`${label}: ${ket ?? `${nilai} dari ${dari}`}`}>
        <div className="h-2 rounded-full bg-[var(--red-hi)]" style={{ width: `${dari ? Math.min((nilai / dari) * 100, 100) : 0}%` }} />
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
      <KelasBerikutnya jadwal={d.jadwal} belumAbsen={d.belumAbsen} />
      <section aria-label="Periode berjalan" className="mb-4">
        <h2 className="mb-2 text-sm font-bold muted">{r.periode}{r.rentang ? ` · ${r.rentang.split(' s/d ').map(tanggal).join(' – ')}` : ''}</h2>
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
          {r.tampilNominal && <p className="text-xs muted">Poin pelanggaran periode ini: <b>{r.poin}</b></p>}
        </div>
      </Kartu>

      <section aria-label="Sejak awal tercatat" className="mb-4">
        <h2 className="mb-2 text-sm font-bold muted">Selama ini{total.sejak ? ` · sejak ${tanggal(total.sejak)}` : ''}</h2>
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
          {!d.jenis.length && <p className="text-sm muted">Belum ada sesi yang di-ACC.</p>}
          <div className="space-y-3">
            {d.jenis.map((j) => <Batang key={j.nama} label={j.nama} nilai={j.sesi} dari={terbanyak} ket={`${j.sesi} sesi`} />)}
          </div>
        </Kartu>
        <Kartu judul="Jadwal setelah itu" aksi={<Link to="/pengajar/jadwal/saya" className="link-btn tautan">Lihat semua</Link>}>
          <DaftarJadwal jadwal={d.jadwal.slice(1, 4)} />
        </Kartu>
      </div>

      {profil.semester && <p className="mt-3 text-xs muted">Semester mengajar ke-{profil.semester}{profil.mengajarSejak ? `, sejak ${profil.mengajarSejak}` : ''}.</p>}
    </>
  );
}

export default function Kinerja() {
  const d = useData('/tentor/kinerja');
  const { saya } = useStaf();
  return (
    <Bingkai judul="Halo," sorot={String(saya.tentor?.nama || '').split(' ')[0]} keterangan="Ringkasan kinerjamu. Angka hanya menghitung absen yang sudah di-ACC HRD.">
      <Status {...d} onUlang={d.muat} />
      {d.data && <Isi d={d.data} />}
    </Bingkai>
  );
}
