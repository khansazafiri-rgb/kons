import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Layers, Lock, MessageCircle } from 'lucide-react';
import OlimpShell from '@/components/olimp/OlimpShell';
import { useOlimpAuth } from '@/context/OlimpAuthContext';
import { ambilKatalog } from '@/lib/olimpCatatan';
import { WA_CP } from '@/pages/landing/LandingLayout';

// ETALASE CATATAN
//
// Siapa saja boleh melihat judul, sampul, dan harga. Membaca isinya butuh akun
// yang sudah diberi akses oleh admin - pembayarannya lewat admin, sama seperti
// langganan soal.

const waBeli = (barang, harga, user) =>
  WA_CP.replace(
    'text&',
    `text=${encodeURIComponent(
      `Halo Admin PCV, saya mau beli ${barang}${harga ? ` (${harga})` : ''}.` +
        (user?.email ? `\nAkun Web Olimp saya: ${user.name || ''} <${user.email}>` : ''),
    )}&`,
  );

function Kartu({ note, sesi }) {
  const sampul = note.cover
    ? sesi.pbFor.files.getURL({ id: note.id, collectionId: note.collectionId }, note.cover, { thumb: '480x0' })
    : '';
  return (
    <article className="rounded-2xl border border-alba-200 bg-alba-50 shadow-card overflow-hidden flex flex-col">
      <div className="aspect-[4/3] bg-alba-100 flex items-center justify-center overflow-hidden">
        {sampul
          ? <img src={sampul} alt="" loading="lazy" className="w-full h-full object-cover object-top" />
          : <BookOpen size={32} className="text-maroon-400" />}
      </div>
      <div className="p-4 flex flex-col flex-1">
        <h3 className="font-display text-base font-semibold text-stone-800 leading-snug">{note.title}</h3>
        {note.description && <p className="mt-1.5 text-[13px] text-stone-600 leading-relaxed line-clamp-3">{note.description}</p>}
        <p className="mt-2 text-xs text-stone-500">
          {note.pageCount} halaman{!note.owned && note.priceLabel ? ` · ${note.priceLabel}` : ''}
        </p>
        <div className="mt-auto pt-4">
          {note.owned ? (
            <Link to={`/olimp/catatan/${note.id}`} className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-maroon-600 text-alba-50 text-sm font-semibold px-4 py-2.5 hover:bg-maroon-700 transition-colors">
              <BookOpen size={15} /> Baca
            </Link>
          ) : (
            <a href={waBeli(`catatan "${note.title}"`, note.priceLabel, sesi.kind === 'peserta' ? sesi.user : null)} target="_blank" rel="noopener noreferrer" className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-alba-300 text-stone-700 text-sm font-semibold px-4 py-2.5 hover:border-maroon-300 hover:text-maroon-600 transition-colors">
              <Lock size={14} /> Beli lewat admin
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

export default function OlimpCatatan() {
  const sesi = useOlimpAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let hidup = true;
    ambilKatalog(sesi.pbFor)
      .then((d) => hidup && setData(d))
      .catch(() => hidup && setError('Gagal memuat daftar catatan. Coba muat ulang halaman.'));
    return () => { hidup = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sesi.user?.id]);

  return (
    <OlimpShell>
      <header className="mb-8">
        <h1 className="font-display text-3xl font-semibold text-stone-800">Catatan</h1>
        <p className="mt-2 text-sm text-stone-600 max-w-2xl leading-relaxed">
          Dibaca langsung di web, di browser apa saja. Bisa dibeli satuan atau satu paket per bidang,
          pembayarannya lewat admin.
        </p>
        {sesi.kind !== 'peserta' && sesi.kind !== 'admin' && (
          <p className="mt-4 rounded-2xl border border-alba-200 bg-alba-100/60 px-4 py-3 text-sm text-stone-700">
            Sudah beli? <Link to="/olimp/masuk?return_to=%2Folimp%2Fcatatan" className="font-semibold text-maroon-600 underline">Masuk</Link>.
            Belum punya akun? <Link to="/olimp/daftar?untuk=catatan" className="font-semibold text-maroon-600 underline">Buat akun pembeli catatan</Link> dulu.
          </p>
        )}
      </header>

      {error && <p className="rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm px-4 py-3">{error}</p>}
      {!data && !error && <p className="text-sm text-stone-500">Memuat…</p>}
      {data && data.subjects.length === 0 && <p className="text-sm text-stone-500">Belum ada catatan yang diterbitkan.</p>}

      {data?.subjects.map((b) => (
        <section key={b.id} className="mb-10">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="font-display text-xl font-semibold text-stone-800">{b.name}</h2>
            {b.bundlePrice && b.notes.some((n) => !n.owned) && (
              <a href={waBeli(`paket semua catatan ${b.name}`, b.bundlePrice, sesi.kind === 'peserta' ? sesi.user : null)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-maroon-600 text-alba-50 text-sm font-semibold px-4 py-2 hover:bg-maroon-700 transition-colors">
                <Layers size={14} /> Paket sebidang {b.bundlePrice} <MessageCircle size={14} />
              </a>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {b.notes.map((n) => <Kartu key={n.id} note={n} sesi={sesi} />)}
          </div>
        </section>
      ))}
    </OlimpShell>
  );
}
