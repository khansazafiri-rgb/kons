// Tambah / ubah satu sesi. Submit menyimpan sesi, membuat acara Google Calendar,
// dan mengundang email tentor (semuanya di server).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { idAcak, kirim, pesanGalat } from '@/lib/kepegawaian';
import { Chip, Isian, Lencana, Pesan, Tombol } from '../ui';
import Pilih from './Pilih';
import { OPSI_TEMPAT, akhirPekan, awalHari, hariPanjang, hariPendek, jamIsian, km, kunciHari, noWa, pesanTentor, rute, salin, tautanWa, teksKm, titik } from './bantu';

// nama mata kuliah di sheet lama -> nama di bank materi web
const MAPEL = [/anat(?!.*patolog)/i, /bio(logi)? ?ked|genetika/i, /histo/i, /faal|fisiol/i, /biokim/i, /mikro/i, /parasit|helmin|protozo|entomo/i, /farmako/i,
  /pat[oa]logi anatomi|\bpa\b/i, /pat[oa]logi klinik|\bpk\b/i, /k?e?trampilan medik|keterampilan medik|tramed/i];

function opsiMateri(d, k, paket) {
  const p = k?.paket.find((x) => x.nama === paket);
  if (!p) return [];
  const hasil = [], ada = {};
  const masuk = (teks, grup, ket) => {
    const n = teks.toLowerCase();
    if (!teks || ada[n]) return;
    ada[n] = 1;
    hasil.push({ id: teks, teks, grup, ket });
  };
  const sesi = d.sesi.filter((s) => s.kelas === k.id && (s.paket === paket || k.paket.length === 1));
  const jumlah = (t) => sesi.filter((s) => s.materi.toLowerCase() === t.toLowerCase()).length;
  p.materi.filter((m) => m.sheet || jumlah(m.teks) < m.kali).forEach((m) => masuk(m.teks, m.sheet ? 'Belum dijadwalkan di sheet' : 'Dipilih siswa saat mendaftar'));
  sesi.forEach((s) => masuk(s.materi, 'Sudah ada di jadwal', hariPendek(s.mulai)));
  const pola = MAPEL.filter((re) => re.test(paket));
  d.bab.filter((b) => b.mapel === paket.split(', review')[0] || pola.some((re) => re.test(b.mapel)))
    .forEach((b) => b.judul.forEach((j) => masuk(j, `Bab ${b.mapel}`)));
  return hasil;
}

const awal = (d, sesi, pra) => ({
  kelas: sesi?.kelas || pra?.kelas || '', namaKelas: sesi?.kelasNama || d.kelas.find((k) => k.id === pra?.kelas)?.nama || '',
  paket: sesi?.paket || '', materi: sesi?.materi || '', tanggal: sesi ? kunciHari(sesi.mulai) : pra?.tanggal || kunciHari(d.now),
  jamMulai: sesi ? jamIsian(sesi.mulai) : '19:00', jamSelesai: sesi ? jamIsian(sesi.selesai) : '21:00',
  loc: sesi?.loc || pra?.loc || 'online', ruangan: sesi?.ruangan || '', alamat: sesi?.alamat || '', km: sesi?.km || '', kmPasti: !!sesi,
  tentor: sesi?.tentor || '', namaTentor: sesi?.tentorNama || '',
});

export default function FormSesi({ d, sesi, pra, onTutup, onSimpan }) {
  const kotak = useRef(null);
  const kunciKirim = useRef(idAcak());
  const [f, setF] = useState(() => awal(d, sesi, pra));
  const [bentrok, setBentrok] = useState(null);
  const [galat, setGalat] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [disalin, setDisalin] = useState(false);
  useEffect(() => { kotak.current.showModal(); }, []);
  const set = (x) => { setF((a) => ({ ...a, ...x })); setBentrok(null); setGalat(''); setDisalin(false); };

  const k = d.kelas.find((x) => x.id === f.kelas);
  const paketDipilih = k && !k.paket.some((p) => p.nama === f.paket) && !sesi ? (k.paket.find((p) => p.total > p.selesai + p.terjadwal) || k.paket[0])?.nama || '' : f.paket;
  const tentor = d.tentor.find((t) => t.kunci === f.tentor);
  const opsiKelas = useMemo(() => d.kelas.map((x) => ({ id: x.id, teks: x.nama, cari: x.anggota.map((a) => a.nama).join(' '),
    grup: { checkout: 'Lunas lewat Check Out', sheet: 'Dari sheet jadwal', manual: 'Ditambah manajer' }[x.asal],
    ket: `${x.anggota.length > 1 ? `${x.anggota.length} orang, ` : ''}${x.belum ? `${x.belum} sesi belum dijadwalkan` : 'semua sesi sudah dijadwalkan'}` }))
    .sort((a, b) => (a.grup === b.grup ? a.teks.localeCompare(b.teks) : a.grup === 'Lunas lewat Check Out' ? -1 : b.grup === 'Lunas lewat Check Out' ? 1 : a.grup.localeCompare(b.grup))), [d.kelas]);
  const materi = useMemo(() => opsiMateri(d, k, paketDipilih), [d, k, paketDipilih]);
  const opsiTentor = useMemo(() => d.tentor.map((t) => ({ id: t.kunci, teks: t.nama, ket: t.email || 'email belum ada' })), [d.tentor]);

  const L = d.lokasi[f.loc], jauh = Number(String(f.km).replace(',', '.')) > d.batasKm;
  const jamSalah = f.jamSelesai <= f.jamMulai;
  const siap = f.tanggal && f.jamMulai && f.jamSelesai && f.materi;
  const pratinjau = siap && f.tentor ? pesanTentor({ mulai: Date.parse(`${f.tanggal}T${f.jamMulai}:00+07:00`), selesai: Date.parse(`${f.tanggal}T${f.jamSelesai}:00+07:00`),
    paket: paketDipilih, materi: f.materi, kelasNama: k?.nama || f.namaKelas, tentorNama: f.namaTentor, loc: f.loc, asal: 'portal',
    ruangan: f.ruangan, alamat: f.loc === 'siswa' ? f.alamat : '' }, k, d) : '';

  const simpan = async (paksa) => {
    if (!f.kelas) return setGalat('Pilih siswa atau kelompok dari daftar.');
    if (jamSalah) return setGalat('Jam selesai harus setelah jam mulai.');
    if (f.namaTentor.trim() && !f.tentor) return setGalat('Pilih tentor dari daftar, supaya email dan nomornya benar.');
    setSibuk(true);
    try {
      const r = await kirim('/kelas/sesi', { ...f, paket: paketDipilih, kode: sesi?.kode || '', kunciKirim: kunciKirim.current, paksa });
      if (r.bentrok) setBentrok(r.bentrok); else onSimpan(r, tentor);
    } catch (e) { setGalat(pesanGalat(e)); } finally { setSibuk(false); }
    return undefined;
  };

  return (
    <dialog ref={kotak} className="kelas-dialog" aria-label={sesi ? 'Ubah sesi' : 'Tambah sesi'} onClose={onTutup}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); simpan(false); }}>
        <div className="flex items-start justify-between gap-3">
          <h2>{sesi ? 'Ubah sesi' : 'Tambah sesi'}</h2>
          <Tombol gaya="garis" kecil onClick={() => kotak.current.close()}>Tutup</Tombol>
        </div>
        {sesi ? <p className="muted small">{sesi.kelasNama}, {sesi.paket}</p> : (
          <Pilih label="Siswa atau kelompok" nilai={f.namaKelas} opsi={opsiKelas} placeholder="Ketik nama siswa"
            onTeks={(t) => set({ namaKelas: t, kelas: '', paket: '', materi: '' })} onPilih={(o) => set({ namaKelas: o.teks, kelas: o.id, paket: '', materi: '' })} />
        )}
        {k && !sesi && (
          <>
            {k.anggota.length > 1 && <p className="muted small">{k.anggota.map((a) => a.nama).join(', ')}</p>}
            <Isian label="Kelas">
              <select value={paketDipilih} onChange={(e) => set({ paket: e.target.value, materi: '' })}>
                {k.paket.map((p) => <option key={p.nama} value={p.nama}>{p.nama} ({Math.max(0, p.total - p.selesai - p.terjadwal)} belum dijadwalkan)</option>)}
              </select>
            </Isian>
          </>
        )}
        <Pilih label="Materi" nilai={f.materi} opsi={materi} placeholder="Pilih atau ketik topik" onTeks={(t) => set({ materi: t })} onPilih={(o) => set({ materi: o.teks })} />
        <div className="grid gap-3 sm:grid-cols-3">
          <Isian label="Tanggal"><input type="date" required value={f.tanggal} onChange={(e) => set({ tanggal: e.target.value })} /></Isian>
          <Isian label="Mulai (WIB)"><input type="time" required value={f.jamMulai} onChange={(e) => set({ jamMulai: e.target.value })} /></Isian>
          <Isian label="Selesai (WIB)"><input type="time" required value={f.jamSelesai} onChange={(e) => set({ jamSelesai: e.target.value })} /></Isian>
        </div>
        {f.tanggal && <p className="small flex flex-wrap items-center gap-2"><b>{hariPanjang(awalHari(f.tanggal))}</b> <Lencana jenis={akhirPekan(f.tanggal) ? 'rev' : 'wait'}>{akhirPekan(f.tanggal) ? 'Weekend' : 'Weekday'}</Lencana></p>}

        <Chip label="Tempat" opsi={Object.entries(d.lokasi).map(([v, l]) => [v, l.nama])} nilai={f.loc} onPilih={(loc) => set({ loc, ruangan: '' })} />
        {f.loc === 'online' && <p className="muted small">{d.setelan.zoom ? 'Link Zoom PCV ikut otomatis di undangan dan reminder.' : 'Link Zoom belum diisi. CEO atau HRD bisa mengisinya di tab Setelan.'}</p>}
        {L.ruang.length > 0 && <Chip label="Ruangan" opsi={L.ruang} nilai={f.ruangan} onPilih={(ruangan) => set({ ruangan })} />}
        {f.loc === 'siswa' && (
          <div className="space-y-3">
            <Pilih label="Lokasi" nilai={f.alamat} opsi={OPSI_TEMPAT} placeholder="Ketik tempat atau tempel link Google Maps"
              onTeks={(t) => { const p = titik(t); set({ alamat: t, km: p ? String(km(...p)) : f.kmPasti ? f.km : '' }); }}
              onPilih={(o) => set({ alamat: o.isi, km: String(o.km), kmPasti: false })} />
            <div className="flex flex-wrap items-end gap-3">
              <Isian label="Jarak dari FK UNAIR (km)" className="w-44">
                <input type="text" inputMode="decimal" required value={f.km} onChange={(e) => set({ km: e.target.value, kmPasti: true })} />
              </Isian>
              {f.km && <Lencana jenis={jauh ? 'rev' : 'ok'}>{jauh ? `> ${d.batasKm} km` : `< ${d.batasKm} km`}</Lencana>}
              {f.alamat && <a className="link-btn tautan" href={rute(f.alamat)} target="_blank" rel="noopener noreferrer">Cek rute di Google Maps</a>}
            </div>
            <p className="muted small">{!f.km ? 'Pilih dari daftar supaya jaraknya terisi otomatis. Kalau tidak ada, cek rutenya lalu isi angkanya.' : !f.kmPasti ? 'Perkiraan. Kalau mendekati 8 km, cek rutenya dulu.' : ''}
              {k?.zona && f.km && (k.zona === 'jauh') !== jauh ? ` Siswa memilih ${k.zona === 'jauh' ? '> 8 km' : '< 8 km'} saat mendaftar, jadi cek lagi biayanya.` : ''}</p>
          </div>
        )}

        <Pilih label="Tentor" nilai={f.namaTentor} opsi={opsiTentor} placeholder="Ketik nama tentor" wajib={false}
          onTeks={(t) => set({ namaTentor: t, tentor: '' })} onPilih={(o) => set({ namaTentor: o.teks, tentor: o.id })} />
        {tentor && <p className="small muted">Email: {tentor.email || 'belum ada'}<br />WhatsApp: {tentor.wa || 'belum ada di Staff Database'}</p>}
        {pratinjau && (
          <div>
            <Isian label="Teks reminder untuk tentor"><textarea readOnly rows={9} value={pratinjau} /></Isian>
            <div className="mini-actions">
              <Tombol gaya="garis" kecil onClick={async () => setDisalin(await salin(pratinjau))}>{disalin ? 'Tersalin' : 'Salin teks'}</Tombol>
              {noWa(tentor?.wa) && <a className="btn btn-xs btn-ghost" href={tautanWa(tentor.wa, pratinjau)} target="_blank" rel="noopener noreferrer">Buka WhatsApp tentor</a>}
            </div>
          </div>
        )}
        <Pesan jenis="galat">{galat}</Pesan>
        {bentrok && (
          <Pesan jenis="galat">
            <b>Jadwalnya bentrok.</b> {bentrok.join(' ')}{' '}
            <button type="button" className="link-btn" onClick={() => simpan(true)} disabled={sibuk}>Tetap simpan</button>
          </Pesan>
        )}
        <Tombol type="submit" disabled={sibuk}>{sibuk ? 'Menyimpan…' : 'Submit'}</Tombol>
        <p className="muted small">Submit membuat acara di Google Calendar{f.tentor ? ' dan mengirim undangan ke email tentor' : ''}.</p>
      </form>
    </dialog>
  );
}
