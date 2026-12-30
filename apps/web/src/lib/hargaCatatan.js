// Harga paket catatan, untuk tampilan. Yang berlaku tetap hitungan server
// (pocketbase/pb_hooks/olimp-catatan-lib.js) - ubah keduanya bersamaan.
//
// `harga` = [{min, total}]: paket berisi `min` catatan seharga `total`. Dicari
// gabungan paket termurah yang isinya PAS `jumlah` (8 = 5 + 3), jadi pembeli
// tidak perlu memecah pesanannya sendiri. Kalau sama murah, dipilih yang
// paketnya paling sedikit. Mengembalikan {total, paket: [5, 3]}, atau null
// kalau tidak ada gabungan yang pas.
export function hitungHarga(harga, jumlah) {
  const termurah = [{ total: 0, paket: [] }];
  for (let n = 1; n <= jumlah; n += 1) {
    termurah[n] = null;
    harga.forEach((h) => {
      const sisa = h.min <= n ? termurah[n - h.min] : null;
      if (!sisa) return;
      const total = sisa.total + h.total;
      const kini = termurah[n];
      if (!kini || total < kini.total || (total === kini.total && sisa.paket.length + 1 < kini.paket.length)) {
        termurah[n] = { total, paket: sisa.paket.concat(h.min).sort((a, b) => b - a) };
      }
    });
  }
  return jumlah > 0 ? termurah[jumlah] : null;
}

// "Tambah 1 lagi..." saat paket berikutnya masih terjangkau pilihannya.
export function saranTambah(harga, jumlah, tersedia) {
  const kini = harga && hitungHarga(harga, jumlah);
  const berikut = harga?.find((h) => h.min > jumlah);
  if (!kini || !berikut || berikut.min > tersedia) return '';
  const selisih = berikut.total - kini.total;
  const tambah = berikut.min - jumlah;
  const rp = (n) => `Rp${n.toLocaleString('id-ID')}`;
  if (selisih <= 0) return `Tambah ${tambah} lagi tanpa bayar lebih: ${berikut.min} catatan ${rp(berikut.total)}`;
  return `Tambah ${tambah} lagi cukup ${rp(selisih)}: ${berikut.min} catatan ${rp(berikut.total)}`;
}
