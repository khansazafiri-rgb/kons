import { useEffect, useState } from 'react';
import useUrlState from '@/lib/useUrlState';

// Catatan yang dicentang. Disimpan di memori supaya ketukan cepat tidak hilang,
// dan disalin ke ?pilih= supaya terbawa antara etalase, checkout, dan login.
export default function usePilihanCatatan() {
  const [diAlamat, setAlamat] = useUrlState('pilih', '');
  const [ids, setIds] = useState(() => diAlamat.split(',').filter(Boolean));
  const teks = ids.join(',');

  useEffect(() => {
    if (teks !== diAlamat) setAlamat(teks);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- satu arah: memori ke alamat
  }, [teks]);

  const toggle = (id) => setIds((lama) => (lama.includes(id) ? lama.filter((x) => x !== id) : [...lama, id]));
  return [ids, toggle];
}
