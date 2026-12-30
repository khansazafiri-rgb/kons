// Kelas tampilan dan pesan galat yang dipakai bersama tab Catatan.

export const inputCls = 'w-full rounded-xl border border-alba-300 bg-alba-50 px-3.5 py-2.5 text-sm text-stone-800 focus:border-maroon-300 focus:outline-none';
export const kartuCls = 'rounded-2xl border border-alba-200 bg-alba-50 shadow-card p-5';
export const tombolCls = 'inline-flex items-center gap-1.5 rounded-lg bg-maroon-600 text-alba-50 text-sm font-semibold px-4 py-2.5 hover:bg-maroon-700 disabled:opacity-50 transition-colors';
export const tombolTipis = 'inline-flex items-center gap-1.5 rounded-lg border border-alba-300 text-stone-600 text-xs font-semibold px-3 py-2 hover:border-maroon-300 hover:text-maroon-600 disabled:opacity-50 transition-colors';

export const pesanGalat = (e) => {
  const rinci = Object.entries(e?.response?.data || {}).map(([f, i]) => `${f}: ${i?.message}`).join(' · ');
  return rinci || e?.message || 'Terjadi kesalahan.';
};
