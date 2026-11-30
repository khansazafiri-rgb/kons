import React from 'react';
import { motion } from 'framer-motion';

// CINCIN PROGRES (gaya cincin aktivitas Apple Watch)
//
// Beberapa cincin konsentris; tiap cincin terisi sesuai persentasenya dengan
// gerak pegas saat pertama tampil. Selalu disertai teks (lewat `label` dan
// daftar keterangan di pemanggil) - cincin tidak pernah jadi satu-satunya
// pembawa informasi.
//
// cincin: [{ nilai: 0..1, warna: '#hex', jejak: 'rgba(...)' }] dari luar ke dalam.
export default function CincinProgres({ cincin, ukuran = 132, tebal = 13, jarak = 3, label, children, className = '' }) {
  const pusat = ukuran / 2;
  return (
    <div className={`relative shrink-0 ${className}`} style={{ width: ukuran, height: ukuran }}>
      <svg width={ukuran} height={ukuran} viewBox={`0 0 ${ukuran} ${ukuran}`} role="img" aria-label={label} className="-rotate-90">
        {cincin.map((c, i) => {
          const r = pusat - tebal / 2 - i * (tebal + jarak);
          if (r <= 0) return null;
          const nilai = Math.max(0, Math.min(1, Number(c.nilai) || 0));
          return (
            <g key={i}>
              <circle cx={pusat} cy={pusat} r={r} fill="none" stroke={c.jejak} strokeWidth={tebal} />
              {nilai > 0 && (
                <motion.circle
                  cx={pusat}
                  cy={pusat}
                  r={r}
                  fill="none"
                  stroke={c.warna}
                  strokeWidth={tebal}
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: nilai }}
                  transition={{ type: 'spring', stiffness: 60, damping: 16, delay: 0.15 + i * 0.12 }}
                />
              )}
            </g>
          );
        })}
      </svg>
      {children && <div className="absolute inset-0 grid place-items-center">{children}</div>}
    </div>
  );
}
