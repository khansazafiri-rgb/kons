import React, { useState } from 'react';
import pb from '@/lib/pocketbaseClient';
import { olimpLog } from '@/lib/olimp';
import { inputCls, kartuCls, pesanGalat, tombolCls, tombolTipis } from '@/pages/olimp/admin/gayaCatatan';

// Buka akses catatan tanpa pesanan, dan daftar siapa saja yang sudah punya.
export default function AksesCatatan({ lomba, notes, peserta, akses, onUbah }) {
  const [beri, setBeri] = useState({ email: '', barang: '' });
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState('');

  const beriAkses = async () => {
    const orang = peserta.find((p) => (p.email || '').toLowerCase() === beri.email.trim().toLowerCase());
    if (!orang) { setError('Email itu belum terdaftar di Web Olimp. Akunnya dibuat otomatis saat pembeli memesan.'); return; }
    if (!beri.barang) { setError('Pilih yang dibeli.'); return; }
    const [jenis, id] = beri.barang.split(':');
    if (akses.some((a) => a.user === orang.id && a[jenis] === id && !a.subject)) { setError('Akses itu sudah diberikan.'); return; }
    setSibuk(true);
    setError('');
    try {
      await pb.collection('olimp_note_access').create({ user: orang.id, [jenis]: id });
      olimpLog('note_access_grant', `Buka akses catatan untuk ${orang.email}`);
      setBeri({ email: '', barang: '' });
      onUbah();
    } catch (e) {
      setError('Gagal memberi akses: ' + pesanGalat(e));
    } finally {
      setSibuk(false);
    }
  };

  const cabut = async (a, label) => {
    if (!window.confirm(`Cabut akses ${label}?`)) return;
    try {
      await pb.collection('olimp_note_access').delete(a.id);
      olimpLog('note_access_revoke', `Cabut akses ${label}`, 'warning');
      onUbah();
    } catch (e) {
      setError('Gagal mencabut: ' + pesanGalat(e));
    }
  };

  return (
    <div className={kartuCls}>
      <h3 className="font-semibold text-stone-800">Buka akses tanpa pesanan</h3>
      <p className="text-xs text-stone-500 mt-1 mb-3">
        Untuk hadiah atau pembelian di luar web. Pesanan yang kamu terima sudah terbuka otomatis dan ikut tercatat di sini. Bank soal tidak ikut terbuka.
      </p>
      <div className="grid sm:grid-cols-[1fr_1fr_auto] gap-3">
        <input className={inputCls} list="daftar-peserta-catatan" placeholder="Email akun pembeli" value={beri.email} onChange={(e) => setBeri({ ...beri, email: e.target.value })} />
        <datalist id="daftar-peserta-catatan">
          {peserta.map((p) => <option key={p.id} value={p.email}>{p.name}</option>)}
        </datalist>
        <select className={inputCls} aria-label="Yang dibeli" value={beri.barang} onChange={(e) => setBeri({ ...beri, barang: e.target.value })}>
          <option value="">Yang dibeli…</option>
          <option value={`lomba:${lomba.id}`}>Semua catatan {lomba.nama}</option>
          {notes.map((n) => <option key={n.id} value={`note:${n.id}`}>{n.title}</option>)}
        </select>
        <button type="button" onClick={beriAkses} disabled={sibuk} className={tombolCls}>Buka akses</button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      <ul className="mt-4 divide-y divide-alba-200">
        {akses.map((a) => {
          const orang = peserta.find((p) => p.id === a.user);
          const barang = a.note ? notes.find((n) => n.id === a.note)?.title : `Semua catatan ${a.subject ? 'satu bidang' : lomba.nama}`;
          const label = `${orang?.email || a.user} - ${barang || ''}`;
          return (
            <li key={a.id} className="py-2 flex items-center justify-between gap-3 text-sm text-stone-700">
              <span className="min-w-0 truncate">{label}</span>
              <button type="button" onClick={() => cabut(a, label)} className={tombolTipis}>Cabut</button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
