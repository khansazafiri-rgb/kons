import React from 'react';
import { hitungHarga, rupiah } from '@/lib/olimpCatatan';

// Daftar harga satu lomba: berapa yang dibayar, jadinya berapa per catatan, dan
// hematnya dibanding beli satuan. Paket yang sedang dipakai diberi warna.
export default function DaftarHarga({ harga, jumlah = 0 }) {
  const satuan = harga.find((h) => h.min === 1)?.total || 0;
  const terbesar = harga[harga.length - 1];
  const hitungan = hitungHarga(harga, jumlah);
  // Contoh jumlah di antara dua paket, supaya jelas jumlah lain juga boleh.
  const paket = harga.map((h) => h.min);
  const contoh = Array.from({ length: terbesar.min }, (_, i) => i + 1).find((n) => !paket.includes(n) && n > 2);
  const hargaContoh = contoh ? hitungHarga(harga, contoh) : null;

  return (
    <section aria-label="Daftar harga" className="max-w-xl rounded-2xl border border-alba-200 bg-alba-50 shadow-card overflow-hidden">
      <div className="px-5 pt-4 pb-3">
        <h2 className="font-display text-lg font-semibold text-stone-800">Harga</h2>
        <p className="mt-0.5 text-sm text-stone-600">
          {harga.length > 1 ? 'Bebas pilih catatannya. Makin banyak, makin murah per catatan.' : 'Bebas pilih catatannya.'}
        </p>
      </div>
      <table className="w-full text-sm text-stone-700">
        <thead>
          <tr className="border-y border-alba-200 text-left text-xs text-stone-500">
            <th className="px-5 py-2 font-semibold">Beli</th>
            <th className="px-2 py-2 font-semibold">Per catatan</th>
            <th className="px-5 py-2 font-semibold text-right">Bayar</th>
          </tr>
        </thead>
        <tbody>
          {harga.map((h) => {
            const hemat = satuan * h.min - h.total;
            return (
              <tr key={h.min} className={`border-b border-alba-200 last:border-0 ${hitungan?.paket.includes(h.min) ? 'bg-maroon-50' : ''}`}>
                <th scope="row" className="px-5 py-3 text-left font-semibold text-stone-800 whitespace-nowrap">{h.min} catatan</th>
                <td className="px-2 py-3 tabular-nums">{rupiah(Math.round(h.total / h.min))}</td>
                <td className="px-5 py-3 text-right tabular-nums">
                  <b className="block text-base text-stone-800">{rupiah(h.total)}</b>
                  {satuan > 0 && hemat > 0 && <span className="block text-xs font-semibold text-emerald-700">hemat {rupiah(hemat)}</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {hargaContoh && (
        <p className="border-t border-alba-200 px-5 py-3 text-xs text-stone-600">
          Jumlah lain juga boleh, dihitung otomatis dengan paket termurah. Contoh: {contoh} catatan = {rupiah(hargaContoh.total)}.
        </p>
      )}
    </section>
  );
}
