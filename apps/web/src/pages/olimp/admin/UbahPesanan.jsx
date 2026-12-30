import React, { useEffect, useState } from 'react';
import pb from '@/lib/pocketbaseClient';
import { hitungHarga, rupiah, urutJudul } from '@/lib/olimpCatatan';
import { pesanGalat, tombolCls, tombolTipis } from '@/pages/olimp/admin/gayaCatatan';

// Mengganti catatan di dalam satu pesanan, untuk pembeli yang salah pilih.
export default function UbahPesanan({ order, onSelesai, onBatal }) {
  const [notes, setNotes] = useState(null);
  const [pilih, setPilih] = useState(() => (order.items || []).map((i) => i.id));
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    pb.collection('olimp_notes').getFullList({ filter: `lomba = "${order.lomba}"` })
      .then((d) => {
        setNotes(urutJudul(d, 'title'));
        setPilih((p) => p.filter((id) => d.some((n) => n.id === id)));
      })
      .catch((e) => setError('Gagal memuat catatan: ' + pesanGalat(e)));
  }, [order.lomba]);

  // Jumlah yang sama tidak mengubah total, sama seperti di server.
  const total = pilih.length === order.jumlah ? order.total : hitungHarga(order.expand?.lomba?.harga || [], pilih.length)?.total;
  const selisih = (total || 0) - (order.totalAwal || order.total);

  const simpan = async () => {
    setSibuk(true);
    setError('');
    try {
      await pb.send(`/api/olimp/catatan-pesanan/${order.id}/ubah`, { method: 'POST', body: { catatan: pilih } });
      onSelesai();
    } catch (e) {
      setError(e?.response?.message || 'Gagal mengubah pesanan.');
      setSibuk(false);
    }
  };

  return (
    <div className="mt-4 rounded-xl border border-alba-300 bg-alba-100 p-4">
      <p className="text-sm font-semibold text-stone-800">Ubah pilihan catatan</p>
      {order.status === 'diterima' && <p className="mt-1 text-xs text-stone-600">Pesanan ini sudah diterima. Akses unduhnya langsung mengikuti pilihan yang baru.</p>}
      {!notes && !error && <p className="mt-2 text-sm text-stone-500">Memuat…</p>}
      <div className="mt-2 max-h-72 overflow-y-auto">
        {notes?.map((n) => (
          <label key={n.id} className="flex items-center gap-3 py-1.5 text-sm text-stone-800 cursor-pointer">
            <input type="checkbox" className="w-4 h-4 accent-maroon-600" checked={pilih.includes(n.id)} onChange={() => setPilih(pilih.includes(n.id) ? pilih.filter((x) => x !== n.id) : [...pilih, n.id])} />
            <span className="min-w-0">{n.title}{n.status !== 'PUBLISHED' && <span className="text-xs text-stone-500"> (draf)</span>}</span>
          </label>
        ))}
      </div>
      <p className="mt-3 text-sm text-stone-600" aria-live="polite">
        {pilih.length} catatan, {total ? <>total <b className="text-stone-800">{rupiah(total)}</b></> : 'tidak ada paket yang pas'}
        {total > 0 && selisih !== 0 && <span className="block text-xs text-amber-700">{selisih > 0 ? `Pembeli kurang bayar ${rupiah(selisih)}` : `Pembeli lebih bayar ${rupiah(-selisih)}`} dari total awal.</span>}
      </p>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={simpan} disabled={sibuk || !total} className={tombolCls}>Simpan pilihan</button>
        <button type="button" onClick={onBatal} disabled={sibuk} className={tombolTipis}>Batal</button>
      </div>
    </div>
  );
}
