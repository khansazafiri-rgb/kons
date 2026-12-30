import React, { useEffect, useState } from 'react';
import { Loader2, Plus, Save, Trash2, Upload, X } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { olimpLog } from '@/lib/olimp';
import { bacaPdf } from '@/lib/olimpCatatan';
import { isiCatatan } from '@/pages/catatan/Catatan';
import UnduhCatatan from '@/pages/catatan/UnduhCatatan';
import { inputCls, kartuCls, pesanGalat, tombolCls, tombolTipis } from '@/pages/olimp/admin/gayaCatatan';

// KATALOG PDF satu lomba, dan pembukaan akses tanpa pesanan.
//
// PDF asli disimpan terlindung di server. Yang diterima pembeli selalu salinan
// yang sudah diberi nama dan emailnya.

export default function KatalogCatatan({ lomba }) {
  const [notes, setNotes] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [peserta, setPeserta] = useState([]);
  const [akses, setAkses] = useState([]);
  const [draft, setDraft] = useState(null);
  const [berkas, setBerkas] = useState(null);
  const [berkasJawaban, setBerkasJawaban] = useState(null);
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState('');
  const [beri, setBeri] = useState({ email: '', barang: '' });

  const muat = () => {
    Promise.all([
      pb.collection('olimp_notes').getFullList({ filter: `lomba = "${lomba.id}"`, sort: '-created' }),
      pb.collection('olimp_subjects').getFullList({ sort: 'order' }),
      pb.collection('olimp_users').getFullList({ sort: 'name', fields: 'id,name,email,status,deletedAt' }),
      pb.collection('olimp_note_access').getFullList({ filter: `lomba = "${lomba.id}" || note.lomba = "${lomba.id}"`, sort: '-created' }),
    ])
      .then(([n, s, p, a]) => { setNotes(n); setSubjects(s); setPeserta(p.filter((x) => !x.deletedAt)); setAkses(a); })
      .catch((e) => setError('Gagal memuat: ' + pesanGalat(e)));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(muat, [lomba.id]);

  const namaBidang = (id) => subjects.find((s) => s.id === id)?.name || 'Tanpa bidang';
  const buka = (n) => { setError(''); setBerkas(null); setBerkasJawaban(null); setDraft(n ? { ...n, duaPdf: !!n.jawaban } : { duaPdf: false, title: '', subject: '', description: '', status: 'DRAFT' }); };

  const simpan = async () => {
    if (!draft.title.trim() || !draft.subject) { setError('Judul dan bidang wajib diisi.'); return; }
    if (draft.status === 'PUBLISHED' && !draft.pdf && !berkas) { setError('Unggah PDF-nya dulu sebelum diterbitkan.'); return; }
    if (draft.status === 'PUBLISHED' && draft.duaPdf && !draft.jawaban && !berkasJawaban) { setError('Unggah PDF jawabannya dulu sebelum diterbitkan.'); return; }
    if (!draft.duaPdf && draft.jawaban && !window.confirm('PDF jawabannya akan dihapus, termasuk untuk yang sudah membeli. Lanjut?')) return;
    setSibuk(true);
    setError('');
    const isi = {
      lomba: lomba.id,
      title: draft.title.trim(),
      subject: draft.subject,
      description: draft.description || '',
    };
    try {
      // Catatan baru disimpan sebagai draf dulu: baru terbit setelah PDF-nya
      // naik dan terbukti bisa diberi watermark.
      let id = draft.id;
      if (id) await pb.collection('olimp_notes').update(id, isi);
      else {
        id = (await pb.collection('olimp_notes').create({ ...isi, status: 'DRAFT' })).id;
        setDraft((d) => ({ ...d, id }));
      }
      if (berkas) {
        const { halaman, sampul } = await bacaPdf(berkas);
        const unggah = new FormData();
        unggah.append('pdf', berkas);
        unggah.append('pageCount', String(halaman));
        unggah.append('cover', sampul, 'sampul.jpg');
        const rec = await pb.collection('olimp_notes').update(id, unggah);
        setBerkas(null);
        setDraft((d) => ({ ...d, pdf: rec.pdf, pageCount: rec.pageCount }));
      }
      if (draft.duaPdf && berkasJawaban) {
        const { halaman } = await bacaPdf(berkasJawaban);
        const unggah = new FormData();
        unggah.append('jawaban', berkasJawaban);
        unggah.append('jawabanPageCount', String(halaman));
        const rec = await pb.collection('olimp_notes').update(id, unggah);
        setBerkasJawaban(null);
        setDraft((d) => ({ ...d, jawaban: rec.jawaban, jawabanPageCount: rec.jawabanPageCount }));
      } else if (!draft.duaPdf && draft.jawaban) {
        await pb.collection('olimp_notes').update(id, { jawaban: null, jawabanPageCount: 0 });
      }
      if (draft.status === 'PUBLISHED') {
        await pb.send(`/api/olimp/catatan-unduh/${id}?uji=1`, { method: 'GET' });
        if (draft.duaPdf) await pb.send(`/api/olimp/catatan-unduh/${id}?uji=1&bagian=jawaban`, { method: 'GET' });
      }
      await pb.collection('olimp_notes').update(id, { status: draft.status });
      olimpLog('note_save', `Simpan catatan ${isi.title}`);
      setDraft(null);
    } catch (e) {
      setError('Gagal menyimpan: ' + pesanGalat(e));
    } finally {
      setSibuk(false);
      muat();
    }
  };

  const hapus = async (n) => {
    if (!window.confirm(`Hapus catatan "${n.title}" beserta PDF-nya? Pembeli tidak bisa mengunduhnya lagi.`)) return;
    try {
      await pb.collection('olimp_notes').delete(n.id);
      olimpLog('note_delete', `Hapus catatan ${n.title}`, 'warning');
      muat();
    } catch (e) {
      setError('Gagal menghapus: ' + pesanGalat(e));
    }
  };

  const beriAkses = async () => {
    const orang = peserta.find((p) => (p.email || '').toLowerCase() === beri.email.trim().toLowerCase());
    if (!orang) { setError('Email itu belum terdaftar di Web Olimp. Akunnya dibuat otomatis saat pembeli memesan.'); return; }
    if (!beri.barang) { setError('Pilih yang dibeli.'); return; }
    const [jenis, id] = beri.barang.split(':');
    if (akses.some((a) => a.user === orang.id && a[jenis] === id && !a.subject)) { setError('Akses itu sudah diberikan.'); return; }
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
        <h3 className="font-display text-lg font-semibold text-stone-800">Catatan ({notes.length})</h3>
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
          <div>
            <select className={inputCls} aria-label="Bidang" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })}>
              <option value="">Pilih bidang…</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <textarea className={inputCls} rows={3} placeholder="Deskripsi singkat (opsional)" value={draft.description || ''} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
          <select className={inputCls} aria-label="Isi paket" value={draft.duaPdf ? '2' : '1'} onChange={(e) => setDraft({ ...draft, duaPdf: e.target.value === '2' })}>
            <option value="1">Catatan saja (1 PDF)</option>
            <option value="2">Catatan + jawaban (2 PDF, dihitung 1 pembelian)</option>
          </select>
          <label className="block">
            <span className="block text-xs font-semibold text-stone-600 mb-1">
              <Upload size={12} className="inline mr-1" />
              {draft.pdf ? `Ganti PDF catatan (sekarang ${draft.pageCount} halaman)` : 'PDF catatan'}, maksimal 50 MB
            </span>
            <input type="file" accept="application/pdf" className="text-sm" onChange={(e) => setBerkas(e.target.files?.[0] || null)} />
          </label>
          {draft.duaPdf && (
            <label className="block">
              <span className="block text-xs font-semibold text-stone-600 mb-1">
                <Upload size={12} className="inline mr-1" />
                {draft.jawaban ? `Ganti PDF jawaban (sekarang ${draft.jawabanPageCount} halaman)` : 'PDF jawaban'}, maksimal 50 MB
              </span>
              <input type="file" accept="application/pdf" className="text-sm" onChange={(e) => setBerkasJawaban(e.target.files?.[0] || null)} />
            </label>
          )}
          <select className={inputCls} aria-label="Status" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}>
            <option value="DRAFT">Draf - belum tampil di etalase</option>
            <option value="PUBLISHED">Terbit</option>
          </select>
          <div className="flex items-center gap-3">
            <button onClick={simpan} disabled={sibuk} className={tombolCls}>
              {sibuk ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Simpan
            </button>
            {sibuk && <span className="text-xs text-stone-500" role="status">Mengunggah dan memeriksa PDF. Jangan tutup halaman ini.</span>}
          </div>
        </div>
      )}

      <ul className="space-y-2">
        {notes.map((n) => (
          <li key={n.id} className={`${kartuCls} !py-3 flex flex-wrap items-center gap-3`}>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-stone-800 truncate">{n.title}</span>
              <span className="block text-[11px] text-stone-500">
                {namaBidang(n.subject)} · {n.pdf ? isiCatatan(n) : 'PDF belum diunggah'} · {n.status === 'PUBLISHED' ? 'Terbit' : 'Draf'}
              </span>
            </span>
            {n.pdf && <UnduhCatatan klien={pb} id={n.id} judul={n.title} jawaban={!!n.jawaban} />}
            <button onClick={() => buka(n)} disabled={sibuk} className={tombolTipis}>Ubah</button>
            <button onClick={() => hapus(n)} disabled={sibuk} aria-label={`Hapus ${n.title}`} className={tombolTipis}><Trash2 size={13} /></button>
          </li>
        ))}
      </ul>

      <div className={kartuCls}>
        <h3 className="font-semibold text-stone-800">Buka akses tanpa pesanan</h3>
        <p className="text-xs text-stone-500 mt-1 mb-3">
          Untuk hadiah atau pembelian di luar web. Pesanan yang kamu terima sudah terbuka otomatis dan ikut tercatat di sini. Bank soal tidak ikut terbuka.
        </p>
        <div className="grid sm:grid-cols-[1fr_1fr_auto] gap-3">
          <input className={inputCls} list="daftar-peserta-catatan" placeholder="Email akun Web Olimp pembeli" value={beri.email} onChange={(e) => setBeri({ ...beri, email: e.target.value })} />
          <datalist id="daftar-peserta-catatan">
            {peserta.map((p) => <option key={p.id} value={p.email}>{p.name}</option>)}
          </datalist>
          <select className={inputCls} aria-label="Yang dibeli" value={beri.barang} onChange={(e) => setBeri({ ...beri, barang: e.target.value })}>
            <option value="">Yang dibeli…</option>
            <option value={`lomba:${lomba.id}`}>Semua catatan {lomba.nama}</option>
            {notes.map((n) => <option key={n.id} value={`note:${n.id}`}>{n.title}</option>)}
          </select>
          <button onClick={beriAkses} disabled={sibuk} className={tombolCls}>Buka akses</button>
        </div>
        <ul className="mt-4 divide-y divide-alba-200">
          {akses.map((a) => {
            const orang = peserta.find((p) => p.id === a.user);
            const barang = a.note ? notes.find((n) => n.id === a.note)?.title : `Semua catatan ${a.subject ? namaBidang(a.subject) : lomba.nama}`;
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
