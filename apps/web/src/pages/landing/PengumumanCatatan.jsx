import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import pbo from '@/lib/olimpClient';
import { ambilLomba, rupiah } from '@/lib/olimpCatatan';

// Pengumuman penjualan catatan di /olympiad-program. Isinya diatur per lomba di
// Dashboard Olimp, tab Catatan. Hilang sendiri kalau penjualannya ditutup.
export default function PengumumanCatatan() {
  const [lomba, setLomba] = useState([]);
  useEffect(() => {
    let hidup = true;
    ambilLomba(pbo).then((d) => hidup && setLomba(d.filter((l) => l.promo && l.buka && l.jumlah))).catch(() => {});
    return () => { hidup = false; };
  }, []);
  if (!lomba.length) return null;

  return (
    <section aria-label="Catatan yang sedang dijual" className="max-w-6xl mx-auto px-6 pb-10 space-y-5">
      {lomba.map((l) => (
        <article key={l.slug} className="rounded-3xl border border-gold-200 bg-gold-50 shadow-card overflow-hidden flex flex-col sm:flex-row">
          {l.poster && (
            <a href={pbo.files.getURL(l.poster, l.poster.nama)} target="_blank" rel="noopener noreferrer" className="shrink-0 sm:w-72 bg-alba-100 flex items-center justify-center">
              <img src={pbo.files.getURL(l.poster, l.poster.nama, { thumb: '900x0' })} alt={`Poster catatan ${l.nama}`} className="w-full max-h-[28rem] object-contain" />
            </a>
          )}
          <div className="p-6 sm:p-9 flex flex-col justify-center min-w-0">
            <p className="text-sm font-semibold text-maroon-600">Catatan olimpiade sedang dijual</p>
            <h2 className="mt-1 font-display text-3xl font-semibold text-stone-800">{l.nama}</h2>
            {(l.caption || l.deskripsi) && <p className="mt-3 text-stone-700 leading-relaxed whitespace-pre-line break-words">{l.caption || l.deskripsi}</p>}
            <p className="mt-4 text-sm text-stone-600">
              {l.jumlah} catatan PDF{l.mulai > 0 && <>, mulai <b className="text-stone-800">{rupiah(l.mulai)}</b></>}
            </p>
            <Link to={`/catatan/${l.slug}`} className="mt-5 self-start inline-flex items-center gap-2 rounded-full bg-maroon-600 text-alba-50 text-sm font-bold px-7 py-3.5 hover:bg-maroon-700 transition-colors">
              Lihat dan beli catatan <ArrowRight size={16} />
            </Link>
          </div>
        </article>
      ))}
    </section>
  );
}
