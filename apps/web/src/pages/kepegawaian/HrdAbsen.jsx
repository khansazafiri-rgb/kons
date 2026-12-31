// Panel HRD: daftar absen, detail, ACC / revisi / tolak, ACC banyak, hapus.
import React, { useMemo, useState } from 'react';
import { bukaBukti, hapus, kirim, pesanGalat, rupiah, tanggal, useData } from '@/lib/kepegawaian';
import { Isian, Kartu, KELAS_ISIAN, Lencana, Pesan, Status, Tombol } from './ui';

function Baris({ label, children }) {
  if (children === '' || children === null || children === undefined) return null;
  return (
    <>
      <dt className="text-xs text-stone-400">{label}</dt>
      <dd className="whitespace-pre-line break-words text-stone-700">{children}</dd>
    </>
  );
}

function Detail({ a, onSelesai, onTutup }) {
  const [f, setF] = useState({ qc: a.qc, durasiKoreksi: a.durasiKoreksi, jarakKoreksi: a.jarakKoreksi, tarifManual: a.tarifManual, catatanHrd: a.catatanHrd });
  const [galat, setGalat] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const jalankan = async (fn) => {
    setSibuk(true);
    setGalat('');
    try {
      await fn();
      onSelesai();
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setSibuk(false);
    }
  };
  const putuskan = (status) => jalankan(() => kirim(`/hrd/absen/${a.id}`, { ...f, status }));
  const buang = () => {
    if (!window.confirm(`Hapus ${a.id} (${a.nama})? Rating siswa untuk sesi ini tidak akan dihitung lagi.`)) return;
    jalankan(() => hapus(`/hrd/absen/${a.id}`));
  };
  const angka = (k, label) => (
    <Isian label={label}><input className={KELAS_ISIAN} inputMode="decimal" value={f[k]} onChange={set(k)} /></Isian>
  );

  return (
    <Kartu judul={`${a.id} · ${a.nama}`} aksi={<Tombol kecil gaya="garis" onClick={onTutup}>Tutup</Tombol>}>
      <div className="space-y-3">
        <Lencana>{a.status}</Lencana>
        {a.peringatan.length > 0 && <Pesan>{a.peringatan.map((p) => `• ${p}`).join('\n')}</Pesan>}
        {a.riwayatEdit && <Pesan>{`Diedit tentor:\n${a.riwayatEdit}`}</Pesan>}
        <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1.5 text-sm">
          <Baris label="Tanggal">{tanggal(a.tanggal)}</Baris>
          <Baris label="Klaim">{a.klaim}</Baris>
          <Baris label="Jenis">{a.jenis}{a.review === 'Ya' ? ` · Review ${a.soal}` : ''}</Baris>
          <Baris label="Topik">{a.topik}</Baris>
          <Baris label="Kelas / siswa">{a.kelas}</Baris>
          <Baris label="Jam">{a.jamMulai ? `${a.jamMulai}–${a.jamSelesai} (${a.durasi} menit)` : ''}</Baris>
          <Baris label="Lokasi">{[a.lokasi, a.alamat, a.jarak !== '' ? `${a.jarak} km` : ''].filter(Boolean).join('\n')}</Baris>
          <Baris label="PPT">{a.ppt}</Baris>
          <Baris label="Formasi">{a.formasi === 'Berpasangan' ? `Berpasangan dengan ${a.pasangan}` : ''}</Baris>
          <Baris label="Siswa hadir">{a.jmlSiswa}</Baris>
          <Baris label="ACC tugas oleh">{a.accTugas}</Baris>
          <Baris label="Link">{/^https?:\/\//.test(a.link)
            ? <a className="underline" href={a.link} target="_blank" rel="noreferrer">{a.link}</a> : a.link}</Baris>
          <Baris label="Catatan tentor">{a.catatan}</Baris>
          <Baris label="Email">{a.email}</Baris>
          <Baris label="Dasar tarif">{a.dasar}</Baris>
        </dl>
        <div>
          <p className="text-xs font-bold text-stone-600">Bukti ({a.bukti.length + a.buktiLink.length})</p>
          <ul className="text-xs">
            {a.bukti.map((n) => <li key={n}><button type="button" className="underline" onClick={() => bukaBukti(a.id, n)}>{n}</button></li>)}
            {a.buktiLink.map((u) => (
              <li key={u}>{/^https?:\/\//.test(u) ? <a className="break-all underline" href={u} target="_blank" rel="noreferrer">{u}</a> : u}</li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-stone-500">Nominal: <b className="text-lg text-stone-800">{rupiah(a.nominal)}</b></p>
        <div className="grid grid-cols-2 gap-3">
          {angka('qc', 'Nilai QC (0-12)')}
          {angka('tarifManual', 'Tarif manual (Rp)')}
          {angka('durasiKoreksi', 'Koreksi durasi (menit)')}
          {angka('jarakKoreksi', 'Koreksi jarak (km)')}
        </div>
        <Isian label="Catatan HRD (terlihat tentor)">
          <textarea className={KELAS_ISIAN} rows={2} value={f.catatanHrd} onChange={set('catatanHrd')} maxLength={1000} />
        </Isian>
        <Pesan jenis="galat">{galat}</Pesan>
        <div className="flex flex-wrap gap-2">
          <Tombol disabled={sibuk} onClick={() => putuskan('Disetujui')}>ACC</Tombol>
          <Tombol disabled={sibuk} gaya="garis" onClick={() => putuskan('Perlu Revisi')}>Minta revisi</Tombol>
          <Tombol disabled={sibuk} gaya="bahaya" onClick={() => putuskan('Ditolak')}>Tolak</Tombol>
          <Tombol disabled={sibuk} gaya="garis" onClick={() => putuskan('Menunggu ACC')}>Simpan sebagai menunggu</Tombol>
        </div>
        <button type="button" disabled={sibuk} className="text-xs font-bold text-red-700 underline" onClick={buang}>Hapus absen ini</button>
      </div>
    </Kartu>
  );
}

export default function HrdAbsen({ boot, buka = '' }) {
  const [status, setStatus] = useState(buka ? 'Semua' : 'Menunggu ACC');
  const [periode, setPeriode] = useState('');
  const [cari, setCari] = useState(buka);
  const [aktif, setAktif] = useState(buka);
  const [pilih, setPilih] = useState([]);
  const [galat, setGalat] = useState('');
  const kueri = useMemo(() => new URLSearchParams({ status, periode, cari }).toString(), [status, periode, cari]);
  const d = useData(`/hrd/absen?${kueri}`);
  const terpilih = d.data?.daftar.find((a) => a.id === aktif);

  const accBanyak = async () => {
    try {
      await kirim('/hrd/setujui', { ids: pilih });
      setPilih([]);
      setGalat('');
      d.muat();
    } catch (e) {
      setGalat(pesanGalat(e));
    }
  };

  return (
    <>
      <div className="flex flex-wrap gap-1.5">
        {[...boot.status, 'Semua'].map((s) => (
          <Tombol key={s} kecil gaya={status === s ? 'utama' : 'garis'} onClick={() => { setStatus(s); setPilih([]); }}>
            {s}{d.data && s !== 'Semua' ? ` (${d.data.hitung[s] || 0})` : ''}
          </Tombol>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <select aria-label="Periode" className={KELAS_ISIAN} value={periode} onChange={(e) => setPeriode(e.target.value)}>
          <option value="">Semua periode</option>
          {boot.periode.map((p) => <option key={p.nama}>{p.nama}</option>)}
        </select>
        <input aria-label="Cari" className={KELAS_ISIAN} placeholder="Cari nama / topik / ID" value={cari} onChange={(e) => setCari(e.target.value)} />
      </div>
      <Status {...d} onUlang={d.muat} />
      <Pesan jenis="galat">{galat}</Pesan>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Kartu aksi={pilih.length > 0 && <Tombol kecil onClick={accBanyak}>ACC terpilih ({pilih.length})</Tombol>}>
          {d.data && !d.data.daftar.length && <p className="text-sm text-stone-500">Tidak ada absen untuk saringan ini.</p>}
          <ul className="divide-y divide-alba-200">
            {d.data?.daftar.map((a) => (
              <li key={a.id} className={`flex items-start gap-2 py-2.5 ${aktif === a.id ? 'bg-alba-100' : ''}`}>
                {status === 'Menunggu ACC' && (
                  <input type="checkbox" aria-label={`Pilih ${a.id}`} className="mt-1 h-4 w-4" checked={pilih.includes(a.id)}
                    onChange={(e) => setPilih((x) => (e.target.checked ? [...x, a.id] : x.filter((y) => y !== a.id)))} />
                )}
                <button type="button" className="flex min-w-0 flex-1 justify-between gap-2 text-left" onClick={() => setAktif(a.id)}>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-stone-800">{a.nama}</span>
                    <span className="block truncate text-xs text-stone-600">{a.topik || '-'}</span>
                    <span className="block text-xs text-stone-400">{tanggal(a.tanggal)} · {a.jenis || a.klaim}</span>
                    {a.peringatan.length > 0 && <Lencana warna="bg-orange-100 text-orange-800">{a.peringatan.length} peringatan</Lencana>}
                  </span>
                  <span className="shrink-0 text-right">
                    <Lencana>{a.status}</Lencana>
                    <span className="mt-1 block text-sm font-bold text-stone-700">{a.nominal > 0 ? rupiah(a.nominal) : '–'}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {d.data && d.data.total > d.data.daftar.length && (
            <p className="mt-2 text-xs text-stone-400">Menampilkan {d.data.daftar.length} dari {d.data.total}. Persempit dengan periode atau pencarian.</p>
          )}
        </Kartu>
        {terpilih && <Detail key={terpilih.id} a={terpilih} onTutup={() => setAktif('')} onSelesai={d.muat} />}
      </div>
    </>
  );
}
