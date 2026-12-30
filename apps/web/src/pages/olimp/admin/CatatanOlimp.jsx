import React from 'react';
import useUrlState from '@/lib/useUrlState';
import PesananCatatan from '@/pages/olimp/admin/PesananCatatan';
import LombaCatatan from '@/pages/olimp/admin/LombaCatatan';
import PengaturanCatatan from '@/pages/olimp/admin/PengaturanCatatan';

// CATATAN - pesanan masuk, catatan tiap lomba, dan pengaturan bersama.

const BAGIAN = [['pesanan', 'Pesanan'], ['katalog', 'Lomba & katalog'], ['pengaturan', 'Pengaturan bersama']];

export default function CatatanOlimp() {
  const [bagian, setBagian] = useUrlState('bagian', 'pesanan');
  return (
    <div>
      <h2 className="font-display text-2xl font-semibold text-stone-800">Catatan</h2>
      <div className="mt-3 mb-5 flex flex-wrap gap-x-5 border-b border-alba-200">
        {BAGIAN.map(([k, l]) => (
          <button key={k} type="button" aria-pressed={bagian === k} onClick={() => setBagian(k)} className={`-mb-px border-b-2 py-2.5 text-sm font-semibold ${bagian === k ? 'border-maroon-600 text-maroon-600' : 'border-transparent text-stone-500 hover:text-maroon-600'}`}>
            {l}
          </button>
        ))}
      </div>
      {bagian === 'pesanan' && <PesananCatatan />}
      {bagian === 'katalog' && <LombaCatatan />}
      {bagian === 'pengaturan' && <PengaturanCatatan />}
    </div>
  );
}
