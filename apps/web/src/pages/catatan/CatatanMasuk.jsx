import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import FormMasukPeserta from '@/pages/event/FormMasukPeserta';
import { tujuanSetelahMasuk } from '@/lib/returnTo';
import CatatanLayout, { masukCatatan } from '@/pages/catatan/CatatanLayout';

export default function CatatanMasuk() {
  const navigate = useNavigate();
  return (
    <CatatanLayout tanpaAkun>
      <FormMasukPeserta
        masuk={masukCatatan}
        onMasuk={() => navigate(tujuanSetelahMasuk('/catatan'), { replace: true })}
        keterangan="Pakai email dan password saat kamu memesan catatan. Akun Web Olimp juga bisa."
        catatanBawah={<>Belum pernah beli? <Link to="/catatan" className="font-semibold text-maroon-600 underline">Pilih catatan dulu</Link>, akunnya dibuat saat memesan.</>}
      />
    </CatatanLayout>
  );
}
