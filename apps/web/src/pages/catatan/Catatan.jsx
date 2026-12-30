import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Check, Clock, Plus } from 'lucide-react';
import CatatanLayout from '@/pages/catatan/CatatanLayout';
import DaftarPesanan from '@/pages/catatan/DaftarPesanan';
import UnduhCatatan from '@/pages/catatan/UnduhCatatan';
import { useOlimpAuth } from '@/context/OlimpAuthContext';
import { ambilKatalog, ambilPesanan, hitungHarga, rupiah } from '@/lib/olimpCatatan';
import usePilihanCatatan from '@/lib/usePilihanCatatan';

// ETALASE CATATAN SATU LOMBA (/catatan/:slug)
//
// Siapa saja boleh melihat judul, sampul, dan harga. Yang belum dipunya bisa
// dicentang lalu dibayar di /catatan/:slug/beli; yang sudah diterima admin bisa
// langsung diunduh dari sini.

export const isiCatatan = (n) => (n.jawaban ? `2 PDF: catatan ${n.pageCount} hlm + jawaban ${n.jawabanPageCount} hlm` : `PDF, ${n.pageCount} halaman`);

// Paket yang sedang dipakai menghitung total diberi garis tepi.
export function TabelHarga({ harga, dipakai = [] }) {
  return (
    <ul className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
      {harga.map((h) => (
        <li key={h.min} className={`rounded-xl border px-4 py-2.5 ${dipakai.includes(h.min) ? 'border-maroon-500 bg-maroon-50' : 'border-alba-200 bg-alba-50'}`}>
          <span className="block text-xs text-stone-500">{h.min} catatan</span>
          <span className="block font-semibold text-stone-800">{rupiah(h.total)}</span>
          {h.min > 1 && <span className="block text-[11px] text-stone-500">{rupiah(Math.round(h.total / h.min))} per catatan</span>}
        </li>
      ))}
    </ul>
  );
}

function Kartu({ note, sesi, bisaBeli, dipilih, onPilih }) {
  const sampul = note.cover
    ? sesi.pbFor.files.getURL({ id: note.id, collectionId: note.collectionId }, note.cover, { thumb: '480x0' })
    : '';
  return (
    <article className={`rounded-2xl border bg-alba-50 shadow-card overflow-hidden flex flex-col ${dipilih ? 'border-maroon-500' : 'border-alba-200'}`}>
      <div className="aspect-[4/3] bg-alba-100 flex items-center justify-center overflow-hidden">
        {sampul
          ? <img src={sampul} alt="" loading="lazy" className="w-full h-full object-cover object-top" />
          : <BookOpen size={32} className="text-maroon-400" />}
      </div>
      <div className="p-4 flex flex-col flex-1">
        <h3 className="font-display text-base font-semibold text-stone-800 leading-snug">{note.title}</h3>
        {note.description && <p className="mt-1.5 text-[13px] text-stone-600 leading-relaxed line-clamp-3">{note.description}</p>}
        <p className="mt-2 text-xs text-stone-500">{isiCatatan(note)}</p>
        <div className="mt-auto pt-4">
          {note.owned && <UnduhCatatan klien={sesi.pbFor} id={note.id} judul={note.title} jawaban={note.jawaban} />}
          {!note.owned && note.menunggu && (
            <p className="flex items-center justify-center gap-2 rounded-lg bg-gold-100 text-gold-600 text-sm font-semibold px-4 py-2.5"><Clock size={14} /> Menunggu konfirmasi</p>
          )}
          {!note.owned && !note.menunggu && bisaBeli && (
            <button
              type="button"
              onClick={onPilih}
              aria-pressed={dipilih}
              aria-label={`${dipilih ? 'Batal pilih' : 'Pilih'} ${note.title}`}
              className={`w-full inline-flex items-center justify-center gap-2 rounded-lg border text-sm font-semibold px-4 py-2.5 transition-colors ${
                dipilih ? 'border-maroon-500 bg-maroon-50 text-maroon-600' : 'border-alba-300 text-stone-700 hover:border-maroon-300 hover:text-maroon-600'
              }`}
            >
              {dipilih ? <><Check size={14} /> Dipilih</> : <><Plus size={14} /> Pilih</>}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export default function Catatan() {
  const { slug } = useParams();
  const sesi = useOlimpAuth();
  const [data, setData] = useState(null);
  const [pesanan, setPesanan] = useState([]);
  const [error, setError] = useState('');
  // Di alamat halaman, supaya pilihannya tidak hilang saat bolak-balik ke checkout.
  const [dicentang, toggle] = usePilihanCatatan();

  useEffect(() => {
    let hidup = true;
    ambilKatalog(sesi.pbFor, slug)
      .then((d) => hidup && setData(d))
      .catch((e) => hidup && setError(e?.status === 404 ? 'Catatan lomba ini tidak ditemukan.' : 'Gagal memuat daftar catatan. Coba muat ulang halaman.'));
    if (sesi.kind === 'peserta') ambilPesanan(sesi.pbFor).then((o) => hidup && setPesanan(o.filter((x) => x.lomba.slug === slug))).catch(() => {});
    else setPesanan([]);
    return () => { hidup = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, sesi.user?.id]);

  const semua = data?.subjects.flatMap((b) => b.notes) || [];
  const pilihan = dicentang.filter((id) => semua.some((n) => n.id === id && !n.owned && !n.menunggu));
  const hitungan = data ? hitungHarga(data.harga, pilihan.length) : null;

  return (
    <CatatanLayout>
      <Link to="/catatan" className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-maroon-600 mb-4">
        <ArrowLeft size={13} /> Semua lomba
      </Link>
      <header className="mb-8">
        <h1 className="font-display text-3xl font-semibold text-stone-800">{data?.nama || 'Catatan olimpiade'}</h1>
        {data?.deskripsi && <p className="mt-2 text-sm text-stone-700 max-w-2xl leading-relaxed">{data.deskripsi}</p>}
        <p className="mt-2 text-sm text-stone-600 max-w-2xl leading-relaxed">
          Pilih catatannya, transfer, lalu unduh PDF-nya setelah pembayaranmu dikonfirmasi admin. Setiap PDF memuat nama dan email pembelinya.
        </p>
        {data && data.harga.length > 0 && <div className="mt-5"><TabelHarga harga={data.harga} dipakai={hitungan?.paket} /></div>}
        {data && !data.buka && <p className="mt-4 text-sm text-stone-600">Pembelian sedang ditutup.</p>}
      </header>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm px-4 py-3">{error}</p>}
      {!data && !error && <p className="text-sm text-stone-500">Memuat…</p>}
      {data && data.subjects.length === 0 && <p className="text-sm text-stone-500">Belum ada catatan yang diterbitkan.</p>}

      <DaftarPesanan orders={pesanan} />

      {data?.subjects.map((b) => (
        <section key={b.id} className="mb-10">
          <h2 className="font-display text-xl font-semibold text-stone-800 mb-4">{b.name}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {b.notes.map((n) => (
              <Kartu key={n.id} note={n} sesi={sesi} bisaBeli={data.buka} dipilih={pilihan.includes(n.id)} onPilih={() => toggle(n.id)} />
            ))}
          </div>
        </section>
      ))}

      {data?.buka && pilihan.length > 0 && (
        <div className="sticky bottom-4 z-10 rounded-xl border border-maroon-200 bg-alba-100 shadow-lg px-5 py-3.5 flex items-center justify-between gap-4">
          <p className="text-sm text-stone-600" aria-live="polite">
            {pilihan.length} catatan
            <b className="block text-lg text-stone-800">{hitungan ? rupiah(hitungan.total) : 'Belum ada paket yang pas'}</b>
          </p>
          <Link to={`/catatan/${slug}/beli?pilih=${pilihan.join(',')}`} className="inline-flex items-center gap-2 rounded-xl bg-maroon-600 text-alba-50 text-sm font-semibold px-6 py-3 hover:bg-maroon-700 transition-colors">
            Lanjut bayar <ArrowRight size={15} />
          </Link>
        </div>
      )}
    </CatatanLayout>
  );
}
