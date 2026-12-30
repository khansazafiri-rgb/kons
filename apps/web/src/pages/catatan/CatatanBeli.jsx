import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Copy, Loader2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import CatatanLayout, { AjakanMasuk } from '@/pages/catatan/CatatanLayout';
import { useOlimpAuth } from '@/context/OlimpAuthContext';
import { ambilKatalog, hitungHarga, kirimPesanan, rupiah, saranTambah } from '@/lib/olimpCatatan';
import simpanPassword from '@/lib/simpanPassword';
import { tautanMasuk } from '@/lib/returnTo';
import usePilihanCatatan from '@/lib/usePilihanCatatan';
import { isiCatatan } from '@/pages/catatan/Catatan';

// CHECKOUT CATATAN
//
// Satu halaman: catatan, data diri, bayar. Pembeli baru sekaligus dibuatkan
// akun Web Olimp dari email dan password di sini. Harga yang berlaku dihitung
// ulang di server.

const inputCls = 'w-full rounded-xl border border-alba-300 bg-alba-50 px-3.5 py-3 text-sm text-stone-800 focus:border-maroon-300 focus:outline-none';
const kartuCls = 'rounded-2xl border border-alba-200 bg-alba-50 shadow-card p-5 sm:p-6';
const JENIS_BUKTI = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

function Isian({ label, lebar = false, children }) {
  return (
    <label className={`block ${lebar ? 'sm:col-span-2' : ''}`}>
      <span className="block text-xs font-semibold text-stone-600 mb-1.5">{label}</span>
      {children}
    </label>
  );
}

export default function CatatanBeli() {
  const { slug } = useParams();
  const sesi = useOlimpAuth();
  const navigate = useNavigate();
  const peserta = sesi.kind === 'peserta' ? sesi.user : null;
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [bukti, setBukti] = useState(null);
  const [dicentang, toggle] = usePilihanCatatan();
  const [f, setF] = useState({
    nama: peserta?.name || '', kampus: peserta?.asalKampus || '', wa: peserta?.whatsapp || '',
    bidang: '', email: '', password: '', password2: '',
  });
  const isi = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  useEffect(() => {
    let hidup = true;
    ambilKatalog(sesi.pbFor, slug)
      .then((d) => hidup && setData(d))
      .catch((e) => hidup && setError(e?.status === 404 ? 'Catatan lomba ini tidak ditemukan.' : 'Gagal memuat daftar catatan. Coba muat ulang halaman.'));
    return () => { hidup = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const dijual = (data?.catatan || []).filter((n) => !n.owned && !n.menunggu);
  const pilihan = dicentang.filter((id) => dijual.some((n) => n.id === id));
  const jumlah = pilihan.length;
  const hitungan = data ? hitungHarga(data.harga, jumlah) : null;
  const total = hitungan?.total || 0;
  const sisaJual = dijual.length;
  const saran = saranTambah(data?.harga, jumlah, sisaJual);
  const hemat = (data?.harga.find((h) => h.min === 1)?.total || 0) * jumlah - total;

  const kirim = async (e) => {
    e.preventDefault();
    setError('');
    if (!total) { setError(jumlah ? `Tidak ada paket yang pas untuk ${jumlah} catatan. Tambah atau kurangi pilihannya.` : 'Pilih minimal satu catatan.'); return; }
    if (!peserta && f.password.length < 8) { setError('Password minimal 8 karakter.'); return; }
    if (!peserta && f.password !== f.password2) { setError('Ulangan password belum sama.'); return; }
    if (!bukti) { setError('Unggah bukti transfer dulu.'); return; }
    if (!JENIS_BUKTI.includes(bukti.type)) { setError('Bukti transfer harus berupa JPG, PNG, WEBP, atau PDF.'); return; }
    if (bukti.size > 8 * 1024 * 1024) { setError('Bukti transfer terlalu besar. Maksimal 8 MB.'); return; }

    setSibuk(true);
    try {
      const { password2: _p, ...kirimData } = f;
      const badan = new FormData();
      badan.append('data', JSON.stringify({ ...kirimData, lomba: slug, catatan: pilihan }));
      badan.append('bukti', bukti);
      const order = await kirimPesanan(sesi.pbFor, badan);
      // Pesanannya sudah masuk. Gagal masuk otomatis tidak boleh terlihat
      // seperti pesanan gagal: halaman pesanan akan meminta login.
      if (!peserta) {
        const email = f.email.trim().toLowerCase();
        await sesi.pbFor.collection('olimp_users').authWithPassword(email, f.password).catch(() => {});
        simpanPassword(email, f.password);
      }
      navigate(`/catatan/pesanan/${order.id}`, { replace: true, state: { akunBaru: !peserta } });
      setTimeout(() => window.location.assign(order.wa), peserta ? 1500 : 6000); // beri waktu menekan "Simpan password"
    } catch (err) {
      setError(err?.response?.message || err?.message || 'Pesanan gagal dikirim. Coba lagi.');
      setSibuk(false);
    }
  };

  const salin = async (teks) => {
    try { await navigator.clipboard.writeText(teks); toast.success('Disalin'); } catch (_) { toast.error('Tidak bisa menyalin. Salin manual, ya.'); }
  };

  const tertutup = sesi.kind === 'admin'
    ? 'Kamu sedang masuk sebagai admin. Untuk mencoba membeli, buka halaman ini di jendela penyamaran.'
    : data && !data.buka ? 'Pembelian catatan lomba ini sedang ditutup.'
      : data && !sisaJual ? 'Semua catatan yang dijual sudah kamu punya atau sedang menunggu konfirmasi.' : '';

  return (
    <CatatanLayout lebar="max-w-2xl" tanpaAkun>
      <div>
        <Link to={`/catatan/${slug}${jumlah ? `?pilih=${pilihan.join(',')}` : ''}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-maroon-600 mb-4">
          <ArrowLeft size={13} /> {data?.nama || 'Kembali'}
        </Link>
        <h1 className="font-display text-3xl font-semibold text-stone-800 mb-6">Beli catatan{data ? ` ${data.nama}` : ''}</h1>

        {!data && !error && <p className="text-sm text-stone-500">Memuat…</p>}
        {tertutup && <p className={`${kartuCls} text-sm text-stone-700`}>{tertutup}</p>}

        {data && !tertutup && !peserta && (
          <AjakanMasuk judul="Sudah punya akun?" ke={tautanMasuk('/catatan/masuk', `/catatan/${slug}/beli?pilih=${pilihan.join(',')}`)}>
            Masuk dulu supaya catatannya masuk ke akunmu. Belum punya? Isi saja formulir di bawah, akunnya dibuat sekalian.
          </AjakanMasuk>
        )}
        {data && !tertutup && (
          <form onSubmit={kirim} className="space-y-5">
            <section className={kartuCls}>
              <h2 className="font-display text-lg font-semibold text-stone-800 mb-3">Catatan yang dibeli</h2>
              <div>
                {dijual.map((n) => (
                  <label key={n.id} className="flex items-center gap-3 py-2 text-sm text-stone-800 cursor-pointer">
                    <input type="checkbox" className="w-4 h-4 accent-maroon-600" checked={pilihan.includes(n.id)} onChange={() => toggle(n.id)} />
                    <span className="min-w-0 flex-1">
                      {n.title}
                      <span className="block text-xs text-stone-500">{isiCatatan(n)}</span>
                    </span>
                  </label>
                ))}
              </div>
              <div className="mt-4 pt-4 border-t border-alba-200 flex items-end justify-between gap-4" aria-live="polite">
                <span className="text-sm text-stone-600">
                  {jumlah} catatan
                  {hitungan?.paket.length > 1 && <span className="block text-xs text-stone-500 mt-0.5">Harga termurah: paket {hitungan.paket.join(' + ')}</span>}
                  {total > 0 && hemat > 0 && <span className="block text-xs font-semibold text-emerald-700 mt-0.5">Hemat {rupiah(hemat)} dari harga satuan</span>}
                  {saran && <span className="block text-xs text-maroon-600 mt-0.5">{saran}</span>}
                </span>
                <b className="text-2xl text-stone-800 tabular-nums">{rupiah(total)}</b>
              </div>
            </section>

            <section className={kartuCls}>
              <h2 className="font-display text-lg font-semibold text-stone-800">Data diri</h2>
              <p className="mt-1 mb-4 text-sm text-stone-600">
                {peserta ? <>Memakai akun <b className="break-all">{peserta.email}</b>. Email ini dicetak di PDF-mu.</> : 'Email dicetak di PDF-mu.'}
              </p>
              <div className="grid sm:grid-cols-2 gap-4">
                <Isian label="Nama lengkap" lebar><input required maxLength={120} className={inputCls} value={f.nama} onChange={isi('nama')} autoComplete="name" /></Isian>
                <Isian label="Asal universitas"><input required maxLength={160} className={inputCls} value={f.kampus} onChange={isi('kampus')} placeholder="mis. Universitas Airlangga" /></Isian>
                <Isian label="Nomor WhatsApp"><input required inputMode="tel" className={inputCls} value={f.wa} onChange={isi('wa')} autoComplete="tel" placeholder="08…" /></Isian>
                <Isian label="Bidang lomba yang ditekuni" lebar>
                  <input required maxLength={160} className={inputCls} value={f.bidang} onChange={isi('bidang')} placeholder="mis. Kardiovaskular" />
                </Isian>
              </div>
            </section>

            {!peserta && (
              <section className={kartuCls}>
                <h2 className="font-display text-lg font-semibold text-stone-800">Buat akun untuk mengunduh</h2>
                <p className="mt-1 mb-4 text-sm text-stone-700">
                  Catatan <b>hanya bisa diunduh setelah masuk</b> dengan email dan password ini. Simpan dan jangan sampai lupa.
                </p>
                <div className="grid sm:grid-cols-2 gap-4">
                  <Isian label="Email (Gmail)" lebar><input required type="email" name="email" className={inputCls} value={f.email} onChange={isi('email')} autoComplete="username" /></Isian>
                  <Isian label="Password (minimal 8 karakter)"><input required type="password" name="password" className={inputCls} value={f.password} onChange={isi('password')} autoComplete="new-password" /></Isian>
                  <Isian label="Ulangi password"><input required type="password" name="password2" className={inputCls} value={f.password2} onChange={isi('password2')} autoComplete="new-password" /></Isian>
                </div>
              </section>
            )}

            <section className={kartuCls}>
              <h2 className="font-display text-lg font-semibold text-stone-800">Pembayaran</h2>
              <p className="mt-2 text-sm text-stone-600">Transfer <b className="text-stone-800">{rupiah(total)}</b> ke rekening ini:</p>
              <div className="mt-3 rounded-xl bg-alba-100 px-4 py-3 flex items-center justify-between gap-3">
                <p className="min-w-0">
                  <span className="block text-xs text-stone-500">{data.rekening.bank}, a.n. {data.rekening.atasNama}</span>
                  <b className="block text-lg text-stone-800 tabular-nums break-all">{data.rekening.nomor}</b>
                </p>
                <button type="button" onClick={() => salin(data.rekening.nomor)} className="shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-alba-300 text-stone-600 text-xs font-semibold px-3 py-2 hover:border-maroon-300 hover:text-maroon-600"><Copy size={13} /> Salin</button>
              </div>
              <label className="mt-4 flex items-center gap-3 rounded-xl border-2 border-dashed border-alba-300 px-4 py-4 cursor-pointer hover:border-maroon-300 focus-within:border-maroon-400">
                <Upload size={18} className="text-maroon-500 shrink-0" />
                <span className="min-w-0 text-sm">
                  <span className="block font-semibold text-stone-800 truncate">{bukti ? bukti.name : 'Unggah bukti transfer'}</span>
                  <span className="block text-xs text-stone-500">{bukti ? 'Ketuk untuk mengganti' : 'Foto, screenshot, atau PDF. Maksimal 8 MB.'}</span>
                </span>
                <input type="file" accept={JENIS_BUKTI.join(',')} className="sr-only" onChange={(e) => { setBukti(e.target.files?.[0] || null); setError(''); }} />
              </label>
            </section>

            {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm px-4 py-3">{error}</p>}
            <button type="submit" disabled={sibuk} className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-maroon-600 text-alba-50 text-sm font-semibold px-6 py-3.5 hover:bg-maroon-700 disabled:opacity-60 transition-colors">
              {sibuk ? <><Loader2 size={15} className="animate-spin" /> Mengirim…</> : 'Kirim pesanan'}
            </button>
            <p className="text-center text-xs text-stone-500">Setelah ini WhatsApp admin terbuka dengan pesan konfirmasi yang sudah terisi.</p>
          </form>
        )}
        {error && !data && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm px-4 py-3">{error}</p>}
      </div>
    </CatatanLayout>
  );
}
