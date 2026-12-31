// Satu baris sesi beserta tombol reminder / ubah.
import React, { useState } from 'react';
import { kirim, pesanGalat } from '@/lib/kepegawaian';
import { Lencana, Pesan, Tombol } from '../ui';
import { jamWib, kunciIngat, noWa, pesanGrup, pesanTentor, salin, tautanWa } from './bantu';

export function Reminder({ s, d, muat }) {
  const k = d.kelas.find((x) => x.id === s.kelas) || d.reguler.find((x) => x.id === s.kelas);
  const t = d.tentor.find((x) => x.kunci === s.tentor);
  const [info, setInfo] = useState('');
  const tandai = async (jenis, batal) => {
    try { await kirim('/kelas/ingat', { kunci: kunciIngat(jenis, s), batal }); await muat(); } catch (e) { setInfo(pesanGalat(e)); }
  };
  const keGrup = async () => {
    // tab dibuka dulu supaya tidak diblokir; link grup WA tidak bisa membawa teks
    window.open(k.grupWa, '_blank', 'noopener');
    setInfo(await salin(pesanGrup(s, d)) ? 'Pesan grup tersalin. Tempel di grup lalu kirim.' : 'Pesan tidak bisa disalin otomatis. Pakai "Salin pesan grup".');
    tandai('grup');
  };
  const sudah = (jenis) => d.ingat[kunciIngat(jenis, s)];
  const tanda = (jenis, teks) => sudah(jenis) && (
    <span className="small muted">✓ {teks} {jamWib(sudah(jenis).waktu)} <button type="button" className="link-btn tautan" onClick={() => tandai(jenis, true)}>Batalkan</button></span>
  );
  return (
    <>
      <div className="mini-actions items-center">
        {!sudah('tentor') && (noWa(t?.wa)
          ? <a className="btn btn-xs btn-primary" href={tautanWa(t.wa, pesanTentor(s, k, d))} target="_blank" rel="noopener noreferrer" onClick={() => tandai('tentor')}>Ingatkan tentor</a>
          : <span className="small muted">{s.tentorNama ? `Nomor WA ${s.tentorNama} belum ada di Staff Database.` : 'Tentor belum ditentukan.'}</span>)}
        {tanda('tentor', 'Tentor diingatkan')}
        {!sudah('grup') && (k?.grupWa
          ? <Tombol gaya="garis" kecil onClick={keGrup}>Ingatkan grup</Tombol>
          : <Tombol gaya="garis" kecil onClick={async () => setInfo(await salin(pesanGrup(s, d)) ? 'Pesan grup tersalin. Link grupnya bisa diisi di tab Kelompok.' : 'Browser menolak menyalin.')}>Salin pesan grup</Tombol>)}
        {tanda('grup', 'Grup diingatkan')}
      </div>
      {info && <p className="help" role="status">{info}</p>}
    </>
  );
}

export function BarisSesi({ s, d, muat, onUbah, reminder }) {
  const [galat, setGalat] = useState('');
  const [yakin, setYakin] = useState(false);
  const aksi = async (nama) => {
    try {
      const r = await kirim(`/kelas/sesi/${s.kode}/${nama}`);
      setGalat(r.google.ok ? '' : r.google.pesan);
      setYakin(false);
      await muat();
    } catch (e) { setGalat(pesanGalat(e)); }
  };
  const k = d.kelas.find((x) => x.id === s.kelas);
  const lewat = s.selesai <= d.now;
  const tempat = s.loc === 'online' ? 'Online' : [s.ruangan, s.alamat || d.lokasi[s.loc]?.nama].filter(Boolean).join(', ') || 'Tempat belum ditulis';
  return (
    <div className="item">
      <div className="date"><b style={{ fontSize: 14 }}>{jamWib(s.mulai)}</b><span>{jamWib(s.selesai)}</span></div>
      <div className="body">
        <div className="t">{s.kelasNama}{s.paket ? `, ${s.paket}` : ''}</div>
        <div className="s">{s.materi}</div>
        <div className="s">{s.tentorNama || 'Tentor belum ditentukan'} · {tempat}{s.km ? ` · ${String(s.km).replace('.', ',')} km` : ''}</div>
        {s.catatan && <div className="s">Catatan sheet: {s.catatan}</div>}
        {reminder && !lewat && <Reminder s={s} d={d} muat={muat} />}
        {s.galat && !lewat && <p className="hrd-note">Belum masuk Google Calendar. {s.galat} <button type="button" className="link-btn" onClick={() => aksi('kirim')}>Kirim ulang</button></p>}
        {onUbah && (
          <div className="mini-actions items-center">
            {s.asal === 'portal' && !yakin && <><Tombol gaya="garis" kecil onClick={() => onUbah(s)}>Ubah</Tombol><Tombol gaya="bahaya" kecil onClick={() => setYakin(true)}>Hapus</Tombol></>}
            {yakin && <><span className="small">Hapus sesi ini dan acaranya di Google Calendar?</span><Tombol gaya="bahaya" kecil onClick={() => aksi('batal')}>Ya, hapus</Tombol><Tombol gaya="garis" kecil onClick={() => setYakin(false)}>Tidak</Tombol></>}
            {k?.url && s.asal === 'sheet' && <a className="link-btn tautan" href={k.url} target="_blank" rel="noopener noreferrer">Ubah di sheet</a>}
          </div>
        )}
        {galat && <Pesan jenis="galat">{galat}</Pesan>}
      </div>
      {lewat && s.tentor && s.mulai > d.now - 45 * 86400000 && <div className="r"><Lencana jenis={s.absen ? 'ok' : 'no'}>{s.absen ? 'Sudah absen' : 'Belum absen'}</Lencana></div>}
    </div>
  );
}
