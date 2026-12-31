// Panggilan API & format untuk modul Kepegawaian (/api/pcv/kpg/...).
import { useCallback, useEffect, useState } from 'react';
import pb from '@/lib/pocketbaseClient';

const AKAR = '/api/pcv/kpg';

export const api = (path, opsi) => pb.send(AKAR + path, opsi);
export const kirim = (path, body = {}) => api(path, { method: 'POST', body });
export const hapus = (path) => api(path, { method: 'DELETE' });
export const pesanGalat = (e) => e?.response?.message || e?.data?.message || e?.message || 'Terjadi kendala. Coba lagi.';

/** Muat data sekali, dengan status & tombol muat ulang. */
export function useData(path) {
  const [data, setData] = useState(null);
  const [galat, setGalat] = useState('');
  const [memuat, setMemuat] = useState(true);
  const muat = useCallback(async () => {
    if (!path) return;
    setMemuat(true);
    try {
      setData(await api(path));
      setGalat('');
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setMemuat(false);
    }
  }, [path]);
  useEffect(() => { muat(); }, [muat]);
  return { data, galat, memuat, muat };
}

/** File bukti dilindungi: diambil dengan token login, lalu dibuka sebagai blob. */
export async function bukaBukti(kode, nama) {
  const jendela = window.open('', '_blank');
  try {
    const r = await fetch(pb.buildURL(`${AKAR}/bukti/${encodeURIComponent(kode)}/${encodeURIComponent(nama)}`), {
      headers: { Authorization: pb.authStore.token },
    });
    if (!r.ok) throw new Error('File tidak bisa dibuka.');
    const url = URL.createObjectURL(await r.blob());
    if (jendela) jendela.location.href = url;
    else window.location.href = url;
  } catch (e) {
    jendela?.close();
    window.alert(pesanGalat(e));
  }
}

export const rupiah = (n) => {
  const v = Math.round(Number(n) || 0);
  return (v < 0 ? '-' : '') + 'Rp' + Math.abs(v).toLocaleString('id-ID');
};
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const tanggal = (kunci) => {
  const [y, m, d] = String(kunci || '').split('-').map(Number);
  return d ? `${d} ${BULAN[m - 1]} ${y}` : '-';
};
export const waktu = (ms) => (ms ? new Date(ms).toLocaleString('id-ID', {
  timeZone: 'Asia/Jakarta', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
}) : '-');

export const idAcak = () => (window.crypto?.randomUUID ? window.crypto.randomUUID()
  : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

export const linkEvaluasi = (isi) => `${window.location.origin}/evaluasi?${new URLSearchParams(isi)}`;
