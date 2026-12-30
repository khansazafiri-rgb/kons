import React, { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { unduhCatatan } from '@/lib/olimpCatatan';

// Tombol unduh satu catatan: satu tombol, atau dua kalau ada PDF jawabannya.
// Menyiapkan watermark bisa makan beberapa detik, jadi tombolnya memberi tahu
// sedang apa.
export default function UnduhCatatan({ klien, id, judul, jawaban = false, className = '' }) {
  const [sibuk, setSibuk] = useState('');
  const [error, setError] = useState('');

  const unduh = async (bagian) => {
    setSibuk(bagian);
    setError('');
    try { await unduhCatatan(klien, id, judul, bagian); } catch (e) { setError(e?.message || 'PDF gagal diunduh.'); }
    setSibuk('');
  };

  return (
    <div className={className}>
      <div className="flex flex-wrap gap-2">
        {(jawaban ? [['catatan', 'Catatan'], ['jawaban', 'Jawaban']] : [['catatan', 'Unduh PDF']]).map(([bagian, label]) => (
          <button
            key={bagian}
            type="button"
            onClick={() => unduh(bagian)}
            disabled={!!sibuk}
            aria-label={jawaban ? `Unduh ${bagian} ${judul}` : `Unduh PDF ${judul}`}
            className="flex-1 inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-maroon-600 text-alba-50 text-sm font-semibold px-4 py-2.5 hover:bg-maroon-700 disabled:opacity-60 transition-colors"
          >
            {sibuk === bagian ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} {sibuk === bagian ? 'Menyiapkan…' : label}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="mt-1.5 text-xs text-red-700">{error}</p>}
    </div>
  );
}
