import React, { useLayoutEffect, useRef } from 'react';

// PIL PENANDA MENU AKTIF YANG MELUNCUR
//
// Tiap halaman di web ini merender Header-nya sendiri, jadi saat pindah
// halaman header lama dibuang dan header baru dipasang. Animasi "shared
// layout" framer-motion tidak bisa menjembatani itu (elemen lamanya sudah
// hilang sebelum sempat diukur). Karena itu posisi pil terakhir disimpan di
// sini per `grup`, dan pil yang baru dipasang meluncur dari posisi lama itu ke
// posisinya sendiri - persis seperti segmented control iOS, walau sebenarnya
// komponennya baru.
//
// Pil diletakkan absolut di dalam tautan aktif (tautan perlu `relative`), dan
// isi tautan perlu `relative` juga supaya berada di atas pil.
const posisiTerakhir = {};

function easePegas() {
  try {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--ease-pegas').trim();
    return v || 'cubic-bezier(0.34, 1.3, 0.64, 1)';
  } catch (_) {
    return 'cubic-bezier(0.34, 1.3, 0.64, 1)';
  }
}

export default function PilAktif({ grup, className = '' }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (!r.width) return; // tersembunyi (mis. menu desktop di layar HP)
    const lama = posisiTerakhir[grup];
    posisiTerakhir[grup] = { left: r.left, top: r.top, width: r.width, height: r.height };
    if (!lama || typeof el.animate !== 'function') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const dx = lama.left - r.left;
    const dy = lama.top - r.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(lama.width - r.width) < 1) return;
    // Lompatan terlalu jauh (mis. pil berpindah baris) lebih rapi tanpa luncur.
    if (Math.abs(dy) > 40) return;
    el.animate(
      [
        { transform: `translate(${dx}px, ${dy}px)`, width: `${lama.width}px`, height: `${lama.height}px` },
        { transform: 'translate(0, 0)', width: `${r.width}px`, height: `${r.height}px` },
      ],
      { duration: 520, easing: easePegas() },
    );
  }, [grup]);

  return <span ref={ref} aria-hidden className={`pointer-events-none absolute left-0 top-0 h-full w-full ${className}`} />;
}
