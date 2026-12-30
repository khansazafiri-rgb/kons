import React from 'react';
import { Link } from 'react-router-dom';
import { STATUS_PESANAN, rupiah } from '@/lib/olimpCatatan';

// Pesanan milik akun yang sedang masuk. `denganLomba` di halaman yang memuat
// pesanan dari beberapa lomba sekaligus.
export default function DaftarPesanan({ orders, denganLomba = false }) {
  if (!orders.length) return null;
  return (
    <section className="mb-10">
      <h2 className="font-display text-xl font-semibold text-stone-800 mb-3">Pesanan saya</h2>
      <ul className="rounded-2xl border border-alba-200 divide-y divide-alba-200">
        {orders.map((o) => (
          <li key={o.id}>
            <Link to={`/catatan/pesanan/${o.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm hover:bg-maroon-50/50">
              <b className="text-stone-800">{o.nomor}</b>
              <span className="text-stone-600">{denganLomba && `${o.lomba.nama}: `}{o.items.length} catatan, {rupiah(o.total)}</span>
              <span className={`ml-auto rounded-full border text-xs font-semibold px-2.5 py-0.5 ${STATUS_PESANAN[o.status].cls}`}>{STATUS_PESANAN[o.status].teks}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
