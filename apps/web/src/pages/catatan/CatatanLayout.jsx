import React from 'react';
import { Link } from 'react-router-dom';
import { LogIn } from 'lucide-react';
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

// Ajakan masuk yang kelihatan: dipakai di etalase dan di checkout.
export function AjakanMasuk({ judul, ke, children }) {
  return (
    <div className="mb-6 rounded-xl border-2 border-maroon-300 bg-maroon-50 px-4 py-3.5 flex flex-wrap items-center gap-x-4 gap-y-3">
      <p className="min-w-0 flex-1 basis-56 text-sm text-stone-700">
        <b className="block text-base text-stone-800">{judul}</b>
        {children}
      </p>
      <Link to={ke} className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-maroon-600 text-alba-50 text-sm font-semibold px-6 py-3 hover:bg-maroon-700 transition-colors">
        <LogIn size={16} /> Masuk akun catatan
      </Link>
    </div>
  );
}

export default function CatatanLayout({ children, lebar = 'max-w-6xl', tanpaAkun = false }) {
  const { kind, user } = useOlimpAuth();
  return (
    <LandingLayout>
      <div className={`${lebar} mx-auto w-full px-6 py-10`}>
        {!tanpaAkun && kind === 'peserta' && (
          <p className="mb-6 text-sm text-stone-600">
            Akun: <b className="break-all">{user.email}</b> <button type="button" onClick={() => pbo.authStore.clear()} className="ml-2 font-semibold text-maroon-600 underline">Keluar</button>
          </p>
        )}
        {!tanpaAkun && !kind && (
          <AjakanMasuk judul="Sudah pernah beli?" ke={tautanMasuk('/catatan/masuk')}>Masuk dengan email dan password saat memesan untuk mengunduh catatanmu.</AjakanMasuk>
        )}
        {children}
      </div>
    </LandingLayout>
  );
}
