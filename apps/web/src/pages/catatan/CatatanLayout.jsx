import React from 'react';
import { Link } from 'react-router-dom';
import LandingLayout from '@/pages/landing/LandingLayout';
import pbo from '@/lib/olimpClient';
import { useOlimpAuth } from '@/context/OlimpAuthContext';
import { tautanMasuk } from '@/lib/returnTo';

// Kerangka halaman catatan: halaman publik PCV, sama seperti Event & Lomba.
// Akunnya memang akun `olimp_users`, tapi pembeli tidak pernah dibawa masuk ke
// Web Olimp - masuk, status pesanan, dan unduhan semuanya di /catatan.

// Dipakai form masuk di sini, bukan login Web Olimp: yang itu menolak akun yang
// langganan soalnya tidak aktif.
export async function masukCatatan(email, password) {
  try {
    await pbo.collection('olimp_users').authWithPassword(email.trim(), password);
  } catch (e) {
    throw new Error(e?.status ? 'Email atau passwordnya tidak cocok.' : 'Tidak bisa terhubung. Periksa internetmu, lalu coba lagi.');
  }
  const akun = pbo.authStore.record;
  if (akun?.disabled || akun?.deletedAt) {
    pbo.authStore.clear();
    throw new Error('Akun ini dinonaktifkan. Hubungi admin PCV.');
  }
}

export default function CatatanLayout({ children, lebar = 'max-w-6xl', tanpaAkun = false }) {
  const { kind, user } = useOlimpAuth();
  return (
    <LandingLayout>
      <div className={`${lebar} mx-auto w-full px-6 py-10`}>
        {!tanpaAkun && kind !== 'admin' && (
          <p className="mb-6 text-sm text-stone-600">
            {kind === 'peserta' ? (
              <>Akun: <b className="break-all">{user.email}</b> <button type="button" onClick={() => pbo.authStore.clear()} className="ml-2 font-semibold text-maroon-600 underline">Keluar</button></>
            ) : (
              <>Sudah pernah beli? <Link to={tautanMasuk('/catatan/masuk')} className="font-semibold text-maroon-600 underline">Masuk di sini</Link> untuk mengunduh.</>
            )}
          </p>
        )}
        {children}
      </div>
    </LandingLayout>
  );
}
