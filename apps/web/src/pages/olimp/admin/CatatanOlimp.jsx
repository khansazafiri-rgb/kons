import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Loader2, Plus, Save, Trash2, Upload, X } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { olimpLog } from '@/lib/olimp';
import { buatSampul, pecahPdf } from '@/lib/olimpCatatan';

// CATATAN - unggah PDF, atur harga, dan buka akses pembeli.
//
// PDF dipecah jadi gambar per halaman DI BROWSER INI sebelum diunggah, jadi
// berkas PDF-nya tidak pernah ada di server.

const inputCls = 'w-full rounded-xl border border-alba-300 bg-alba-50 px-3.5 py-2.5 text-sm text-stone-800 focus:border-maroon-300 focus:outline-none';
const kartuCls = 'rounded-2xl border border-alba-200 bg-alba-50 shadow-card p-5';
const tombolCls = 'inline-flex items-center gap-1.5 rounded-lg bg-maroon-600 text-alba-50 text-sm font-semibold px-4 py-2.5 hover:bg-maroon-700 disabled:opacity-50 transition-colors';
const tombolTipis = 'inline-flex items-center gap-1.5 rounded-lg border border-alba-300 text-stone-600 text-xs font-semibold px-3 py-2 hover:border-maroon-300 hover:text-maroon-600 disabled:opacity-50 transition-colors';

const pesanGalat = (e) => {
  const rinci = Object.entries(e?.response?.data || {}).map(([f, i]) => `${f}: ${i?.message}`).join(' · ');
  return rinci || e?.message || 'Terjadi kesalahan.';
};

export default function CatatanOlimp() {
  const [notes, setNotes] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [peserta, setPeserta] = useState([]);
  const [akses, setAkses] = useState([]);
  const [draft, setDraft] = useState(null);
  const [berkas, setBerkas] = useState(null);
  const [kemajuan, setKemajuan] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState('');
  const [beri, setBeri] = useState({ email: '', barang: '' });

  const muat = () => {
    Promise.all([
      pb.collection('olimp_notes').getFullList({ sort: '-created' }),
      pb.collection('olimp_subjects').getFullList({ sort: 'order' }),
      pb.collection('olimp_users').getFullList({ sort: 'name', fields: 'id,name,email,status,deletedAt' }),
      pb.collection('olimp_note_access').getFullList({ sort: '-created' }),
    ])
      .then(([n, s, p, a]) => { setNotes(n); setSubjects(s); setPeserta(p.filter((x) => !x.deletedAt)); setAkses(a); })
      .catch((e) => setError('Gagal memuat: ' + pesanGalat(e)));
  };
  useEffect(muat, []);

  const namaBidang = (id) => subjects.find((s) => s.id === id)?.name || 'Tanpa bidang';
  const buka = (n) => { setError(''); setBerkas(null); setDraft(n ? { ...n } : { title: '', subject: '', description: '', priceLabel: '', status: 'DRAFT' }); };

  // Halaman baru diunggah dulu, baru yang lama dihapus - kalau unggahan putus
  // di tengah jalan, isi catatan yang lama tetap utuh.
  const unggahHalaman = async (noteId) => {
    const lama = await pb.collection('olimp_note_pages').getFullList({ filter: `note = "${noteId}"`, fields: 'id', requestKey: null });
    const baru = [];
    let sampul = null;
    try {
      await pecahPdf(berkas, async (blob, i, total) => {
        setKemajuan(`Mengunggah halaman ${i} dari ${total}…`);
        const isi = new FormData();
        isi.append('note', noteId);
        isi.append('page', String(i));
        isi.append('image', blob, `halaman-${i}.jpg`);
        const rec = await pb.collection('olimp_note_pages').create(isi, { requestKey: null });
        baru.push(rec.id);
        if (i === 1) sampul = await buatSampul(blob);
      });
    } catch (e) {
      await Promise.allSettled(baru.map((id) => pb.collection('olimp_note_pages').delete(id, { requestKey: null })));
      throw e;
    }
    setKemajuan('Merapikan halaman lama…');
    for (const p of lama) await pb.collection('olimp_note_pages').delete(p.id, { requestKey: null });
    const isi = new FormData();
    isi.append('pageCount', String(baru.length));
    if (sampul) isi.append('cover', sampul, 'sampul.jpg');
    await pb.collection('olimp_notes').update(noteId, isi);
  };

  const simpan = async () => {
    if (!draft.title.trim() || !draft.subject) { setError('Judul dan bidang wajib diisi.'); return; }
    if (draft.status === 'PUBLISHED' && !draft.pageCount && !berkas) { setError('Unggah PDF-nya dulu sebelum diterbitkan.'); return; }
    setSibuk(true);
    setError('');
    const isi = {
      title: draft.title.trim(),
      subject: draft.subject,
      description: draft.description || '',
      priceLabel: draft.priceLabel || '',
    };
    try {
      // Catatan baru disimpan sebagai draf dulu: baru terbit setelah semua
      // halamannya berhasil naik.
      let id = draft.id;
      if (id) await pb.collection('olimp_notes').update(id, isi);
      else {
        id = (await pb.collection('olimp_notes').create({ ...isi, status: 'DRAFT' })).id;
        setDraft((d) => ({ ...d, id }));
      }
      if (berkas) await unggahHalaman(id);
      await pb.collection('olimp_notes').update(id, { status: draft.status });
      olimpLog('note_save', `Simpan catatan ${isi.title}`);
      setDraft(null);
    } catch (e) {
      setError('Gagal menyimpan: ' + pesanGalat(e));
    } finally {
      setKemajuan('');
      setSibuk(false);
      muat();
    }
  };

  const hapus = async (n) => {
    if (!window.confirm(`Hapus catatan "${n.title}" beserta semua halamannya? Pembeli tidak bisa membukanya lagi.`)) return;
    try {
      await pb.collection('olimp_notes').delete(n.id);
      olimpLog('note_delete', `Hapus catatan ${n.title}`, 'warning');
      muat();
    } catch (e) {
      setError('Gagal menghapus: ' + pesanGalat(e));
    }
  };

  const simpanHargaPaket = async (s, harga) => {
    if (harga === (s.notesBundlePrice || '')) return;
    try {
      await pb.collection('olimp_subjects').update(s.id, { notesBundlePrice: harga });
      muat();
    } catch (e) {
      setError('Gagal menyimpan harga: ' + pesanGalat(e));
    }
  };

  const beriAkses = async () => {
    const orang = peserta.find((p) => (p.email || '').toLowerCase() === beri.email.trim().toLowerCase());
    if (!orang) { setError('Email itu belum terdaftar di Web Olimp. Minta pembeli membuat akun dulu.'); return; }
    if (!beri.barang) { setError('Pilih catatan atau paket yang dibeli.'); return; }
    const [jenis, id] = beri.barang.split(':');
    if (akses.some((a) => a.user === orang.id && a[jenis] === id)) { setError('Akses itu sudah diberikan.'); return; }
    setSibuk(true);
    setError('');
    try {
      await pb.collection('olimp_note_access').create({ user: orang.id, [jenis]: id });
      olimpLog('note_access_grant', `Buka akses catatan untuk ${orang.email}`);
      setBeri({ email: '', barang: '' });
      muat();
    } catch (e) {
      setError('Gagal memberi akses: ' + pesanGalat(e));
    } finally {
      setSibuk(false);
    }
  };

  const cabut = async (a, label) => {
    if (!window.confirm(`Cabut akses ${label}?`)) return;
    try {
      await pb.collection('olimp_note_access').delete(a.id);
      olimpLog('note_access_revoke', `Cabut akses ${label}`, 'warning');
      muat();
    } catch (e) {
      setError('Gagal mencabut: ' + pesanGalat(e));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold text-stone-800">Catatan</h2>
          <p className="text-sm text-stone-500 mt-0.5">
            {notes.length} catatan · <Link to="/olimp/catatan" className="underline">lihat etalasenya</Link>
          </p>
        </div>
        <button onClick={() => buka(null)} className={tombolCls}><Plus size={15} /> Catatan Baru</button>
      </div>

      {error && <p className="rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm px-4 py-3">{error}</p>}

      {draft && (
        <div className={`${kartuCls} space-y-3`}>
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-stone-800">{draft.id ? 'Ubah catatan' : 'Catatan baru'}</h3>
            <button onClick={() => setDraft(null)} disabled={sibuk} aria-label="Tutup" className={tombolTipis}><X size={14} /></button>
          </div>
          <input className={inputCls} placeholder="Judul" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          <div className="grid sm:grid-cols-2 gap-3">
            <select className={inputCls} aria-label="Bidang" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })}>
              <option value="">Pilih bidang…</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <input className={inputCls} placeholder="Harga satuan, mis. Rp25.000" value={draft.priceLabel || ''} onChange={(e) => setDraft({ ...draft, priceLabel: e.target.value })} />
          </div>
          <textarea className={inputCls} rows={3} placeholder="Deskripsi singkat (opsional)" value={draft.description || ''} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
          <label className="block">
            <span className="block text-xs font-semibold text-stone-600 mb-1">
              <Upload size={12} className="inline mr-1" />
              {draft.pageCount ? `Ganti isi (sekarang ${draft.pageCount} halaman)` : 'File PDF'} - dari PowerPoint, simpan dulu sebagai PDF
            </span>
            <input type="file" accept="application/pdf" className="text-sm" onChange={(e) => setBerkas(e.target.files?.[0] || null)} />
          </label>
          <select className={inputCls} aria-label="Status" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}>
            <option value="DRAFT">Draf - belum tampil di etalase</option>
            <option value="PUBLISHED">Terbit</option>
          </select>
          <div className="flex items-center gap-3">
            <button onClick={simpan} disabled={sibuk} className={tombolCls}>
              {sibuk ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Simpan
            </button>
            {kemajuan && <span className="text-xs text-stone-500" role="status">{kemajuan} Jangan tutup halaman ini.</span>}
          </div>
        </div>
      )}

      <ul className="space-y-2">
        {notes.map((n) => (
          <li key={n.id} className={`${kartuCls} !py-3 flex flex-wrap items-center gap-3`}>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-stone-800 truncate">{n.title}</span>
              <span className="block text-[11px] text-stone-500">
                {namaBidang(n.subject)} · {n.pageCount || 0} halaman · {n.priceLabel || 'harga belum diisi'} · {n.status === 'PUBLISHED' ? 'Terbit' : 'Draf'}
              </span>
            </span>
            <Link to={`/olimp/catatan/${n.id}`} className={tombolTipis}><Eye size={13} /> Pratinjau</Link>
            <button onClick={() => buka(n)} disabled={sibuk} className={tombolTipis}>Ubah</button>
            <button onClick={() => hapus(n)} disabled={sibuk} aria-label={`Hapus ${n.title}`} className={tombolTipis}><Trash2 size={13} /></button>
          </li>
        ))}
      </ul>

      <div className={kartuCls}>
        <h3 className="font-semibold text-stone-800">Harga paket per bidang</h3>
        <p className="text-xs text-stone-500 mt-1 mb-3">
          Pembeli paket mendapat semua catatan bidang itu, termasuk yang ditambahkan belakangan. Kosongkan kalau tidak dijual paketan.
        </p>
        <div className="grid sm:grid-cols-2 gap-3">
          {subjects.map((s) => (
            <label key={s.id} className="block">
              <span className="block text-xs font-semibold text-stone-600 mb-1">{s.name}</span>
              <input className={inputCls} defaultValue={s.notesBundlePrice || ''} placeholder="mis. Rp100.000" onBlur={(e) => simpanHargaPaket(s, e.target.value.trim())} />
            </label>
          ))}
        </div>
      </div>

      <div className={kartuCls}>
        <h3 className="font-semibold text-stone-800">Buka akses pembeli</h3>
        <p className="text-xs text-stone-500 mt-1 mb-3">
          Setelah pembayarannya kamu cek. Ini hanya membuka catatan, tidak membuka bank soal - tidak perlu ACC peserta.
        </p>
        <div className="grid sm:grid-cols-[1fr_1fr_auto] gap-3">
          <input className={inputCls} list="daftar-peserta-catatan" placeholder="Email akun Web Olimp pembeli" value={beri.email} onChange={(e) => setBeri({ ...beri, email: e.target.value })} />
          <datalist id="daftar-peserta-catatan">
            {peserta.map((p) => <option key={p.id} value={p.email}>{p.name}</option>)}
          </datalist>
          <select className={inputCls} aria-label="Yang dibeli" value={beri.barang} onChange={(e) => setBeri({ ...beri, barang: e.target.value })}>
            <option value="">Yang dibeli…</option>
            <optgroup label="Paket sebidang">
              {subjects.map((s) => <option key={s.id} value={`subject:${s.id}`}>Semua catatan {s.name}</option>)}
            </optgroup>
            <optgroup label="Satuan">
              {notes.map((n) => <option key={n.id} value={`note:${n.id}`}>{n.title}</option>)}
            </optgroup>
          </select>
          <button onClick={beriAkses} disabled={sibuk} className={tombolCls}>Buka akses</button>
        </div>
        <ul className="mt-4 divide-y divide-alba-200">
          {akses.map((a) => {
            const orang = peserta.find((p) => p.id === a.user);
            const barang = a.note ? notes.find((n) => n.id === a.note)?.title : `Semua catatan ${namaBidang(a.subject)}`;
            const label = `${orang?.email || a.user} - ${barang || ''}`;
            return (
              <li key={a.id} className="py-2 flex items-center justify-between gap-3 text-sm text-stone-700">
                <span className="min-w-0 truncate">{label}</span>
                <button onClick={() => cabut(a, label)} className={tombolTipis}>Cabut</button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
