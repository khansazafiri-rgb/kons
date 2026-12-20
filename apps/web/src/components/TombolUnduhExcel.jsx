import React, { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { unduhLembar } from '@/lib/biodata';

// Tombol unduh Excel untuk dashboard admin.
//
// `ambil`: fungsi async yang mengembalikan daftar lembar (lihat lib/xlsx.js).
// Pengambilan datanya dipicu SAAT DIKLIK, bukan saat halaman dibuka: daftar
// siswa bisa ribuan baris dan tidak semua admin akan mengunduhnya.
//
// Hasilnya diumumkan lewat role="status" supaya pembaca layar tahu unduhannya
// sudah jalan, dan galatnya tampil di tempat yang sama, bukan hilang di konsol.
export default function TombolUnduhExcel({ ambil, awalan, label = 'Unduh Excel', ringkasan, className = '' }) {
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState('');
  const [galat, setGalat] = useState('');

  const klik = async () => {
    setSibuk(true);
    setPesan('');
    setGalat('');
    try {
      const lembar = await ambil();
      const nama = unduhLembar(lembar, awalan);
      const jumlah = lembar.map((l) => `${l.baris.length} ${l.nama}`).join(', ');
      setPesan(`${nama} diunduh (${jumlah}).`);
    } catch (err) {
      setGalat('Gagal membuat berkas Excel: ' + (err?.message || 'terjadi kesalahan.'));
    } finally {
      setSibuk(false);
    }
  };

  return (
    <div className={`flex flex-col items-start gap-1 ${className}`}>
      <button
        type="button"
        onClick={klik}
        disabled={sibuk}
        className="kartu-hidup inline-flex min-h-[40px] items-center gap-2 rounded-full border border-maroon-200 bg-maroon-50 px-4 text-sm font-bold text-maroon-700 hover:bg-maroon-100 disabled:opacity-60"
      >
        {sibuk ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <Download size={15} aria-hidden />}
        {sibuk ? 'Menyiapkan…' : label}
      </button>
      {ringkasan && !pesan && !galat && <span className="text-[11px] text-stone-500">{ringkasan}</span>}
      <span role="status" className="text-[11px] font-semibold text-emerald-700">{pesan}</span>
      {galat && <span role="alert" className="text-[11px] font-semibold text-red-600">{galat}</span>}
    </div>
  );
}
