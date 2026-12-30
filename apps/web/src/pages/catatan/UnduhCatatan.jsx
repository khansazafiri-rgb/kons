import React, { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { unduhCatatan } from '@/lib/olimpCatatan';

// Tombol unduh satu catatan: satu tombol per PDF di dalamnya. Kalau isinya cuma
// satu, berkasnya memakai judul catatan. Menyiapkan watermark bisa makan
// beberapa detik, jadi tombolnya memberi tahu sedang apa.
export default function UnduhCatatan({ klien, judul, files, className = '' }) {
  const [sibuk, setSibuk] = useState('');
  const [error, setError] = useState('');
  const banyak = files.length > 1;

  const unduh = async (f) => {
    setSibuk(f.id);
    setError('');
    try { await unduhCatatan(klien, f.id, banyak ? f.judul : judul); } catch (e) { setError(e?.message || 'PDF gagal diunduh.'); }
    setSibuk('');
  };

  return (
    <div className={className}>
      <div className="space-y-2">
        {files.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => unduh(f)}
            disabled={!!sibuk}
            aria-label={`Unduh ${banyak ? f.judul : judul}`}
            className={`w-full inline-flex items-center gap-2 rounded-lg bg-maroon-600 text-alba-50 text-sm font-semibold px-4 py-2.5 hover:bg-maroon-700 disabled:opacity-60 transition-colors ${banyak ? 'text-left' : 'justify-center whitespace-nowrap'}`}
          >
            {sibuk === f.id ? <Loader2 size={15} className="shrink-0 animate-spin" /> : <Download size={15} className="shrink-0" />}
            <span className="min-w-0 break-words">{sibuk === f.id ? 'Menyiapkan…' : banyak ? f.judul : 'Unduh PDF'}</span>
          </button>
        ))}
      </div>
      {error && <p role="alert" className="mt-1.5 text-xs text-red-700">{error}</p>}
    </div>
  );
}
