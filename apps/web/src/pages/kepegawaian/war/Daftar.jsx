// Tampilan tentor: centang Online / Offline per bab. Nama pendaftar lain tidak
// pernah dikirim server, hanya jumlahnya.
import React, { useState } from 'react';
import { kirim, pesanGalat } from '@/lib/kepegawaian';
import { Kartu, Pesan } from '../ui';
import { LencanaStatus, Lipat, MODE } from './bagian';

export default function Daftar({ d, muat }) {
  const { war, saya = {}, pendaftar = {} } = d;
  const [sibuk, setSibuk] = useState('');
  const [galat, setGalat] = useState('');
  const buka = war.status === 'buka';

  const ubah = async (bab, mode) => {
    const x = saya[bab] || {};
    setSibuk(bab);
    try {
      await kirim(`/war/${war.id}/daftar`, { bab, online: !!x.online, offline: !!x.offline, [mode]: !x[mode] });
      setGalat('');
    } catch (e) {
      setGalat(pesanGalat(e));
    }
    await muat();
    setSibuk('');
  };

  const menang = war.matkul.flatMap((m) => m.bab.map((b) => ({ m, b, mode: MODE.filter(([, , k]) => saya[b.id]?.[k]).map(([, teks]) => teks) })))
    .filter((x) => x.mode.length);

  return (
    <>
      <div className="mb-4">
        <LencanaStatus war={war} />
        {buka && <p className="help">Pilih Online, Offline, atau keduanya di tiap bab yang mau kamu ajar. Langsung tersimpan.</p>}
        {war.status === 'tutup' && <p className="help">Hasilnya muncul di sini setelah diumumkan.</p>}
      </div>
      <Pesan jenis="galat">{galat}</Pesan>

      {war.status === 'umum' && (
        <Kartu judul={menang.length ? `Kamu dapat ${menang.length} bab` : 'Hasil war'}>
          {!menang.length && <p className="muted small">Belum ada bab untukmu di periode ini.</p>}
          <ul className="space-y-2 text-sm">
            {menang.map(({ m, b, mode }) => (
              <li key={b.id} className="flex items-start justify-between gap-3 border-t border-[var(--line)] pt-2">
                <span className="min-w-0"><b>{b.judul}</b><br /><span className="muted">{m.nama}</span></span>
                <span className="shrink-0 font-semibold">{mode.join(' & ')}</span>
              </li>
            ))}
          </ul>
        </Kartu>
      )}

      {war.status !== 'draft' && war.matkul.map((m, i) => {
        const ikut = m.bab.filter((b) => saya[b.id]?.online || saya[b.id]?.offline).length;
        return (
          <Lipat key={m.id} judul={m.nama} awal={i === 0} ket={`${m.bab.length} bab${ikut ? ` · kamu daftar ${ikut}` : ''}`}>
            <ul>
              {m.bab.map((b) => (
                <li key={b.id} className="war-baris">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{b.judul}</span>
                    <span className="war-ket">{pendaftar[b.id] ? `${pendaftar[b.id]} pendaftar` : 'Belum ada pendaftar'}</span>
                  </span>
                  <span className="chips shrink-0" role="group" aria-label={`Daftar ${b.judul}`}>
                    {MODE.map(([mode, teks]) => (
                      <button key={mode} type="button" aria-pressed={!!saya[b.id]?.[mode]} disabled={!buka || sibuk === b.id}
                        className={`chip war-chip ${saya[b.id]?.[mode] ? 'on' : ''}`} onClick={() => ubah(b.id, mode)}>{teks}</button>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </Lipat>
        );
      })}
    </>
  );
}
