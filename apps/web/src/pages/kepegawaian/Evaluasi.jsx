// Halaman evaluasi siswa: publik, tanpa akun. ?s=<kode sesi> atau ?t=<kode tentor>.
import React, { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Logo } from '@/components/Header';
import { idAcak, kirim, pesanGalat, tanggal, useData } from '@/lib/kepegawaian';
import { Chip, Isian, Kartu, KELAS_ISIAN, Pesan, Status, Tombol } from './ui';

function idPerangkat() {
  try {
    let id = localStorage.getItem('pcv_dev');
    if (!id) { id = idAcak(); localStorage.setItem('pcv_dev', id); }
    return id.slice(0, 64);
  } catch (_) {
    return 'anon';
  }
}

export default function Evaluasi() {
  const [param] = useSearchParams();
  const kueri = new URLSearchParams();
  if (param.get('s')) kueri.set('s', param.get('s'));
  if (param.get('t')) kueri.set('t', param.get('t'));
  const { data, galat, memuat, muat } = useData(`/evaluasi?${kueri}`);
  const [f, setF] = useState({ namaSiswa: '', tentor: '', tanggal: '', topik: '', kelas: '' });
  const [jawaban, setJawaban] = useState({});
  const [selesai, setSelesai] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [galatKirim, setGalatKirim] = useState('');
  const kunci = useRef(idAcak());
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));
  const jawab = (no) => (v) => setJawaban((x) => ({ ...x, [no]: v?.target ? v.target.value : v }));
  const t = data?.tampilan;
  const tentorTetap = useMemo(() => data?.tentorTetap || '', [data]);

  const simpan = async (e) => {
    e.preventDefault();
    setSibuk(true);
    setGalatKirim('');
    try {
      await kirim('/evaluasi', {
        ...f, tentor: tentorTetap || f.tentor, tanggal: f.tanggal || data.hariIni, jawaban,
        kodeSesi: data.sesi?.kode || '', kodeTentor: tentorTetap ? param.get('t') : '',
        perangkat: idPerangkat(), kunciKirim: kunci.current,
      });
      setSelesai(true);
    } catch (err) {
      setGalatKirim(pesanGalat(err));
    } finally {
      setSibuk(false);
    }
  };

  const pertanyaan = (q) => {
    const v = jawaban[q.no] || '';
    const label = q.teks + (q.wajib ? ' *' : '');
    if (q.tipe === 'BINTANG') {
      return (
        <div key={q.no}>
          <span className="mb-1 block text-xs font-bold text-stone-600">{label}</span>
          <div role="radiogroup" aria-label={q.teks} className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={Number(v) === n} aria-label={`${n} bintang`} onClick={() => jawab(q.no)(String(n))}
                className={`text-3xl leading-none ${n <= Number(v) ? 'text-gold-600' : 'text-stone-300'}`}>★</button>
            ))}
          </div>
        </div>
      );
    }
    if (q.tipe === 'SKALA') return <Chip key={q.no} label={label} opsi={['1', '2', '3', '4', '5']} nilai={v} onPilih={jawab(q.no)} />;
    if (q.tipe === 'PILIHAN') return <Chip key={q.no} label={label} opsi={q.pilihan} nilai={v} onPilih={jawab(q.no)} />;
    return (
      <Isian key={q.no} label={label}>
        {q.tipe === 'PARAGRAF'
          ? <textarea className={KELAS_ISIAN} rows={3} maxLength={2000} value={v} onChange={jawab(q.no)} />
          : <input className={KELAS_ISIAN} type={q.tipe === 'EMAIL' ? 'email' : 'text'} maxLength={300} value={v} onChange={jawab(q.no)} />}
      </Isian>
    );
  };

  return (
    <div className="min-h-screen bg-alba-50">
      <main id="isi" className="mx-auto max-w-xl space-y-4 px-4 py-8">
        <Logo size="md" />
        <Status memuat={memuat} galat={galat} data={data} onUlang={muat} />
        {data && (
          <>
            <h1 className="font-display text-2xl font-semibold text-stone-800">{t.judulEval}</h1>
            <p className="text-sm text-stone-500">{t.subjudulEval}</p>
            {t.pengumumanSiswa && <Pesan>{t.pengumumanSiswa}</Pesan>}
          </>
        )}
        {selesai && <Kartu><p className="text-base font-bold text-stone-800">{t.terimaKasih || 'Terima kasih!'}</p></Kartu>}
        {data && !selesai && (
          <form onSubmit={simpan} className="space-y-4">
            <Kartu>
              {data.sesi ? (
                <div>
                  <p className="text-sm font-bold text-stone-800">{data.sesi.tentor}</p>
                  <p className="text-xs text-stone-500">{data.sesi.topik} · {tanggal(data.sesi.tanggal)}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {tentorTetap ? <p className="text-sm font-bold text-stone-800">Tentor: {tentorTetap}</p> : (
                    <Isian label="Nama tentor *">
                      <select className={KELAS_ISIAN} value={f.tentor} onChange={set('tentor')} required>
                        <option value="">Pilih tentor</option>
                        {data.tentorList.map((n) => <option key={n}>{n}</option>)}
                      </select>
                    </Isian>
                  )}
                  <Isian label="Tanggal kelas *">
                    <input type="date" className={KELAS_ISIAN} value={f.tanggal || data.hariIni} max={data.hariIni} onChange={set('tanggal')} required />
                  </Isian>
                  <Isian label="Topik kelas *"><input className={KELAS_ISIAN} value={f.topik} onChange={set('topik')} required maxLength={300} /></Isian>
                  {data.kelasOpsi.length > 0 && <Chip label="Dari kelas apa?" opsi={data.kelasOpsi} nilai={f.kelas} onPilih={set('kelas')} />}
                </div>
              )}
            </Kartu>
            <Kartu>
              <div className="space-y-4">
                <Isian label="Nama kamu *"><input className={KELAS_ISIAN} value={f.namaSiswa} onChange={set('namaSiswa')} required minLength={2} maxLength={120} /></Isian>
                {data.pertanyaan.map(pertanyaan)}
                <Pesan jenis="galat">{galatKirim}</Pesan>
                <Tombol type="submit" disabled={sibuk} className="w-full">{sibuk ? 'Mengirim…' : 'Kirim evaluasi'}</Tombol>
              </div>
            </Kartu>
          </form>
        )}
      </main>
    </div>
  );
}
