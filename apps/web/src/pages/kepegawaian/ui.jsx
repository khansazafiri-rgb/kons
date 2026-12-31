// Potongan tampilan halaman portal yang dibuat di React. Kelasnya milik
// apps-script/absensi-gaji/Style.html, jadi sama persis dengan halaman tentor.
import React from 'react';

/** Judul halaman; `sorot` = kata yang ditebalkan merah, seperti "Rekap **Gaji**". */
export function Bingkai({ judul, sorot, keterangan, children }) {
  return (
    <>
      <h1 className="greet">{judul}{sorot && <> <b>{sorot}</b></>}</h1>
      {keterangan && <p className="muted small" style={{ margin: '-14px 2px 18px' }}>{keterangan}</p>}
      {children}
    </>
  );
}

export const Kartu = ({ judul, aksi, className = '', children }) => (
  <section className={`glass ${className}`}>
    {(judul || aksi) && (
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {judul && <h2 style={{ margin: 0 }}>{judul}</h2>}
        {aksi}
      </div>
    )}
    {children}
  </section>
);

const GAYA = { utama: 'btn-primary', garis: 'btn-ghost', bahaya: 'btn-ghost btn-bahaya' };
export const Tombol = ({ gaya = 'utama', kecil, className = '', ...p }) => (
  <button type="button" {...p} className={`btn ${kecil ? 'btn-xs' : 'btn-sm'} ${GAYA[gaya]} ${className}`} />
);

export const Isian = ({ label, ket, children, className = '' }) => (
  <label className={`block ${className}`}>
    <span className="mb-2 block text-sm font-semibold">{label}</span>
    {children}
    {ket && <span className="help block">{ket}</span>}
  </label>
);

/** Pilihan berbentuk chip (satu jawaban). */
export const Chip = ({ label, opsi, nilai, onPilih }) => (
  <div>
    {label && <span className="mb-2 block text-sm font-semibold">{label}</span>}
    <div role="radiogroup" aria-label={label} className="chips">
      {opsi.map((o) => {
        const [v, teks] = Array.isArray(o) ? o : [o, o];
        return (
          <button key={v} type="button" role="radio" aria-checked={nilai === v} onClick={() => onPilih(v)}
            className={`chip ${nilai === v ? 'on' : ''}`} style={{ padding: '7px 13px', fontSize: 13 }}>
            {teks}
          </button>
        );
      })}
    </div>
  </div>
);

export const Lencana = ({ children, jenis = 'wait' }) => <span className={`badge b-${jenis}`}>{children}</span>;

export const Pesan = ({ jenis = 'info', children }) => {
  if (!children) return null;
  if (jenis === 'galat') return <div role="alert" className="tgl-info" style={{ marginBottom: 14 }}>{children}</div>;
  return <div role="status" className={`banner ${jenis === 'ok' ? 'banner-ok' : ''}`}>{children}</div>;
};

export const Status = ({ memuat, galat, data, onUlang }) => (
  <>
    {memuat && !data && <div className="loading" role="status"><span className="spin" /> Memuat…</div>}
    {galat && (
      <Pesan jenis="galat">
        {galat} {onUlang && <button type="button" className="link-btn" onClick={onUlang}>Coba lagi</button>}
      </Pesan>
    )}
  </>
);

export const Angka = ({ label, nilai, ket }) => (
  <div className="glass angka">
    <p className="eyebrow uppercase">{label}</p>
    <p className="mt-1 text-2xl font-semibold">{nilai}</p>
    {ket && <p className="stat-s">{ket}</p>}
  </div>
);
