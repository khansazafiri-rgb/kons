import React, { useState } from 'react';

// Gambar objek 3D (lihat lib/gambar.js). Hampir selalu dekoratif - teks di
// sebelahnya sudah menyebut isinya - jadi alt kosong dan disembunyikan dari
// pembaca layar. Kalau berkasnya gagal dimuat, elemen dihilangkan, bukan
// menampilkan ikon gambar rusak.
//
// `utama`: gambar di layar pertama - dimuat segera, bukan lazy.
export default function GambarObjek({ src, className = '', utama = false, alt = '', ukuran = 560, style }) {
  const [rusak, setRusak] = useState(false);
  if (!src || rusak) return null;
  return (
    <img
      src={src}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      width={ukuran}
      height={ukuran}
      loading={utama ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      onError={() => setRusak(true)}
      style={style}
      className={`select-none object-contain ${className}`}
    />
  );
}
