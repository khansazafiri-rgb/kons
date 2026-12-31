import React, { useCallback, useEffect, useState } from 'react';
import pb from '@/lib/pocketbaseClient';

// Ganti semester: masa aktif akun siswa dihabiskan (tidak dihapus), lalu mereka
// daftar ulang lewat halaman pendaftaran dengan Login ID yang sama.

const isian = 'rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm';
const kartu = 'rounded-xl border border-stone-200 bg-white p-4';
const utama = 'rounded-lg bg-maroon-600 text-alba-50 text-sm font-semibold px-4 py-2 disabled:opacity-50';
const tipis = 'rounded-lg border border-maroon-200 text-maroon-600 text-sm font-semibold px-3 py-1.5 disabled:opacity-50';
const pesanGalat = (e) => e?.response?.message || e?.message || 'Gagal.';
const tanggal = (iso) => String(iso || '').slice(0, 10);

export default function LesSemester({ bukaDaftar }) {
  const [batas, setBatas] = useState('');
  const [data, setData] = useState(null);
  const [pilih, setPilih] = useState([]);
  const [sibuk, setSibuk] = useState(false);
  const [msg, setMsg] = useState('');

  const muat = useCallback(async () => {
    try {
      const d = await pb.send(`/api/les/semester?batas=${batas}`, { method: 'GET', requestKey: null });
      setData(d);
      setPilih((d.habis || []).map((s) => s.id));
    } catch (e) { setMsg(pesanGalat(e)); }
  }, [batas]);
  useEffect(() => { muat(); }, [muat]);

  const jalankan = async (url, body, sukses) => {
    setSibuk(true); setMsg('');
    try {
      const r = await pb.send(url, { method: 'POST', body });
      await muat();
      setMsg(sukses(r));
    } catch (e) { setMsg(pesanGalat(e)); }
    setSibuk(false);
  };

  const akhiri = () => {
    if (!window.confirm(`Habiskan masa aktif ${pilih.length} akun siswa? Mereka langsung tidak bisa login sampai daftar ulang. Bisa dibatalkan dari daftar di bawah.`)) return;
    jalankan('/api/les/semester/akhiri', { ids: pilih, batas }, (r) => `${r.habis} akun dihabiskan masa aktifnya.`);
  };

  const habis = data?.habis || [];
  // Dikelompokkan per gelombang "akhiri semester".
  const arsip = Object.values((data?.diarsipkan || []).reduce((o, s) => {
    (o[s.batch] = o[s.batch] || { batch: s.batch, at: s.sejak, siswa: [] }).siswa.push(s);
    return o;
  }, {})).sort((a, b) => String(b.at).localeCompare(String(a.at)));

  return (
    <div className="space-y-4">
      <div className={`${kartu} space-y-3`}>
        <h3 className="font-semibold">Akhiri semester</h3>
        <ul className="text-sm text-stone-600 list-disc pl-5 space-y-1">
          <li>Akun tidak dihapus. Riwayat belajar tetap ada.</li>
          <li>Siswa yang dipilih tidak bisa login sampai mendaftar ulang dan pembayarannya kamu terima.</li>
          <li>Kunci gratis dan paket soal yang dibuka ikut hangus. Kunci yang <b>dibeli</b> dan belum terpakai tetap terbawa.</li>
          <li>Yang sudah mendaftar sejak tanggal di bawah dibiarkan aktif.</li>
        </ul>
        {!bukaDaftar && <p className="text-sm text-red-700">Pendaftaran les masih ditutup, jadi siswa belum bisa daftar ulang. Buka dulu di Isi Formulir.</p>}
        <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          Semester baru mulai tanggal
          <input type="date" className={isian} value={batas} max={new Date().toLocaleDateString('en-CA')} onChange={(e) => setBatas(e.target.value)} />
        </label>

        {batas && data && (
          <>
            <p className="text-sm">{habis.length} akun siswa dari semester lalu{data.lanjut ? ` · ${data.lanjut} sudah daftar semester baru (tidak disentuh)` : ''}.</p>
            {habis.length > 0 && (
              <>
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" checked={pilih.length === habis.length} onChange={(e) => setPilih(e.target.checked ? habis.map((s) => s.id) : [])} />
                  Pilih semua
                </label>
                <ul className="max-h-72 overflow-y-auto rounded-lg border border-stone-200 p-2 space-y-1">
                  {habis.map((s) => (
                    <li key={s.id}>
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={pilih.includes(s.id)} onChange={(e) => setPilih(e.target.checked ? [...pilih, s.id] : pilih.filter((x) => x !== s.id))} />
                        <span>{s.nama} <span className="text-stone-500">· {s.loginId} · {s.tipe || '-'} · {s.mapel} mata kuliah</span></span>
                      </label>
                    </li>
                  ))}
                </ul>
                <button type="button" className={utama} disabled={sibuk || !pilih.length} onClick={akhiri}>Akhiri masa aktif {pilih.length} akun</button>
              </>
            )}
          </>
        )}
      </div>

      {arsip.length > 0 && (
        <div className={`${kartu} space-y-2`}>
          <h3 className="font-semibold">Sudah diakhiri</h3>
          {arsip.map((b) => (
            <details key={b.batch} className="rounded-lg border border-stone-200 p-3">
              <summary className="cursor-pointer text-sm font-semibold">{tanggal(b.at)} · {b.siswa.length} akun</summary>
              <button type="button" className={`${tipis} mt-2`} disabled={sibuk} onClick={() => window.confirm(`Pulihkan ${b.siswa.length} akun ini?`) && jalankan('/api/les/semester/pulihkan', { batch: b.batch }, (r) => `${r.jumlah} akun dipulihkan.`)}>Pulihkan semua</button>
              <ul className="mt-2 space-y-1">
                {b.siswa.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span>{s.nama} <span className="text-stone-500">· {s.loginId}</span></span>
                    <button type="button" className={tipis} disabled={sibuk} onClick={() => jalankan('/api/les/semester/pulihkan', { userId: s.id }, () => `${s.nama} dipulihkan.`)}>Pulihkan</button>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      )}
      {msg && <p role="status" className="text-sm rounded-lg bg-alba-100 border border-alba-200 px-3 py-2">{msg}</p>}
    </div>
  );
}
