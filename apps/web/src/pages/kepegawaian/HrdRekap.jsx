// HRD: pelanggaran dan penghargaan (rekap & evaluasi ada di halaman HRD asli).
import React, { useState } from 'react';
import { hapus, idAcak, kirim, pesanGalat, rupiah, tanggal, useData } from '@/lib/kepegawaian';
import { Isian, Kartu, Pesan, Status, Tombol } from './ui';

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
            <select value={f.tentor} onChange={set('tentor')} required>
              <option value="">Pilih tentor</option>
              {boot.tentor.map((t) => <option key={t.kunci} value={t.kunci}>{t.nama}</option>)}
            </select>
          </Isian>
          <Isian label="Tanggal"><input type="date" value={f.tanggal} onChange={set('tanggal')} required /></Isian>
          <Isian label="Jenis" className="sm:col-span-2">
            <select value={f.jenis} onChange={set('jenis')} required>
              <option value="">Pilih jenis</option>
              {boot.pelanggaranRef.map((r) => <option key={r[0]} value={r[0]}>{r[0]} ({r[1]} poin)</option>)}
            </select>
          </Isian>
          <Isian label="Poin" ket="Kosong = ikut jenis"><input inputMode="numeric" value={f.poin} onChange={set('poin')} /></Isian>
          <Isian label="Denda (Rp)" ket="Kosong = ikut jenis"><input inputMode="numeric" value={f.denda} onChange={set('denda')} /></Isian>
          <Isian label="Keterangan / bukti" className="sm:col-span-2"><input value={f.keterangan} onChange={set('keterangan')} /></Isian>
          <Tombol type="submit" className="sm:col-span-2">Simpan</Tombol>
        </form>
      </Kartu>
      <Pesan jenis="galat">{galat}</Pesan>
      <Status {...d} onUlang={d.muat} />
      <Kartu judul="Daftar">
        <ul className="divide-y divide-[var(--line)]">
          {d.data?.daftar.map((x) => (
            <li key={x.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
              <div>
                <p className="font-bold ">{x.nama} · {x.poin} poin{x.denda ? ` · ${rupiah(x.denda)}` : ''}</p>
                <p className="text-xs muted">{tanggal(x.tanggal)} · {x.jenis}</p>
                {x.keterangan && <p className="text-xs muted">{x.keterangan}</p>}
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
            <select value={periode} onChange={(e) => { setPeriode(e.target.value); setF(PENG_KOSONG); }}>
              {boot.periode.map((p) => <option key={p.nama}>{p.nama}</option>)}
            </select>
          </Isian>
          <Isian label="Tentor">
            <select value={f.tentor} onChange={(e) => pilihTentor(e.target.value)} required>
              <option value="">Pilih tentor</option>
              {boot.tentor.map((t) => <option key={t.kunci} value={t.kunci}>{t.nama}</option>)}
            </select>
          </Isian>
          <Isian label="Jumlah kategori Tentor Awards"><input inputMode="numeric" value={f.awards} onChange={set('awards')} /></Isian>
          <Isian label="Medali akhir semester">
            <select value={f.medali} onChange={set('medali')}>
              <option value="">Tidak ada</option><option>Golden</option><option>Silver</option><option>Bronze</option>
            </select>
          </Isian>
          <Isian label="Koreksi rating bintang 5" ket="Kosong = otomatis"><input inputMode="numeric" value={f.n5} onChange={set('n5')} /></Isian>
          <Isian label="Koreksi pertemuan dirating" ket="Kosong = otomatis"><input inputMode="numeric" value={f.nPertemuan5} onChange={set('nPertemuan5')} /></Isian>
          <Isian label="Catatan" className="sm:col-span-2"><input value={f.catatan} onChange={set('catatan')} /></Isian>
          <Tombol type="submit" className="sm:col-span-2">Simpan (kosongkan semua untuk menghapus)</Tombol>
        </form>
        <div className="mt-3"><Pesan jenis={pesan?.galat ? 'galat' : 'ok'}>{pesan?.galat || pesan?.ok}</Pesan></div>
      </Kartu>
      <Status {...d} onUlang={d.muat} />
      <Kartu judul="Tersimpan">
        <ul className="divide-y divide-[var(--line)] text-sm ">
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
