// Potongan tampilan bersama halaman Kepegawaian.
import React from 'react';
import Header from '@/components/Header';

export function Bingkai({ judul, keterangan, tab, aktif, onTab, lebar = 'max-w-5xl', children }) {
  return (
    <div className="min-h-screen bg-alba-50">
      <Header />
      <main id="isi" className={`mx-auto ${lebar} px-4 py-6 sm:px-6`}>
        <h1 className="font-display text-2xl font-semibold text-stone-800">{judul}</h1>
        {keterangan && <p className="mt-1 text-sm text-stone-500">{keterangan}</p>}
        {tab && (
          <div role="tablist" className="mt-4 flex gap-1.5 overflow-x-auto pb-1">
            {tab.map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={aktif === id} onClick={() => onTab(id)}
                className={`shrink-0 rounded-full px-3.5 py-2 text-[13px] font-bold ${aktif === id ? 'bg-maroon-600 text-alba-50' : 'border border-alba-300 text-stone-600 hover:bg-maroon-50'}`}>
                {label}
              </button>
            ))}
          </div>
        )}
        <div className="mt-4 space-y-4">{children}</div>
      </main>
    </div>
  );
}

export const Kartu = ({ judul, aksi, className = '', children }) => (
  <section className={`rounded-2xl border border-alba-200 bg-white p-4 shadow-card sm:p-5 ${className}`}>
    {(judul || aksi) && (
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {judul && <h2 className="font-display text-base font-semibold text-stone-800">{judul}</h2>}
        {aksi}
      </div>
    )}
    {children}
  </section>
);

const GAYA = {
  utama: 'bg-maroon-600 text-alba-50 hover:bg-maroon-700',
  garis: 'border border-alba-300 text-stone-700 hover:bg-maroon-50',
  bahaya: 'border border-red-300 text-red-700 hover:bg-red-50',
};
export const Tombol = ({ gaya = 'utama', kecil, className = '', ...p }) => (
  <button type="button" {...p}
    className={`rounded-xl font-bold disabled:opacity-50 ${kecil ? 'px-3 py-1.5 text-xs' : 'px-4 py-2.5 text-[13px]'} ${GAYA[gaya]} ${className}`} />
);

export const KELAS_ISIAN = 'w-full rounded-xl border border-alba-300 bg-white px-3 py-2.5 text-sm text-stone-800 focus:border-maroon-400 focus:outline-none';

export const Isian = ({ label, ket, children, className = '' }) => (
  <label className={`block ${className}`}>
    <span className="mb-1 block text-xs font-bold text-stone-600">{label}</span>
    {children}
    {ket && <span className="mt-1 block text-[11px] text-stone-400">{ket}</span>}
  </label>
);

/** Pilihan berbentuk chip (satu jawaban). */
export const Chip = ({ label, opsi, nilai, onPilih }) => (
  <div>
    {label && <span className="mb-1 block text-xs font-bold text-stone-600">{label}</span>}
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {opsi.map((o) => {
        const [v, teks] = Array.isArray(o) ? o : [o, o];
        return (
          <button key={v} type="button" role="radio" aria-checked={nilai === v} onClick={() => onPilih(v)}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${nilai === v ? 'border-maroon-600 bg-maroon-600 text-alba-50' : 'border-alba-300 text-stone-600 hover:bg-maroon-50'}`}>
            {teks}
          </button>
        );
      })}
    </div>
  </div>
);

const WARNA_STATUS = {
  Disetujui: 'bg-green-100 text-green-800', 'Menunggu ACC': 'bg-gold-100 text-gold-600', 'Menunggu HRD': 'bg-gold-100 text-gold-600',
  'Perlu Revisi': 'bg-orange-100 text-orange-800', Ditolak: 'bg-red-100 text-red-700', Dibatalkan: 'bg-stone-200 text-stone-600',
  Tercatat: 'bg-blue-100 text-blue-800',
};
export const Lencana = ({ children, warna }) => (
  <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold ${warna || WARNA_STATUS[children] || 'bg-stone-200 text-stone-600'}`}>
    {children}
  </span>
);

export const Pesan = ({ jenis = 'info', children }) => {
  if (!children) return null;
  const warna = jenis === 'galat' ? 'border-red-300 bg-red-50 text-red-800'
    : jenis === 'ok' ? 'border-green-300 bg-green-50 text-green-800' : 'border-gold-200 bg-gold-100 text-stone-700';
  return <div role={jenis === 'galat' ? 'alert' : 'status'} className={`whitespace-pre-line rounded-xl border px-3 py-2.5 text-sm ${warna}`}>{children}</div>;
};

export const Status = ({ memuat, galat, data, onUlang }) => (
  <>
    {memuat && !data && <p className="animate-pulse text-sm font-semibold text-stone-400">Memuat…</p>}
    {galat && (
      <Pesan jenis="galat">
        {galat} {onUlang && <button type="button" className="font-bold underline" onClick={onUlang}>Coba lagi</button>}
      </Pesan>
    )}
  </>
);

export const Angka = ({ label, nilai, ket }) => (
  <div className="rounded-2xl border border-alba-200 bg-white p-3">
    <p className="text-[11px] font-bold uppercase tracking-wide text-stone-400">{label}</p>
    <p className="mt-1 font-display text-xl font-semibold text-stone-800">{nilai}</p>
    {ket && <p className="text-[11px] text-stone-500">{ket}</p>}
  </div>
);
