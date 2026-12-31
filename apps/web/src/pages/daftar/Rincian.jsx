import React, { useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { NAMA_JENIS, rupiah } from '@/lib/les';

// Rincian tagihan: apa saja yang dipesan, lalu kunci akses gratis yang didapat.
// Jumlah kunci dihitung server (memperhitungkan pesanan semester ini).

export function KunciGratis({ daftar, persen }) {
  if (!daftar?.length) return null;
  return (
    <ul className="space-y-1">
      {daftar.map((k) => {
        const dapat = k.dariTeori + k.dariReview;
        // materi lagi sampai kelipatan persen berikutnya
        const lagi = k.total ? Math.ceil((k.total * persen * (Math.floor((k.topik * 100) / (k.total * persen)) + 1)) / 100) - k.topik : 0;
        return (
          <li key={k.subjectId} className="flex items-start gap-2 text-sm">
            <KeyRound size={15} className="mt-0.5 shrink-0 text-maroon-600" />
            <span>
              Kunci akses gratis {k.mapel}: <b>{dapat}</b>
              {k.total > 0 && k.topik > 0 && k.topik < k.total && (
                <span className="text-stone-500"> · materi teori {k.topik}/{k.total}, {lagi} lagi untuk kunci berikutnya</span>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export default function Rincian({ cfg, data, paket, items, total }) {
  const [kunci, setKunci] = useState([]);
  const isi = JSON.stringify(data);

  useEffect(() => {
    if (!cfg.pakaiKunci || !total) { setKunci([]); return undefined; }
    let batal = false;
    const t = setTimeout(() => {
      pb.send('/api/les/pratinjau', { method: 'POST', body: { data: isi }, requestKey: null })
        .then((r) => { if (!batal) setKunci(r.kunci || []); })
        .catch(() => { if (!batal) setKunci([]); });
    }, 350);
    return () => { batal = true; clearTimeout(t); };
  }, [cfg.pakaiKunci, isi, total]);

  return (
    <div className="les-kaca space-y-3">
      <h2 className="font-semibold">Rincian pesanan</h2>
      <ul className="space-y-1.5 text-sm">
        {paket.map((r) => (
          <li key={r.id} className="flex justify-between gap-3">
            <span>
              {r.nama}
              <span className="block text-xs text-stone-500">{Object.entries(r.sesi || {}).map(([sid, n]) => `${cfg.mapel[sid]?.nama || 'Mata kuliah'} ${n} pertemuan`).join(' · ')}</span>
            </span>
            <span className="tabular-nums whitespace-nowrap">{rupiah(r.promo)}</span>
          </li>
        ))}
        {items.map((i) => (
          <li key={i.subjectId + i.jenis} className="flex justify-between gap-3">
            <span>{i.nama}: {NAMA_JENIS[i.jenis].toLowerCase()} {i.jumlah} pertemuan</span>
            <span className="tabular-nums whitespace-nowrap">{rupiah(i.sub)}</span>
          </li>
        ))}
        {!paket.length && !items.length && <li className="text-stone-500">Belum ada yang dipilih.</li>}
      </ul>
      <div className="flex items-center justify-between border-t border-maroon-100 pt-3">
        <span className="text-sm font-semibold">Total</span>
        <b className="text-xl text-maroon-600">{rupiah(total)}</b>
      </div>
      {kunci.length > 0 && (
        <div className="border-t border-maroon-100 pt-3">
          <KunciGratis daftar={kunci} persen={cfg.persenKunci} />
          <p className="mt-1 text-xs text-stone-500">Satu kunci membuka satu paket soal review ujian (teori atau praktikum) pada mata kuliah yang sama.</p>
        </div>
      )}
    </div>
  );
}
