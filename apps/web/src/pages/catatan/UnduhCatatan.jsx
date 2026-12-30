import React, { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { unduhCatatan } from '@/lib/olimpCatatan';

// Tombol unduh satu catatan. Menyiapkan watermark bisa makan beberapa detik,
// jadi tombolnya memberi tahu sedang apa.
export default function UnduhCatatan({ klien, id, judul, className = '' }) {
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState('');

  const unduh = async () => {
    setSibuk(true);
    setError('');
    try { await unduhCatatan(klien, id, judul); } catch (e) { setError(e?.message || 'PDF gagal diunduh.'); }
    setSibuk(false);
  };

  return (
    <div className={className}>
      <button
        type="button"
        onClick={unduh}
        disabled={sibuk}
        aria-label={`Unduh PDF ${judul}`}
        className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-maroon-600 text-alba-50 text-sm font-semibold px-4 py-2.5 hover:bg-maroon-700 disabled:opacity-60 transition-colors"
      >
        {sibuk ? <><Loader2 size={15} className="animate-spin" /> Menyiapkan PDF…</> : <><Download size={15} /> Unduh PDF</>}
      </button>
      {error && <p role="alert" className="mt-1.5 text-xs text-red-700">{error}</p>}
    </div>
  );
}
