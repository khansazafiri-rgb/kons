import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import CatatanLayout from '@/pages/catatan/CatatanLayout';
import DaftarPesanan from '@/pages/catatan/DaftarPesanan';
import { useOlimpAuth } from '@/context/OlimpAuthContext';
import { ambilLomba, ambilPesanan, rupiah } from '@/lib/olimpCatatan';

// Catatan dijual per lomba, seperti Event & Lomba: tiap lomba punya isi dan
// paket harganya sendiri.
export default function CatatanDaftar() {
  const sesi = useOlimpAuth();
  const [lomba, setLomba] = useState(null);
  const [pesanan, setPesanan] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let hidup = true;
    ambilLomba(sesi.pbFor)
      .then((d) => hidup && setLomba(d))
      .catch(() => hidup && setError('Gagal memuat daftar catatan. Coba muat ulang halaman.'));
    if (sesi.kind === 'peserta') ambilPesanan(sesi.pbFor).then((o) => hidup && setPesanan(o)).catch(() => {});
    else setPesanan([]);
    return () => { hidup = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sesi.user?.id]);

  return (
    <CatatanLayout>
      <header className="mb-8">
        <h1 className="font-display text-3xl font-semibold text-stone-800">Catatan olimpiade</h1>
        <p className="mt-2 text-sm text-stone-600 max-w-2xl leading-relaxed">
          Pilih lombanya dulu. Isi catatan dan paket harganya berbeda di tiap lomba.
        </p>
      </header>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm px-4 py-3">{error}</p>}
      {!lomba && !error && <p className="text-sm text-stone-500">Memuat…</p>}
      {lomba && !lomba.length && <p className="text-sm text-stone-500">Belum ada catatan yang dijual.</p>}

      <DaftarPesanan orders={pesanan} denganLomba />

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {lomba?.map((l) => (
          <li key={l.slug} className="flex">
            <Link to={`/catatan/${l.slug}`} className="group flex w-full flex-col rounded-2xl border border-alba-200 bg-alba-50 shadow-card p-5 hover:border-maroon-300 transition-colors">
              <h2 className="font-display text-xl font-semibold text-stone-800 group-hover:text-maroon-700">{l.nama}</h2>
              {l.deskripsi && <p className="mt-1.5 text-sm text-stone-600 leading-relaxed line-clamp-3">{l.deskripsi}</p>}
              <p className="mt-3 text-sm text-stone-600">
                {l.jumlah} catatan{l.buka && l.mulai > 0 && <>, mulai <b className="text-stone-800">{rupiah(l.mulai)}</b></>}
              </p>
              <span className="mt-auto pt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-maroon-600">
                {l.buka ? 'Lihat catatan' : 'Pembelian ditutup'} <ArrowRight size={14} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </CatatanLayout>
  );
}
