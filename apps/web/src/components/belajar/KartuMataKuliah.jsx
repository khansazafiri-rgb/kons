import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import GambarObjek from '@/components/GambarObjek';
import { BatangProgres } from '@/components/belajar/UiBelajar';
import { sampulMataKuliah } from '@/lib/gambar';

// KARTU MATA KULIAH BERSAMPUL
//
// Bagian atas: panel maroon dengan objek 3D mata kuliahnya (dipilih dari nama,
// lihat lib/gambar.js) yang sedikit "keluar" dari panel dan terangkat saat
// kartunya disorot. Bagian bawah: nama dan progres nyata.
//
// `ringkas`: versi beranda - label progres pendek, tanpa baris keterangan.
export default function KartuMataKuliah({ subject, r, ringkas = false }) {
  const d = r || { bab: 0, pptDibaca: 0, pptTotal: 0, latihanSelesai: 0, latihanTotal: 0, latihanProses: 0 };
  const total = d.pptTotal + d.latihanTotal;
  const tuntas = total > 0 && d.pptDibaca >= d.pptTotal && d.latihanSelesai >= d.latihanTotal;
  return (
    <Link
      to={`/belajar/${subject.id}`}
      className="kartu-hidup group flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-alba-200 bg-card shadow-card hover:border-maroon-200"
    >
      <span className={`relative block overflow-hidden bg-maroon-weave ${ringkas ? 'h-32' : 'h-36'}`}>
        <span aria-hidden className="absolute -right-6 -top-10 h-48 w-48 rounded-full bg-[radial-gradient(circle,rgba(255,214,170,0.34),transparent_65%)]" />
        <span aria-hidden className="absolute -bottom-16 -left-10 h-40 w-40 rounded-full border border-alba-50/15" />
        <span aria-hidden className="absolute inset-0 texture-noise opacity-[0.05]" />
        <GambarObjek
          src={sampulMataKuliah(subject.name)}
          className="absolute -bottom-[12%] right-2 h-[104%] w-auto drop-shadow-[0_18px_22px_rgba(0,0,0,0.4)] transition-transform duration-700 ease-pegas group-hover:-translate-y-1.5 group-hover:-rotate-2 group-hover:scale-[1.06]"
        />
        <span className="absolute left-4 top-4 rounded-full kaca-gelap px-2.5 py-1 text-[11px] font-bold text-alba-50">
          {d.bab} BAB
        </span>
        {tuntas && (
          <span className="absolute bottom-4 left-4 inline-flex items-center gap-1 rounded-full bg-gold-400 px-2.5 py-1 text-[11px] font-bold text-maroon-900">
            <Check size={12} strokeWidth={3} aria-hidden /> Tuntas
          </span>
        )}
      </span>
      <span className="flex flex-1 flex-col p-5">
        <span className="flex items-start justify-between gap-3">
          <span className={`font-display font-semibold leading-snug tracking-tight text-stone-800 ${ringkas ? 'text-lg' : 'text-xl'}`}>{subject.name}</span>
          <span aria-hidden className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-alba-100 text-stone-400 transition-all duration-300 group-hover:bg-maroon-600 group-hover:text-alba-50">
            <ArrowRight size={16} className="transition-transform duration-300 group-hover:translate-x-0.5" />
          </span>
        </span>
        {!ringkas && d.latihanProses > 0 && (
          <span className="mt-1 text-sm text-stone-500">{d.latihanProses} latihan sedang dikerjakan</span>
        )}
        <span className="mt-auto grid grid-cols-2 gap-4 pt-4 text-[12px] text-stone-600">
          <span>
            <span className="mb-1.5 flex justify-between"><span>PPT{ringkas ? '' : ' dibaca'}</span><span className="font-semibold tabular-nums text-stone-700">{d.pptDibaca}/{d.pptTotal}</span></span>
            <BatangProgres nilai={d.pptDibaca} maks={d.pptTotal} label={`PPT dibaca ${subject.name}`} />
          </span>
          <span>
            <span className="mb-1.5 flex justify-between"><span>Latihan</span><span className="font-semibold tabular-nums text-stone-700">{d.latihanSelesai}/{d.latihanTotal}</span></span>
            <BatangProgres nilai={d.latihanSelesai} maks={d.latihanTotal} label={`Latihan selesai ${subject.name}`} />
          </span>
        </span>
      </span>
    </Link>
  );
}
