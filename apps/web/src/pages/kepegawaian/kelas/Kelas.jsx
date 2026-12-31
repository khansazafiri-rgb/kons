// Menu Kelas (CEO, Web Developer, HRD, Manager): les hari ini, progres & follow up, kalender per
// tempat, kelompok, dan cek jarak. Datanya satu: GET /kelas.
import React, { useCallback, useMemo, useState } from 'react';
import { kirim, pesanGalat, useData } from '@/lib/kepegawaian';
import { useStaf } from '@/portal/Kerangka';
import { Bingkai, Chip, Isian, Kartu, Lencana, Pesan, Status, Tombol } from '../ui';
import FormSesi from './FormSesi';
import { BarisSesi } from './Sesi';
import { TAHAP, akhirPekan, awalHari, geserHari, hariPanjang, hariPendek, kapan, kunciHari, kunciLanjut, noWa, pesanLanjut, rentangJam, salin, tautanWa, teksKm } from './bantu';

const JUDUL = {
  'hari-ini': ['Les', 'hari ini'], semua: ['Semua', 'kelas'], kalender: ['Kalender', 'kelas'],
  kelompok: ['Kelompok &', 'grup WA'], jarak: ['Cek', 'jarak'], setelan: ['Setelan', 'kelas'],
};
const cari = (teks, q) => q.toLowerCase().split(/\s+/).every((w) => teks.toLowerCase().includes(w));
const isiKelas = (k) => [k.nama, k.kampus, ...(k.anggota || []).map((a) => a.nama), ...(k.paket || []).map((p) => p.nama)].join(' ');

function HariIni({ d, muat, onUbah }) {
  const hariIni = kunciHari(d.now);
  const [pilih, setPilih] = useState(hariIni);
  const hari = Array.from({ length: 7 }, (_, i) => geserHari(hariIni, i));
  const per = (h) => d.sesi.filter((s) => kunciHari(s.mulai) === h);
  const daftar = per(pilih);
  return (
    <>
      <div className="mb-4"><Chip opsi={hari.map((h, i) => [h, `${i === 0 ? 'Hari ini' : i === 1 ? 'Besok' : hariPendek(awalHari(h))} (${per(h).length})`])} nilai={pilih} onPilih={setPilih} /></div>
      <Kartu judul={hariPanjang(awalHari(pilih))} aksi={<Lencana jenis={akhirPekan(pilih) ? 'rev' : 'wait'}>{akhirPekan(pilih) ? 'Weekend' : 'Weekday'}</Lencana>}>
        {!daftar.length && <p className="muted small">Tidak ada les di tanggal ini.</p>}
        {daftar.map((s) => <BarisSesi key={`${s.kode}${s.kelas}${s.mulai}${s.materi}`} s={s} d={d} muat={muat} onUbah={s.asal === 'portal' ? onUbah : undefined} reminder />)}
      </Kartu>
    </>
  );
}

function Progres({ p }) {
  const total = Math.max(p.total, p.selesai + p.terjadwal), lebar = (n) => `${total ? (n / total) * 100 : 0}%`;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm"><span className="min-w-0">{p.nama}</span><span className="shrink-0 font-bold tabular-nums">{p.selesai} / {total}</span></div>
      <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-[var(--line)]" role="img" aria-label={`${p.nama}: ${p.selesai} selesai, ${p.terjadwal} terjadwal, dari ${total} sesi`}>
        <div className="bg-[var(--red-hi)]" style={{ width: lebar(p.selesai) }} /><div className="opacity-40 bg-[var(--red-hi)]" style={{ width: lebar(p.terjadwal) }} />
      </div>
    </div>
  );
}

function KartuKelas({ k, d, muat, onTambah }) {
  const [buka, setBuka] = useState(false);
  const [info, setInfo] = useState('');
  const T = TAHAP[k.tahap], sudah = d.ingat[kunciLanjut(k)], perlu = k.tahap === 'hampir' || k.tahap === 'habis';
  const pesan = perlu ? pesanLanjut(k, d.now) : '', wa = k.anggota.find((a) => noWa(a.wa))?.wa;
  const tandai = async (batal) => { try { await kirim('/kelas/ingat', { kunci: kunciLanjut(k), batal }); await muat(); } catch (e) { setInfo(pesanGalat(e)); } };
  const sesi = d.sesi.filter((s) => s.kelas === k.id);
  return (
    <section className="glass kelas-kartu">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2>{k.nama}</h2>
          <p className="muted small">{[k.anggota.length > 1 && k.anggota.map((a) => a.nama).join(', '), k.kampus || k.jenis].filter(Boolean).join(' · ')}</p>
        </div>
        <Lencana jenis={T.lencana}>{T.label}</Lencana>
      </div>
      <div className="space-y-3">{k.paket.map((p) => <Progres key={p.nama} p={p} />)}</div>
      <p className="small mt-3">
        <b>{k.selesai} selesai</b>, {k.terjadwal} terjadwal, {k.belum} belum ada tanggal.
        <span className="muted"> {k.berikut ? `Berikutnya ${kapan(k.berikut, d.now).toLowerCase()}, ${hariPendek(k.berikut)}.` : k.terakhir ? `Terakhir ${hariPendek(k.terakhir)}.` : 'Belum pernah dijadwalkan.'}</span>
      </p>
      <div className="mini-actions items-center">
        {k.belum > 0 && <Tombol kecil onClick={() => onTambah({ kelas: k.id })}>Jadwalkan</Tombol>}
        {perlu && !sudah && (wa
          ? <a className="btn btn-xs btn-primary" href={tautanWa(wa, pesan)} target="_blank" rel="noopener noreferrer" onClick={() => tandai(false)}>Follow up lewat WA</a>
          : <Tombol kecil onClick={async () => { setInfo(await salin(pesan) ? 'Pesan follow up tersalin.' : 'Browser menolak menyalin.'); tandai(false); }}>Salin pesan follow up</Tombol>)}
        {perlu && sudah && <span className="small muted">✓ Sudah dihubungi {hariPendek(sudah.waktu)} <button type="button" className="link-btn tautan" onClick={() => tandai(true)}>Batalkan</button></span>}
        <Tombol gaya="garis" kecil aria-expanded={buka} onClick={() => setBuka(!buka)}>{buka ? 'Tutup sesi' : 'Lihat sesi'}</Tombol>
        {k.url && <a className="link-btn tautan" href={k.url} target="_blank" rel="noopener noreferrer">Buka sheet</a>}
      </div>
      {info && <p className="help" role="status">{info}</p>}
      {buka && (
        <ul className="mt-3 space-y-2 text-sm">
          {sesi.map((s) => <li key={`${s.kode}${s.mulai}${s.materi}`} className="border-t border-[var(--line)] pt-2"><b>{hariPendek(s.mulai)}, {rentangJam(s)}</b><br />{s.materi}<br /><span className="muted">{s.tentorNama || 'Tentor belum ditentukan'}</span></li>)}
          {k.paket.flatMap((p) => p.materi.filter((m) => m.sheet).map((m, i) => <li key={`${p.nama}${i}${m.teks}`} className="muted border-t border-[var(--line)] pt-2">Belum ada tanggal: {m.teks}</li>))}
        </ul>
      )}
    </section>
  );
}

function Semua({ d, muat, onTambah }) {
  const [tahap, setTahap] = useState('');
  const [q, setQ] = useState('');
  const urut = { hampir: 0, sisa: 1, habis: 2, jalan: 3 };
  const daftar = d.kelas.filter((k) => (!tahap || k.tahap === tahap) && cari(isiKelas(k), q))
    .sort((a, b) => urut[a.tahap] - urut[b.tahap] || !!d.ingat[kunciLanjut(a)] - !!d.ingat[kunciLanjut(b)] || b.belum - a.belum || b.terakhir - a.terakhir);
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Object.entries(TAHAP).map(([id, t]) => (
          <button key={id} type="button" className={`glass kelas-panel ${tahap === id ? 'on' : ''}`} aria-pressed={tahap === id} onClick={() => setTahap(tahap === id ? '' : id)}>
            <b>{d.kelas.filter((k) => k.tahap === id).length}</b><strong>{t.angka}</strong><span>{t.ajakan}</span>
          </button>
        ))}
      </div>
      <input type="text" className="mb-4" aria-label="Cari kelas" placeholder="Cari siswa, kampus, atau mata kuliah" value={q} onChange={(e) => setQ(e.target.value)} />
      {!daftar.length && <p className="muted small">{d.kelas.length ? 'Tidak ada kelas yang cocok.' : 'Belum ada kelas. Kelas muncul setelah pendaftaran Check Out diterima, sheet jadwal disinkronkan, atau ditambah di tab Kelompok.'}</p>}
      <div className="grid items-start gap-3 lg:grid-cols-2">{daftar.map((k) => <KartuKelas key={k.id} k={k} d={d} muat={muat} onTambah={onTambah} />)}</div>
    </>
  );
}

function Kalender({ d, muat, onTambah, onUbah }) {
  const hariIni = kunciHari(d.now);
  const [loc, setLoc] = useState('');
  const [hari, setHari] = useState(hariIni);
  const bulan = hari.slice(0, 7), awal = `${bulan}-01`;
  const sesi = d.sesi.filter((s) => (!loc || s.loc === loc));
  const mulai = geserHari(awal, -((new Date(`${awal}T00:00:00Z`).getUTCDay() + 6) % 7));
  const kotak = Array.from({ length: 42 }, (_, i) => geserHari(mulai, i)).filter((h, i, a) => i < 35 || a[35].slice(0, 7) === bulan);
  const per = {};
  sesi.forEach((s) => { (per[kunciHari(s.mulai)] ||= []).push(s); });
  const pindah = (n) => { const [y, m] = bulan.split('-').map(Number); setHari(new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10)); };
  const nBulan = (l) => d.sesi.filter((s) => s.loc === l && kunciHari(s.mulai).startsWith(bulan)).length;
  const tanpa = d.sesi.filter((s) => !s.loc && kunciHari(s.mulai).startsWith(bulan)).length;
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Object.entries(d.lokasi).map(([id, l]) => (
          <button key={id} type="button" className={`glass kelas-panel ${loc === id ? 'on' : ''}`} aria-pressed={loc === id} onClick={() => setLoc(loc === id ? '' : id)}>
            <strong>{l.nama}</strong><span>{nBulan(id)} sesi bulan ini</span>
          </button>
        ))}
      </div>
      {tanpa > 0 && !loc && <p className="muted small mb-3">{tanpa} sesi bulan ini belum jelas tempatnya di sumbernya, jadi hanya tampil saat semua tempat dipilih.</p>}
      <div className="grid gap-4 lg:grid-cols-5">
        <section className="glass lg:col-span-3 kelas-bulan">
          <div className="mb-3 flex items-center justify-between gap-2">
            <Tombol gaya="garis" kecil aria-label="Bulan sebelumnya" onClick={() => pindah(-1)}>‹</Tombol>
            <h2>{new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${awal}T00:00:00Z`))}</h2>
            <Tombol gaya="garis" kecil aria-label="Bulan berikutnya" onClick={() => pindah(1)}>›</Tombol>
          </div>
          <div className="kelas-kisi" aria-hidden>{['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((x) => <span key={x}>{x}</span>)}</div>
          <div className="kelas-kisi">
            {kotak.map((h) => (
              <button key={h} type="button" onClick={() => setHari(h)} aria-pressed={h === hari} aria-label={`${hariPanjang(awalHari(h))}, ${per[h]?.length || 0} sesi`}
                className={`${h === hari ? 'on' : ''} ${h.slice(0, 7) === bulan ? '' : 'luar'} ${h === hariIni ? 'kini' : ''}`}>
                <b>{Number(h.slice(8))}</b>{per[h] && <em>{per[h].length}</em>}
              </button>
            ))}
          </div>
        </section>
        <section className="glass lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2>{hariPanjang(awalHari(hari))}</h2>
            <Lencana jenis={akhirPekan(hari) ? 'rev' : 'wait'}>{akhirPekan(hari) ? 'Weekend' : 'Weekday'}</Lencana>
          </div>
          <div className="mb-4"><Tombol onClick={() => onTambah({ tanggal: hari, loc })}>Tambah sesi</Tombol></div>
          {!per[hari] && <p className="muted small">Tidak ada sesi di tanggal ini.</p>}
          {(per[hari] || []).map((s) => <BarisSesi key={`${s.kode}${s.kelas}${s.mulai}${s.materi}`} s={s} d={d} muat={muat} onUbah={onUbah} />)}
        </section>
      </div>
    </>
  );
}

function BarisGrup({ k, muat }) {
  const [v, setV] = useState(k.grupWa);
  const [pesan, setPesan] = useState(null);
  const simpan = async (e) => {
    e.preventDefault();
    try { await kirim('/kelas/kelompok', { kelas: k.id, grupWa: v.trim() }); await muat(); setPesan({ ok: 'Tersimpan.' }); } catch (x) { setPesan({ galat: pesanGalat(x) }); }
  };
  return (
    <form className="item flex-wrap" onSubmit={simpan}>
      <div className="body" style={{ minWidth: 200 }}>
        <div className="t">{k.nama}</div>
        <div className="s">{k.anggota ? k.anggota.map((a) => a.nama).join(', ') || k.jenis : `${k.jenis}, ${k.mendatang} jadwal mendatang`}</div>
        {k.grupWa && <a className="link-btn tautan" href={k.grupWa} target="_blank" rel="noopener noreferrer">Buka grup WA</a>}
      </div>
      <div className="flex w-full flex-wrap items-center gap-2 sm:w-96">
        <input type="url" className="min-w-0 flex-1" aria-label={`Link grup WA ${k.nama}`} placeholder="https://chat.whatsapp.com/…" value={v} onChange={(e) => { setV(e.target.value); setPesan(null); }} />
        <Tombol type="submit" gaya="garis" disabled={v.trim() === k.grupWa}>Simpan</Tombol>
        {pesan && <span className="small w-full" role="status">{pesan.ok || pesan.galat}</span>}
      </div>
    </form>
  );
}

const KOSONG = { nama: '', kampus: '', anggota: '', paket: [{ nama: '', total: '' }] };
function SiswaLama({ muat }) {
  const [f, setF] = useState(KOSONG);
  const [pesan, setPesan] = useState(null);
  const paket = (i, x) => setF((a) => ({ ...a, paket: a.paket.map((p, n) => (n === i ? { ...p, ...x } : p)) }));
  const simpan = async (e) => {
    e.preventDefault();
    try {
      await kirim('/kelas/baru', { ...f, anggota: f.anggota.split(/[,\n]/).map((x) => x.trim()).filter(Boolean) });
      setF(KOSONG); await muat(); setPesan({ ok: 'Kelas ditambahkan. Sesinya bisa langsung dijadwalkan.' });
    } catch (x) { setPesan({ galat: pesanGalat(x) }); }
  };
  return (
    <details className="glass">
      <summary className="cursor-pointer font-semibold">Tambah siswa lama yang belum lewat Check Out</summary>
      <form className="mt-4 space-y-3" onSubmit={simpan}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Isian label="Nama siswa atau kelompok"><input type="text" required value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} /></Isian>
          <Isian label="Kampus"><input type="text" value={f.kampus} onChange={(e) => setF({ ...f, kampus: e.target.value })} /></Isian>
        </div>
        <Isian label="Anggota" ket="Pisahkan dengan koma. Kosongkan kalau sendirian."><input type="text" value={f.anggota} onChange={(e) => setF({ ...f, anggota: e.target.value })} /></Isian>
        {f.paket.map((p, i) => (
          <div key={i} className="row2">
            <Isian label="Mata kuliah"><input type="text" required value={p.nama} onChange={(e) => paket(i, { nama: e.target.value })} /></Isian>
            <Isian label="Jumlah pertemuan"><input type="number" min="1" max="200" required value={p.total} onChange={(e) => paket(i, { total: e.target.value })} /></Isian>
          </div>
        ))}
        <button type="button" className="link-btn tautan" onClick={() => setF({ ...f, paket: [...f.paket, { nama: '', total: '' }] })}>Tambah mata kuliah</button>
        <Pesan jenis={pesan?.galat ? 'galat' : 'ok'}>{pesan?.galat || pesan?.ok}</Pesan>
        <Tombol type="submit">Tambah kelas</Tombol>
      </form>
    </details>
  );
}

function Kelompok({ d, muat }) {
  const [q, setQ] = useState('');
  const semua = [...d.kelas, ...d.reguler].filter((k) => cari(isiKelas(k), q)).sort((a, b) => !!a.grupWa - !!b.grupWa || a.nama.localeCompare(b.nama));
  return (
    <>
      <SiswaLama muat={muat} />
      <Kartu judul="Grup WhatsApp tiap kelompok">
        <p className="muted small mb-3">Isi link undangan grupnya sekali. Setelah itu tombol &quot;Ingatkan grup&quot; di tab Hari ini langsung membuka grup yang benar.</p>
        <input type="text" className="mb-4" aria-label="Cari kelompok" placeholder="Cari kelompok atau siswa" value={q} onChange={(e) => setQ(e.target.value)} />
        {!semua.length && <p className="muted small">Tidak ada kelompok yang cocok.</p>}
        {semua.map((k) => <BarisGrup key={k.id} k={k} muat={muat} />)}
      </Kartu>
    </>
  );
}

/** Tiga sumber jarak: pilihan siswa saat mendaftar, lokasi yang diisi manajer, dan absen tentor. */
function Jarak({ d }) {
  const sisi = (n) => (Number(n) > d.batasKm ? 'jauh' : 'dekat'), nama = { jauh: '> 8 km', dekat: '< 8 km' };
  const baris = d.sesi.filter((s) => s.loc === 'siswa' && s.mulai > d.now - 45 * 86400000).map((s) => {
    const k = d.kelas.find((x) => x.id === s.kelas), beda = [];
    const absen = s.absen && s.absen.lokasi === 'siswa' ? Number(String(s.absen.jarak).replace(',', '.')) : NaN;
    if (s.km && k?.zona && k.zona !== sisi(s.km)) beda.push(`Siswa mendaftar ${nama[k.zona]}, tapi lokasinya ${nama[sisi(s.km)]}.`);
    if (s.absen && s.absen.lokasi !== 'siswa') beda.push(`Tentor absen sebagai ${s.absen.lokasi === 'online' ? 'online' : 'di kantor PCV'}.`);
    if (s.km && absen >= 0 && sisi(absen) !== sisi(s.km)) beda.push(`Tentor mengisi ${teksKm(absen)}, jadwalnya ${teksKm(s.km)}. Tarifnya beda.`);
    else if (s.km && Math.abs(absen - Number(s.km)) > 2) beda.push(`Tentor mengisi ${teksKm(absen)}, jadwalnya ${teksKm(s.km)}.`);
    return { s, k, beda, absen };
  }).sort((a, b) => (b.beda.length > 0) - (a.beda.length > 0) || b.s.mulai - a.s.mulai);
  return (
    <Kartu judul="Les di tempat pilihan siswa">
      <p className="muted small mb-3">Jarak dari FK UNAIR dicocokkan dari tiga sumber: pilihan siswa saat mendaftar, lokasi di jadwal, dan absen tentor. Yang tidak cocok ada di atas. 45 hari terakhir dan yang akan datang.</p>
      {!baris.length && <p className="muted small">Belum ada les di tempat pilihan siswa.</p>}
      {baris.map(({ s, k, beda, absen }) => (
        <div className="item" key={`${s.kode}${s.kelas}${s.mulai}`}>
          <div className="body">
            <div className="t">{s.kelasNama}, {hariPendek(s.mulai)}</div>
            <div className="s">{s.tentorNama || 'Tentor belum ditentukan'} · {s.alamat || 'alamat belum ditulis'}</div>
            <div className="s">Daftar: {k?.zona ? nama[k.zona] : '-'} · Jadwal: {s.km ? teksKm(s.km) : '-'} · Absen: {absen >= 0 ? teksKm(absen) : s.absen ? 'bukan tempat siswa' : '-'}</div>
            {beda.map((b) => <p key={b} className="hrd-note">{b}</p>)}
          </div>
          <div className="r"><Lencana jenis={beda.length ? 'no' : absen >= 0 && s.km ? 'ok' : 'wait'}>{beda.length ? 'Perlu dicek' : absen >= 0 && s.km ? 'Cocok' : s.selesai > d.now ? 'Akan datang' : !s.absen ? 'Belum absen' : 'Km jadwal kosong'}</Lencana></div>
        </div>
      ))}
    </Kartu>
  );
}

function Setelan({ d }) {
  const r = useData('/kelas/setelan');
  const [ubah, setUbah] = useState({});
  const [pesan, setPesan] = useState(null);
  const nilai = (id) => ubah[id] ?? (id === 'zoom' ? r.data.zoom : r.data.kalender[id]);
  const simpan = async (e) => {
    e.preventDefault();
    try {
      await kirim('/kelas/setelan', { zoom: nilai('zoom'), kalender: Object.fromEntries(Object.keys(d.lokasi).map((l) => [l, nilai(l).trim()])) });
      setUbah({}); await r.muat(); setPesan({ ok: 'Tersimpan.' });
    } catch (x) { setPesan({ galat: pesanGalat(x) }); }
  };
  const isian = (id, label, ket) => <Isian key={id} label={label} ket={ket}><input type="text" value={nilai(id)} onChange={(e) => { setUbah({ ...ubah, [id]: e.target.value }); setPesan(null); }} /></Isian>;
  return (
    <>
      <Status {...r} onUlang={r.muat} />
      {r.data && (
        <Kartu judul="Zoom dan Google Calendar">
          <form className="space-y-4" onSubmit={simpan}>
            {isian('zoom', 'Link Zoom kelas online')}
            <p className="muted small">Isi ID kalender untuk tiap tempat (Google Calendar, Setelan kalender, Integrasikan kalender, ID kalender). Akun Google yang tersambung ke web harus boleh mengubah kalender itu. Satu kalender boleh dipakai untuk beberapa tempat.</p>
            <div className="grid gap-3 sm:grid-cols-2">{Object.entries(d.lokasi).map(([l, x]) => isian(l, x.nama))}</div>
            <Pesan jenis={pesan?.galat ? 'galat' : 'ok'}>{pesan?.galat || pesan?.ok}</Pesan>
            <Tombol type="submit" disabled={!Object.keys(ubah).length}>Simpan</Tombol>
          </form>
        </Kartu>
      )}
    </>
  );
}

const ISI = { 'hari-ini': HariIni, semua: Semua, kalender: Kalender, kelompok: Kelompok, jarak: Jarak, setelan: Setelan };

export default function Kelas({ tab }) {
  const { saya } = useStaf();
  const r = useData('/kelas');
  const [form, setForm] = useState(null);
  const [pesan, setPesan] = useState(null);
  const { muat } = r;
  // server mengirim lokasi menurut abjad
  const d = useMemo(() => r.data && { ...r.data, lokasi: Object.fromEntries(['online', 'w1', 'w2', 'siswa'].map((l) => [l, r.data.lokasi[l]])) }, [r.data]);
  const tambah = useCallback((pra) => setForm({ pra }), []);
  const ubah = useCallback((sesi) => setForm({ sesi }), []);
  const basi = useMemo(() => d?.sinkron?.waktu && Date.now() - Date.parse(d.sinkron.waktu) > 6 * 3600000, [d]);
  const Tab = ISI[tab], [judul, sorot] = JUDUL[tab];
  const selesai = (h, tentor) => {
    setForm(null);
    setPesan(h.google.ok ? { ok: tentor?.email ? `Tersimpan. Undangan Google Calendar dikirim ke ${tentor.nama}.` : 'Tersimpan. Belum ada undangan karena tentor atau emailnya kosong.' }
      : { galat: `Sesinya tersimpan, tapi belum masuk Google Calendar. ${h.google.pesan}` });
    muat();
  };
  return (
    <Bingkai judul={judul} sorot={sorot}>
      <Status {...r} onUlang={muat} />
      {pesan && <Pesan jenis={pesan.galat ? 'galat' : 'ok'}>{pesan.galat || pesan.ok}</Pesan>}
      {basi && <Pesan>Jadwal dari Google terakhir dibaca {hariPendek(Date.parse(d.sinkron.waktu))}. Buka Jadwal, Sinkron, untuk memperbaruinya.</Pesan>}
      {d && !saya.aktif && <Pesan>Portal belum diaktifkan, jadi Manager dan tentor belum bisa melihat halaman ini. Nyalakan di HRD, Setelan.</Pesan>}
      {d && <Tab d={d} muat={muat} onTambah={tambah} onUbah={ubah} />}
      {d && form && <FormSesi d={d} {...form} onTutup={() => setForm(null)} onSimpan={selesai} />}
    </Bingkai>
  );
}
