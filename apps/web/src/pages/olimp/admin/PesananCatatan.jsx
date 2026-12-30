import React, { useEffect, useState } from 'react';
import { Check, ExternalLink, FileText, MessageCircle, Pencil, X } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { olimpLog } from '@/lib/olimp';
import { STATUS_PESANAN, rupiah } from '@/lib/olimpCatatan';
import UbahPesanan from '@/pages/olimp/admin/UbahPesanan';
import useUrlState from '@/lib/useUrlState';

// PESANAN CATATAN - periksa bukti transfer, lalu terima atau tolak.
// ?pesanan=<id> (dari link WhatsApp/Telegram) membuka pesanan itu di paling atas.

const tombolTipis = 'inline-flex items-center gap-1.5 rounded-lg border border-alba-300 text-stone-600 text-xs font-semibold px-3 py-2 hover:border-maroon-300 hover:text-maroon-600 disabled:opacity-50 transition-colors';
const nomor = (o) => `CTT-${String(o.urutan).padStart(4, '0')}`;
const waPembeli = (o) => {
  const teks = o.status === 'diterima'
    ? `Halo ${o.nama}, pembayaran ${nomor(o)} sudah kami terima. Masuk dengan ${o.email} untuk mengunduh catatannya: ${window.location.origin}/catatan/pesanan/${o.id}`
    : o.status === 'ditolak'
      ? `Halo ${o.nama}, pembayaran ${nomor(o)} belum bisa kami konfirmasi.${o.alasan ? ` Alasannya: ${o.alasan}` : ''}`
      : `Halo ${o.nama}, soal pesanan catatan ${nomor(o)}:`;
  return `https://wa.me/${o.wa.replace(/\D/g, '').replace(/^0/, '62')}?text=${encodeURIComponent(teks)}`;
};

export default function PesananCatatan() {
  const [orders, setOrders] = useState(null);
  const [saring, setSaring] = useState('menunggu');
  const [saringLomba, setSaringLomba] = useState('');
  const [tautan, setTautan] = useUrlState('pesanan', '');
  const [diubah, setDiubah] = useState('');
  const [sibuk, setSibuk] = useState('');
  const [error, setError] = useState('');

  const muat = () => pb.collection('olimp_note_orders').getFullList({ sort: '-urutan', expand: 'lomba' })
    .then(setOrders)
    .catch((e) => setError('Gagal memuat pesanan: ' + (e?.message || '')));
  useEffect(() => { muat(); }, []);

  const lihatBukti = async (o) => {
    // Jendela dibuka sebelum menunggu token, supaya tidak dianggap pop-up.
    const w = window.open('', '_blank');
    try {
      const token = await pb.files.getToken();
      const url = pb.files.getURL(o, o.bukti, { token });
      if (w) w.location.href = url; else window.location.assign(url);
    } catch (_) {
      w?.close();
      setError('Bukti transfer gagal dibuka. Coba lagi.');
    }
  };

  const proses = async (o, aksi) => {
    let alasan = '';
    if (aksi === 'tolak') {
      alasan = window.prompt(`Tolak ${nomor(o)} dari ${o.nama}? Tulis alasannya, pembeli akan melihatnya.`, '');
      if (alasan === null) return;
    } else if (!window.confirm(`Terima ${nomor(o)} (${rupiah(o.total)}) dari ${o.nama}? PDF-nya langsung bisa diunduh pembeli.`)) return;
    setSibuk(o.id);
    setError('');
    try {
      await pb.send(`/api/olimp/catatan-pesanan/${o.id}/proses`, { method: 'POST', body: { aksi, alasan } });
      olimpLog('note_order', `${aksi === 'terima' ? 'Terima' : 'Tolak'} pesanan ${nomor(o)}`);
    } catch (e) {
      setError(e?.response?.message || 'Gagal memproses pesanan.');
    }
    await muat();
    setSibuk('');
  };

  const lomba = [...new Map((orders || []).map((o) => [o.lomba, o.expand?.lomba?.nama || 'Tanpa lomba'])).entries()];
  const diLomba = (orders || []).filter((o) => !saringLomba || o.lomba === saringLomba);
  const daftar = (tautan ? orders || [] : diLomba).filter((o) => (tautan ? o.id === tautan : saring === 'semua' || o.status === saring));
  const hitung = (s) => diLomba.filter((o) => s === 'semua' || o.status === s).length;

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm px-4 py-3">{error}</p>}
      {tautan ? (
        <button type="button" onClick={() => setTautan('')} className={tombolTipis}>Lihat semua pesanan</button>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {lomba.length > 1 && (
            <select aria-label="Lomba" value={saringLomba} onChange={(e) => setSaringLomba(e.target.value)} className="rounded-full border border-alba-300 bg-alba-50 px-3.5 py-1.5 text-xs font-semibold text-stone-600">
              <option value="">Semua lomba</option>
              {lomba.map(([id, nama]) => <option key={id} value={id}>{nama}</option>)}
            </select>
          )}
          {[['menunggu', 'Menunggu'], ['diterima', 'Diterima'], ['ditolak', 'Ditolak'], ['semua', 'Semua']].map(([k, l]) => (
            <button key={k} type="button" aria-pressed={saring === k} onClick={() => setSaring(k)} className={`rounded-full border text-xs font-semibold px-3.5 py-1.5 ${saring === k ? 'bg-maroon-600 border-maroon-600 text-alba-50' : 'border-alba-300 text-stone-600 hover:border-maroon-300'}`}>
              {l} ({hitung(k)})
            </button>
          ))}
        </div>
      )}
      {!orders && !error && <p className="text-sm text-stone-500">Memuat…</p>}
      {orders && !daftar.length && <p className="text-sm text-stone-500">{tautan ? 'Pesanan itu tidak ditemukan.' : 'Tidak ada pesanan di sini.'}</p>}

      <ul className="space-y-3">
        {daftar.map((o) => (
          <li key={o.id} className="rounded-2xl border border-alba-200 bg-alba-50 shadow-card p-5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h3 className="font-semibold text-stone-800">{nomor(o)} · {o.nama}</h3>
              <span className={`rounded-full border text-xs font-semibold px-2.5 py-0.5 ${STATUS_PESANAN[o.status].cls}`}>{STATUS_PESANAN[o.status].teks}</span>
              <b className="ml-auto text-lg text-stone-800">{rupiah(o.total)}</b>
            </div>
            <dl className="mt-3 grid sm:grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
              {[['Catatan', o.expand?.lomba?.nama], ['Universitas', o.kampus], ['Bidang lomba', o.bidang], ['WhatsApp', o.wa], ['Email', o.email], ['Dipesan', new Date(o.created).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })], ['Diproses oleh', o.diprosesOleh], ['Alasan ditolak', o.alasan]]
                .filter(([, v]) => v)
                .map(([k, v]) => <div key={k} className="flex gap-2 min-w-0"><dt className="shrink-0 text-stone-500">{k}:</dt><dd className="min-w-0 break-words text-stone-800">{v}</dd></div>)}
            </dl>
            <p className="mt-3 text-sm text-stone-500">{o.jumlah} catatan{o.rincianHarga ? ` (paket ${o.rincianHarga})` : ''}: <span className="text-stone-800">{(o.items || []).map((i) => i.judul).join(', ')}</span></p>
            {o.totalAwal > 0 && o.totalAwal !== o.total && <p className="mt-1 text-xs text-amber-700">Pilihannya sudah diubah. Total awal {rupiah(o.totalAwal)}.</p>}
            {o.galatSambungan && <p className="mt-2 text-xs text-amber-700">Pemberitahuan belum terkirim semua. {o.galatSambungan}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={() => lihatBukti(o)} className={tombolTipis}><FileText size={13} /> Bukti transfer</button>
              {o.driveUrl && <a href={o.driveUrl} target="_blank" rel="noopener noreferrer" className={tombolTipis}><ExternalLink size={13} /> Di Google Drive</a>}
              <a href={waPembeli(o)} target="_blank" rel="noopener noreferrer" className={tombolTipis}><MessageCircle size={13} /> {o.status === 'menunggu' ? 'Chat pembeli' : 'Kabari pembeli'}</a>
              {o.status !== 'ditolak' && diubah !== o.id && <button type="button" disabled={!!sibuk} onClick={() => setDiubah(o.id)} className={tombolTipis}><Pencil size={13} /> Ubah catatan</button>}
              {o.status === 'menunggu' && (
                <span className="ml-auto flex gap-2">
                  <button type="button" disabled={!!sibuk} onClick={() => proses(o, 'tolak')} className={tombolTipis}><X size={13} /> Tolak</button>
                  <button type="button" disabled={!!sibuk} onClick={() => proses(o, 'terima')} className="inline-flex items-center gap-1.5 rounded-lg bg-maroon-600 text-alba-50 text-xs font-semibold px-4 py-2 hover:bg-maroon-700 disabled:opacity-50"><Check size={13} /> Terima</button>
                </span>
              )}
            </div>
            {diubah === o.id && <UbahPesanan order={o} onBatal={() => setDiubah('')} onSelesai={() => { olimpLog('note_order', `Ubah isi pesanan ${nomor(o)}`); setDiubah(''); muat(); }} />}
          </li>
        ))}
      </ul>
    </div>
  );
}
