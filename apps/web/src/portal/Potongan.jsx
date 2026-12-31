// Potongan kepala & keadaan (memuat, galat, tanpa akses) yang sama di semua halaman.
import React from 'react';
import { gantiTema } from './tampilan';

export const PANAH = (
  <span className="circle-arrow" aria-hidden>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
  </span>
);

export function Logo({ tampilan }) {
  if (tampilan.logo) return <img src={tampilan.logo} alt="" />;
  return (
    <svg viewBox="396 492 1208 1162" aria-hidden="true">
      <g fill="#fff">
        <path d="M596 512 L927 843 Q950 871 927 899 L596 1230 L416 1050 L568 899 Q590 871 568 843 L416 691 Z" />
        <path d="M1404 512 L1584 691 L1432 843 Q1410 871 1432 899 L1584 1050 L1404 1230 L1073 899 Q1050 871 1073 843 Z" />
        <path d="M820 1096 L1000 1276 L1180 1096 L1331 1247 Q1354 1275 1331 1303 L1000 1634 L669 1303 Q646 1275 669 1247 Z" />
      </g>
    </svg>
  );
}

export function TombolTema() {
  return (
    <button type="button" className="icon-btn theme-btn" onClick={gantiTema} title="Ganti tema terang / gelap" aria-label="Ganti tema terang / gelap">
      <svg className="ic-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" /></svg>
      <svg className="ic-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>
    </button>
  );
}

export const Memuat = () => <div className="loading" role="status" style={{ paddingTop: '18vh' }}><span className="spin" /> Memuat…</div>;

/** Kartu pesan di tengah: galat, tanpa akses, portal belum dibuka. */
export function Pemberitahuan({ label, judul, children, aksi }) {
  return (
    <div className="portal-tengah">
      <div className="glass" role="alert">
        <div className="card-head"><span>{label}</span></div>
        <div className="headline" style={{ fontSize: 28 }}>{judul}</div>
        <p className="muted small">{children}</p>
        <div className="mt-4 grid gap-2">{aksi}</div>
      </div>
    </div>
  );
}

export const Galat = ({ pesan, onUlang }) => (
  <Pemberitahuan label="Ada kendala" judul="Belum bisa dimuat." aksi={<button type="button" className="btn btn-primary" onClick={onUlang}>Coba lagi</button>}>
    {pesan}
  </Pemberitahuan>
);
