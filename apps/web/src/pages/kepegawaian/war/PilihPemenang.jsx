// Tampilan PJ: pilih pemenang tiap bab (online & offline terpisah, boleh lebih dari
// satu, boleh yang tidak mendaftar), lalu umumkan.
import React, { useState } from 'react';
import { kirim, pesanGalat } from '@/lib/kepegawaian';
import { Chip, Pesan, Tombol } from '../ui';
import Pilih from '../kelas/Pilih';
import { LencanaStatus, Lipat, MODE } from './bagian';

const bintang = (t) => (t?.rating ? `★${String(t.rating).replace('.', ',')}` : 'belum ada rating');

function Kolom({ bab, mode, teks, kolom, baris, orang, jumlah, sibuk, onUbah }) {
  const [ketik, setKetik] = useState('');
  const calon = baris.filter((x) => x[mode] || x[kolom]);
  const sudah = new Set(calon.filter((x) => x[kolom]).map((x) => x.tentor));
  const opsi = Object.values(orang).filter((t) => t.aktif && !sudah.has(t.kunci))
    .map((t) => ({ id: t.kunci, teks: t.nama, ket: [bintang(t), `dapat ${jumlah[t.kunci] || 0} bab`, t.offline].filter(Boolean).join(' · ') }));
  return (
    <div className="min-w-0">
      <p className="mb-2 text-sm font-bold">{teks} <span className="war-ket">{sudah.size} dipilih</span></p>
      {!calon.length && <p className="muted small mb-2">Belum ada pendaftar.</p>}
      <div className="chips mb-3" role="group" aria-label={`${teks} untuk ${bab.judul}`}>
        {calon.map((x) => {
          const t = orang[x.tentor];
          return (
            <button key={x.tentor} type="button" aria-pressed={x[kolom]} disabled={sibuk} className={`chip war-calon ${x[kolom] ? 'on' : ''}`}
              onClick={() => onUbah(bab.id, x.tentor, mode, !x[kolom])}>
              {x[kolom] ? '✓ ' : ''}{t?.nama || x.tentor}
              <small>{bintang(t)} · dapat {jumlah[x.tentor] || 0} bab{x[mode] ? '' : ' · ditambahkan'}{t && !t.aktif ? ' · nonaktif' : ''}</small>
            </button>
          );
        })}
      </div>
      <Pilih label={`Tambah tentor ${teks.toLowerCase()}`} wajib={false} placeholder="Ketik nama…" nilai={ketik} opsi={opsi} onTeks={setKetik}
        onPilih={async (o) => { setKetik(''); await onUbah(bab.id, o.id, mode, true); }} />
    </div>
  );
}

export default function PilihPemenang({ d, muat }) {
  const { war, pilihan = [], tentor = [] } = d;
  const [saring, setSaring] = useState('semua');
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState('');

  const jalankan = async (fn) => {
    setSibuk(true);
    try {
      await fn();
      setGalat('');
    } catch (e) {
      setGalat(pesanGalat(e));
    }
    await muat();
    setSibuk(false);
  };
  const onUbah = (bab, kunci, mode, menang) => jalankan(() => kirim(`/war/${war.id}/menang`, { bab, tentor: kunci, mode, menang }));
  const status = (nilai) => jalankan(() => kirim(`/war/${war.id}/status`, { status: nilai }));

  const orang = Object.fromEntries(tentor.map((t) => [t.kunci, t]));
  const per = {}, jumlah = {};
  pilihan.forEach((x) => {
    (per[x.bab] = per[x.bab] || []).push(x);
    if (x.menangOnline || x.menangOffline) jumlah[x.tentor] = (jumlah[x.tentor] || 0) + 1;
  });
  const adaDaftar = (id) => (per[id] || []).some((x) => x.online || x.offline);
  const adaMenang = (id) => (per[id] || []).some((x) => x.menangOnline || x.menangOffline);
  const semua = war.matkul.flatMap((m) => m.bab);
  const belum = semua.filter((b) => !adaMenang(b.id)).length;
  const lolos = (b) => (saring === 'kosong' ? !adaDaftar(b.id) : saring === 'belum' ? !adaMenang(b.id) : true);
  const umumkan = () => window.confirm(`Umumkan hasil war ke semua tentor?${belum ? ` ${belum} bab belum ada pemenangnya.` : ''}`) && status('umum');

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <LencanaStatus war={war} />
          {war.status === 'umum' && <p className="help">Perubahan pemenang langsung terlihat oleh tentor.</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {war.status === 'draft' && <Tombol kecil disabled={sibuk} onClick={() => status('buka')}>Buka pendaftaran</Tombol>}
          {war.status === 'buka' && <Tombol kecil gaya="garis" disabled={sibuk} onClick={() => status('tutup')}>Tutup pendaftaran</Tombol>}
          {war.status === 'tutup' && <Tombol kecil gaya="garis" disabled={sibuk} onClick={() => status('buka')}>Buka lagi</Tombol>}
          {(war.status === 'buka' || war.status === 'tutup') && <Tombol kecil disabled={sibuk} onClick={umumkan}>Umumkan</Tombol>}
          {war.status === 'umum' && <Tombol kecil gaya="garis" disabled={sibuk} onClick={() => status('tutup')}>Tarik pengumuman</Tombol>}
        </div>
      </div>
      <Pesan jenis="galat">{galat}</Pesan>
      <div className="mb-4">
        <Chip opsi={[['semua', `Semua bab (${semua.length})`], ['kosong', `Belum ada pendaftar (${semua.filter((b) => !adaDaftar(b.id)).length})`], ['belum', `Belum dipilih (${belum})`]]}
          nilai={saring} onPilih={setSaring} />
      </div>

      {war.matkul.map((m, i) => {
        const bab = m.bab.filter(lolos);
        if (saring !== 'semua' && !bab.length) return null;
        return (
          <Lipat key={m.id} judul={m.nama} awal={i === 0}
            ket={`${m.bab.length} bab · ${m.bab.filter((b) => !adaDaftar(b.id)).length} belum ada pendaftar · ${m.bab.filter((b) => adaMenang(b.id)).length} sudah dipilih`}>
            {!m.bab.length && <p className="muted small">Belum ada bab.</p>}
            {bab.map((b) => {
              const x = per[b.id] || [];
              return (
                <Lipat key={b.id} anak judul={b.judul}
                  ket={!x.length ? 'Belum ada pendaftar' : MODE.map(([mode, teks, k]) => `${teks}: ${x.filter((y) => y[k]).length} dipilih, ${x.filter((y) => y[mode]).length} daftar`).join(' · ')}>
                  <div className="grid gap-5 sm:grid-cols-2">
                    {MODE.map(([mode, teks, kolom]) => <Kolom key={mode} bab={b} mode={mode} teks={teks} kolom={kolom} baris={x} orang={orang} jumlah={jumlah} sibuk={sibuk} onUbah={onUbah} />)}
                  </div>
                </Lipat>
              );
            })}
          </Lipat>
        );
      })}
    </>
  );
}
