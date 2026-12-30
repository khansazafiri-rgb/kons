import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { hitungHarga, rupiah } from '@/lib/olimpCatatan';
import { inputCls, kartuCls, tombolTipis } from '@/pages/olimp/admin/gayaCatatan';

// Baris isian jadi angka, diurutkan. Baris yang belum lengkap dibuang.
export const rapikanHarga = (harga) => harga
  .map((h) => ({ min: Number(h.min), total: Number(h.total) }))
  .filter((h) => h.min > 0 && h.total > 0)
  .sort((a, b) => a.min - b.min);

// Isian paket harga satu lomba. `onUbah` menerima daftar baris yang baru.
export default function PaketHarga({ harga, onUbah }) {
  const setHarga = (i, k, v) => onUbah(harga.map((h, j) => (j === i ? { ...h, [k]: v.replace(/\D/g, '') } : h)));
  const jadi = rapikanHarga(harga);
  const contoh = jadi[0]?.min === 1 ? Array.from({ length: Math.min(12, jadi[jadi.length - 1].min + 1) }, (_, i) => i + 1) : [];

  return (
    <section className={kartuCls}>
      <h3 className="font-semibold text-stone-800">Paket harga</h3>
      <p className="text-xs text-stone-500 mt-1 mb-3">Isi harga total tiap paket. Untuk jumlah lain, sistem menggabungkan paket yang paling murah, misalnya beli 8 = paket 5 + paket 3.</p>
      <div className="space-y-2">
        {harga.map((h, i) => (
          // eslint-disable-next-line react/no-array-index-key -- baris tidak punya id
          <div key={i} className="flex flex-wrap items-center gap-2 text-sm text-stone-600">
            Beli <input aria-label="Jumlah catatan" inputMode="numeric" className={`${inputCls} !w-20`} value={h.min} onChange={(e) => setHarga(i, 'min', e.target.value)} />
            catatan = Rp <input aria-label="Harga total" inputMode="numeric" className={`${inputCls} !w-36`} value={h.total ? Number(h.total).toLocaleString('id-ID') : ''} onChange={(e) => setHarga(i, 'total', e.target.value)} />
            {h.min > 1 && h.total > 0 && <span className="text-xs text-stone-500">{rupiah(Math.round(h.total / h.min))} per catatan</span>}
            <button type="button" aria-label={`Hapus paket ${h.min || ''}`} onClick={() => onUbah(harga.filter((_, j) => j !== i))} className={`${tombolTipis} ml-auto`}><Trash2 size={13} /></button>
          </div>
        ))}
      </div>
      <button type="button" onClick={() => onUbah([...harga, { min: '', total: '' }])} className={`${tombolTipis} mt-3`}><Plus size={13} /> Tambah paket</button>
      {contoh.length > 0 && (
        <div className="mt-4 pt-3 border-t border-alba-200">
          <p className="text-xs font-semibold text-stone-600 mb-2">Yang dibayar pembeli</p>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-stone-600">
            {contoh.map((n) => {
              const h = hitungHarga(jadi, n);
              return <li key={n}>{n} catatan: <b>{rupiah(h.total)}</b> ({h.paket.join(' + ')})</li>;
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
