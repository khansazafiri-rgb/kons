// Akun portal: ganti kata sandi & keluar.
import React, { useState } from 'react';
import pbs from '@/lib/staffClient';
import { kirim, pesanGalat } from '@/lib/kepegawaian';
import { Bingkai, Isian, Kartu, Pesan, Tombol } from '../kepegawaian/ui';
import { useStaf } from '@/portal/Kerangka';
import { NAMA_PERAN } from '@/portal/menu';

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
  const peran = [NAMA_PERAN[saya.peran], saya.tentor && 'Tentor'].filter(Boolean).join(' · ');

  return (
    <Bingkai judul="Akun" sorot="saya">
      <Kartu>
        <p className="text-sm font-bold ">{saya.tentor?.nama || saya.email}</p>
        <p className="text-xs muted">{saya.email}{peran ? ` · ${peran}` : ''}</p>
      </Kartu>
      <Kartu judul={pbs.authStore.record?.sandiDibuat ? 'Ganti kata sandi' : 'Buat kata sandi'}>
        <form onSubmit={simpan} className="space-y-3">
          {hasil && <Pesan jenis={hasil.jenis}>{hasil.teks}</Pesan>}
          <Isian label="Kata sandi baru" ket="Minimal 8 karakter."><input type="password" required minLength={8} maxLength={70} autoComplete="new-password" value={sandi} onChange={(e) => setSandi(e.target.value)} /></Isian>
          <Isian label="Ulangi kata sandi"><input type="password" required minLength={8} maxLength={70} autoComplete="new-password" value={sandi2} onChange={(e) => setSandi2(e.target.value)} /></Isian>
          <Tombol type="submit">Simpan</Tombol>
        </form>
      </Kartu>
      <Tombol gaya="garis" className="w-full" onClick={keluar}>Keluar dari portal</Tombol>
    </Bingkai>
  );
}
