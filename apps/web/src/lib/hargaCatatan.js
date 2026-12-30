// Harga bertingkat catatan, untuk tampilan. Yang berlaku tetap hitungan server
// (pocketbase/pb_hooks/olimp-catatan-lib.js) - ubah keduanya bersamaan.
//
// `harga` = [{min, total}] urut naik. Jumlah di antara dua paket memakai harga
// per catatan dari paket di bawahnya.
export function hitungTotal(harga, jumlah) {
  const tingkat = harga.filter((h) => h.min <= jumlah).pop();
  if (!tingkat) return 0;
  if (tingkat.min === jumlah) return tingkat.total;
  return Math.round((tingkat.total * jumlah) / tingkat.min / 100) * 100;
}
