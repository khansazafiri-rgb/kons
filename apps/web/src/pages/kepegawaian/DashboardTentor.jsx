// Dashboard Tentor: beban jadwal, poin, reschedule, pencocokan nama.
import React, { useMemo, useState } from 'react';
import { kirim, pesanGalat, useData, waktu } from '@/lib/kepegawaian';
import { Angka, Bingkai, Chip, Isian, Kartu, KELAS_ISIAN, Lencana, Pesan, Status, Tombol } from './ui';

/** Job [mulai, selesai, kelas, topik, jenis, lokasi, url, catatan, bentrok]. Tanpa tanggal hanya dihitung di semester berjalan. */
function hitung(t, r, now) {
  let sudah = 0;
  let akan = 0;
  let belum = 0;
  t.jobs.forEach((j) => {
    if (!j[0]) { if (r.id === 'sem') belum += 1; } else if (j[0] >= r.dari && j[0] < r.sampai) { if (j[1] <= now) sudah += 1; else akan += 1; }
  });
  const n = sudah + akan + belum;
  const kap = Math.round(t.kap * r.minggu);
  return { sudah, akan: akan + belum, n, kap, pct: kap ? (n / kap) * 100 : n ? 999 : 0 };
}
function beban(o, t) {
  if (!t.kap) return o.n ? ['Lewat kapasitas', 'bg-red-100 text-red-700'] : ['Tidak menerima job', 'bg-stone-200 text-stone-600'];
  if (o.pct > 100.01) return ['Lewat kapasitas', 'bg-red-100 text-red-700'];
  if (o.pct >= 80) return ['Penuh', 'bg-orange-100 text-orange-800'];
  return o.n ? ['Masih bisa', 'bg-green-100 text-green-800'] : ['Belum ada job', 'bg-stone-200 text-stone-600'];
}

const Job = ({ j }) => (
  <li className="py-1.5 text-xs text-stone-600">
    <b className="text-stone-800">{j[0] ? waktu(j[0]) : 'Belum bertanggal'}</b> · {[j[2], j[3], j[4], j[5]].filter(Boolean).join(' · ')}
    {j[8] ? <Lencana warna="ml-1 bg-red-100 text-red-700">bentrok</Lencana> : null}
    {j[6] && <a className="ml-1 underline" href={j[6]} target="_blank" rel="noreferrer">buka</a>}
    {j[7] && <span className="block text-stone-400">{j[7]}</span>}
  </li>
);

function Kapasitas({ t, onSimpan }) {
  const [nilai, setNilai] = useState(t.kapKhusus ? String(t.kap) : '');
  const [catatan, setCatatan] = useState(t.kapCat);
  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); onSimpan('/dash/kapasitas', { tentor: t.kunci, nilai, catatan }); }}>
      <Isian label="Kapasitas per minggu" ket="Kosong = bawaan">
        <input className={`${KELAS_ISIAN} w-24`} inputMode="decimal" value={nilai} onChange={(e) => setNilai(e.target.value)} />
      </Isian>
      <Isian label="Catatan"><input className={KELAS_ISIAN} value={catatan} onChange={(e) => setCatatan(e.target.value)} /></Isian>
      <Tombol kecil type="submit">Simpan</Tombol>
    </form>
  );
}

function Tentor({ d, bisaInput, aksi }) {
  const [idRentang, setRentang] = useState('minggu');
  const [buka, setBuka] = useState('');
  const [cari, setCari] = useState('');
  const r = d.rentang.find((x) => x.id === idRentang);
  const semua = d.tentor.map((t) => ({ t, o: hitung(t, r, d.now) }));
  const jumlah = (k) => semua.reduce((a, x) => a + x.o[k], 0);
  const kap = jumlah('kap');
  const tampil = semua.filter((x) => `${x.t.nama} ${x.t.bidang} ${x.t.cluster.join(' ')}`.toLowerCase().includes(cari.toLowerCase()))
    .sort((a, b) => b.o.pct - a.o.pct || a.t.nama.localeCompare(b.t.nama));
  return (
    <>
      <div className="flex flex-wrap gap-1.5">
        {d.rentang.map((x) => <Tombol key={x.id} kecil gaya={x.id === idRentang ? 'utama' : 'garis'} onClick={() => setRentang(x.id)}>{x.label}</Tombol>)}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Angka label="Occupancy" nilai={kap ? `${Math.round((jumlah('n') / kap) * 100)}%` : '–'} ket={`${jumlah('n')} job / ${kap} kapasitas`} />
        <Angka label="Sudah diajar" nilai={jumlah('sudah')} />
        <Angka label="Akan datang" nilai={jumlah('akan')} />
        <Angka label="Lewat kapasitas" nilai={semua.filter((x) => beban(x.o, x.t)[0] === 'Lewat kapasitas').length} ket="tentor" />
      </div>
      <input aria-label="Cari tentor" className={KELAS_ISIAN} placeholder="Cari nama / bidang / cluster" value={cari} onChange={(e) => setCari(e.target.value)} />
      <Kartu>
        <ul className="divide-y divide-alba-200">
          {tampil.map(({ t, o }) => {
            const [label, warna] = beban(o, t);
            return (
              <li key={t.kunci} className="py-3">
                <button type="button" aria-expanded={buka === t.kunci} className="w-full text-left" onClick={() => setBuka(buka === t.kunci ? '' : t.kunci)}>
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold text-stone-800">{t.nama}</span>
                    <span className="flex flex-wrap items-center gap-1.5">
                      {(t.poin > 0 || t.tunggu > 0) && (
                        <Lencana warna={t.poin >= 3 ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-orange-800'}>
                          {t.poin} poin · {t.tingkat.label}{t.tunggu ? ` (+${t.tunggu} menunggu)` : ''}
                        </Lencana>
                      )}
                      <Lencana warna={warna}>{label}</Lencana>
                      <span className="text-xs font-bold text-stone-600">{o.n}/{o.kap}</span>
                    </span>
                  </span>
                  <span className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-alba-200">
                    <span className="bg-maroon-600" style={{ width: `${(o.sudah / Math.max(o.kap, o.n, 1)) * 100}%` }} />
                    <span className="bg-gold-600" style={{ width: `${(o.akan / Math.max(o.kap, o.n, 1)) * 100}%` }} />
                  </span>
                  <span className="mt-1 block text-[11px] text-stone-400">{[t.bidang, t.cluster.join(', '), t.offline].filter(Boolean).join(' · ')}</span>
                </button>
                {buka === t.kunci && (
                  <div className="mt-3 space-y-3 rounded-xl bg-alba-100 p-3">
                    {bisaInput && <Kapasitas t={t} onSimpan={aksi} />}
                    {t.daftarPoin.length > 0 && (
                      <ul className="text-xs text-stone-600">{t.daftarPoin.map((p, i) => <li key={`${p.tgl}${i}`}>{p.tgl} · {p.jenis} · {p.poin} poin</li>)}</ul>
                    )}
                    <ul className="max-h-72 divide-y divide-alba-200 overflow-y-auto">
                      {!t.jobs.length && <li className="text-xs text-stone-500">Belum ada jadwal.</li>}
                      {t.jobs.map((j, i) => <Job key={`${j[0]}${i}`} j={j} />)}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Kartu>
    </>
  );
}

const RS_KOSONG = { tentor: '', kelas: '', topik: '', jadwal: '', aju: '', pihak: 'Tentor', alasan: '', jelas: '', bukti: '', lapor: false, baru: '', pengganti: '' };
// <input type="datetime-local"> memakai "T"; server memakai spasi. Jam dibaca sebagai WIB.
const keServer = (f) => ({ ...f, jadwal: f.jadwal.replace('T', ' '), aju: f.aju.replace('T', ' '), baru: f.baru.replace('T', ' ') });

function FormReschedule({ d, onSelesai }) {
  const [f, setF] = useState(RS_KOSONG);
  const [pratinjau, setPratinjau] = useState(null);
  const [pesan, setPesan] = useState(null);
  const [sibuk, setSibuk] = useState(false);
  const set = (k) => (v) => { setPratinjau(null); setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v })); };

  const periksa = async () => {
    try {
      const r = await kirim('/dash/nilai', keServer(f));
      setPratinjau(r);
      setPesan(r.salah ? { galat: r.salah } : null);
    } catch (e) {
      setPesan({ galat: pesanGalat(e) });
    }
  };
  const simpan = async (e) => {
    e.preventDefault();
    setSibuk(true);
    try {
      const r = await kirim('/dash/reschedule', keServer(f));
      setF(RS_KOSONG);
      setPratinjau(null);
      setPesan({ ok: `${r.id} tersimpan (${r.status}, usulan ${r.poin} poin).${r.email ? `\n${r.email}` : ''}` });
      onSelesai();
    } catch (err) {
      setPesan({ galat: pesanGalat(err) });
    } finally {
      setSibuk(false);
    }
  };
  const isian = (k, label, props = {}, ket) => (
    <Isian label={label} ket={ket}><input className={KELAS_ISIAN} value={f[k]} onChange={set(k)} {...props} /></Isian>
  );
  return (
    <Kartu judul="Catat reschedule">
      <form onSubmit={simpan} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Isian label="Tentor">
            <select className={KELAS_ISIAN} value={f.tentor} onChange={set('tentor')} required>
              <option value="">Pilih tentor</option>
              {d.tentor.map((t) => <option key={t.kunci} value={t.kunci}>{t.nama}</option>)}
            </select>
          </Isian>
          {isian('kelas', 'Kelas', { required: true })}
          {isian('topik', 'Topik')}
          {isian('jadwal', 'Jadwal asli (WIB)', { type: 'datetime-local', required: true })}
          {isian('aju', 'Waktu pengajuan (WIB)', { type: 'datetime-local', required: true })}
          {isian('baru', 'Jadwal baru (opsional)', { type: 'datetime-local' })}
        </div>
        <Chip label="Diminta oleh" opsi={d.boot.pihak} nilai={f.pihak} onPilih={set('pihak')} />
        {f.pihak === 'Tentor' && (
          <>
            <Chip label="Alasan" opsi={d.boot.alasan} nilai={f.alasan} onPilih={set('alasan')} />
            {d.boot.lapor.includes(f.alasan) && (
              <label className="flex items-center gap-2 text-sm text-stone-600">
                <input type="checkbox" checked={f.lapor} onChange={(e) => { setPratinjau(null); setF((x) => ({ ...x, lapor: e.target.checked })); }} />
                Sudah lapor sesuai ketentuan (dengan bukti)
              </label>
            )}
          </>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {isian('jelas', 'Penjelasan')}
          {isian('bukti', 'Link bukti (https://)', { type: 'url' })}
          {isian('pengganti', 'Tentor pengganti')}
        </div>
        {pratinjau && !pratinjau.salah && (
          <Pesan>{`Usulan ${pratinjau.poin} poin · ${pratinjau.status} · ${pratinjau.dasar} (${pratinjau.selisih} jam sebelum jadwal)`}</Pesan>
        )}
        <Pesan jenis={pesan?.galat ? 'galat' : 'ok'}>{pesan?.galat || pesan?.ok}</Pesan>
        <div className="flex gap-2">
          <Tombol gaya="garis" onClick={periksa}>Cek poin</Tombol>
          <Tombol type="submit" disabled={sibuk}>Simpan</Tombol>
        </div>
      </form>
    </Kartu>
  );
}

function BarisRs({ r, d, aksi }) {
  const [poin, setPoin] = useState(String(r.usul));
  const [catatan, setCatatan] = useState('');
  const hrd = d.aku.peran === 'HRD';
  const tunggu = r.status === d.boot.status.tunggu;
  const bisaBatal = d.aku.peran !== 'Lihat' && (tunggu || r.status === d.boot.status.tercatat);
  const putuskan = (setuju) => {
    if (!window.confirm(setuju ? `Setujui ${r.id} dengan ${poin} poin untuk ${r.tentor}?` : `Batalkan poin ${r.id}?`)) return;
    aksi(`/dash/reschedule/${r.id}/putuskan`, { setuju, poin: Number(poin), catatan });
  };
  return (
    <li className="py-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold text-stone-800">{r.id} · {r.tentor}</p>
        <span><Lencana>{r.status}</Lencana> <span className="text-xs font-bold text-stone-600">{r.final ?? r.usul} poin{r.final == null && tunggu ? ' (usulan)' : ''}</span></span>
      </div>
      <p className="text-xs text-stone-600">{r.kelas}{r.topik ? ` · ${r.topik}` : ''} · jadwal {waktu(r.jadwal)} · diajukan {waktu(r.aju)} ({r.selisih} jam sebelumnya)</p>
      <p className="text-xs text-stone-500">{r.pihak} · {r.alasan}{r.jelas ? `: ${r.jelas}` : ''}{r.pengganti ? ` · pengganti ${r.pengganti}` : ''}{r.baru ? ` · jadwal baru ${waktu(r.baru)}` : ''}</p>
      <p className="text-xs text-stone-400">{r.dasar} · dicatat {r.oleh}{r.diputus ? ` · diputus ${r.diputus}` : ''}{r.catHrd ? ` · ${r.catHrd}` : ''}</p>
      {/^https?:\/\//.test(r.bukti) && <a className="text-xs underline" href={r.bukti} target="_blank" rel="noreferrer">Bukti</a>}
      {tunggu && <p className="text-[11px] text-stone-400">Batas klarifikasi tentor: {waktu(r.klarifikasi)}</p>}
      {hrd && tunggu && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input aria-label="Poin" className={`${KELAS_ISIAN} w-20`} inputMode="numeric" value={poin} onChange={(e) => setPoin(e.target.value)} />
          <input aria-label="Catatan HRD" className={`${KELAS_ISIAN} max-w-xs`} placeholder="Catatan HRD" value={catatan} onChange={(e) => setCatatan(e.target.value)} />
          <Tombol kecil onClick={() => putuskan(true)}>Setujui</Tombol>
          <Tombol kecil gaya="bahaya" onClick={() => putuskan(false)}>Tanpa poin</Tombol>
        </div>
      )}
      {bisaBatal && (
        <button type="button" className="mt-1 text-xs font-bold text-red-700 underline"
          onClick={() => window.confirm(`Batalkan ${r.id} karena salah input?`) && aksi(`/dash/reschedule/${r.id}/batal`)}>
          Salah input, batalkan
        </button>
      )}
    </li>
  );
}

function Reschedule({ d, aksi, muat }) {
  const [saring, setSaring] = useState('');
  const daftar = d.rs.filter((r) => !saring || r.status === saring);
  return (
    <>
      {d.aku.peran !== 'Lihat' && <FormReschedule d={d} onSelesai={muat} />}
      <div className="flex flex-wrap gap-1.5">
        {['', ...Object.values(d.boot.status)].map((s) => (
          <Tombol key={s} kecil gaya={saring === s ? 'utama' : 'garis'} onClick={() => setSaring(s)}>{s || 'Semua'}</Tombol>
        ))}
      </div>
      <Kartu>
        {!daftar.length && <p className="text-sm text-stone-500">Belum ada data.</p>}
        <ul className="divide-y divide-alba-200">{daftar.map((r) => <BarisRs key={r.id} r={r} d={d} aksi={aksi} />)}</ul>
      </Kartu>
    </>
  );
}

function Cek({ d, aksi }) {
  const bisa = d.aku.peran !== 'Lihat';
  return (
    <>
      <Kartu judul="Nama yang belum dikenali">
        {!d.ragu.length && <p className="text-sm text-stone-500">Semua nama sudah cocok.</p>}
        <ul className="divide-y divide-alba-200">
          {d.ragu.map((x) => (
            <li key={x.tulis} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <span className="text-stone-700"><b>{x.tulis}</b> · {x.n} job <span className="block text-xs text-stone-400">{x.contoh}</span></span>
              {bisa && (
                <select aria-label={`Cocokkan ${x.tulis}`} className={`${KELAS_ISIAN} max-w-xs`} value=""
                  onChange={(e) => e.target.value && aksi('/dash/alias', { tulis: x.tulis, tentor: e.target.value })}>
                  <option value="">Cocokkan dengan…</option>
                  <option value="-">Bukan tentor</option>
                  {d.tentor.map((t) => <option key={t.kunci} value={t.kunci}>{t.nama}</option>)}
                </select>
              )}
            </li>
          ))}
        </ul>
      </Kartu>
      {d.otomatis.length > 0 && (
        <Kartu judul="Dicocokkan otomatis">
          <ul className="space-y-1 text-xs text-stone-600">
            {d.otomatis.map((x, i) => <li key={`${x.tulis}${i}`}>{x.tulis} → {x.nama}{x.n ? ` (${x.n} job)` : ''}</li>)}
          </ul>
        </Kartu>
      )}
      <Kartu judul="Jadwal mendatang tanpa tentor">
        <ul className="divide-y divide-alba-200">{d.kosong.map((j, i) => <Job key={`${j[0]}${i}`} j={j} />)}</ul>
        {!d.kosong.length && <p className="text-sm text-stone-500">Tidak ada.</p>}
      </Kartu>
    </>
  );
}

export default function DashboardTentor() {
  const { data: d, galat, memuat, muat } = useData('/dash');
  const [tab, setTab] = useState('tentor');
  const [pesan, setPesan] = useState(null);
  const [sibuk, setSibuk] = useState(false);
  const bisaInput = d && d.aku.peran !== 'Lihat';

  const aksi = async (path, body) => {
    setPesan(null);
    try {
      const r = await kirim(path, body);
      if (r.email) setPesan({ ok: r.email });
      await muat();
    } catch (e) {
      setPesan({ galat: pesanGalat(e) });
    }
  };
  const sinkron = async () => {
    setSibuk(true);
    setPesan(null);
    try {
      const r = await kirim('/dash/sinkron');
      if (!r.ok) setPesan({ galat: r.pesan });
      await muat();
    } catch (e) {
      setPesan({ galat: pesanGalat(e) });
    } finally {
      setSibuk(false);
    }
  };
  const tabs = useMemo(() => [['tentor', 'Tentor'], ['reschedule', 'Reschedule'], ['cek', 'Cek nama']], []);

  return (
    <Bingkai judul="Dashboard Tentor" tab={d && tabs} aktif={tab} onTab={setTab} lebar="max-w-5xl"
      keterangan={d && `${d.aku.nama} · ${d.aku.peran}`}>
      <Status memuat={memuat} galat={galat} data={d} onUlang={muat} />
      {d && (
        <>
          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
            <span>Jadwal terakhir dibaca: {d.sinkron ? waktu(Date.parse(d.sinkron.waktu)) : 'belum pernah'}</span>
            {bisaInput && <Tombol kecil gaya="garis" disabled={sibuk} onClick={sinkron}>{sibuk ? 'Membaca…' : 'Baca ulang jadwal'}</Tombol>}
          </div>
          {d.sinkron?.kendala?.length > 0 && <Pesan>{d.sinkron.kendala.join('\n')}</Pesan>}
          <Pesan jenis={pesan?.galat ? 'galat' : 'info'}>{pesan?.galat || pesan?.ok}</Pesan>
          {tab === 'tentor' && <Tentor d={d} bisaInput={bisaInput} aksi={aksi} />}
          {tab === 'reschedule' && <Reschedule d={d} aksi={aksi} muat={muat} />}
          {tab === 'cek' && <Cek d={d} aksi={aksi} />}
        </>
      )}
    </Bingkai>
  );
}
