// Potongan bersama halaman war tentor.
import React, { useId, useState } from 'react';
import { waktu } from '@/lib/kepegawaian';
import { Lencana } from '../ui';

export const STATUS = {
  draft: { teks: 'Draft', jenis: 'wait' }, buka: { teks: 'Pendaftaran dibuka', jenis: 'ok' },
  tutup: { teks: 'Pendaftaran ditutup', jenis: 'rev' }, umum: { teks: 'Sudah diumumkan', jenis: 'ok' },
};
export const MODE = [['online', 'Online', 'menangOnline'], ['offline', 'Offline', 'menangOffline']];

export const LencanaStatus = ({ war }) => (
  <p className="small">
    <Lencana jenis={STATUS[war.status].jenis}>{STATUS[war.status].teks}</Lencana>
    {war.status === 'buka' && war.batas > 0 && <span className="muted"> sampai {waktu(war.batas)} WIB</span>}
  </p>
);

/** Kartu yang bisa dilipat. `anak` = lipatan di dalam kartu (bab). */
export function Lipat({ judul, ket, anak, awal = false, children }) {
  const [buka, setBuka] = useState(awal);
  const id = useId();
  return (
    <section className={anak ? 'war-bab' : 'glass war-kartu'}>
      <h3 className="war-judul">
        <button type="button" aria-expanded={buka} aria-controls={id} onClick={() => setBuka(!buka)}>
          <span aria-hidden="true" className="war-panah">▸</span>
          <span className="min-w-0 flex-1">
            <span className="block">{judul}</span>
            {ket && <span className="war-ket">{ket}</span>}
          </span>
        </button>
      </h3>
      {buka && <div id={id} className="war-isi">{children}</div>}
    </section>
  );
}
