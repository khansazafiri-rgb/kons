import { useCallback, useRef, useState } from 'react';

// PRESET GERAK BERSAMA (framer-motion)
//
// Satu keluarga pegas untuk seluruh web supaya semua gerak terasa berasal dari
// "fisika" yang sama, seperti antarmuka Apple. Pengunjung yang menyalakan
// "kurangi gerakan" tetap dilayani <MotionConfig reducedMotion="user"> di App.jsx.

// Cepat dan mantap: pil menu yang berpindah, tombol, ikon.
export const PEGAS = { type: 'spring', stiffness: 520, damping: 38, mass: 0.9 };
// Lebih lembut: pop-up, panel, kartu.
export const PEGAS_LEMBUT = { type: 'spring', stiffness: 340, damping: 30 };

// Pop-up: membesar dari titik asalnya, sedikit memantul.
export const varianPop = {
  awal: { opacity: 0, scale: 0.9, y: 8 },
  tampil: { opacity: 1, scale: 1, y: 0, transition: PEGAS_LEMBUT },
  keluar: { opacity: 0, scale: 0.94, y: 4, transition: { duration: 0.16, ease: [0.4, 0, 1, 1] } },
};

// Deretan kartu yang masuk bergantian.
export const varianInduk = {
  awal: {},
  tampil: { transition: { staggerChildren: 0.045, delayChildren: 0.02 } },
};
export const varianAnak = {
  awal: { opacity: 0, y: 14, scale: 0.98 },
  tampil: { opacity: 1, y: 0, scale: 1, transition: PEGAS_LEMBUT },
};

// ANIMASI MASUK SEKALI PER SESI
//
// Halaman yang dibuka berkali-kali sehari (beranda, daftar mata kuliah) dulu
// sengaja tanpa animasi masuk: konten yang memudar tiap kali dibuka terasa
// lambat. Jalan tengahnya: animasinya diputar HANYA pada kunjungan pertama di
// tab ini. Kunjungan berikutnya langsung tampil penuh.
const sudahDiputar = new Set();
export function useMasukSekali(kunci) {
  const [putar] = useState(() => {
    if (sudahDiputar.has(kunci)) return false;
    sudahDiputar.add(kunci);
    try {
      const k = `pcv_masuk_${kunci}`;
      if (sessionStorage.getItem(k)) return false;
      sessionStorage.setItem(k, '1');
    } catch (_) { /* penyimpanan diblokir: tetap putar sekali */ }
    return true;
  });
  // Props siap tempel ke motion.* induk.
  return putar ? { initial: 'awal', animate: 'tampil' } : { initial: false, animate: 'tampil' };
}

// SOROTAN MENGIKUTI KURSOR
//
// Mengisi --sorot-x / --sorot-y pada elemen ber-kelas .sorot (lihat index.css).
// Hanya aktif untuk mouse; di layar sentuh tidak ada kursor yang diikuti.
// Ditulis langsung ke style (bukan state React) supaya tidak me-render ulang
// tiap gerakan mouse.
export function useSorot() {
  const ref = useRef(null);
  const frame = useRef(0);
  const onPointerMove = useCallback((e) => {
    if (e.pointerType !== 'mouse') return;
    const el = ref.current;
    if (!el) return;
    const { clientX, clientY } = e;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--sorot-x', `${clientX - r.left}px`);
      el.style.setProperty('--sorot-y', `${clientY - r.top}px`);
      el.dataset.sorot = 'on';
    });
  }, []);
  const onPointerLeave = useCallback(() => {
    cancelAnimationFrame(frame.current);
    if (ref.current) ref.current.dataset.sorot = 'off';
  }, []);
  return { ref, onPointerMove, onPointerLeave };
}
