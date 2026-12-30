import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Loader2, Plus, Save, Trash2 } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { olimpLog } from '@/lib/olimp';
import useUrlState from '@/lib/useUrlState';
import KatalogCatatan from '@/pages/olimp/admin/KatalogCatatan';
import PengumumanLomba from '@/pages/olimp/admin/PengumumanLomba';
import PaketHarga, { rapikanHarga } from '@/pages/olimp/admin/PaketHarga';
import { inputCls, kartuCls, pesanGalat, tombolCls, tombolTipis } from '@/pages/olimp/admin/gayaCatatan';

// LOMBA & KATALOG - tiap lomba punya nama, alamat, paket harga, dan catatannya
// sendiri. Yang dipakai bersama (rekening, WA, Telegram, Drive) ada di tab lain.

const STATUS = { DRAF: 'Draf', BUKA: 'Dijual', TUTUP: 'Ditutup' };
const DIPAKAI = ['masuk', 'pesanan']; // bagian alamat /catatan/... milik halaman lain
const jadiSlug = (teks) => teks.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');

function FormLomba({ awal, onTersimpan, onBatal }) {
  const [f, setF] = useState(() => ({ nama: '', slug: '', deskripsi: '', status: 'DRAF', ...awal, harga: (awal?.harga || []).map((h) => ({ ...h })) }));
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState({ teks: '' });
  const ubah = (isi) => { setPesan({ teks: '' }); setF({ ...f, ...isi }); };

  const simpan = async () => {
    const galat = (teks) => setPesan({ teks, galat: true });
    const harga = rapikanHarga(f.harga);
    const slug = jadiSlug(f.slug || f.nama);
    if (!f.nama.trim() || !slug) { galat('Isi nama lombanya.'); return; }
    if (DIPAKAI.includes(slug)) { galat(`Alamat "${slug}" sudah dipakai halaman lain. Ganti alamatnya.`); return; }
    if (harga.length !== f.harga.length) { galat('Isi jumlah dan harga di setiap baris paket, atau hapus barisnya.'); return; }
    if (new Set(harga.map((h) => h.min)).size !== harga.length) { galat('Ada dua paket dengan jumlah catatan yang sama.'); return; }
    if (f.poster instanceof File && f.poster.size > 8 * 1024 * 1024) { galat('Posternya terlalu besar. Maksimal 8 MB.'); return; }
    if (f.status === 'BUKA' && harga[0]?.min !== 1) { galat('Isi paket untuk 1 catatan sebelum dijual, supaya semua jumlah bisa dihitung.'); return; }
    setSibuk(true);
    try {
      if (f.status === 'BUKA') {
        const [s] = await pb.collection('olimp_note_settings').getFullList();
        if (!s?.nomorRekening || !s?.waAdmin) { galat('Isi rekening dan nomor WhatsApp di tab Pengaturan bersama sebelum dijual.'); return; }
      }
      const isi = { nama: f.nama.trim(), slug, deskripsi: f.deskripsi.trim(), status: f.status, harga, promo: !!f.promo, caption: (f.caption || '').trim() };
      if (f.poster instanceof File || (!f.poster && f.id)) isi.poster = f.poster || null;
      const rec = f.id
        ? await pb.collection('olimp_note_lomba').update(f.id, isi)
        : await pb.collection('olimp_note_lomba').create(isi);
      olimpLog('note_lomba', `Simpan catatan lomba ${isi.nama}`);
      setF({ ...rec, harga: rec.harga || [] });
      setPesan({ teks: 'Tersimpan.' });
      onTersimpan(rec);
    } catch (e) {
      galat(e?.response?.data?.slug ? 'Alamat itu sudah dipakai lomba lain. Ganti alamatnya.' : 'Gagal menyimpan: ' + pesanGalat(e));
    } finally {
      setSibuk(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className={`${kartuCls} grid sm:grid-cols-2 gap-3`}>
        <label className="block">
          <span className="block text-xs font-semibold text-stone-600 mb-1">Nama lomba</span>
          <input className={inputCls} maxLength={120} value={f.nama} placeholder="mis. Lomba Aorta" onChange={(e) => ubah({ nama: e.target.value })} />
        </label>
        <label className="block">
          <span className="block text-xs font-semibold text-stone-600 mb-1">Status</span>
          <select className={inputCls} value={f.status} onChange={(e) => ubah({ status: e.target.value })}>
            <option value="DRAF">Draf: belum tampil</option>
            <option value="BUKA">Dijual</option>
            <option value="TUTUP">Ditutup: tampil, tidak bisa dibeli</option>
          </select>
        </label>
        <label className="block sm:col-span-2">
          <span className="block text-xs font-semibold text-stone-600 mb-1">Deskripsi (opsional)</span>
          <textarea className={inputCls} rows={2} maxLength={1000} value={f.deskripsi} onChange={(e) => ubah({ deskripsi: e.target.value })} />
        </label>
        <label className="block sm:col-span-2">
          <span className="block text-xs font-semibold text-stone-600 mb-1">Alamat halaman</span>
          <input className={inputCls} value={f.slug} placeholder={jadiSlug(f.nama) || 'lomba-aorta'} onChange={(e) => ubah({ slug: e.target.value })} />
          <span className="block text-xs text-stone-500 mt-1 break-all">
            {window.location.origin}/catatan/{jadiSlug(f.slug || f.nama) || '…'}{f.id && '. Kalau diganti, link lama yang sudah dibagikan tidak jalan lagi.'}
          </span>
        </label>
      </section>
      <PaketHarga harga={f.harga} onUbah={(harga) => ubah({ harga })} />
      <PengumumanLomba f={f} onUbah={ubah} />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={simpan} disabled={sibuk} className={tombolCls}>
          {sibuk ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Simpan lomba
        </button>
        {onBatal && <button type="button" onClick={onBatal} disabled={sibuk} className={tombolTipis}>Batal</button>}
        {pesan.teks && <span role="status" className={`text-sm ${pesan.galat ? 'text-red-700' : 'text-emerald-700'}`}>{pesan.teks}</span>}
      </div>
    </div>
  );
}

export default function LombaCatatan() {
  const [lomba, setLomba] = useState(null);
  const [dibuka, setDibuka] = useUrlState('lomba', '');
  const [baru, setBaru] = useState(false);
  const [error, setError] = useState('');

  const muat = () => pb.collection('olimp_note_lomba').getFullList({ sort: '-created' })
    .then(setLomba)
    .catch((e) => setError('Gagal memuat: ' + pesanGalat(e)));
  useEffect(() => { muat(); }, []);

  const hapus = async (l) => {
    if (!window.confirm(`Hapus lomba "${l.nama}"?`)) return;
    setError('');
    try {
      const { totalItems: catatan } = await pb.collection('olimp_notes').getList(1, 1, { filter: `lomba = "${l.id}"` });
      const { totalItems: berkas } = await pb.collection('olimp_note_files').getList(1, 1, { filter: `lomba = "${l.id}"` });
      const { totalItems: pesanan } = await pb.collection('olimp_note_orders').getList(1, 1, { filter: `lomba = "${l.id}"` });
      if (catatan || berkas || pesanan) {
        setError(`${l.nama} masih punya ${catatan} kelompok, ${berkas} PDF, dan ${pesanan} pesanan, jadi tidak bisa dihapus. Ubah statusnya jadi Ditutup atau Draf saja.`);
        return;
      }
      await pb.collection('olimp_note_lomba').delete(l.id);
      olimpLog('note_lomba_delete', `Hapus catatan lomba ${l.nama}`, 'warning');
      setDibuka('');
      muat();
    } catch (e) {
      setError('Gagal menghapus: ' + pesanGalat(e));
    }
  };

  const pilih = lomba?.find((l) => l.id === dibuka);
  const kotakError = error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm px-4 py-3">{error}</p>;

  if (pilih) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => { setError(''); setDibuka(''); }} className={tombolTipis}><ArrowLeft size={13} /> Semua lomba</button>
          <h3 className="font-display text-xl font-semibold text-stone-800">{pilih.nama}</h3>
          <Link to={`/catatan/${pilih.slug}`} className="text-sm text-stone-600 underline">Lihat halamannya</Link>
          <button type="button" onClick={() => hapus(pilih)} className={`${tombolTipis} ml-auto`}><Trash2 size={13} /> Hapus lomba</button>
        </div>
        {kotakError}
        <FormLomba key={pilih.id} awal={pilih} onTersimpan={muat} />
        <KatalogCatatan key={`katalog-${pilih.id}`} lomba={pilih} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {kotakError}
      {baru ? (
        <FormLomba onBatal={() => setBaru(false)} onTersimpan={(rec) => { setBaru(false); setLomba([rec, ...(lomba || [])]); setDibuka(rec.id); }} />
      ) : (
        <button type="button" onClick={() => setBaru(true)} className={tombolCls}><Plus size={15} /> Lomba Baru</button>
      )}
      {!lomba && !error && <p className="text-sm text-stone-500">Memuat…</p>}
      {lomba && !lomba.length && !baru && <p className="text-sm text-stone-500">Belum ada lomba. Buat dulu, lalu unggah PDF-nya di dalamnya.</p>}
      <ul className="space-y-2">
        {lomba?.map((l) => (
          <li key={l.id}>
            <button type="button" onClick={() => setDibuka(l.id)} className={`${kartuCls} !py-3.5 w-full flex items-center justify-between gap-3 text-left hover:border-maroon-300`}>
              <span className="min-w-0">
                <span className="block font-semibold text-stone-800 truncate">{l.nama}</span>
                <span className="block text-xs text-stone-500 truncate">/catatan/{l.slug}</span>
              </span>
              <span className={`shrink-0 text-xs font-semibold ${l.status === 'BUKA' ? 'text-emerald-700' : 'text-stone-500'}`}>{STATUS[l.status]}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
