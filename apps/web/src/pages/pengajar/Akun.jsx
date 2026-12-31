// Akun portal: ganti kata sandi & keluar.
import React, { useState } from 'react';
import pbs from '@/lib/staffClient';
import { kirim, pesanGalat } from '@/lib/kepegawaian';
import { Bingkai, Isian, Kartu, KELAS_ISIAN, Pesan, Tombol } from '../kepegawaian/ui';
import { useStaf } from './Portal';

export default function Akun() {
  const { saya, keluar } = useStaf();
  const [sandi, setSandi] = useState('');
  const [sandi2, setSandi2] = useState('');
  const [hasil, setHasil] = useState(null);

  const simpan = async (e) => {
    e.preventDefault();
    if (sandi !== sandi2) return setHasil({ jenis: 'galat', teks: 'Kedua kata sandi tidak sama.' });
    try {
      const r = await kirim('/staf/sandi', { sandi });
      pbs.authStore.save(r.token, r.record);
      setSandi('');
      setSandi2('');
      setHasil({ jenis: 'ok', teks: 'Kata sandi diganti. Perangkat lain harus masuk lagi.' });
    } catch (err) {
      setHasil({ jenis: 'galat', teks: pesanGalat(err) });
    }
    return undefined;
  };
  const peran = [saya.tentor && 'Tentor', saya.hrd ? 'HRD' : saya.input ? 'Input' : saya.lihat && 'Lihat'].filter(Boolean).join(' · ');

  return (
    <Bingkai judul="Akun" lebar="max-w-md">
      <Kartu>
        <p className="text-sm font-bold text-stone-800">{saya.tentor?.nama || saya.email}</p>
        <p className="text-xs text-stone-500">{saya.email}{peran ? ` · ${peran}` : ''}</p>
      </Kartu>
      <Kartu judul="Ganti kata sandi">
        <form onSubmit={simpan} className="space-y-3">
          {hasil && <Pesan jenis={hasil.jenis}>{hasil.teks}</Pesan>}
          <Isian label="Kata sandi baru" ket="Minimal 8 karakter."><input type="password" required minLength={8} maxLength={70} autoComplete="new-password" className={KELAS_ISIAN} value={sandi} onChange={(e) => setSandi(e.target.value)} /></Isian>
          <Isian label="Ulangi kata sandi"><input type="password" required minLength={8} maxLength={70} autoComplete="new-password" className={KELAS_ISIAN} value={sandi2} onChange={(e) => setSandi2(e.target.value)} /></Isian>
          <Tombol type="submit">Simpan</Tombol>
        </form>
      </Kartu>
      <Tombol gaya="garis" onClick={keluar}>Keluar dari portal</Tombol>
    </Bingkai>
  );
}
