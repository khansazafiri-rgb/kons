// Panel HRD: sambungan Google, sinkron, aturan, tampilan, dan impor data lama.
import React, { useState } from 'react';
import { kirim, pesanGalat, rupiah, useData, waktu } from '@/lib/kepegawaian';
import { Isian, Kartu, KELAS_ISIAN, Lencana, Pesan, Status, Tombol } from './ui';

const SHEET = [['staffSheetId', 'Spreadsheet Staff Database (URL / ID)'], ['staffTab', 'Tab Staff Database'],
  ['configSheetId', 'Spreadsheet konfigurasi tarif & periode (URL / ID)'], ['tabPengaturan', 'Tab Pengaturan & periode'],
  ['tabTarif', 'Tab Tarif'], ['tabJenis', 'Tab Jenis Kelas'], ['tabPertanyaan', 'Tab Pertanyaan Evaluasi'],
  ['reportSheetId', 'Spreadsheet laporan untuk HRD (URL / ID)'], ['awalanTab', 'Awalan nama tab laporan']];

/** Satu aksi sekali jalan, dengan hasil / galatnya. */
function useAksi() {
  const [sibuk, setSibuk] = useState('');
  const [hasil, setHasil] = useState(null);
  const jalankan = async (nama, fn) => {
    setSibuk(nama);
    setHasil(null);
    try {
      setHasil({ nama, data: await fn() });
    } catch (e) {
      setHasil({ nama, galat: pesanGalat(e) });
    } finally {
      setSibuk('');
    }
  };
  return { sibuk, hasil, jalankan };
}

/** Formulir sebagian: hanya isian yang diubah yang dikirim. */
function Bagian({ judul, daftar, awal, onSimpan, kolom = 'sm:grid-cols-2' }) {
  const [ubah, setUbah] = useState({});
  const [pesan, setPesan] = useState(null);
  const simpan = async (e) => {
    e.preventDefault();
    try {
      await onSimpan(ubah);
      setUbah({});
      setPesan({ ok: 'Tersimpan.' });
    } catch (err) {
      setPesan({ galat: pesanGalat(err) });
    }
  };
  return (
    <Kartu judul={judul}>
      <form onSubmit={simpan} className="space-y-3">
        <div className={`grid gap-3 ${kolom}`}>
          {daftar.map(([k, label]) => (
            <Isian key={k} label={label}>
              <input className={KELAS_ISIAN} value={ubah[k] ?? awal[k] ?? ''} onChange={(e) => setUbah((x) => ({ ...x, [k]: e.target.value }))} />
            </Isian>
          ))}
        </div>
        <Pesan jenis={pesan?.galat ? 'galat' : 'ok'}>{pesan?.galat || pesan?.ok}</Pesan>
        <Tombol type="submit" disabled={!Object.keys(ubah).length}>Simpan</Tombol>
      </form>
    </Kartu>
  );
}

function Periode({ awal, onSimpan }) {
  const [rows, setRows] = useState(awal);
  const [pesan, setPesan] = useState(null);
  const ubah = (i, j, v) => setRows((x) => x.map((r, n) => (n === i ? r.map((c, m) => (m === j ? v : c)) : r)));
  const simpan = async () => {
    try {
      await onSimpan(rows);
      setPesan({ ok: 'Tersimpan. Nominal & rekap dihitung ulang.' });
    } catch (e) {
      setPesan({ galat: pesanGalat(e) });
    }
  };
  return (
    <Kartu judul="Periode gaji">
      <p className="mb-2 text-xs text-stone-500">Kalau periode dikelola di spreadsheet konfigurasi, ubah di sana lalu tarik lewat tombol di atas.</p>
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-2 gap-2 sm:grid-cols-[2fr_1fr_1fr_1fr_auto]">
            {['Nama periode', 'Semester', 'Mulai', 'Selesai'].map((label, j) => (
              <input key={label} aria-label={label} placeholder={label} type={j > 1 ? 'date' : 'text'} className={KELAS_ISIAN}
                value={r[j]} onChange={(e) => ubah(i, j, e.target.value)} />
            ))}
            <Tombol kecil gaya="bahaya" onClick={() => setRows((x) => x.filter((_, n) => n !== i))}>Hapus</Tombol>
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <Tombol kecil gaya="garis" onClick={() => setRows((x) => [...x, ['', '', '', '']])}>Tambah periode</Tombol>
        <Tombol kecil onClick={simpan}>Simpan periode</Tombol>
      </div>
      <div className="mt-2"><Pesan jenis={pesan?.galat ? 'galat' : 'ok'}>{pesan?.galat || pesan?.ok}</Pesan></div>
    </Kartu>
  );
}

function Sinkron({ boot, onSelesai }) {
  const { sibuk, hasil, jalankan } = useAksi();
  const [pratinjau, setPratinjau] = useState(null);
  const aksi = (nama, body) => jalankan(nama, async () => {
    const r = await kirim(`/hrd/google/${nama}`, body);
    onSelesai();
    return r;
  });
  const periksa = (terapkan) => jalankan('konfigurasi', async () => {
    const r = await kirim('/hrd/google/konfigurasi', { terapkan, sidik: pratinjau?.sidik || '' });
    setPratinjau(r.ok && !r.diterapkan ? r : null);
    onSelesai();
    return r;
  });
  const h = hasil?.data;
  return (
    <Kartu judul="Sinkron Google">
      <div className="flex flex-wrap gap-2">
        <Tombol kecil disabled={!!sibuk} onClick={() => aksi('staff')}>Tarik Staff Database</Tombol>
        <Tombol kecil disabled={!!sibuk} onClick={() => periksa(false)}>Periksa tarif & periode</Tombol>
        <Tombol kecil disabled={!!sibuk} onClick={() => aksi('jadwal')}>Baca jadwal (Kalender & privat)</Tombol>
        <Tombol kecil disabled={!!sibuk} onClick={() => aksi('laporan')}>Kirim laporan tertunda</Tombol>
        <Tombol kecil gaya="garis" disabled={!!sibuk} onClick={() => aksi('laporan', { semua: true })}>Kirim ulang semua laporan</Tombol>
      </div>
      {sibuk && <p className="mt-3 animate-pulse text-sm text-stone-400">Menghubungi Google…</p>}
      <div className="mt-3 space-y-2">
        {hasil?.galat && <Pesan jenis="galat">{hasil.galat}</Pesan>}
        {h && hasil.nama === 'staff' && (
          <Pesan jenis="ok">
            {`${h.dibaca} tentor dibaca, ${h.baru} baru, ${h.berubah} berubah, ${h.tautanDiputus || 0} tautan diputus.`}
            {h.peringatan?.length ? `\n${h.peringatan.join('\n')}` : ''}
          </Pesan>
        )}
        {h && hasil.nama === 'konfigurasi' && !h.ok && <Pesan jenis="galat">{`Tidak diterapkan:\n${h.galat.join('\n')}`}</Pesan>}
        {h && hasil.nama === 'konfigurasi' && h.ok && (
          <Pesan jenis={h.diterapkan ? 'ok' : 'info'}>
            {`${h.diterapkan ? 'Diterapkan.' : 'Pratinjau (belum diterapkan).'} Absen yang nominalnya berubah: ${h.dampak.absenBerubah} (sudah di-ACC: ${h.dampak.absenDisetujuiBerubah}).`}
            {h.catatan?.length ? `\n${h.catatan.join('\n')}` : ''}
          </Pesan>
        )}
        {pratinjau && <Tombol kecil disabled={!!sibuk} onClick={() => periksa(true)}>Terapkan perubahan ini</Tombol>}
        {h && hasil.nama === 'jadwal' && (
          <Pesan jenis={h.ok && !h.info.kendala?.length ? 'ok' : 'info'}>
            {h.ok ? `${h.info.job} jadwal dari ${h.info.berkas} berkas. Sisa antrean: ${h.info.sisa}.\n${(h.info.kendala || []).join('\n')}` : h.pesan}
          </Pesan>
        )}
        {h && hasil.nama === 'laporan' && (
          <Pesan jenis={h.ok === false ? 'galat' : 'ok'}>{h.ok === false ? (h.pesan || 'Belum terkirim. Akan dicoba lagi otomatis.') : 'Pengiriman laporan selesai.'}</Pesan>
        )}
      </div>
      <ul className="mt-3 space-y-1 text-xs text-stone-600">
        {boot.antrean.map((a) => (
          <li key={a.tab}>
            {a.tab}: <Lencana warna={a.tertunda ? 'bg-gold-100 text-gold-600' : 'bg-green-100 text-green-800'}>{a.tertunda ? 'menunggu kirim' : 'terkirim'}</Lencana>
            {a.galat && <span className="ml-1 text-red-700">{a.galat}</span>}
          </li>
        ))}
        {Object.entries(boot.statusSinkron).map(([k, v]) => (
          <li key={k} className="text-stone-400">Terakhir {k}: {waktu(Date.parse(v.waktu))}{v.ok === false ? ' (ada kendala)' : ''}</li>
        ))}
      </ul>
    </Kartu>
  );
}

const LAMA = [['absensiSheetId', 'Spreadsheet Absensi & Gaji lama'], ['dashboardSheetId', 'Spreadsheet Dashboard Tentor lama'],
  ['formAbsenSheetId', 'Spreadsheet jawaban Google Form absen (opsional)'], ['formEvaluasiSheetId', 'Spreadsheet jawaban Google Form evaluasi (opsional)']];

function unduh(nama, isi) {
  const url = URL.createObjectURL(new Blob([`﻿${isi}`], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nama;
  a.click();
  URL.revokeObjectURL(url);
}

function Impor({ boot, onSelesai }) {
  const [f, setF] = useState({ absensiSheetId: '', dashboardSheetId: '', formAbsenSheetId: '', formEvaluasiSheetId: '',
    dari: '', periode: boot.periodeAktif, konfigurasi: true });
  const { sibuk, hasil, jalankan } = useAksi();
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const r = hasil?.data;
  // Sidik hanya berlaku untuk isian yang persis disimulasikan.
  const [disimulasi, setDisimulasi] = useState('');
  const simulasi = () => jalankan('simulasi', async () => {
    const x = await kirim('/hrd/impor', { ...f, terapkan: false });
    setDisimulasi(JSON.stringify(f));
    return x;
  });
  const terapkan = () => {
    if (!window.confirm('Terapkan impor ini ke data kepegawaian?')) return;
    const sidik = r.sidik;
    jalankan('terapkan', async () => {
      const x = await kirim('/hrd/impor', { ...f, terapkan: true, sidik });
      onSelesai();
      return x;
    });
  };
  return (
    <Kartu judul="Impor data lama">
      <p className="mb-3 text-xs text-stone-500">
        Simulasi dulu: tidak ada yang disimpan. Periksa jumlah, peringatan, dan selisih rekap, baru terapkan. Impor ulang tidak membuat data ganda.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {LAMA.map(([k, label]) => (
          <Isian key={k} label={label}><input className={KELAS_ISIAN} value={f[k]} onChange={set(k)} placeholder="URL atau ID" /></Isian>
        ))}
        <Isian label="Ambil data form lama sejak" ket="Wajib kalau mengisi spreadsheet form">
          <input type="date" className={KELAS_ISIAN} value={f.dari} onChange={set('dari')} />
        </Isian>
        <Isian label="Periode untuk laporan selisih">
          <input className={KELAS_ISIAN} list="kpg-periode" value={f.periode} onChange={set('periode')} />
          <datalist id="kpg-periode">{boot.periode.map((p) => <option key={p.nama} value={p.nama} />)}</datalist>
        </Isian>
      </div>
      <label className="mt-3 flex items-center gap-2 text-sm text-stone-600">
        <input type="checkbox" checked={f.konfigurasi} onChange={(e) => setF((x) => ({ ...x, konfigurasi: e.target.checked }))} />
        Ikut impor tarif, periode, dan pengaturan dari spreadsheet lama
      </label>
      <div className="mt-3 flex flex-wrap gap-2">
        <Tombol disabled={!!sibuk} onClick={simulasi}>{sibuk === 'simulasi' ? 'Mensimulasikan…' : 'Simulasikan'}</Tombol>
        {r && !r.diterapkan && disimulasi === JSON.stringify(f) && (
          <Tombol gaya="garis" disabled={!!sibuk} onClick={terapkan}>{sibuk === 'terapkan' ? 'Menerapkan…' : 'Terapkan'}</Tombol>
        )}
      </div>
      {hasil?.galat && <div className="mt-3"><Pesan jenis="galat">{hasil.galat}</Pesan></div>}
      {r && (
        <div className="mt-4 space-y-3 text-sm text-stone-700">
          <Pesan jenis={r.diterapkan ? 'ok' : 'info'}>{r.diterapkan ? 'Impor diterapkan.' : 'Hasil simulasi. Belum ada yang disimpan.'}</Pesan>
          <ul className="text-xs">
            {Object.entries(r.jumlah).map(([jenis, n]) => <li key={jenis}><b>{jenis}</b>: {n.baru} baru, {n.sudahAda} sudah ada, {n.dilewati} dilewati</li>)}
          </ul>
          {r.peringatan.length > 0 && <Pesan>{r.peringatan.join('\n')}</Pesan>}
          {r.berbeda.length > 0 && <p className="text-xs">{r.berbeda.length} baris sudah ada dengan isi berbeda (data di sini dipertahankan): {r.berbeda.slice(0, 20).map((x) => x.id).join(', ')}</p>}
          {r.akses.length > 0 && (
            <p className="text-xs">Akses di dashboard lama (tidak diberikan otomatis): {r.akses.map((a) => `${a.email} (${a.peran})`).join(', ')}</p>
          )}
          {r.selisih && (
            <div>
              <p className="font-bold">Selisih rekap {r.selisih.periode}: {r.selisih.jumlahBeda} tentor berbeda</p>
              {!r.selisih.adaPembanding && <p className="text-xs">Rekap lama untuk periode ini tidak ditemukan, jadi tidak ada pembanding.</p>}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-stone-400"><tr><th>Tentor</th><th className="text-right">Lama</th><th className="text-right">Baru</th><th className="pl-3">Beda</th></tr></thead>
                  <tbody className="divide-y divide-alba-200">
                    {r.selisih.baris.map((b) => (
                      <tr key={b.nama}>
                        <td className="py-1.5">{b.nama}</td>
                        <td className="text-right">{b.lama == null ? '-' : rupiah(b.lama)}</td>
                        <td className="text-right">{b.baru == null ? '-' : rupiah(b.baru)}</td>
                        <td className="pl-3">{Object.entries(b.beda || {}).map(([k, v]) => `${k} ${v > 0 ? '+' : ''}${v}`).join(', ') || 'sama'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-1 text-xs">Total: {rupiah(r.selisih.totalLama)} → {rupiah(r.selisih.totalBaru)}</p>
              <Tombol kecil gaya="garis" onClick={() => unduh(`selisih-rekap ${r.selisih.periode}.csv`, r.selisih.csv)}>Unduh CSV</Tombol>
            </div>
          )}
        </div>
      )}
    </Kartu>
  );
}

export default function HrdSetelan({ boot, onUbah }) {
  const d = useData('/hrd/setelan');
  const [galat, setGalat] = useState('');
  const simpan = async (isi) => {
    await kirim('/hrd/setelan', isi);
    await d.muat();
    onUbah();
  };
  const s = d.data;
  const saklar = async (isi) => {
    try {
      await simpan(isi);
      setGalat('');
    } catch (e) {
      setGalat(pesanGalat(e));
    }
  };
  const selesai = () => { d.muat(); onUbah(); };
  if (!s) return <Status {...d} onUlang={d.muat} />;
  const sama = (o) => Object.keys(o).map((k) => [k, k]);
  return (
    <>
      <Pesan jenis="galat">{galat || d.galat}</Pesan>
      <Kartu judul="Modul Kepegawaian">
        <label className="flex items-center gap-2 text-sm font-semibold text-stone-700">
          <input type="checkbox" checked={s.aktif} onChange={(e) => saklar({ aktif: e.target.checked })} />
          Aktif (tentor bisa absen, siswa bisa mengisi evaluasi, sinkron otomatis berjalan)
        </label>
        <div className="mt-2 flex flex-wrap gap-4 text-sm text-stone-600">
          {[['tentor', 'Email ke tentor'], ['hrd', 'Email ke HRD']].map(([k, label]) => (
            <label key={k} className="flex items-center gap-2">
              <input type="checkbox" checked={s.email[k]} onChange={(e) => saklar({ email: { ...s.email, [k]: e.target.checked } })} /> {label}
            </label>
          ))}
        </div>
      </Kartu>
      <Bagian judul="Sumber & laporan Google Sheets" daftar={SHEET} awal={s.google} onSimpan={(google) => simpan({ google })} />
      <Sinkron boot={boot} onSelesai={selesai} />
      <Impor boot={boot} onSelesai={selesai} />
      <Periode key={JSON.stringify(s.periode)} awal={s.periode} onSimpan={(periode) => simpan({ periode })} />
      <Bagian judul="Aturan gaji" daftar={sama(s.cfg)} awal={s.cfg} onSimpan={(cfg) => simpan({ cfg })} />
      <Bagian judul="Aturan dashboard & poin reschedule" daftar={sama(s.dashboard)} awal={s.dashboard} onSimpan={(dashboard) => simpan({ dashboard })} />
      <Bagian judul="Teks halaman tentor & siswa" daftar={sama(s.tampilan).filter(([k]) => !/^(URL Logo|Warna|Tema)/.test(k))}
        awal={s.tampilan} onSimpan={(tampilan) => simpan({ tampilan })} />
    </>
  );
}
