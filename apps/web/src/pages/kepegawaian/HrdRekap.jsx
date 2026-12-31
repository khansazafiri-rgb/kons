// Panel HRD: rekap gaji per periode, evaluasi perlu dicek, pelanggaran, penghargaan.
import React, { useState } from 'react';
import { hapus, idAcak, kirim, pesanGalat, rupiah, tanggal, useData } from '@/lib/kepegawaian';
import { Isian, Kartu, KELAS_ISIAN, Pesan, Status, Tombol } from './ui';

const KOLOM = [['sesi', 'Sesi'], ['honorarium', 'Honorarium', 1], ['bonusPertemuan', 'Bonus pertemuan', 1], ['bonusRating', 'Bonus rating', 1],
  ['bonusAwards', 'Awards', 1], ['bonusMedali', 'Medali', 1], ['poin', 'Poin'], ['potongan', 'Potongan denda', 1], ['pending', 'Belum ACC']];

export function Rekap({ boot }) {
  const [periode, setPeriode] = useState(boot.periodeAktif);
  const d = useData(`/hrd/rekap?periode=${encodeURIComponent(periode)}`);
  const rows = d.data?.rows || [];
  const total = rows.reduce((a, x) => a + (x.total || 0), 0);
  return (
    <>
      <select aria-label="Periode" className={KELAS_ISIAN} value={periode} onChange={(e) => setPeriode(e.target.value)}>
        {boot.periode.map((p) => <option key={p.nama}>{p.nama}</option>)}
      </select>
      <Status {...d} onUlang={d.muat} />
      <Kartu judul={`Total dibayar: ${rupiah(total)}`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[56rem] text-left text-xs">
            <thead className="text-stone-400">
              <tr><th className="py-1 pr-2">Tentor</th>{KOLOM.map((k) => <th key={k[0]} className="px-2 text-right">{k[1]}</th>)}
                <th className="px-2 text-right">TOTAL</th><th className="px-2">Rekening</th></tr>
            </thead>
            <tbody className="divide-y divide-alba-200 text-stone-700">
              {rows.map((x) => (
                <tr key={x.nama} className="align-top">
                  <td className="py-2 pr-2 font-bold">{x.nama}
                    <span className="block font-normal text-stone-400">{x.disiplin}</span>
                    {x.keterangan && <span className="block max-w-xs font-normal text-stone-400">{x.keterangan}</span>}
                  </td>
                  {KOLOM.map((k) => <td key={k[0]} className="px-2 text-right">{k[2] ? rupiah(x[k[0]]) : x[k[0]]}</td>)}
                  <td className="px-2 text-right font-bold">{rupiah(x.total)}</td>
                  <td className="px-2">{[x.bank, x.norek, x.namaRek].filter(Boolean).join(' · ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {d.data && !rows.length && <p className="text-sm text-stone-500">Belum ada data di periode ini.</p>}
      </Kartu>
    </>
  );
}

export function Evaluasi() {
  const d = useData('/hrd/evaluasi');
  const [galat, setGalat] = useState('');
  const pilih = async (id, valid) => {
    try {
      await kirim(`/hrd/evaluasi/${id}`, { valid });
      setGalat('');
      d.muat();
    } catch (e) {
      setGalat(pesanGalat(e));
    }
  };
  return (
    <>
      <p className="text-sm text-stone-500">Rating di sini belum dihitung untuk Bonus Rating. Pilih Sah bila wajar, atau Tidak sah bila janggal.</p>
      <Status {...d} onUlang={d.muat} />
      <Pesan jenis="galat">{galat}</Pesan>
      <Kartu judul={d.data ? `${d.data.total} perlu dicek` : 'Perlu dicek'}>
        <ul className="divide-y divide-alba-200">
          {d.data?.daftar.map((x) => (
            <li key={x.id} className="py-3 text-sm">
              <p className="font-bold text-stone-800">{x.tentor} · {x.rating || '-'}★ · {x.siswa}</p>
              <p className="text-xs text-stone-500">{tanggal(x.tanggal)} · {x.topik} · {x.catSistem}</p>
              {Object.entries(x.jawaban).map(([k, v]) => <p key={k} className="text-xs text-stone-600">{k}: {v}</p>)}
              <div className="mt-2 flex gap-2">
                <Tombol kecil onClick={() => pilih(x.id, 'Ya')}>Sah</Tombol>
                <Tombol kecil gaya="bahaya" onClick={() => pilih(x.id, 'Tidak')}>Tidak sah</Tombol>
              </div>
            </li>
          ))}
        </ul>
      </Kartu>
    </>
  );
}

const PEL_KOSONG = { tentor: '', tanggal: '', jenis: '', poin: '', denda: '', keterangan: '' };

export function Pelanggaran({ boot }) {
  const d = useData('/hrd/pelanggaran');
  const [f, setF] = useState(PEL_KOSONG);
  const [kunci, setKunci] = useState(idAcak);
  const [galat, setGalat] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const jalankan = async (fn) => {
    try {
      await fn();
      setGalat('');
      d.muat();
    } catch (e) {
      setGalat(pesanGalat(e));
    }
  };
  const tambah = (e) => {
    e.preventDefault();
    jalankan(async () => {
      await kirim('/hrd/pelanggaran', { ...f, kunciKirim: kunci });
      setF(PEL_KOSONG);
      setKunci(idAcak());
    });
  };
  return (
    <>
      <Kartu judul="Catat pelanggaran">
        <form onSubmit={tambah} className="grid gap-3 sm:grid-cols-2">
          <Isian label="Tentor">
            <select className={KELAS_ISIAN} value={f.tentor} onChange={set('tentor')} required>
              <option value="">Pilih tentor</option>
              {boot.tentor.map((t) => <option key={t.kunci} value={t.kunci}>{t.nama}</option>)}
            </select>
          </Isian>
          <Isian label="Tanggal"><input type="date" className={KELAS_ISIAN} value={f.tanggal} onChange={set('tanggal')} required /></Isian>
          <Isian label="Jenis" className="sm:col-span-2">
            <select className={KELAS_ISIAN} value={f.jenis} onChange={set('jenis')} required>
              <option value="">Pilih jenis</option>
              {boot.pelanggaranRef.map((r) => <option key={r[0]} value={r[0]}>{r[0]} ({r[1]} poin)</option>)}
            </select>
          </Isian>
          <Isian label="Poin" ket="Kosong = ikut jenis"><input className={KELAS_ISIAN} inputMode="numeric" value={f.poin} onChange={set('poin')} /></Isian>
          <Isian label="Denda (Rp)" ket="Kosong = ikut jenis"><input className={KELAS_ISIAN} inputMode="numeric" value={f.denda} onChange={set('denda')} /></Isian>
          <Isian label="Keterangan / bukti" className="sm:col-span-2"><input className={KELAS_ISIAN} value={f.keterangan} onChange={set('keterangan')} /></Isian>
          <Tombol type="submit" className="sm:col-span-2">Simpan</Tombol>
        </form>
      </Kartu>
      <Pesan jenis="galat">{galat}</Pesan>
      <Status {...d} onUlang={d.muat} />
      <Kartu judul="Daftar">
        <ul className="divide-y divide-alba-200">
          {d.data?.daftar.map((x) => (
            <li key={x.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
              <div>
                <p className="font-bold text-stone-800">{x.nama} · {x.poin} poin{x.denda ? ` · ${rupiah(x.denda)}` : ''}</p>
                <p className="text-xs text-stone-500">{tanggal(x.tanggal)} · {x.jenis}</p>
                {x.keterangan && <p className="text-xs text-stone-400">{x.keterangan}</p>}
              </div>
              <Tombol kecil gaya="bahaya" onClick={() => window.confirm(`Hapus pelanggaran ${x.nama}?`)
                && jalankan(() => hapus(`/hrd/pelanggaran/${x.id}`))}>Hapus</Tombol>
            </li>
          ))}
        </ul>
      </Kartu>
    </>
  );
}

const PENG_KOSONG = { tentor: '', awards: '', medali: '', n5: '', nPertemuan5: '', catatan: '' };

export function Penghargaan({ boot }) {
  const d = useData('/hrd/penghargaan');
  const [periode, setPeriode] = useState(boot.periodeAktif);
  const [f, setF] = useState(PENG_KOSONG);
  const [pesan, setPesan] = useState(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const pilihTentor = (kunci) => {
    const ada = d.data?.daftar.find((x) => x.periode === periode && x.tentor === kunci);
    setF(ada ? { ...ada, awards: ada.awards || '' } : { ...PENG_KOSONG, tentor: kunci });
  };
  const simpan = async (e) => {
    e.preventDefault();
    try {
      await kirim('/hrd/penghargaan', { ...f, periode });
      setPesan({ ok: 'Tersimpan.' });
      d.muat();
    } catch (err) {
      setPesan({ galat: pesanGalat(err) });
    }
  };
  return (
    <>
      <Kartu judul="Awards, medali, dan koreksi rating">
        <form onSubmit={simpan} className="grid gap-3 sm:grid-cols-2">
          <Isian label="Periode">
            <select className={KELAS_ISIAN} value={periode} onChange={(e) => { setPeriode(e.target.value); setF(PENG_KOSONG); }}>
              {boot.periode.map((p) => <option key={p.nama}>{p.nama}</option>)}
            </select>
          </Isian>
          <Isian label="Tentor">
            <select className={KELAS_ISIAN} value={f.tentor} onChange={(e) => pilihTentor(e.target.value)} required>
              <option value="">Pilih tentor</option>
              {boot.tentor.map((t) => <option key={t.kunci} value={t.kunci}>{t.nama}</option>)}
            </select>
          </Isian>
          <Isian label="Jumlah kategori Tentor Awards"><input className={KELAS_ISIAN} inputMode="numeric" value={f.awards} onChange={set('awards')} /></Isian>
          <Isian label="Medali akhir semester">
            <select className={KELAS_ISIAN} value={f.medali} onChange={set('medali')}>
              <option value="">Tidak ada</option><option>Golden</option><option>Silver</option><option>Bronze</option>
            </select>
          </Isian>
          <Isian label="Koreksi rating bintang 5" ket="Kosong = otomatis"><input className={KELAS_ISIAN} inputMode="numeric" value={f.n5} onChange={set('n5')} /></Isian>
          <Isian label="Koreksi pertemuan dirating" ket="Kosong = otomatis"><input className={KELAS_ISIAN} inputMode="numeric" value={f.nPertemuan5} onChange={set('nPertemuan5')} /></Isian>
          <Isian label="Catatan" className="sm:col-span-2"><input className={KELAS_ISIAN} value={f.catatan} onChange={set('catatan')} /></Isian>
          <Tombol type="submit" className="sm:col-span-2">Simpan (kosongkan semua untuk menghapus)</Tombol>
        </form>
        <div className="mt-3"><Pesan jenis={pesan?.galat ? 'galat' : 'ok'}>{pesan?.galat || pesan?.ok}</Pesan></div>
      </Kartu>
      <Status {...d} onUlang={d.muat} />
      <Kartu judul="Tersimpan">
        <ul className="divide-y divide-alba-200 text-sm text-stone-700">
          {d.data?.daftar.map((x) => (
            <li key={`${x.periode}${x.tentor}`} className="py-2">
              <b>{x.nama}</b> · {x.periode} · {x.awards} kategori{x.medali ? ` · ${x.medali}` : ''}{x.catatan ? ` · ${x.catatan}` : ''}
            </li>
          ))}
        </ul>
      </Kartu>
    </>
  );
}
