import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, Minus, Plus } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import pb from '@/lib/pocketbaseClient';
import { rupiah } from '@/lib/les';

// Kunci per mata kuliah: pakai untuk membuka satu paket soal, atau beli lagi.

export function useKunci(aktif) {
  const [data, setData] = useState(null);
  const muat = useCallback(() => {
    if (!aktif) { setData(null); return; }
    pb.send('/api/les/kunci', { method: 'GET', requestKey: null }).then(setData).catch(() => setData(null));
  }, [aktif]);
  useEffect(() => { muat(); }, [muat]);
  return [data, muat];
}

export function SisaKunci({ data, subjectId, onBeli }) {
  const s = data?.saldo?.[subjectId];
  if (!data?.aktif || !s) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-2 rounded-full border border-maroon-200 bg-maroon-50 px-3 py-1.5 text-xs font-bold text-maroon-700">
      <KeyRound size={14} aria-hidden /> Sisa kuncimu: {s.sisa}
      <button type="button" onClick={onBeli} className="underline">Beli kunci</button>
    </span>
  );
}

const tombol = 'inline-flex w-full items-center justify-center gap-2 rounded-xl bg-maroon-600 px-5 py-3 text-sm font-bold text-alba-50 hover:bg-maroon-700 disabled:opacity-40';
const tipis = 'inline-flex w-full items-center justify-center rounded-xl border border-maroon-200 px-5 py-3 text-sm font-bold text-maroon-700 hover:bg-maroon-50';
const isian = 'mt-1 w-full rounded-xl border border-maroon-200 bg-white px-3 py-2.5 text-sm';

// target: { subjectId, mapel, chapterId?, judul? } — tanpa chapterId = beli saja.
export default function KunciDialog({ target, data, muat, onTutup, onDibuka }) {
  const [beli, setBeli] = useState(false);
  const [jumlah, setJumlah] = useState(1);
  const [f, setF] = useState({ bankAsal: '', pemilik: '' });
  const [bukti, setBukti] = useState(null);
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState('');
  const [terkirim, setTerkirim] = useState(null);

  const kunciTarget = target ? `${target.subjectId}:${target.chapterId || ''}` : '';
  useEffect(() => {
    setBeli(!!target && !target.chapterId);
    setJumlah(1); setBukti(null); setError(''); setTerkirim(null);
    if (target) muat();
  }, [kunciTarget]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!target) return null;
  const sid = target.subjectId;
  const sisa = data?.saldo?.[sid]?.sisa || 0;
  const harga = data?.hargaMapel?.[sid] || data?.harga || 100000;
  const antre = (data?.menunggu || []).flatMap((m) => m.items).filter((i) => i.subjectId === sid).reduce((a, i) => a + i.jumlah, 0);

  const buka = async () => {
    setSibuk(true); setError('');
    try {
      await pb.send('/api/les/kunci/buka', { method: 'POST', body: { chapterId: target.chapterId } });
      muat();
      onDibuka?.(target);
      onTutup();
    } catch (e) {
      setError(e?.response?.message || 'Gagal membuka paket. Coba lagi.');
    } finally {
      setSibuk(false);
    }
  };

  const kirim = async (e) => {
    e.preventDefault();
    if (!f.bankAsal.trim() || !f.pemilik.trim() || !bukti) { setError('Isi bank asal, nama pemilik rekening, dan bukti transfer.'); return; }
    if (bukti.size > 5 * 1024 * 1024) { setError('Ukuran bukti paling besar 5 MB.'); return; }
    const badan = new FormData();
    badan.append('data', JSON.stringify({ subjectId: sid, jumlah, ...f }));
    badan.append('bukti', bukti);
    setSibuk(true); setError('');
    try {
      setTerkirim(await pb.send('/api/les/kunci/beli', { method: 'POST', body: badan }));
      muat();
    } catch (err) {
      setError(err?.response?.message || 'Gagal mengirim. Coba lagi.');
    } finally {
      setSibuk(false);
    }
  };

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onTutup(); }}>
      <DialogContent className="w-[calc(100%-1.5rem)] max-w-md max-h-[88vh] overflow-y-auto rounded-2xl p-5 sm:p-6">
        <DialogTitle className="pr-8 font-display">{target.judul || `Kunci ${target.mapel}`}</DialogTitle>
        <DialogDescription>{target.mapel} · 1 kunci membuka 1 paket soal</DialogDescription>
        <p className="flex items-center gap-2 rounded-xl border border-maroon-200 bg-maroon-50 px-4 py-3 text-sm font-bold text-maroon-700">
          <KeyRound size={17} aria-hidden /> Sisa kuncimu: {data ? sisa : '…'}
        </p>
        {antre > 0 && <p className="text-xs text-stone-500">{antre} kunci sedang menunggu konfirmasi admin.</p>}

        {terkirim ? (
          <div className="space-y-3 text-sm">
            <p>Pembelian <b>{terkirim.nomor}</b> ({rupiah(terkirim.total)}) terkirim. Kuncinya masuk setelah admin mengonfirmasi.</p>
            <button type="button" className={tipis} onClick={onTutup}>Tutup</button>
          </div>
        ) : (
          <>
            {target.chapterId && sisa > 0 && (
              <button type="button" className={tombol} disabled={sibuk} onClick={buka}>
                <KeyRound size={16} /> {sibuk ? 'Membuka…' : 'Gunakan 1 kunci'}
              </button>
            )}
            {!beli && (
              <div className="space-y-2">
                {data && sisa < 1 && <p className="text-sm text-stone-600">Kuncimu habis. Tambah lewat salah satu cara ini:</p>}
                {data?.bukaDaftar && <Link to="/daftar" className={tipis}>Ambil kelas review ujian (1 sesi = 1 kunci)</Link>}
                <button type="button" className={tipis} onClick={() => setBeli(true)}>Beli kunci saja · {rupiah(harga)} per kunci</button>
              </div>
            )}
            {beli && (
              <form onSubmit={kirim} className="space-y-3 border-t border-maroon-100 pt-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-bold">Jumlah kunci</span>
                  <span className="inline-flex items-center gap-3">
                    <button type="button" aria-label="Kurangi" disabled={jumlah <= 1} onClick={() => setJumlah(jumlah - 1)} className="flex h-9 w-9 items-center justify-center rounded-full border border-maroon-200 disabled:opacity-30"><Minus size={15} /></button>
                    <span className="w-8 text-center font-bold tabular-nums">{jumlah}</span>
                    <button type="button" aria-label="Tambah" disabled={jumlah >= 50} onClick={() => setJumlah(jumlah + 1)} className="flex h-9 w-9 items-center justify-center rounded-full border border-maroon-200 disabled:opacity-30"><Plus size={15} /></button>
                  </span>
                </div>
                <p>
                  Transfer <b className="text-base text-maroon-700">{rupiah(harga * jumlah)}</b> ke<br />
                  <b>{data?.rekening?.bank} {data?.rekening?.nomor}</b> a.n. {data?.rekening?.atasNama}
                </p>
                <label className="block font-semibold">Bank asal<input className={isian} value={f.bankAsal} onChange={(e) => setF({ ...f, bankAsal: e.target.value })} /></label>
                <label className="block font-semibold">Nama pemilik rekening<input className={isian} value={f.pemilik} onChange={(e) => setF({ ...f, pemilik: e.target.value })} /></label>
                <label className="block font-semibold">Bukti transfer<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="mt-1 block w-full text-sm" onChange={(e) => setBukti(e.target.files?.[0] || null)} /></label>
                <button type="submit" className={tombol} disabled={sibuk}>{sibuk ? 'Mengirim…' : 'Konfirmasi pembayaran'}</button>
              </form>
            )}
          </>
        )}
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}
