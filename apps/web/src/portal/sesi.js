// Sesi portal: satu-satunya tempat masuk & keluar. Halaman di dalam bingkai
// membaca token yang sama dari localStorage (plugins/web-tentor/jembatan.js).
import pbs from '@/lib/staffClient';

// Token kedaluwarsa atau dicabut di tengah jalan: buang, kerangka mengarahkan ke halaman masuk.
pbs.afterSend = (jawaban, isi) => {
  if (jawaban.status === 401) pbs.authStore.clear();
  return isi;
};

/** Tujuan setelah masuk (?ke=), hanya alamat di dalam portal. */
export function tujuanAman(ke) {
  return /^\/pengajar(\/(?!masuk)[^\\]*|\?[^\\]*)?$/.test(ke || '') ? ke : '/pengajar';
}

export default pbs;
