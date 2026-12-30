import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Check, Clock, Plus } from 'lucide-react';
import OlimpShell from '@/components/olimp/OlimpShell';
import UnduhCatatan from '@/components/olimp/UnduhCatatan';
import { useOlimpAuth } from '@/context/OlimpAuthContext';
import { STATUS_PESANAN, ambilKatalog, ambilPesanan, hitungTotal, rupiah } from '@/lib/olimpCatatan';
import usePilihanCatatan from '@/lib/usePilihanCatatan';

// ETALASE CATATAN
//
// Siapa saja boleh melihat judul, sampul, dan harga. Yang belum dipunya bisa
// dicentang lalu dibayar di /olimp/catatan/beli; yang sudah diterima admin bisa
// langsung diunduh dari sini.

export function TabelHarga({ harga, aktif = 0 }) {
  const dipakai = [...harga].reverse().find((h) => h.min <= aktif)?.min;
  return (
    <ul className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
      {harga.map((h) => (
        <li key={h.min} className={`rounded-xl border px-4 py-2.5 ${h.min === dipakai ? 'border-maroon-500 bg-maroon-50' : 'border-alba-200 bg-alba-50'}`}>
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
        <p className="mt-2 text-xs text-stone-500">PDF, {note.pageCount} halaman</p>
        <div className="mt-auto pt-4">
          {note.owned && <UnduhCatatan klien={sesi.pbFor} id={note.id} judul={note.title} />}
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

export default function OlimpCatatan() {
  const sesi = useOlimpAuth();
  const [data, setData] = useState(null);
  const [pesanan, setPesanan] = useState([]);
  const [error, setError] = useState('');
  // Di alamat halaman, supaya pilihannya tidak hilang saat bolak-balik ke checkout.
  const [dicentang, toggle] = usePilihanCatatan();

  useEffect(() => {
    let hidup = true;
    ambilKatalog(sesi.pbFor)
      .then((d) => hidup && setData(d))
      .catch(() => hidup && setError('Gagal memuat daftar catatan. Coba muat ulang halaman.'));
    if (sesi.kind === 'peserta') ambilPesanan(sesi.pbFor).then((o) => hidup && setPesanan(o)).catch(() => {});
    else setPesanan([]);
    return () => { hidup = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sesi.user?.id]);

  const semua = data?.subjects.flatMap((b) => b.notes) || [];
  const pilihan = dicentang.filter((id) => semua.some((n) => n.id === id && !n.owned && !n.menunggu));
  const total = data ? hitungTotal(data.harga, pilihan.length) : 0;

  return (
    <OlimpShell>
      <header className="mb-8">
        <h1 className="font-display text-3xl font-semibold text-stone-800">Catatan olimpiade</h1>
        <p className="mt-2 text-sm text-stone-600 max-w-2xl leading-relaxed">
          Pilih catatannya, transfer, lalu unduh PDF-nya setelah pembayaranmu dikonfirmasi admin. Setiap PDF memuat nama dan email pembelinya.
        </p>
        {data && data.harga.length > 0 && <div className="mt-5"><TabelHarga harga={data.harga} aktif={pilihan.length} /></div>}
        {data && !data.buka && <p className="mt-4 text-sm text-stone-600">Pembelian sedang ditutup.</p>}
        {!sesi.kind && (
          <p className="mt-4 text-sm text-stone-600">
            Sudah pernah beli? <Link to="/olimp/masuk?return_to=%2Folimp%2Fcatatan" className="font-semibold text-maroon-600 underline">Masuk</Link> untuk mengunduh.
          </p>
        )}
      </header>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm px-4 py-3">{error}</p>}
      {!data && !error && <p className="text-sm text-stone-500">Memuat…</p>}
      {data && data.subjects.length === 0 && <p className="text-sm text-stone-500">Belum ada catatan yang diterbitkan.</p>}

      {pesanan.length > 0 && (
        <section className="mb-10">
          <h2 className="font-display text-xl font-semibold text-stone-800 mb-3">Pesanan saya</h2>
          <ul className="rounded-2xl border border-alba-200 divide-y divide-alba-200">
            {pesanan.map((o) => (
              <li key={o.id}>
                <Link to={`/olimp/catatan/pesanan/${o.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm hover:bg-maroon-50/50">
                  <b className="text-stone-800">{o.nomor}</b>
                  <span className="text-stone-600">{o.items.length} catatan, {rupiah(o.total)}</span>
                  <span className={`ml-auto rounded-full border text-xs font-semibold px-2.5 py-0.5 ${STATUS_PESANAN[o.status].cls}`}>{STATUS_PESANAN[o.status].teks}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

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
            <b className="block text-lg text-stone-800">{total ? rupiah(total) : `Minimal ${data.harga[0].min} catatan`}</b>
          </p>
          <Link to={`/olimp/catatan/beli?pilih=${pilihan.join(',')}`} className="inline-flex items-center gap-2 rounded-xl bg-maroon-600 text-alba-50 text-sm font-semibold px-6 py-3 hover:bg-maroon-700 transition-colors">
            Lanjut bayar <ArrowRight size={15} />
          </Link>
        </div>
      )}
    </OlimpShell>
  );
}
