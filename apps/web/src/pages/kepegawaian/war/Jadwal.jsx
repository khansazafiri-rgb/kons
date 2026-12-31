// Jadwal kelompok: tanggal, jam, dan tentor (hanya pemenang war) per bab. Disimpan
// sebagai draft, lalu "Terbitkan" membuatnya jadi sesi menu Kelas + acara Calendar.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { hapus, kirim, pesanGalat, useData } from '@/lib/kepegawaian';
import { Chip, Isian, Kartu, Lencana, Pesan, Status, Tombol } from '../ui';
import { Lipat } from './bagian';

const HARI = [['1', 'Sen'], ['2', 'Sel'], ['3', 'Rab'], ['4', 'Kam'], ['5', 'Jum'], ['6', 'Sab'], ['0', 'Min']];
const ISI = ['tanggal', 'jamMulai', 'jamSelesai', 'tentor'];
const lengkap = (r) => ISI.every((k) => r[k]);
const tabrak = (a, b) => a.tanggal === b.tanggal && a.jamMulai < b.jamSelesai && a.jamSelesai > b.jamMulai;
let urut = 0;
const baruKe = (bab) => ({ k: `n${urut += 1}`, id: '', bab, tanggal: '', jamMulai: '', jamSelesai: '', tentor: '', sesi: '', ubah: false, galat: '' });

function FormKelompok({ awal, lokasi, onSimpan, onBatal }) {
  const [f, setF] = useState({ nama: '', mode: 'online', loc: 'online', ruangan: '', alamat: '', km: '', ...awal });
  const set = (x) => setF((a) => ({ ...a, ...x }));
  const L = lokasi[f.loc];
  return (
    <Kartu judul={awal.id ? 'Ubah kelompok' : 'Kelompok baru'}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSimpan(f); }}>
        <Isian label="Nama kelompok"><input type="text" required placeholder="Reguler A" value={f.nama} onChange={(e) => set({ nama: e.target.value })} /></Isian>
        <Chip label="Mode" opsi={[['online', 'Online'], ['offline', 'Offline']]} nilai={f.mode}
          onPilih={(mode) => set({ mode, loc: mode === 'online' ? 'online' : 'w1', ruangan: '' })} />
        {f.mode === 'offline' && (
          <Chip label="Tempat" opsi={['w1', 'w2', 'siswa'].map((v) => [v, lokasi[v].nama])} nilai={f.loc} onPilih={(loc) => set({ loc, ruangan: '' })} />
        )}
        {L?.ruang.length > 0 && <Chip label="Ruangan" opsi={L.ruang} nilai={f.ruangan} onPilih={(ruangan) => set({ ruangan })} />}
        {f.loc === 'siswa' && (
          <div className="flex flex-wrap gap-3">
            <Isian label="Lokasi" className="min-w-0 flex-1"><input type="text" required value={f.alamat} onChange={(e) => set({ alamat: e.target.value })} /></Isian>
            <Isian label="Jarak dari FK UNAIR (km)" className="w-44"><input type="text" inputMode="decimal" required value={f.km} onChange={(e) => set({ km: e.target.value })} /></Isian>
          </div>
        )}
        <div className="flex gap-2">
          <Tombol type="submit">Simpan kelompok</Tombol>
          <Tombol gaya="garis" onClick={onBatal}>Batal</Tombol>
        </div>
      </form>
    </Kartu>
  );
}

const hasilTerbit = (h, kelompok) => ({
  jenis: h.google.length || h.bentrok.length ? 'galat' : 'ok',
  teks: [`${h.terbit} sesi diterbitkan.`, h.belumLengkap ? `${h.belumLengkap} belum lengkap.` : '',
    ...h.google.map((g) => `${g.bab}: belum masuk Google Calendar. ${g.alasan}`)].filter(Boolean).join(' '),
  bentrok: h.bentrok, kelompok,
});

function Editor({ war, kel, j, pilihan, tentor, onKotor, onPesan, muat }) {
  const server = useMemo(() => j.baris.filter((b) => b.kelompok === kel.id), [j, kel.id]);
  const susun = () => war.matkul.flatMap((m) => m.bab.flatMap((b) => {
    const ada = server.filter((x) => x.bab === b.id).map((x) => ({ ...x, k: x.id }));
    return ada.length ? ada : [baruKe(b.id)];
  }));
  const [rows, setRows] = useState(susun);
  // data server berubah (habis simpan / terbit): baris disusun ulang, lipatan tetap terbuka
  const [dari, setDari] = useState(() => JSON.stringify(server));
  if (dari !== JSON.stringify(server)) {
    setDari(JSON.stringify(server));
    setRows(susun());
  }
  const [isi, setIsi] = useState({ matkul: '', mulai: '', hari: ['2'], jamMulai: '18:00', jamSelesai: '20:00', bagi: true });
  const [sibuk, setSibuk] = useState(false);

  const orang = useMemo(() => Object.fromEntries(tentor.map((t) => [t.kunci, t])), [tentor]);
  const kolom = kel.mode === 'online' ? 'menangOnline' : 'menangOffline';
  const calon = (bab) => pilihan.filter((x) => x.bab === bab && x[kolom]).map((x) => x.tentor);
  const asal = (r) => server.find((x) => x.id === r.id);
  const belumSimpan = (r) => (r.id ? ISI.some((k) => r[k] !== asal(r)?.[k]) : ISI.some((k) => r[k]));
  const berubah = rows.some(belumSimpan) || server.some((x) => !rows.some((r) => r.id === x.id));
  useEffect(() => { onKotor(berubah); }, [berubah, onKotor]);
  const siapTerbit = rows.filter((r) => lengkap(r) && (!r.sesi || r.ubah || belumSimpan(r))).length;

  const ubah = (k, x) => { onPesan(null); setRows((a) => a.map((r) => (r.k === k ? { ...r, ...x } : r))); };

  // Tanggal mingguan berurutan sesuai kurikulum; tentor dibagi rata di antara pemenang yang tidak bentrok.
  const otomatis = () => {
    const bab = war.matkul.filter((m) => !isi.matkul || m.id === isi.matkul).flatMap((m) => m.bab.map((b) => b.id));
    const hasil = rows.map((r) => ({ ...r }));
    const [y, m, d] = isi.mulai.split('-').map(Number);
    const hari = new Date(Date.UTC(y, m - 1, d));
    const berikut = () => {
      while (!isi.hari.includes(String(hari.getUTCDay()))) hari.setUTCDate(hari.getUTCDate() + 1);
      const t = hari.toISOString().slice(0, 10);
      hari.setUTCDate(hari.getUTCDate() + 1);
      return t;
    };
    const target = hasil.filter((r) => bab.includes(r.bab) && !r.sesi);
    target.filter((r) => !r.tanggal).forEach((r) => Object.assign(r, { tanggal: berikut(), jamMulai: isi.jamMulai, jamSelesai: isi.jamSelesai }));
    if (isi.bagi) {
      const lain = j.baris.filter((b) => b.kelompok !== kel.id);
      target.filter((r) => !r.tentor && r.tanggal && r.jamMulai && r.jamSelesai).forEach((r) => {
        const semua = [...lain, ...hasil].filter((x) => x !== r && x.tentor);
        const beban = (t) => semua.filter((x) => x.tentor === t).length;
        const bebas = calon(r.bab).filter((t) => !semua.some((x) => x.tentor === t && tabrak(x, r)));
        r.tentor = bebas.sort((a, b) => beban(a) - beban(b))[0] || '';
      });
    }
    setRows(hasil);
    onPesan({ jenis: 'info', teks: 'Terisi. Cek dulu, lalu Simpan atau Terbitkan.' });
  };

  const rencana = () => ({ kelompok: kel.id, baris: rows.map((r) => ({ id: r.id, bab: r.bab, ...Object.fromEntries(ISI.map((k) => [k, r[k]])) })) });
  const jalankan = async (fn) => {
    setSibuk(true);
    try { await fn(); } catch (e) { onPesan({ jenis: 'galat', teks: pesanGalat(e) }); }
    setSibuk(false);
  };
  const simpan = () => jalankan(async () => {
    await kirim(`/war/${war.id}/jadwal`, rencana());
    await muat();
    onPesan({ jenis: 'ok', teks: 'Tersimpan sebagai draft.' });
  });
  const terbit = () => jalankan(async () => {
    await kirim(`/war/${war.id}/jadwal`, rencana());
    const h = await kirim(`/war/${war.id}/jadwal/terbit`, { kelompok: kel.id });
    await muat();
    onPesan(hasilTerbit(h, kel.id));
  });
  const belumUmum = war.status === 'umum' ? '' : ' Pemenang periode ini belum diumumkan, jadi tentor akan tahu dari undangan ini.';
  const mintaTerbit = () => window.confirm(`Terbitkan ${siapTerbit} sesi ${kel.nama} ke Google Calendar? Tentor menerima undangan email untuk tiap sesi.${belumUmum}`) && terbit();
  const batalkan = (r, judul) => window.confirm(`Batalkan sesi ${judul}? Acaranya di Google Calendar ikut dihapus.`) && jalankan(async () => {
    if (berubah) await kirim(`/war/${war.id}/jadwal`, rencana());
    const h = await kirim(`/war/${war.id}/jadwal/${r.id}/batal`);
    await muat();
    onPesan(h.galat ? { jenis: 'galat', teks: h.galat } : { jenis: 'ok', teks: 'Sesi dibatalkan. Isinya masih ada sebagai draft.' });
  });

  return (
    <>
      <Lipat judul="Isi otomatis" ket="Tanggal mingguan berurutan, tentor dibagi rata">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Isian label="Mata kuliah">
              <select value={isi.matkul} onChange={(e) => setIsi((a) => ({ ...a, matkul: e.target.value }))}>
                <option value="">Semua, berurutan</option>
                {war.matkul.map((m) => <option key={m.id} value={m.id}>{m.nama}</option>)}
              </select>
            </Isian>
            <Isian label="Mulai tanggal"><input type="date" value={isi.mulai} onChange={(e) => setIsi((a) => ({ ...a, mulai: e.target.value }))} /></Isian>
          </div>
          <div>
            <span className="mb-2 block text-sm font-semibold">Hari</span>
            <div className="chips" role="group" aria-label="Hari">
              {HARI.map(([v, t]) => (
                <button key={v} type="button" aria-pressed={isi.hari.includes(v)} className={`chip war-chip ${isi.hari.includes(v) ? 'on' : ''}`}
                  onClick={() => setIsi((a) => ({ ...a, hari: a.hari.includes(v) ? a.hari.filter((x) => x !== v) : [...a.hari, v] }))}>{t}</button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Isian label="Jam mulai (WIB)"><input type="time" value={isi.jamMulai} onChange={(e) => setIsi((a) => ({ ...a, jamMulai: e.target.value }))} /></Isian>
            <Isian label="Jam selesai (WIB)"><input type="time" value={isi.jamSelesai} onChange={(e) => setIsi((a) => ({ ...a, jamSelesai: e.target.value }))} /></Isian>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={isi.bagi} onChange={(e) => setIsi((a) => ({ ...a, bagi: e.target.checked }))} /> Bagi tentor otomatis dari pemenang war</label>
          <Tombol gaya="garis" disabled={!isi.mulai || !isi.hari.length || !(isi.jamSelesai > isi.jamMulai)} onClick={otomatis}>Isi baris yang masih kosong</Tombol>
        </div>
      </Lipat>

      {war.matkul.map((m, i) => {
        const punya = rows.filter((r) => m.bab.some((b) => b.id === r.bab));
        return (
          <Lipat key={m.id} judul={m.nama} awal={i === 0} ket={`${punya.filter((r) => r.sesi).length} di Calendar · ${punya.filter((r) => !r.sesi && lengkap(r)).length} siap terbit · ${m.bab.length} bab`}>
            <ul>
              {m.bab.flatMap((b) => {
                const milik = rows.filter((r) => r.bab === b.id);
                return milik.map((r, ke) => {
                  const judul = `${b.judul}${milik.length > 1 ? ` pertemuan ${ke + 1}` : ''}`, pemenang = calon(b.id);
                  return (
                    <li key={r.k} className="war-jadwal">
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <b className="min-w-0 text-sm">{judul}</b>
                        {belumSimpan(r) ? <Lencana jenis="rev">Belum disimpan</Lencana>
                          : r.sesi ? <Lencana jenis={r.ubah ? 'rev' : 'ok'}>{r.ubah ? 'Berubah, belum diterbitkan' : 'Di Calendar'}</Lencana>
                            : ISI.some((k) => r[k]) && <Lencana>{lengkap(r) ? 'Draft' : 'Belum lengkap'}</Lencana>}
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1.3fr_1fr_1fr_1.8fr]">
                        <input type="date" className="col-span-2 sm:col-span-1" aria-label={`Tanggal ${judul}`} value={r.tanggal} onChange={(e) => ubah(r.k, { tanggal: e.target.value })} />
                        <input type="time" aria-label={`Jam mulai ${judul}`} value={r.jamMulai} onChange={(e) => ubah(r.k, { jamMulai: e.target.value })} />
                        <input type="time" aria-label={`Jam selesai ${judul}`} value={r.jamSelesai} onChange={(e) => ubah(r.k, { jamSelesai: e.target.value })} />
                        <select className="col-span-2 sm:col-span-1" aria-label={`Tentor ${judul}`} value={r.tentor} onChange={(e) => ubah(r.k, { tentor: e.target.value })}>
                          <option value="">{pemenang.length ? 'Pilih tentor' : 'Belum ada pemenang'}</option>
                          {r.tentor && !pemenang.includes(r.tentor) && <option value={r.tentor}>{orang[r.tentor]?.nama || r.tentor} (bukan pemenang)</option>}
                          {pemenang.map((t) => <option key={t} value={t}>{orang[t]?.nama || t}</option>)}
                        </select>
                      </div>
                      {r.galat && <p className="hrd-note mt-2">Belum masuk Google Calendar. {r.galat} Kirim ulang dari menu Kelas.</p>}
                      <div className="mt-2 flex flex-wrap gap-3">
                        {ke === milik.length - 1 && (
                          <button type="button" className="link-btn tautan" aria-label={`Tambah pertemuan ${b.judul}`}
                            onClick={() => setRows((a) => { const n = a.findIndex((x) => x.k === r.k) + 1; return [...a.slice(0, n), baruKe(b.id), ...a.slice(n)]; })}>+ pertemuan</button>
                        )}
                        {r.sesi && <button type="button" className="link-btn tautan" disabled={sibuk} onClick={() => batalkan(r, judul)}>Batalkan sesi</button>}
                        {!r.sesi && milik.length > 1 && <button type="button" className="link-btn tautan" onClick={() => setRows((a) => a.filter((x) => x.k !== r.k))}>Hapus baris</button>}
                      </div>
                    </li>
                  );
                });
              })}
            </ul>
          </Lipat>
        );
      })}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Tombol disabled={sibuk || !siapTerbit} onClick={mintaTerbit}>{sibuk ? 'Memproses…' : `Terbitkan ke Calendar (${siapTerbit})`}</Tombol>
        <Tombol gaya="garis" disabled={sibuk || !berubah} onClick={simpan}>Simpan draft</Tombol>
      </div>
    </>
  );
}

export default function Jadwal({ d }) {
  const { war } = d;
  const r = useData(`/war/${war.id}/jadwal`);
  const [pilih, setPilih] = useState('');
  const [form, setForm] = useState(null);
  const [kotor, setKotor] = useState(false);
  const [pesan, setPesan] = useState(null);
  const j = r.data;
  const kel = j && (j.kelompok.find((k) => k.id === pilih) || j.kelompok[0]);
  // hasilnya muncul di bawah daftar panjang: gulung supaya tidak tertutup menu
  const kotakPesan = useRef(null);
  useEffect(() => { if (pesan && pesan.jenis !== 'info') kotakPesan.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [pesan]);
  const boleh = () => !kotor || window.confirm('Perubahan di kelompok ini belum disimpan. Lanjutkan tanpa menyimpan?');
  const ganti = (id) => { if (boleh()) { setKotor(false); setForm(null); setPesan(null); setPilih(id); } };

  const simpanKelompok = async (f) => {
    try {
      const h = await kirim(`/war/${war.id}/kelompok`, f);
      setForm(null);
      setPesan(null);
      setPilih(h.id);
      await r.muat();
    } catch (e) { setPesan({ jenis: 'galat', teks: pesanGalat(e) }); }
  };
  const buang = async () => {
    if (!window.confirm(`Hapus kelompok ${kel.nama} beserta rencana jadwalnya?`)) return;
    try {
      let h = await hapus(`/war/${war.id}/kelompok/${kel.id}`);
      if (!h.ok) {
        if (!window.confirm(`${h.terbit} sesi sudah ada di Google Calendar. Batalkan semuanya dan hapus kelompoknya?`)) return;
        h = await hapus(`/war/${war.id}/kelompok/${kel.id}?paksa=1`);
      }
      setKotor(false);
      setPesan(h.galat?.length ? { jenis: 'galat', teks: h.galat.join(' ') } : null);
      setPilih('');
      await r.muat();
    } catch (e) { setPesan({ jenis: 'galat', teks: pesanGalat(e) }); }
  };

  // rencananya sudah tersimpan; di sini hanya meminta server menerbitkan yang bentrok
  const paksa = async () => {
    const { kelompok } = pesan;
    setPesan(null);
    try {
      const h = await kirim(`/war/${war.id}/jadwal/terbit`, { kelompok, paksa: true });
      await r.muat();
      setPesan(hasilTerbit(h, kelompok));
    } catch (e) { setPesan({ jenis: 'galat', teks: pesanGalat(e) }); }
  };

  if (!j) return <Status {...r} onUlang={r.muat} />;
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {j.kelompok.length > 0 && <Chip opsi={j.kelompok.map((k) => [k.id, `${k.nama} · ${k.mode === 'online' ? 'Online' : 'Offline'}`])} nilai={kel?.id} onPilih={ganti} />}
        <Tombol gaya="garis" kecil onClick={() => boleh() && setForm({})}>+ Kelompok</Tombol>
        {kel && !form && (
          <>
            <button type="button" className="link-btn tautan" onClick={() => boleh() && setForm(kel)}>Ubah</button>
            <button type="button" className="link-btn tautan" onClick={buang}>Hapus kelompok</button>
          </>
        )}
      </div>
      {form && <FormKelompok key={form.id || 'baru'} awal={form} lokasi={j.lokasi} onSimpan={simpanKelompok} onBatal={() => setForm(null)} />}
      {!kel && !form && <Kartu><p className="muted small">Belum ada kelompok. Buat dulu, misalnya Reguler A (online) dan Reguler B (offline).</p></Kartu>}
      {kel && !j.kalender[kel.loc] && (
        <Pesan>Kalender {j.lokasi[kel.loc].nama} belum diisi di Kelas, Setelan. Sesi tetap tersimpan, tapi belum masuk Google Calendar.</Pesan>
      )}
      {kel && (
        <Editor key={`${kel.id}${JSON.stringify(war.matkul)}`}
          war={war} kel={kel} j={j} pilihan={d.pilihan || []} tentor={d.tentor || []} onKotor={setKotor} onPesan={setPesan} muat={r.muat} />
      )}
      {pesan && (
        <div className="mt-4" ref={kotakPesan}>
          <Pesan jenis={pesan.jenis}>
            {pesan.teks}
            {pesan.bentrok?.map((b) => <span key={b.bab + b.alasan} className="block"><b>{b.bab}</b> bentrok: {b.alasan}</span>)}
            {pesan.bentrok?.length > 0 && <button type="button" className="link-btn" onClick={paksa}>Tetap terbitkan yang bentrok</button>}
          </Pesan>
        </div>
      )}
    </>
  );
}
