// Periode war: nama, batas daftar, dan kurikulumnya (mata kuliah & bab).
import React, { useState } from 'react';
import { hapus, kirim, pesanGalat } from '@/lib/kepegawaian';
import { Isian, Kartu, Pesan, Tombol } from '../ui';
import Pilih from '../kelas/Pilih';

// batas waktu diisi dan ditampilkan dalam WIB, apa pun zona perangkatnya
const keIsian = (ms) => (ms ? new Date(ms + 7 * 3600000).toISOString().slice(0, 16) : '');
const dariIsian = (v) => (v ? Date.parse(`${v}:00+07:00`) : 0);
let urut = 0;
const kunci = () => `baru-${urut += 1}`;

function Baru({ periode, muat, onPilih, onGalat }) {
  const [nama, setNama] = useState('');
  const [salin, setSalin] = useState('');
  const buat = async (e) => {
    e.preventDefault();
    try {
      const r = await kirim('/war/periode', { nama, salinDari: salin });
      onGalat('');
      setNama('');
      onPilih(r.id);
      await muat();
    } catch (err) {
      onGalat(pesanGalat(err));
    }
  };
  return (
    <Kartu judul="Periode baru">
      <form className="flex flex-wrap items-end gap-3" onSubmit={buat}>
        <Isian label="Nama periode" className="min-w-0 flex-1">
          <input type="text" required placeholder="Semester Ganjil 2027" value={nama} onChange={(e) => setNama(e.target.value)} />
        </Isian>
        {periode.length > 0 && (
          <Isian label="Salin mata kuliah & bab dari">
            <select value={salin} onChange={(e) => setSalin(e.target.value)}>
              <option value="">Mulai kosong</option>
              {periode.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
            </select>
          </Isian>
        )}
        <Tombol type="submit">Buat periode</Tombol>
      </form>
    </Kartu>
  );
}

function Editor({ war, bahan, muat, onPilih, onPesan }) {
  const [nama, setNama] = useState(war.nama);
  const [batas, setBatas] = useState(keIsian(war.batas));
  const [matkul, setMatkul] = useState(() => war.matkul.map((m) => ({ k: m.id, id: m.id, nama: m.nama, tambah: '', bab: m.bab.map((b) => ({ k: b.id, ...b })) })));
  const [mapel, setMapel] = useState('');
  const [sibuk, setSibuk] = useState(false);

  const ubah = (k, isi) => setMatkul((a) => a.map((m) => (m.k === k ? { ...m, ...(typeof isi === 'function' ? isi(m) : isi) } : m)));
  const tambahMatkul = (namaBaru, judul = []) => {
    const n = namaBaru.trim();
    if (!n || matkul.some((m) => m.nama.toLowerCase() === n.toLowerCase())) return;
    setMatkul((a) => [...a, { k: kunci(), nama: n, tambah: '', bab: judul.map((j) => ({ k: kunci(), judul: j })) }]);
    setMapel('');
  };
  const opsi = bahan.filter((b) => !matkul.some((m) => m.nama.toLowerCase() === b.mapel.toLowerCase()))
    .map((b) => ({ id: b.mapel, teks: b.mapel, ket: `${b.judul.length} bab dari materi web`, isi: b.judul }));

  const simpan = async (e) => {
    e.preventDefault();
    const isi = { id: war.id, nama, batas: dariIsian(batas), matkul: matkul.map((m) => ({ id: m.id, nama: m.nama,
      // baris yang diketik di kotak "tambah bab" ikut tersimpan
      bab: [...m.bab, ...m.tambah.split('\n').map((judul) => ({ judul }))].filter((b) => b.judul.trim()).map((b) => ({ id: b.id, judul: b.judul })) })) };
    setSibuk(true);
    try {
      let r = await kirim('/war/periode', isi);
      if (!r.ok && window.confirm(`Bab ini sudah ada pendaftarnya dan akan dihapus beserta pendaftarannya:\n\n${r.hilang.join('\n')}\n\nLanjutkan?`)) {
        r = await kirim('/war/periode', { ...isi, paksa: true });
      }
      if (r.ok) {
        await muat();
        onPesan({ jenis: 'ok', teks: 'Tersimpan.' });
      }
    } catch (err) {
      onPesan({ jenis: 'galat', teks: pesanGalat(err) });
    }
    setSibuk(false);
  };
  const buang = async () => {
    if (!window.confirm(`Hapus periode ${war.nama}?`)) return;
    try {
      await hapus(`/war/${war.id}`);
      onPilih('');
      await muat();
    } catch (err) {
      onPesan({ jenis: 'galat', teks: pesanGalat(err) });
    }
  };

  return (
    <form onSubmit={simpan} onChange={() => onPesan(null)}>
      <Kartu judul="Isi periode">
        <div className="flex flex-wrap gap-3">
          <Isian label="Nama" className="min-w-0 flex-1"><input type="text" required value={nama} onChange={(e) => setNama(e.target.value)} /></Isian>
          <Isian label="Batas daftar (WIB)" ket="Kosongkan bila ditutup manual.">
            <input type="datetime-local" value={batas} onChange={(e) => setBatas(e.target.value)} />
          </Isian>
        </div>
      </Kartu>

      {matkul.map((m) => (
        <section key={m.k} className="glass war-kartu" aria-label={m.nama}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 style={{ margin: 0 }}>{m.nama}</h2>
            <button type="button" className="link-btn tautan" onClick={() => setMatkul((a) => a.filter((x) => x.k !== m.k))}>Hapus mata kuliah</button>
          </div>
          <ul className="space-y-2">
            {m.bab.map((b, i) => (
              <li key={b.k} className="flex items-center gap-2">
                <span className="w-6 shrink-0 text-right text-xs muted tabular-nums">{i + 1}</span>
                <input type="text" className="min-w-0 flex-1" aria-label={`Bab ${i + 1} ${m.nama}`} value={b.judul}
                  onChange={(e) => ubah(m.k, (x) => ({ bab: x.bab.map((y) => (y.k === b.k ? { ...y, judul: e.target.value } : y)) }))} />
                <button type="button" className="war-buang" aria-label={`Hapus bab ${b.judul}`} onClick={() => ubah(m.k, (x) => ({ bab: x.bab.filter((y) => y.k !== b.k) }))}>×</button>
              </li>
            ))}
          </ul>
          <Isian label={`Tambah bab ${m.nama}`} ket="Satu bab per baris. Ikut tersimpan saat kamu klik Simpan." className="mt-3">
            <textarea rows={2} value={m.tambah} onChange={(e) => ubah(m.k, { tambah: e.target.value })} />
          </Isian>
        </section>
      ))}

      <section className="glass war-kartu">
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1">
            <Pilih label="Tambah mata kuliah" wajib={false} placeholder="Pilih dari materi web atau ketik nama baru" nilai={mapel} opsi={opsi}
              onTeks={setMapel} onPilih={(o) => tambahMatkul(o.teks, o.isi)} />
          </div>
          <Tombol gaya="garis" kecil disabled={!mapel.trim()} onClick={() => tambahMatkul(mapel)}>Tambahkan</Tombol>
        </div>
      </section>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Tombol type="submit" disabled={sibuk}>Simpan</Tombol>
        {war.status === 'draft' && <Tombol gaya="bahaya" kecil onClick={buang}>Hapus periode</Tombol>}
        {war.status === 'draft' && <span className="small muted">Belum terlihat tentor. Buka pendaftarannya di tab Pilih tentor.</span>}
      </div>
    </form>
  );
}

export default function Periode({ d, muat, onPilih }) {
  const [pesan, setPesan] = useState(null);
  const { war } = d;
  return (
    <>
      <Pesan jenis={pesan?.jenis}>{pesan?.teks}</Pesan>
      <Baru periode={d.periode} muat={muat} onPilih={onPilih} onGalat={(teks) => setPesan(teks ? { jenis: 'galat', teks } : null)} />
      {/* dipasang ulang saat isi di server berubah, supaya id bab baru ikut terbawa */}
      {war && <Editor key={`${war.id}${war.nama}${war.batas}${JSON.stringify(war.matkul)}`} war={war} bahan={d.bahan || []} muat={muat} onPilih={onPilih} onPesan={setPesan} />}
    </>
  );
}
