import React, { useCallback, useEffect, useState } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import useUrlState from '@/lib/useUrlState';
import { NAMA_JENIS, rupiah } from '@/lib/les';
import LesSemester from './LesSemester';

// Dashboard Admin -> Pendaftaran Les
//
//   Pesanan        : periksa bukti, terima atau tolak
//   Akses Web      : sistem kunci / aturan otomatis, pengecualian, kunci per siswa
//   Isi Formulir   : harga, paket, rekening, syarat, Telegram, buka/tutup
//   Ganti Semester : habiskan masa aktif akun lama (LesSemester.jsx)

const JENIS = ['teori', 'reviewTeori', 'reviewPraktikum'];
const FITUR = [['ppt', 'Baca PPT'], ['latihan', 'Soal tiap BAB'], ['tahunan', 'Soal tahun sebelumnya']];
const isian = 'rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm';
const kartu = 'rounded-xl border border-stone-200 bg-white p-4';
const utama = 'rounded-lg bg-maroon-600 text-alba-50 text-sm font-semibold px-4 py-2 disabled:opacity-50';
const tipis = 'rounded-lg border border-maroon-200 text-maroon-600 text-sm font-semibold px-3 py-1.5 disabled:opacity-50';
const pesanGalat = (e) => e?.response?.message || e?.message || 'Gagal.';
const salin = (x) => JSON.parse(JSON.stringify(x));

// ---------------------------------------------------------------- Pesanan

function Pesanan({ namaMapel }) {
  const [status, setStatus] = useState('menunggu');
  const [list, setList] = useState(null);
  const [buka, setBuka] = useState('');
  const [sibuk, setSibuk] = useState('');
  const [msg, setMsg] = useState('');

  const muat = useCallback(() => {
    pb.collection('les_orders')
      .getFullList({ filter: pb.filter('status = {:s}', { s: status }), sort: '-created', expand: 'user' })
      .then(setList)
      .catch((e) => { setList([]); setMsg(pesanGalat(e)); });
  }, [status]);
  useEffect(() => { setList(null); muat(); }, [muat]);

  const lihat = async (o, field) => {
    const w = window.open('', '_blank');
    try {
      const token = await pb.files.getToken();
      const url = pb.files.getURL(o, o[field], { token });
      if (w) { w.opener = null; w.location = url; } else window.location.href = url;
    } catch (e) {
      w?.close();
      setMsg(pesanGalat(e));
    }
  };

  const proses = async (o, aksi) => {
    let tanya = aksi === 'terima'
      ? `Terima pendaftaran ${o.nama}? Akunnya langsung bisa dipakai dan akses webnya diisi sesuai aturan.`
      : `Tolak pendaftaran ${o.nama}? Akun yang belum pernah aktif akan dihapus.`;
    if (o.program === 'kunci') tanya = `${aksi === 'terima' ? 'Terima' : 'Tolak'} pembelian kunci ${o.nama} (${rupiah(o.total)})?`;
    if (!window.confirm(tanya)) return;
    setSibuk(o.id); setMsg('');
    try {
      await pb.send(`/api/les/pesanan/${o.id}/proses`, { method: 'POST', body: { aksi } });
      muat();
    } catch (e) { setMsg(pesanGalat(e)); }
    setSibuk('');
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {[['menunggu', 'Menunggu'], ['diterima', 'Diterima'], ['ditolak', 'Ditolak']].map(([v, l]) => (
          <button key={v} type="button" onClick={() => setStatus(v)} className={status === v ? utama : tipis}>{l}</button>
        ))}
        <button type="button" className={tipis} onClick={muat}>Muat ulang</button>
      </div>
      {msg && <p role="alert" className="text-sm rounded-lg bg-red-50 border border-red-200 text-red-700 px-3 py-2">{msg}</p>}
      {list === null && <p className="text-sm text-stone-500">Memuat…</p>}
      {list?.length === 0 && <p className="text-sm text-stone-500">Tidak ada pendaftaran di sini.</p>}
      {list?.map((o) => {
        const d = o.data || {};
        const akses = o.expand?.user?.webAccess?.mapel || {};
        const wa = String(o.wa || '').replace(/\D/g, '').replace(/^0/, '62');
        return (
          <article key={o.id} className={kartu}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold">{o.nama} <span className="font-normal text-stone-500">· {o.loginId}</span></h3>
                <p className="text-xs text-stone-500">
                  PCV-{o.id.slice(0, 6).toUpperCase()} · {o.created.slice(0, 10)} · {o.program === 'kunci' ? 'Beli kunci' : o.program === 'reguler' ? 'Reguler' : `Privat ${d.jumlahOrang} orang, ${d.mode}`}
                  {o.groupName ? ` · kelompok ${o.groupName}` : ''}{d.daftarUlang ? ' · daftar ulang' : ''}
                </p>
              </div>
              <b className="text-maroon-700">{rupiah(o.total)}</b>
            </div>
            <ul className="mt-2 text-sm">
              {(d.paket || []).map((p) => <li key={p.id}>{p.nama}: {(p.mapel || []).map(namaMapel).join(', ')}</li>)}
              {(d.items || []).map((i) => <li key={i.subjectId + (i.jenis || '')}>{i.mapel}, {o.program === 'kunci' ? 'kunci' : NAMA_JENIS[i.jenis]} × {i.jumlah}</li>)}
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={tipis} onClick={() => lihat(o, 'bukti')}>Bukti transfer</button>
              {o.follow && <button type="button" className={tipis} onClick={() => lihat(o, 'follow')}>Bukti follow</button>}
              {wa && <a className={tipis} target="_blank" rel="noopener noreferrer" href={`https://wa.me/${wa}`}>WhatsApp</a>}
              <button type="button" className={tipis} aria-expanded={buka === o.id} onClick={() => setBuka(buka === o.id ? '' : o.id)}>Detail <ChevronDown size={13} className="inline" /></button>
              {o.status === 'menunggu' && (
                <>
                  <button type="button" className={utama} disabled={sibuk === o.id} onClick={() => proses(o, 'terima')}>Terima</button>
                  <button type="button" className={tipis} disabled={sibuk === o.id} onClick={() => proses(o, 'tolak')}>Tolak</button>
                </>
              )}
            </div>
            {buka === o.id && (
              <dl className="mt-3 grid sm:grid-cols-2 gap-x-6 gap-y-1 text-sm border-t border-stone-100 pt-3">
                {[
                  ['Email', o.email], ['WhatsApp', o.wa], ['Kampus', d.kampusNama], ['Angkatan', d.angkatan], ['Semester sekarang', d.semesterSekarang || '-'],
                  ['Tahu PCV dari', d.tahuDari], ['Pemilik rekening', d.pemilik], ['Bank asal', d.bankAsal], ['Tempat offline', d.tempat], ['Jarak dari FK UNAIR', { dekat: 'Kurang dari 8 km', jauh: 'Lebih dari 8 km' }[d.zona]],
                  ['Tentor diinginkan', d.catatan?.tentor], ['Mekanisme les', d.catatan?.mekanisme], ['Harapan', d.catatan?.harapan],
                  ['Materi teori', (d.items || []).flatMap((i) => (i.bab || []).map((b) => `${b.judul} (${b.kali}×)`)).join(', ')],
                  ['Akses web sekarang', Object.entries(akses).map(([id, a]) => `${namaMapel(id)}: ${a.sebab}`).join('; ')],
                  ['Diproses oleh', o.diprosesOleh],
                ].filter(([, v]) => v).map(([k, v]) => (
                  <div key={k}><dt className="inline text-stone-500">{k}: </dt><dd className="inline">{v}</dd></div>
                ))}
              </dl>
            )}
          </article>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- Akses Web

function PilihTahunan({ bab, nilai, ubah, label }) {
  const pilih = Array.isArray(nilai);
  return (
    <div>
      <select
        className={isian}
        aria-label={label}
        value={pilih ? 'pilih' : 'semua'}
        onChange={(e) => ubah(e.target.value === 'pilih' ? bab.map((b) => b.id) : null)}
      >
        <option value="semua">Semua tahun/paket</option>
        <option value="pilih">Pilih yang boleh</option>
      </select>
      {pilih && (
        <div className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-stone-200 p-2 space-y-1">
          {bab.length === 0 && <p className="text-xs text-stone-500">Belum ada BAB soal tahun sebelumnya.</p>}
          {bab.map((b) => (
            <label key={b.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={nilai.includes(b.id)} onChange={(e) => ubah(e.target.checked ? [...nilai, b.id] : nilai.filter((x) => x !== b.id))} />
              {b.title}
            </label>
          ))}
          <p className="text-xs text-stone-500">{nilai.length} dipilih. BAB yang ditambahkan nanti tidak ikut terbuka sampai dicentang.</p>
        </div>
      )}
    </div>
  );
}

function KunciSiswa({ siswa, namaMapel, mapelIds }) {
  const [saldo, setSaldo] = useState(null);
  const [msg, setMsg] = useState('');
  const muat = useCallback(() => {
    pb.send(`/api/les/kunci/siswa?userId=${siswa.id}`, { method: 'GET', requestKey: null })
      .then((r) => setSaldo(r.saldo || {}))
      .catch((e) => setMsg(pesanGalat(e)));
  }, [siswa.id]);
  useEffect(() => { setSaldo(null); setMsg(''); muat(); }, [muat]);

  const atur = async (sid, tambah) => {
    setMsg('');
    try {
      await pb.send('/api/les/kunci/atur', { method: 'POST', body: { userId: siswa.id, subjectId: sid, tambah } });
      muat();
    } catch (e) { setMsg(pesanGalat(e)); }
  };

  const daftar = [...new Set([...Object.keys(saldo || {}), ...(siswa.teachingSubjects || [])])].filter((id) => mapelIds.includes(id) || saldo?.[id]);
  return (
    <div className="rounded-lg border border-stone-200 p-3">
      <p className="text-sm font-semibold">Kunci siswa ini</p>
      {saldo === null && !msg && <p className="text-xs text-stone-500">Memuat…</p>}
      {saldo && !daftar.length && <p className="text-xs text-stone-500">Belum ada mata kuliah.</p>}
      <ul className="mt-1 space-y-1.5">
        {saldo && daftar.map((id) => {
          const s = saldo[id];
          return (
            <li key={id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>
                {namaMapel(id)}: <b>sisa {s?.sisa || 0}</b>
                {s && <span className="text-xs text-stone-500"> · teori {s.gratisTeori} ({s.topik}/{s.total}), review {s.gratisReview}, beli {s.beli + s.bawaan}, admin {s.tambahan}, terpakai {s.terpakai}</span>}
              </span>
              <span className="flex gap-1">
                <button type="button" className={tipis} aria-label={`Kurangi kunci ${namaMapel(id)}`} onClick={() => atur(id, -1)}>−1</button>
                <button type="button" className={tipis} aria-label={`Tambah kunci ${namaMapel(id)}`} onClick={() => atur(id, 1)}>+1</button>
              </span>
            </li>
          );
        })}
      </ul>
      {msg && <p className="text-xs text-red-700 mt-1">{msg}</p>}
    </div>
  );
}

function PerSiswa({ mapelIds, namaMapel, babTahunan, pakaiKunci }) {
  const [cari, setCari] = useState('');
  const [hasil, setHasil] = useState([]);
  const [siswa, setSiswa] = useState(null);
  const [khusus, setKhusus] = useState({});
  const [msg, setMsg] = useState('');

  const cariSiswa = async (e) => {
    e.preventDefault();
    setSiswa(null); setMsg('');
    const q = cari.trim();
    if (!q) return;
    const r = await pb.collection('users').getList(1, 10, { filter: pb.filter("role = 'student' && (name ~ {:q} || userId ~ {:q})", { q }) });
    setHasil(r.items);
    if (!r.items.length) setMsg('Tidak ada siswa dengan nama atau Login ID itu.');
  };
  const pilih = (u) => { setSiswa(u); setKhusus(salin(u.aksesKhusus || {})); setHasil([]); setMsg(''); };

  const simpan = async () => {
    setMsg('Menyimpan…');
    const bersih = Object.fromEntries(Object.entries(khusus).filter(([, k]) => k.mode && k.mode !== 'ikut' || k.tahunan !== undefined));
    try {
      await pb.collection('users').update(siswa.id, { aksesKhusus: bersih });
      await pb.send('/api/les/hitung-ulang', { method: 'POST', body: { userId: siswa.id } });
      pilih(await pb.collection('users').getOne(siswa.id));
      setMsg('Tersimpan.');
    } catch (err) { setMsg(pesanGalat(err)); }
  };

  const set = (id, patch) => setKhusus((k) => {
    const baru = { ...(k[id] || {}), ...patch };
    if (baru.tahunan === undefined) delete baru.tahunan;
    return { ...k, [id]: baru };
  });

  return (
    <div className={kartu}>
      <h3 className="font-semibold">Pengecualian per siswa</h3>
      <p className="text-xs text-stone-500 mb-3">Untuk kasus khusus: buka penuh, tutup, atau atur sendiri soal tahunan satu siswa.</p>
      <form onSubmit={cariSiswa} className="flex gap-2">
        <input className={`${isian} flex-1`} placeholder="Nama atau Login ID siswa" value={cari} onChange={(e) => setCari(e.target.value)} />
        <button className={utama}>Cari</button>
      </form>
      <ul className="mt-2">
        {hasil.map((u) => <li key={u.id}><button type="button" className="text-sm text-maroon-600 underline py-1" onClick={() => pilih(u)}>{u.name} · {u.userId}</button></li>)}
      </ul>
      {siswa && (
        <div className="mt-3 space-y-3">
          <p className="text-sm font-semibold">{siswa.name} · {siswa.userId}</p>
          {pakaiKunci && <KunciSiswa siswa={siswa} namaMapel={namaMapel} mapelIds={mapelIds} />}
          {mapelIds.map((id) => {
            const k = khusus[id] || {};
            const a = siswa.webAccess?.mapel?.[id];
            const terbuka = (siswa.teachingSubjects || []).includes(id);
            return (
              <div key={id} className="grid sm:grid-cols-3 gap-2 items-start border-t border-stone-100 pt-2">
                <div>
                  <p className="text-sm font-semibold">{namaMapel(id)}</p>
                  <p className="text-xs text-stone-500">Sekarang: {a ? a.sebab : terbuka ? 'dibuka manual' : 'tertutup'}</p>
                </div>
                <select className={isian} aria-label={`Akses ${namaMapel(id)}`} value={k.mode || 'ikut'} onChange={(e) => set(id, { mode: e.target.value })}>
                  <option value="ikut">Ikut aturan</option>
                  <option value="buka">Buka penuh</option>
                  <option value="tutup">Tutup</option>
                </select>
                {k.mode !== 'tutup' && (
                  <div>
                    <label className="flex items-center gap-2 text-sm mb-1">
                      <input type="checkbox" checked={k.tahunan !== undefined} onChange={(e) => set(id, { tahunan: e.target.checked ? null : undefined })} />
                      Atur soal tahunan sendiri
                    </label>
                    {k.tahunan !== undefined && <PilihTahunan bab={babTahunan[id] || []} nilai={k.tahunan} ubah={(v) => set(id, { tahunan: v })} label={`Soal tahunan ${namaMapel(id)}`} />}
                  </div>
                )}
              </div>
            );
          })}
          <button type="button" className={utama} onClick={simpan}>Simpan untuk siswa ini</button>
        </div>
      )}
      {msg && <p className="text-sm mt-2">{msg}</p>}
    </div>
  );
}

function AksesWeb({ cfg, ubah, simpan, sibuk, mapelIds, namaMapel, babTahunan }) {
  const a = cfg.aturan;
  const set = (patch) => ubah({ ...cfg, aturan: { ...a, ...patch } });
  const setMapel = (id, patch) => set({ matkul: { ...a.matkul, [id]: { ...(a.matkul?.[id] || {}), ...patch } } });
  const setProgram = (p, patch) => set({ program: { ...a.program, [p]: { ...a.program[p], ...patch } } });
  const modeKunci = a.mode === 'kunci';
  const k = a.kunci || {};
  const setKunci = (patch) => set({ kunci: { ...k, ...patch } });
  const programPakaiKunci = (p) => modeKunci && k.program?.[p] !== false;

  return (
    <div className="space-y-4">
      <div className={kartu}>
        <h3 className="font-semibold">Cara membuka soal tahun sebelumnya</h3>
        {[['kunci', 'Sistem kunci: 1 kunci membuka 1 paket; PPT dan cicil BAB hanya untuk materi teori yang diambil'], ['paket', 'Aturan lama: akses penuh setelah minimal sekian pertemuan']].map(([v, l]) => (
          <label key={v} className="flex items-start gap-2 text-sm mt-2">
            <input type="radio" name="mode-akses" className="mt-1" checked={(a.mode === 'kunci' ? 'kunci' : 'paket') === v} onChange={() => set({ mode: v })} /> {l}
          </label>
        ))}
        {modeKunci && (
          <div className="mt-3 space-y-2 border-t border-stone-100 pt-3">
            <label className="flex flex-wrap items-center gap-2 text-sm">
              1 kunci gratis setiap materi teori mencapai
              <input type="number" min="1" max="100" className={`${isian} w-20`} value={k.persen ?? 25} onChange={(e) => setKunci({ persen: Number(e.target.value) })} />
              % dari seluruh materi mata kuliah
            </label>
            <p className="text-xs text-stone-500">Setiap sesi review ujian yang dibeli juga memberi 1 kunci.</p>
            {[['reguler', 'Peserta reguler'], ['privat', 'Peserta privat']].map(([p, l]) => (
              <label key={p} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={programPakaiKunci(p)} onChange={(e) => setKunci({ program: { ...k.program, [p]: e.target.checked } })} /> {l} juga memakai kunci
              </label>
            ))}
          </div>
        )}
      </div>

      {!modeKunci && (
      <div className={kartu}>
        <h3 className="font-semibold">Aturan privat: kapan akses penuh?</h3>
        <label className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          Minimal
          <input type="number" min="0" className={`${isian} w-24`} value={a.minimal} onChange={(e) => set({ minimal: Number(e.target.value) })} />
          pertemuan dalam satu mata kuliah
        </label>
        <p className="mt-3 text-sm font-semibold">Yang dihitung sebagai pertemuan</p>
        <div className="flex flex-wrap gap-4 mt-1">
          {JENIS.map((j) => (
            <label key={j} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={a.hitung?.[j] !== false} onChange={(e) => set({ hitung: { ...a.hitung, [j]: e.target.checked } })} /> {NAMA_JENIS[j]}
            </label>
          ))}
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={a.akumulasi !== false} onChange={(e) => set({ akumulasi: e.target.checked })} />
          Jumlahkan pertemuan dari semua pembelian siswa itu
        </label>
        <p className="mt-3 text-sm font-semibold">Kalau belum mencapai minimal</p>
        {[['tidak', 'Belum dapat akses apa-apa'], ['materi', 'Dapat PPT dan soal BAB untuk materi yang diambil saja (tanpa soal tahun sebelumnya)']].map(([v, l]) => (
          <label key={v} className="flex items-center gap-2 text-sm mt-1">
            <input type="radio" name="kurang" checked={a.kurang === v} onChange={() => set({ kurang: v })} /> {l}
          </label>
        ))}
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-semibold text-maroon-600">Beda aturan untuk mata kuliah tertentu</summary>
          <div className="mt-2 space-y-2">
            {mapelIds.map((id) => (
              <div key={id} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="w-40">{namaMapel(id)}</span>
                <input type="number" min="0" className={`${isian} w-32`} placeholder={`ikut (${a.minimal})`} aria-label={`Minimal ${namaMapel(id)}`} value={a.matkul?.[id]?.minimal ?? ''} onChange={(e) => setMapel(id, { minimal: e.target.value === '' ? '' : Number(e.target.value) })} />
                <select className={isian} aria-label={`Kalau kurang ${namaMapel(id)}`} value={a.matkul?.[id]?.kurang || ''} onChange={(e) => setMapel(id, { kurang: e.target.value })}>
                  <option value="">Kalau kurang: ikut aturan umum</option>
                  <option value="tidak">Tidak dapat apa-apa</option>
                  <option value="materi">Materi yang diambil saja</option>
                </select>
              </div>
            ))}
          </div>
        </details>
      </div>
      )}

      {[['reguler', 'Peserta reguler', 'Mata kuliah yang dibuka mengikuti paket yang dibeli.'], ['privat', 'Peserta privat', modeKunci ? 'Berlaku untuk mata kuliah yang diambil.' : 'Berlaku untuk mata kuliah yang sudah memenuhi aturan di atas.']].map(([p, judul, ket]) => (
        <div key={p} className={kartu}>
          <h3 className="font-semibold">{judul}: dapat apa saja?</h3>
          <p className="text-xs text-stone-500">{ket}</p>
          <div className="flex flex-wrap gap-4 mt-3">
            {FITUR.map(([f, l]) => (
              <label key={f} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={a.program[p].fitur?.[f] !== false} onChange={(e) => setProgram(p, { fitur: { ...a.program[p].fitur, [f]: e.target.checked } })} /> {l}
              </label>
            ))}
          </div>
          {a.program[p].fitur?.tahunan !== false && !programPakaiKunci(p) && (
            <div className="mt-3 grid sm:grid-cols-2 gap-3">
              {mapelIds.map((id) => (
                <div key={id}>
                  <p className="text-sm font-semibold mb-1">Soal tahunan {namaMapel(id)}</p>
                  <PilihTahunan
                    label={`${judul}: soal tahunan ${namaMapel(id)}`}
                    bab={babTahunan[id] || []}
                    nilai={a.program[p].tahunan?.[id]}
                    ubah={(v) => {
                      const t = { ...(a.program[p].tahunan || {}) };
                      if (v === null) delete t[id]; else t[id] = v;
                      setProgram(p, { tahunan: t });
                    }}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      ))}

      <button type="button" className={utama} disabled={sibuk} onClick={() => simpan(true)}>Simpan &amp; terapkan ke semua siswa les</button>
      <PerSiswa mapelIds={mapelIds} namaMapel={namaMapel} babTahunan={babTahunan} pakaiKunci={modeKunci} />
    </div>
  );
}

// ---------------------------------------------------------------- Isi Formulir

function IsiFormulir({ cfg, ubah, simpan, sibuk, subjects, namaMapel }) {
  const [tes, setTes] = useState('');
  const tesTelegram = async () => {
    setTes('Menyimpan dan mengirim…');
    if (!(await simpan(false))) { setTes('Gagal menyimpan.'); return; }
    try {
      const r = await pb.send('/api/les/telegram/tes', { method: 'POST' });
      setTes(r.tombol ? 'Berhasil. Cek grupnya: tombol Terima/Tolak juga sudah siap.' : `Pesan terkirim, tapi tombol Terima/Tolak belum bisa: ${r.catatan}`);
    } catch (e) { setTes(pesanGalat(e)); }
  };
  const set = (patch) => ubah({ ...cfg, ...patch });
  const setList = (key, i, patch) => set({ [key]: cfg[key].map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const siap = cfg.rekening.nomor && cfg.tnc.trim();
  const mapelKampus = (k) => [...new Set(Object.values(k?.semester || {}).flat())];

  return (
    <div className="space-y-4">
      <div className={kartu}>
        <label className="flex items-center gap-2 font-semibold">
          <input type="checkbox" checked={!!cfg.buka} onChange={(e) => set({ buka: e.target.checked })} />
          Buka pendaftaran les (menggantikan halaman daftar web yang lama)
        </label>
        <p className="text-xs text-stone-500 mt-1">
          Selama belum dicentang, halaman daftar lama tetap dipakai. <a className="underline text-maroon-600" href="/daftar" target="_blank" rel="noopener noreferrer">Lihat formulirnya ↗</a>
        </p>
        {cfg.buka && !siap && <p className="text-sm text-red-700 mt-2">Nomor rekening dan syarat &amp; ketentuan masih kosong. Isi dulu sebelum dibuka.</p>}
      </div>

      <div className={`${kartu} grid sm:grid-cols-2 gap-3`}>
        {[['bank', 'Nama bank'], ['nomor', 'Nomor rekening'], ['atasNama', 'Atas nama']].map(([k, l]) => (
          <label key={k} className="text-sm">{l}<input className={`${isian} w-full mt-1`} value={cfg.rekening[k] || ''} onChange={(e) => set({ rekening: { ...cfg.rekening, [k]: e.target.value } })} /></label>
        ))}
        <label className="text-sm">WhatsApp admin (format 628…)<input className={`${isian} w-full mt-1`} value={cfg.wa || ''} onChange={(e) => set({ wa: e.target.value })} /></label>
        <label className="text-sm sm:col-span-2">Syarat &amp; ketentuan<textarea className={`${isian} w-full mt-1`} rows={8} value={cfg.tnc} onChange={(e) => set({ tnc: e.target.value })} /></label>
        <label className="text-sm sm:col-span-2">Pernyataan yang harus dicentang siswa (satu baris satu pernyataan)
          <textarea className={`${isian} w-full mt-1`} rows={5} value={(cfg.persetujuan || []).join('\n')} onChange={(e) => set({ persetujuan: e.target.value.split('\n') })} />
        </label>
      </div>

      <div className={`${kartu} space-y-2`}>
        <h3 className="font-semibold">Konfirmasi lewat Telegram</h3>
        <p className="text-xs text-stone-500">Pendaftaran dan pembelian kunci baru dikirim ke grup admin, lengkap dengan tombol Terima/Tolak. Semua anggota grup bisa menekan tombolnya.</p>
        <ol className="list-decimal pl-5 text-xs text-stone-500 space-y-0.5">
          <li>Di Telegram, buka <b>@BotFather</b>, kirim <b>/newbot</b>, lalu salin tokennya.</li>
          <li>Masukkan bot itu ke grup admin les.</li>
          <li>Isi token dan Chat ID grup di bawah, lalu tekan tombolnya.</li>
        </ol>
        <label className="block text-sm">Token Bot
          <input type="password" autoComplete="new-password" className={`${isian} w-full mt-1`} placeholder="123456789:AAH…" value={cfg.telegramBotToken || ''} onChange={(e) => set({ telegramBotToken: e.target.value })} />
        </label>
        <label className="block text-sm">Chat ID grup
          <input className={`${isian} w-full mt-1`} placeholder="-100…" value={cfg.telegramChatIds || ''} onChange={(e) => set({ telegramChatIds: e.target.value })} />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={tipis} disabled={sibuk} onClick={tesTelegram}>Simpan &amp; kirim pesan uji</button>
          {tes && <span role="status" className="text-xs text-stone-600">{tes}</span>}
        </div>
        <p className="text-xs text-stone-500">Chat ID kosong = notifikasi mati. Token kosong = memakai bot Peminjaman / Catatan Olimp yang sudah ada.</p>
      </div>

      <div className={kartu}>
        <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          Harga 1 kunci (Rp)
          <input type="number" min="0" step="5000" className={`${isian} w-32`} value={cfg.hargaKunci ?? 100000} onChange={(e) => set({ hargaKunci: Number(e.target.value) })} />
        </label>
        <p className="text-xs text-stone-500 mt-1">Harga khusus per mata kuliah diisi di tabel paling bawah.</p>
      </div>

      <div className={`${kartu} overflow-x-auto`}>
        <h3 className="font-semibold mb-2">Harga privat per orang per pertemuan</h3>
        <table className="text-sm">
          <thead><tr className="text-left"><th className="pr-3">Orang</th><th>Teori online</th><th>Review online</th><th>Teori offline</th><th>Review offline</th></tr></thead>
          <tbody>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <tr key={n}>
                <td className="pr-3">{n === 6 ? '6 ke atas' : n}</td>
                {[0, 1, 2, 3].map((i) => (
                  <td key={i} className="p-1">
                    <input type="number" min="0" step="5000" className={`${isian} w-28`} aria-label={`Harga ${n} orang kolom ${i + 1}`} value={cfg.harga[n]?.[i] ?? 0} onChange={(e) => {
                      const baris = [...(cfg.harga[n] || [0, 0, 0, 0])];
                      baris[i] = Number(e.target.value);
                      set({ harga: { ...cfg.harga, [n]: baris } });
                    }} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={`${kartu} space-y-3`}>
        <h3 className="font-semibold">Paket reguler</h3>
        {cfg.reguler.map((r, i) => (
          <div key={r.id} className="rounded-lg border border-stone-200 p-3 space-y-2">
            <div className="grid sm:grid-cols-3 gap-2">
              <label className="text-xs">Nama paket<input className={`${isian} w-full`} value={r.nama} onChange={(e) => setList('reguler', i, { nama: e.target.value })} /></label>
              <label className="text-xs">Kampus<select className={`${isian} w-full`} value={r.kampus} onChange={(e) => setList('reguler', i, { kampus: e.target.value, sesi: {} })}>{cfg.kampus.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}</select></label>
              <label className="text-xs">Semester<input type="number" min="1" max="8" className={`${isian} w-full`} value={r.semester} onChange={(e) => setList('reguler', i, { semester: Number(e.target.value) })} /></label>
              <label className="text-xs">Jadwal<input className={`${isian} w-full`} value={r.perMinggu} onChange={(e) => setList('reguler', i, { perMinggu: e.target.value })} /></label>
              <label className="text-xs">Harga asli (dicoret)<input type="number" min="0" className={`${isian} w-full`} value={r.asli} onChange={(e) => setList('reguler', i, { asli: Number(e.target.value) })} /></label>
              <label className="text-xs">Harga dibayar<input type="number" min="0" className={`${isian} w-full`} value={r.promo} onChange={(e) => setList('reguler', i, { promo: Number(e.target.value) })} /></label>
            </div>
            <p className="text-xs font-semibold">Jumlah kelas per mata kuliah (0 = tidak termasuk, sekaligus tidak membuka webnya)</p>
            <div className="flex flex-wrap gap-3">
              {mapelKampus(cfg.kampus.find((k) => k.id === r.kampus)).map((id) => (
                <label key={id} className="text-xs">{namaMapel(id)}
                  <input type="number" min="0" className={`${isian} w-20 block`} value={r.sesi?.[id] || 0} onChange={(e) => {
                    const sesi = { ...r.sesi };
                    if (Number(e.target.value) > 0) sesi[id] = Number(e.target.value); else delete sesi[id];
                    setList('reguler', i, { sesi });
                  }} />
                </label>
              ))}
            </div>
            <button type="button" className={tipis} onClick={() => window.confirm(`Hapus ${r.nama}?`) && set({ reguler: cfg.reguler.filter((_, j) => j !== i) })}><Trash2 size={13} className="inline" /> Hapus paket</button>
          </div>
        ))}
        <button type="button" className={tipis} onClick={() => set({ reguler: [...cfg.reguler, { id: `reg${Date.now()}`, kampus: cfg.kampus[0]?.id || '', semester: 1, nama: 'Paket baru', perMinggu: '', asli: 0, promo: 0, sesi: {} }] })}><Plus size={13} className="inline" /> Tambah paket</button>
      </div>

      <div className={`${kartu} space-y-3`}>
        <h3 className="font-semibold">Kampus dan mata kuliah per semester</h3>
        {cfg.kampus.map((k, i) => (
          <div key={k.id} className="rounded-lg border border-stone-200 p-3 space-y-2">
            <input className={`${isian} w-full`} aria-label="Nama kampus" value={k.nama} onChange={(e) => setList('kampus', i, { nama: e.target.value })} />
            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => {
              const dipilih = k.semester?.[s] || [];
              return (
                <details key={s}>
                  <summary className="cursor-pointer text-sm">Semester {s}: <span className="text-stone-500">{dipilih.map(namaMapel).join(', ') || 'kosong'}</span></summary>
                  <div className="mt-1 grid sm:grid-cols-3 gap-1 pl-4">
                    {subjects.map((m) => (
                      <label key={m.id} className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={dipilih.includes(m.id)} onChange={(e) => setList('kampus', i, { semester: { ...k.semester, [s]: e.target.checked ? [...dipilih, m.id] : dipilih.filter((x) => x !== m.id) } })} />
                        {m.name}
                      </label>
                    ))}
                  </div>
                </details>
              );
            })}
            <button type="button" className={tipis} onClick={() => window.confirm(`Hapus ${k.nama}?`) && set({ kampus: cfg.kampus.filter((_, j) => j !== i) })}>Hapus kampus</button>
          </div>
        ))}
        <button type="button" className={tipis} onClick={() => set({ kampus: [...cfg.kampus, { id: `k${Date.now()}`, nama: 'Kampus baru', semester: {} }] })}><Plus size={13} className="inline" /> Tambah kampus</button>
      </div>

      <div className={`${kartu} overflow-x-auto`}>
        <h3 className="font-semibold">Batas pertemuan sekali daftar dan harga kunci per mata kuliah</h3>
        <p className="text-xs text-stone-500 mb-2">Kelas teori mengikuti jumlah BAB di web. Angka teori di sini dipakai hanya kalau BAB-nya belum ada.</p>
        <table className="text-sm">
          <thead><tr className="text-left"><th className="pr-3">Mata kuliah</th><th>Review teori</th><th>Review praktikum</th><th>Teori (cadangan)</th><th>Harga kunci</th><th>Tanpa kelas teori</th></tr></thead>
          <tbody>
            {[...new Set(cfg.kampus.flatMap(mapelKampus))].map((id) => (
              <tr key={id}>
                <td className="pr-3">{namaMapel(id)}</td>
                {[['reviewTeori', 10], ['reviewPraktikum', 10], ['maksTeori', 100]].map(([key, maks]) => (
                  <td key={key} className="p-1">
                    <input type="number" min="0" max={maks} className={`${isian} w-24`} aria-label={`${key} ${namaMapel(id)}`} value={cfg.matkul[id]?.[key] ?? (key === 'maksTeori' ? 20 : 0)} onChange={(e) => set({ matkul: { ...cfg.matkul, [id]: { ...cfg.matkul[id], [key]: Number(e.target.value) } } })} />
                  </td>
                ))}
                <td className="p-1">
                  <input type="number" min="0" step="5000" className={`${isian} w-28`} placeholder={String(cfg.hargaKunci ?? 100000)} aria-label={`Harga kunci ${namaMapel(id)}`} value={cfg.matkul[id]?.hargaKunci || ''} onChange={(e) => set({ matkul: { ...cfg.matkul, [id]: { ...cfg.matkul[id], hargaKunci: Number(e.target.value) } } })} />
                </td>
                <td className="p-1 text-center">
                  <input type="checkbox" aria-label={`${namaMapel(id)} tanpa kelas teori`} checked={!!cfg.matkul[id]?.tanpaTeori} onChange={(e) => set({ matkul: { ...cfg.matkul, [id]: { ...cfg.matkul[id], tanpaTeori: e.target.checked } } })} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <button type="button" className={`${utama} sticky bottom-3 shadow-lg`} disabled={sibuk} onClick={() => simpan(false)}>Simpan formulir</button>
    </div>
  );
}

// ----------------------------------------------------------------

export default function PendaftaranLes() {
  const [sub, setSub] = useUrlState('les', 'pesanan');
  const [rec, setRec] = useState(null);
  const [cfg, setCfg] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [babTahunan, setBabTahunan] = useState({});
  const [sibuk, setSibuk] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [rows, subs, bab] = await Promise.all([
          pb.collection('les_config').getFullList(),
          pb.collection('subjects').getFullList({ sort: 'order', fields: 'id,name' }),
          pb.collection('chapters').getFullList({ filter: "kind = 'cbt'", sort: 'order', fields: 'id,subject,title' }),
        ]);
        setRec(rows[0]);
        setCfg(salin(rows[0].data));
        setSubjects(subs);
        setBabTahunan(bab.reduce((o, b) => { (o[b.subject] = o[b.subject] || []).push(b); return o; }, {}));
      } catch (e) { setMsg(pesanGalat(e)); }
    })();
  }, []);

  const namaMapel = (id) => subjects.find((s) => s.id === id)?.name || '(mata kuliah dihapus)';
  const mapelIds = cfg
    ? [...new Set([...cfg.kampus.flatMap((k) => Object.values(k.semester || {}).flat()), ...cfg.reguler.flatMap((r) => Object.keys(r.sesi || {}))])]
    : [];

  const simpan = async (terapkan) => {
    setSibuk(true); setMsg('Menyimpan…');
    try {
      const rapi = {
        ...cfg,
        persetujuan: (cfg.persetujuan || []).map((x) => x.trim()).filter(Boolean),
        telegramBotToken: String(cfg.telegramBotToken || '').trim(),
        telegramChatIds: String(cfg.telegramChatIds || '').trim(),
      };
      await pb.collection('les_config').update(rec.id, { data: rapi });
      setCfg(rapi);
      if (terapkan) {
        const r = await pb.send('/api/les/hitung-ulang', { method: 'POST' });
        setMsg(`Tersimpan. Akses ${r.jumlah} siswa dihitung ulang.`);
      } else setMsg('Tersimpan.');
      setSibuk(false);
      return true;
    } catch (e) { setMsg(pesanGalat(e)); }
    setSibuk(false);
    return false;
  };
  const ubah = (x) => { setCfg(x); setMsg('Ada perubahan yang belum disimpan.'); };

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        {[['pesanan', 'Pesanan'], ['akses', 'Akses Web'], ['form', 'Isi Formulir'], ['semester', 'Ganti Semester']].map(([v, l]) => (
          <button key={v} type="button" onClick={() => setSub(v)} className={sub === v ? utama : tipis}>{l}</button>
        ))}
      </div>
      {msg && <p role="status" className="text-sm rounded-lg bg-alba-100 border border-alba-200 px-3 py-2 mb-3">{msg}</p>}
      {sub === 'pesanan' && <Pesanan namaMapel={namaMapel} />}
      {sub !== 'pesanan' && !cfg && <p className="text-sm text-stone-500">Memuat…</p>}
      {sub === 'akses' && cfg && <AksesWeb cfg={cfg} ubah={ubah} simpan={simpan} sibuk={sibuk} mapelIds={mapelIds} namaMapel={namaMapel} babTahunan={babTahunan} />}
      {sub === 'form' && cfg && <IsiFormulir cfg={cfg} ubah={ubah} simpan={simpan} sibuk={sibuk} subjects={subjects} namaMapel={namaMapel} />}
      {sub === 'semester' && cfg && <LesSemester bukaDaftar={!!cfg.buka} />}
    </div>
  );
}
