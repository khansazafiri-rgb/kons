import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, MessageCircle, RefreshCw } from 'lucide-react';
import FormMasukPeserta from '@/pages/event/FormMasukPeserta';
import CatatanLayout, { masukCatatan } from '@/pages/catatan/CatatanLayout';
import UnduhCatatan from '@/pages/catatan/UnduhCatatan';
import { useOlimpAuth } from '@/context/OlimpAuthContext';
import { STATUS_PESANAN, ambilPesanan, rupiah } from '@/lib/olimpCatatan';

// SATU PESANAN CATATAN
//
// Link inilah yang ikut di pesan WhatsApp. Dibuka pembeli: status dan tombol
// unduh. Dibuka admin: langsung ke pesanan yang sama di dashboard.

export default function CatatanPesanan() {
  const { orderId } = useParams();
  const akunBaru = !!useLocation().state?.akunBaru;
  const sesi = useOlimpAuth();
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  const muat = () => {
    setError('');
    ambilPesanan(sesi.pbFor).then(setOrders).catch((e) => setError(e?.response?.message || 'Gagal memuat pesanan. Coba lagi.'));
  };
  useEffect(() => {
    if (sesi.kind === 'peserta') muat();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sesi.kind, sesi.user?.id]);

  const o = orders?.find((x) => x.id === orderId);
  if (!sesi.kind) {
    return (
      <CatatanLayout tanpaAkun>
        <FormMasukPeserta masuk={masukCatatan} onMasuk={() => {}} keterangan="Pakai email dan password saat kamu memesan catatan ini." />
      </CatatanLayout>
    );
  }
  if (sesi.kind === 'admin' || (orders && !o && sesi.adminPcv)) return <Navigate to={`/olimp/admin?tab=Catatan&pesanan=${orderId}`} replace />;

  return (
    <CatatanLayout lebar="max-w-xl">
      <div>
        <Link to={o?.lomba.slug ? `/catatan/${o.lomba.slug}` : '/catatan'} className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-maroon-600 mb-4">
          <ArrowLeft size={13} /> {o?.lomba.nama || 'Semua catatan'}
        </Link>
        {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm px-4 py-3">{error}</p>}
        {!orders && !error && <p className="text-sm text-stone-500">Memuat…</p>}
        {orders && !o && <p className="text-sm text-stone-600">Pesanan ini tidak ada di akunmu. Mungkin kamu memesannya dengan email lain.</p>}
        {o && (
          <div className="rounded-2xl border border-alba-200 bg-alba-50 shadow-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="font-display text-2xl font-semibold text-stone-800">{o.nomor}</h1>
              <span className={`rounded-full border text-xs font-semibold px-3 py-1 ${STATUS_PESANAN[o.status].cls}`}>{STATUS_PESANAN[o.status].teks}</span>
            </div>

            <p className="mt-1 text-sm text-stone-600">{o.lomba.nama}</p>
            {o.status === 'menunggu' && (
              <>
                <div className="mt-4 rounded-xl border border-gold-200 bg-gold-50 px-4 py-3 text-sm text-stone-700 leading-relaxed">
                  <b className="block text-stone-800">Jangan lupa password akunmu</b>
                  Catatan hanya bisa diunduh setelah masuk dengan <b className="break-all">{sesi.user.email}</b> dan password{akunBaru ? ' yang baru kamu buat. Kalau browser menawarkan, pilih Simpan password. WhatsApp admin terbuka sebentar lagi.' : ' akun ini.'}
                </div>
                <p className="mt-3 text-sm text-stone-600 leading-relaxed">Pesanan dan bukti transfermu sudah masuk. Konfirmasi ke admin lewat WhatsApp, lalu PDF-nya bisa diunduh di halaman ini setelah diterima.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <a href={o.wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 text-white text-sm font-semibold px-5 py-3 hover:bg-emerald-800 transition-colors"><MessageCircle size={16} /> Konfirmasi lewat WhatsApp</a>
                  <button type="button" onClick={muat} className="inline-flex items-center gap-2 rounded-xl border border-alba-300 text-stone-600 text-sm font-semibold px-5 py-3 hover:border-maroon-300 hover:text-maroon-600 transition-colors"><RefreshCw size={14} /> Cek status</button>
                </div>
              </>
            )}
            {o.status === 'ditolak' && (
              <div className="mt-3 text-sm text-stone-600 leading-relaxed">
                <p>{o.alasan ? <>Alasan dari admin: <b>{o.alasan}</b></> : 'Pembayaranmu belum bisa dikonfirmasi.'}</p>
                <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-semibold text-maroon-600">
                  <a className="underline" href={o.wa} target="_blank" rel="noopener noreferrer">Tanya admin</a>
                  <Link className="underline" to={`/catatan/${o.lomba.slug}/beli?pilih=${o.items.map((i) => i.id).join(',')}`}>Pesan lagi</Link>
                </p>
              </div>
            )}

            <ul className="mt-5 border-t border-alba-200 divide-y divide-alba-200">
              {o.items.map((i) => (
                <li key={i.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-stone-800">
                  <span className="min-w-0 flex-1 basis-36">{i.judul}</span>
                  {o.status === 'diterima' && i.files.length > 0 && <UnduhCatatan klien={sesi.pbFor} judul={i.judul} files={i.files} className={i.files.length > 1 ? 'w-full' : 'shrink-0'} />}
                </li>
              ))}
            </ul>
            <p className="pt-3 border-t border-alba-200 flex justify-between text-sm text-stone-600">Total <b className="text-stone-800">{rupiah(o.total)}</b></p>
          </div>
        )}
      </div>
    </CatatanLayout>
  );
}
