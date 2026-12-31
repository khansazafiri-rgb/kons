import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

// Syarat dan ketentuan: dibaca di jendela, tiap pernyataan dicentang, baru bisa
// "Saya setuju". Tanpa persetujuan, langkah pembayaran tidak bisa dibuka.

export default function Syarat({ cfg, setuju, ubah }) {
  const [buka, setBuka] = useState(false);
  const [centang, setCentang] = useState({});
  const daftar = cfg.persetujuan?.length ? cfg.persetujuan : ['Saya sudah membaca dan menyetujui syarat dan ketentuan di atas.'];
  const lengkap = daftar.every((_, i) => setuju || centang[i]);

  return (
    <div className="les-kaca">
      <label className="flex items-start gap-3 text-sm font-semibold">
        <input
          type="checkbox"
          className="mt-1"
          checked={setuju}
          onChange={() => { if (setuju) { ubah(false); setCentang({}); } else setBuka(true); }}
        />
        <span>Saya setuju dengan syarat dan ketentuan.</span>
      </label>
      <button type="button" onClick={() => setBuka(true)} className="mt-1 ml-7 text-sm font-semibold text-maroon-600 underline">
        Klik di sini untuk melihat syarat dan ketentuan
      </button>
      {!setuju && <p className="mt-2 ml-7 text-xs text-stone-500">Baca dan setujui dulu untuk lanjut ke pembayaran.</p>}

      <Dialog open={buka} onOpenChange={setBuka}>
        <DialogContent className="max-w-2xl w-[calc(100%-1.5rem)] max-h-[88vh] flex flex-col rounded-2xl p-5 sm:p-6">
          <DialogTitle className="font-display pr-8">Syarat dan ketentuan</DialogTitle>
          <DialogDescription>Gulir sampai bawah, centang tiap pernyataan, lalu tekan Saya setuju.</DialogDescription>
          <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-maroon-100 p-4">
            <p className="text-sm leading-relaxed whitespace-pre-line">{cfg.tnc || 'Syarat dan ketentuan belum diisi admin.'}</p>
            <div className="mt-4 pt-4 border-t border-maroon-100 space-y-3">
              {daftar.map((teks, i) => (
                <label key={teks} className="flex items-start gap-3 text-sm font-semibold">
                  <input type="checkbox" className="mt-1" checked={setuju || !!centang[i]} disabled={setuju} onChange={(e) => setCentang({ ...centang, [i]: e.target.checked })} />
                  <span>{teks}</span>
                </label>
              ))}
            </div>
          </div>
          <button
            type="button"
            disabled={!lengkap}
            onClick={() => { ubah(true); setBuka(false); }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-maroon-600 text-alba-50 text-sm font-semibold px-6 py-3 hover:bg-maroon-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Check size={16} /> {setuju ? 'Tutup' : 'Saya setuju'}
          </button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
