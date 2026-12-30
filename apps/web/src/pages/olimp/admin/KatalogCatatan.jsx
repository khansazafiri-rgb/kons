import React, { useEffect, useState } from 'react';
import { Download, Loader2, Trash2, Upload } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { olimpLog } from '@/lib/olimp';
import { bacaPdf, unduhCatatan, urutJudul } from '@/lib/olimpCatatan';
import AksesCatatan from '@/pages/olimp/admin/AksesCatatan';
import { inputCls, kartuCls, pesanGalat, tombolCls, tombolTipis } from '@/pages/olimp/admin/gayaCatatan';

// PDF & KELOMPOK satu lomba.
//
// Alurnya: unggah semua PDF sekaligus -> beri judul -> kelompokkan bebas ->
// terbitkan. Satu kelompok = satu catatan yang dibeli, isinya berapa pun PDF.
// Yang diterima pembeli selalu salinan yang sudah diberi nama dan emailnya.

const BATAS = 50 * 1024 * 1024;
const kecil = `${inputCls} !py-2`;

// Tersimpan saat pindah dari kotaknya atau menekan Enter.
function InputJudul({ nilai, label, wajib = true, onSimpan, className = '', ...sisa }) {
  return (
    <input
      key={nilai}
      aria-label={label}
      maxLength={200}
      defaultValue={nilai}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      onBlur={(e) => {
        const baru = e.target.value.trim();
        if (baru === nilai) return;
        if (!baru && wajib) e.target.value = nilai; else onSimpan(baru);
      }}
      className={`${kecil} ${className}`}
      {...sisa}
    />
  );
}

function BarisPdf({ f, notes, sibuk, onJudul, onPindah, onHapus, onGalat, centang }) {
  return (
    <li className="py-2.5 flex flex-wrap items-center gap-2">
      {centang}
      <InputJudul nilai={f.judul} label="Judul PDF" onSimpan={onJudul} className="!w-auto flex-1 basis-56" />
      <span className="text-xs text-stone-500 whitespace-nowrap">{f.pageCount} hlm</span>
      <select aria-label={`Kelompok ${f.judul}`} disabled={sibuk} value={f.note} onChange={(e) => onPindah(e.target.value)} className={`${kecil} !w-52`}>
        <option value="">Belum dikelompokkan</option>
        {notes.map((n) => <option key={n.id} value={n.id}>{n.title}</option>)}
        <option value="satu">+ Kelompok baru</option>
      </select>
      <button type="button" aria-label={`Lihat ${f.judul}`} title="Unduh contoh dengan watermark" onClick={() => unduhCatatan(pb, f.id, f.judul).catch((e) => onGalat(e.message))} className={tombolTipis}><Download size={13} /></button>
      <button type="button" aria-label={`Hapus ${f.judul}`} disabled={sibuk} onClick={onHapus} className={tombolTipis}><Trash2 size={13} /></button>
    </li>
  );
}

export default function KatalogCatatan({ lomba }) {
  const [files, setFiles] = useState([]);
  const [notes, setNotes] = useState([]);
  const [peserta, setPeserta] = useState([]);
  const [akses, setAkses] = useState([]);
  const [centang, setCentang] = useState([]);
  const [tujuan, setTujuan] = useState('satu');
  const [sibuk, setSibuk] = useState(false);
  const [proses, setProses] = useState('');
  const [error, setError] = useState([]);

  const muat = async () => {
    const filter = `lomba = "${lomba.id}"`;
    try {
      const [f, n, p, a] = await Promise.all([
        pb.collection('olimp_note_files').getFullList({ filter }),
        pb.collection('olimp_notes').getFullList({ filter }),
        pb.collection('olimp_users').getFullList({ sort: 'name', fields: 'id,name,email,deletedAt' }),
        pb.collection('olimp_note_access').getFullList({ filter: `${filter} || note.${filter}`, sort: '-created' }),
      ]);
      setFiles(urutJudul(f, 'judul'));
      setNotes(urutJudul(n, 'title'));
      setPeserta(p.filter((x) => !x.deletedAt));
      setAkses(a);
    } catch (e) {
      setError(['Gagal memuat: ' + pesanGalat(e)]);
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { muat(); }, [lomba.id]);

  // Satu perubahan pada satu waktu, lalu daftarnya dimuat ulang.
  const kerjakan = async (tugas) => {
    setSibuk(true);
    setError([]);
    try { await tugas(); } catch (e) { setError(['Gagal menyimpan: ' + pesanGalat(e)]); }
    await muat();
    setSibuk(false);
  };

  const unggah = async (daftar) => {
    if (!daftar.length) return;
    setSibuk(true);
    setError([]);
    const gagal = [];
    for (let i = 0; i < daftar.length; i += 1) {
      const berkas = daftar[i];
      setProses(`Mengunggah ${i + 1} dari ${daftar.length}: ${berkas.name}`);
      let rec = null;
      try {
        if (berkas.size > BATAS) throw new Error('lebih dari 50 MB.');
        const { halaman, sampul } = await bacaPdf(berkas).catch(() => { throw new Error('bukan PDF yang bisa dibaca.'); });
        const isi = new FormData();
        isi.append('lomba', lomba.id);
        isi.append('judul', berkas.name.replace(/\.pdf$/i, '').replace(/_+/g, ' ').trim().slice(0, 200) || 'Tanpa judul');
        isi.append('pdf', berkas);
        isi.append('pageCount', String(halaman));
        isi.append('cover', sampul, 'sampul.jpg');
        rec = await pb.collection('olimp_note_files').create(isi);
        await pb.send(`/api/olimp/catatan-unduh/${rec.id}?uji=1`, { method: 'GET' });
      } catch (e) {
        // PDF yang tidak bisa diberi watermark tidak disimpan.
        if (rec) await pb.collection('olimp_note_files').delete(rec.id).catch(() => {});
        gagal.push(`${berkas.name}: ${pesanGalat(e)}`);
      }
    }
    olimpLog('note_upload', `Unggah ${daftar.length - gagal.length} PDF catatan ${lomba.nama}`);
    setProses('');
    setError(gagal);
    await muat();
    setSibuk(false);
  };

  const pembeli = (noteId) => new Set(akses.filter((a) => a.note === noteId).map((a) => a.user)).size;

  // ke: id kelompok, '' (lepas), 'satu' (satu kelompok baru), 'masing' (satu kelompok per PDF)
  const pindah = (pilihan, ke) => {
    const ditinggal = pilihan.filter((f) => f.note && pembeli(f.note));
    if (ditinggal.length && !window.confirm(`${pembeli(ditinggal[0].note)} orang sudah punya kelompok ini. Kalau "${ditinggal[0].judul}" dipindah, mereka tidak bisa mengunduhnya lagi. Lanjut?`)) return;
    kerjakan(async () => {
      const baru = async (f) => (await pb.collection('olimp_notes').create({ lomba: lomba.id, title: f.judul, status: 'DRAFT' })).id;
      const bersama = ke === 'satu' ? await baru(pilihan[0]) : ke;
      for (const f of pilihan) {
        await pb.collection('olimp_note_files').update(f.id, { note: ke === 'masing' ? await baru(f) : bersama });
      }
      setCentang([]);
    });
  };

  const hapusPdf = (f) => {
    const n = f.note ? pembeli(f.note) : 0;
    if (!window.confirm(`Hapus PDF "${f.judul}"?${n ? ` ${n} orang yang sudah punya tidak bisa mengunduhnya lagi.` : ''}`)) return;
    kerjakan(async () => {
      await pb.collection('olimp_note_files').delete(f.id);
      olimpLog('note_file_delete', `Hapus PDF catatan ${f.judul}`, 'warning');
    });
  };

  const hapusKelompok = (n) => {
    const jumlah = pembeli(n.id);
    if (!window.confirm(`Bubarkan kelompok "${n.title}"? PDF-nya kembali ke daftar belum dikelompokkan.${jumlah ? ` ${jumlah} orang yang sudah punya akan kehilangan aksesnya.` : ''}`)) return;
    kerjakan(async () => {
      await pb.collection('olimp_notes').delete(n.id);
      olimpLog('note_delete', `Bubarkan kelompok catatan ${n.title}`, 'warning');
    });
  };

  const ubahNote = (n, isi) => kerjakan(() => pb.collection('olimp_notes').update(n.id, isi));
  const baris = (f, sisa) => (
    <BarisPdf
      key={f.id}
      f={f}
      notes={notes}
      sibuk={sibuk}
      onJudul={(judul) => kerjakan(() => pb.collection('olimp_note_files').update(f.id, { judul }))}
      onPindah={(ke) => pindah([f], ke)}
      onHapus={() => hapusPdf(f)}
      onGalat={(teks) => setError([teks])}
      {...sisa}
    />
  );

  const lepas = files.filter((f) => !f.note);
  const terpilih = lepas.filter((f) => centang.includes(f.id));
  const draf = notes.filter((n) => n.status === 'DRAFT' && files.some((f) => f.note === n.id));

  return (
    <div className="space-y-5">
      <section className={kartuCls}>
        <h3 className="font-semibold text-stone-800">1. Unggah PDF</h3>
        <label className={`mt-3 flex items-center gap-3 rounded-xl border-2 border-dashed border-alba-300 px-4 py-5 focus-within:border-maroon-400 ${sibuk ? 'opacity-60' : 'cursor-pointer hover:border-maroon-300'}`}>
          {proses ? <Loader2 size={18} className="shrink-0 animate-spin text-maroon-500" /> : <Upload size={18} className="shrink-0 text-maroon-500" />}
          <span className="min-w-0 text-sm" role="status">
            <span className="block font-semibold text-stone-800 break-words">{proses || 'Pilih PDF, boleh banyak sekaligus'}</span>
            <span className="block text-xs text-stone-500">{proses ? 'Jangan tutup halaman ini.' : 'Judulnya diambil dari nama berkas dan bisa diganti. Maksimal 50 MB per PDF.'}</span>
          </span>
          <input type="file" multiple accept="application/pdf" disabled={sibuk} className="sr-only" onChange={(e) => { const d = [...e.target.files]; e.target.value = ''; unggah(d); }} />
        </label>
        {error.length > 0 && (
          <div role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm px-4 py-3">
            {error.map((x) => <p key={x} className="break-words">{x}</p>)}
          </div>
        )}
      </section>

      <section className={kartuCls}>
        <h3 className="font-semibold text-stone-800">2. Belum dikelompokkan ({lepas.length})</h3>
        <p className="text-xs text-stone-500 mt-1">Centang PDF yang mau dijual jadi satu, lalu masukkan ke kelompok. PDF di sini belum terlihat pembeli.</p>
        {lepas.length > 0 && (
          <>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-stone-700">
              <label className="flex items-center gap-2 mr-2 cursor-pointer">
                <input type="checkbox" className="w-4 h-4 accent-maroon-600" checked={terpilih.length === lepas.length} onChange={(e) => setCentang(e.target.checked ? lepas.map((f) => f.id) : [])} />
                Pilih semua
              </label>
              <select aria-label="Masukkan ke" value={tujuan} onChange={(e) => setTujuan(e.target.value)} className={`${kecil} !w-64`}>
                <option value="satu">Jadikan satu kelompok baru</option>
                <option value="masing">Jadikan kelompok sendiri-sendiri</option>
                {notes.map((n) => <option key={n.id} value={n.id}>Masukkan ke: {n.title}</option>)}
              </select>
              <button type="button" disabled={sibuk || !terpilih.length} onClick={() => { pindah(terpilih, tujuan); setTujuan('satu'); }} className={tombolCls}>Kelompokkan ({terpilih.length})</button>
            </div>
            <ul className="mt-2 divide-y divide-alba-200">
              {lepas.map((f) => baris(f, {
                centang: <input type="checkbox" aria-label={`Pilih ${f.judul}`} className="w-4 h-4 accent-maroon-600" checked={centang.includes(f.id)} onChange={() => setCentang((c) => (c.includes(f.id) ? c.filter((x) => x !== f.id) : [...c, f.id]))} />,
              }))}
            </ul>
          </>
        )}
      </section>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-stone-800">3. Kelompok yang dijual ({notes.length})</h3>
            <p className="text-xs text-stone-500 mt-1">Satu kelompok dihitung satu catatan di paket harga, berapa pun isi PDF-nya.</p>
          </div>
          {draf.length > 0 && (
            <button type="button" disabled={sibuk} onClick={() => kerjakan(async () => { for (const n of draf) await pb.collection('olimp_notes').update(n.id, { status: 'PUBLISHED' }); })} className={tombolCls}>
              Terbitkan semua ({draf.length})
            </button>
          )}
        </div>
        <ul className="mt-3 space-y-3">
          {notes.map((n) => {
            const isi = files.filter((f) => f.note === n.id);
            return (
              <li key={n.id} className={kartuCls}>
                <div className="flex flex-wrap items-center gap-2">
                  <InputJudul nilai={n.title} label="Judul kelompok" onSimpan={(title) => ubahNote(n, { title })} className="!w-auto flex-1 basis-56 font-semibold" />
                  <select aria-label={`Status ${n.title}`} disabled={sibuk} value={n.status} onChange={(e) => ubahNote(n, { status: e.target.value })} className={`${kecil} !w-36`}>
                    <option value="DRAFT">Draf</option>
                    <option value="PUBLISHED">Terbit</option>
                  </select>
                  <button type="button" disabled={sibuk} onClick={() => hapusKelompok(n)} className={tombolTipis}>Bubarkan</button>
                </div>
                <InputJudul nilai={n.description} label={`Keterangan ${n.title}`} wajib={false} placeholder="Keterangan untuk pembeli (opsional)" onSimpan={(description) => ubahNote(n, { description })} className="mt-2" />
                {isi.length ? <ul className="mt-2 divide-y divide-alba-200">{isi.map((f) => baris(f))}</ul> : <p className="mt-3 text-sm text-stone-500">Belum ada PDF, jadi tidak tampil ke pembeli.</p>}
              </li>
            );
          })}
        </ul>
      </section>

      <AksesCatatan lomba={lomba} notes={notes} peserta={peserta} akses={akses} onUbah={muat} />
    </div>
  );
}
