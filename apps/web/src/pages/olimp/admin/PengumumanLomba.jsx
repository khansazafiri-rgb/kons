import React, { useEffect, useMemo } from 'react';
import { ImagePlus, X } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { inputCls, kartuCls, tombolTipis } from '@/pages/olimp/admin/gayaCatatan';

// Poster dan caption yang tampil di /olympiad-program. `f.poster` berisi nama
// berkas yang tersimpan, atau File yang baru dipilih.
export default function PengumumanLomba({ f, onUbah }) {
  const baru = f.poster instanceof File;
  const pratinjau = useMemo(() => {
    if (!f.poster) return '';
    return baru ? URL.createObjectURL(f.poster) : pb.files.getURL(f, f.poster, { thumb: '900x0' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.poster]);
  useEffect(() => () => { if (pratinjau.startsWith('blob:')) URL.revokeObjectURL(pratinjau); }, [pratinjau]);

  return (
    <section className={kartuCls}>
      <h3 className="font-semibold text-stone-800">Pengumuman di halaman Olympiad Program</h3>
      <label className="mt-2 flex items-center gap-2.5 text-sm text-stone-700 cursor-pointer">
        <input type="checkbox" className="w-4 h-4 accent-maroon-600" checked={!!f.promo} onChange={(e) => onUbah({ promo: e.target.checked })} />
        Tampilkan pengumuman
      </label>
      {f.promo && f.status !== 'BUKA' && <p className="mt-1.5 text-xs text-amber-700">Baru muncul setelah status lombanya Dijual.</p>}
      <div className="mt-4 flex flex-col sm:flex-row gap-4">
        <div className="sm:w-44 shrink-0">
          <span className="block text-xs font-semibold text-stone-600 mb-1">Poster (opsional)</span>
          {pratinjau && <img src={pratinjau} alt="Poster" className="mb-2 w-full rounded-xl border border-alba-200 object-contain max-h-60" />}
          <div className="flex flex-wrap gap-2">
            <label className={`${tombolTipis} cursor-pointer focus-within:border-maroon-400`}>
              <ImagePlus size={13} /> {f.poster ? 'Ganti' : 'Unggah poster'}
              <input type="file" aria-label="Poster" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { if (e.target.files[0]) onUbah({ poster: e.target.files[0] }); e.target.value = ''; }} />
            </label>
            {f.poster && <button type="button" onClick={() => onUbah({ poster: '' })} className={tombolTipis}><X size={13} /> Hapus</button>}
          </div>
        </div>
        <label className="block flex-1">
          <span className="block text-xs font-semibold text-stone-600 mb-1">Caption</span>
          <textarea className={inputCls} rows={6} maxLength={3000} value={f.caption || ''} placeholder="Kalau kosong, dipakai deskripsi lombanya." onChange={(e) => onUbah({ caption: e.target.value })} />
          <span className="block text-xs text-stone-500 mt-1">Nama lomba, harga mulai, dan tombol beli ditambahkan otomatis.</span>
        </label>
      </div>
    </section>
  );
}
