// Web tentor: absen mengajar / klaim tugas siswa, riwayat, edit, link evaluasi.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { api, bukaBukti, idAcak, linkEvaluasi, pesanGalat, rupiah, tanggal, useData } from '@/lib/kepegawaian';
import { Angka, Bingkai, Chip, Isian, Kartu, KELAS_ISIAN, Lencana, Pesan, Status, Tombol } from './ui';

const KOSONG = { klaim: 'Sesi Mengajar', tanggal: '', jamMulai: '', jamSelesai: '', jenisKelas: '', review: 'Tidak', soal: '',
  lokasi: '', alamat: '', jarak: '', ppt: '', formasi: 'Sendiri', pasangan: '', kelas: '', topik: '', jmlSiswa: '',
  tambahan: 'Tidak', accTugas: '', link: '', catatan: '' };
const MAKS_PDF = 8 * 1024 * 1024;

/** Foto diperkecil di HP sebelum dikirim (maks 1600 px, JPEG). */
async function kecilkan(file) {
  if (!file.type.startsWith('image/')) {
    if (file.type !== 'application/pdf') throw new Error('Bukti harus foto atau PDF.');
    if (file.size > MAKS_PDF) throw new Error('PDF maksimal 8 MB.');
    return file;
  }
  const gambar = await createImageBitmap(file).catch(() => {
    throw new Error(`Foto "${file.name}" tidak bisa dibaca. Pakai JPG atau PNG.`);
  });
  const skala = Math.min(1, 1600 / Math.max(gambar.width, gambar.height));
  const kanvas = document.createElement('canvas');
  kanvas.width = Math.round(gambar.width * skala);
  kanvas.height = Math.round(gambar.height * skala);
  kanvas.getContext('2d').drawImage(gambar, 0, 0, kanvas.width, kanvas.height);
  const blob = await new Promise((ok) => kanvas.toBlob(ok, 'image/jpeg', 0.82));
  return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
}

export function BagikanEvaluasi({ kode, topik, judul = 'Link evaluasi siswa' }) {
  const link = linkEvaluasi(kode.startsWith('t:') ? { t: kode.slice(2) } : { s: kode });
  const [qr, setQr] = useState('');
  const [disalin, setDisalin] = useState(false);
  useEffect(() => { QRCode.toDataURL(link, { width: 220, margin: 1 }).then(setQr).catch(() => setQr('')); }, [link]);
  const wa = `Halo! Makasih sudah ikut kelas${topik ? ` "${topik}"` : ''}. Boleh isi evaluasi singkat ya: ${link}`;
  return (
    <div className="space-y-2">
      <p className="text-xs font-bold text-stone-600">{judul}</p>
      {qr && <img src={qr} alt="QR link evaluasi" className="h-40 w-40 rounded-xl border border-alba-200" />}
      <p className="break-all rounded-xl bg-alba-100 px-3 py-2 text-xs text-stone-600">{link}</p>
      <div className="flex flex-wrap gap-2">
        <Tombol kecil gaya="garis" onClick={() => navigator.clipboard?.writeText(link).then(() => setDisalin(true))}>
          {disalin ? 'Tersalin' : 'Salin link'}
        </Tombol>
        <a className="rounded-xl border border-alba-300 px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-maroon-50"
          href={`https://wa.me/?text=${encodeURIComponent(wa)}`} target="_blank" rel="noreferrer">Bagikan ke WhatsApp</a>
      </div>
    </div>
  );
}

function Formulir({ boot, edit, onSelesai, onBatal }) {
  const [f, setF] = useState(() => (edit ? { ...KOSONG, ...edit } : { ...KOSONG, tanggal: boot.hariIni }));
  const [buktiLama, setBuktiLama] = useState(edit?.bukti || []);
  const [berkas, setBerkas] = useState([]);
  const [galat, setGalat] = useState('');
  const [sibuk, setSibuk] = useState(false);
  // Kunci yang sama dipakai bila tombol kirim ditekan ulang: server tidak membuat absen ganda.
  const kunci = useRef(idAcak());
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));

  const K = boot.konst;
  const sesi = f.klaim === K.KLAIM_SESI;
  const jenis = boot.jenisKelas.find((j) => j.nama === f.jenisKelas);
  const formasi = sesi && (jenis?.aturan === 'TRAMED' || f.review === 'Ya');
  const siswa = sesi && f.lokasi === K.L_SISWA;
  const ppt = sesi && jenis?.aturan === 'PREKLINIK' && f.review !== 'Ya';
  const minTanggal = useMemo(() => {
    const d = new Date(`${boot.hariIni}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - boot.batasHari);
    return d.toISOString().slice(0, 10);
  }, [boot]);

  const tambahBerkas = async (e) => {
    const baru = [...e.target.files];
    e.target.value = '';
    try {
      const siap = await Promise.all(baru.map(kecilkan));
      if (siap.length + berkas.length + buktiLama.length > 5) throw new Error('Maksimal 5 file bukti.');
      setBerkas((x) => [...x, ...siap]);
      setGalat('');
    } catch (err) {
      setGalat(err.message);
    }
  };

  const simpan = async (e) => {
    e.preventDefault();
    setSibuk(true);
    setGalat('');
    try {
      const form = new FormData();
      form.append('data', JSON.stringify({ ...f, buktiLama, kunciKirim: kunci.current }));
      berkas.forEach((b) => form.append('bukti', b));
      const r = await api(edit ? `/tentor/absen/${edit.id}` : '/tentor/absen', { method: 'POST', body: form });
      kunci.current = idAcak();
      onSelesai(r);
    } catch (err) {
      setGalat(pesanGalat(err));
    } finally {
      setSibuk(false);
    }
  };

  const teks = (k, label, props = {}, ket) => (
    <Isian label={label} ket={ket}><input className={KELAS_ISIAN} value={f[k]} onChange={set(k)} {...props} /></Isian>
  );

  return (
    <form onSubmit={simpan} className="space-y-4">
      <Kartu judul={edit ? `Edit ${edit.id}` : 'Absen baru'} aksi={edit && <Tombol kecil gaya="garis" onClick={onBatal}>Batal edit</Tombol>}>
        <div className="space-y-4">
          {edit?.catatanHrd && <Pesan>Catatan HRD: {edit.catatanHrd}</Pesan>}
          {!edit && <Chip label="Jenis klaim" opsi={[K.KLAIM_SESI, K.KLAIM_TUGAS]} nilai={f.klaim} onPilih={set('klaim')} />}
          <div className="grid gap-3 sm:grid-cols-3">
            {teks('tanggal', 'Tanggal', { type: 'date', min: edit ? undefined : minTanggal, max: boot.hariIni, required: true },
              `Maksimal ${boot.batasHari} hari ke belakang`)}
            {sesi && teks('jamMulai', 'Jam mulai', { type: 'time', required: true })}
            {sesi && teks('jamSelesai', 'Jam selesai', { type: 'time', required: true })}
          </div>
          {sesi && (
            <>
              <Chip label="Jenis kelas" opsi={boot.jenisKelas.map((j) => j.nama)} nilai={f.jenisKelas} onPilih={set('jenisKelas')} />
              {jenis?.ket && <p className="-mt-2 text-[11px] text-stone-400">{jenis.ket}</p>}
              <Chip label="Review ujian (UTB/UAB)?" opsi={['Tidak', 'Ya']} nilai={f.review} onPilih={set('review')} />
              {f.review === 'Ya' && <Chip label="Jumlah soal" opsi={boot.soal} nilai={f.soal} onPilih={set('soal')} />}
              <Chip label="Media / lokasi" opsi={boot.lokasi} nilai={f.lokasi} onPilih={set('lokasi')} />
              {siswa && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {teks('alamat', 'Alamat / nama tempat')}
                  <div>
                    {teks('jarak', 'Jarak dari FK Unair (km)', { inputMode: 'decimal' })}
                    <a className="mt-1 inline-block text-[11px] font-bold text-maroon-600 underline" target="_blank" rel="noreferrer"
                      href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent('Fakultas Kedokteran Universitas Airlangga, Surabaya')}&destination=${encodeURIComponent(f.alamat)}&travelmode=driving`}>
                      Cek jarak di Google Maps
                    </a>
                  </div>
                </div>
              )}
              {ppt && <Chip label="PPT yang digunakan" opsi={boot.ppt} nilai={f.ppt} onPilih={set('ppt')} />}
              {formasi && <Chip label="Sendiri / berpasangan" opsi={[K.F_SENDIRI, K.F_PASANG]} nilai={f.formasi} onPilih={set('formasi')} />}
              {formasi && f.formasi === K.F_PASANG && (
                <Isian label="Tentor pasangan">
                  <select className={KELAS_ISIAN} value={f.pasangan} onChange={set('pasangan')}>
                    <option value="">Pilih tentor</option>
                    {boot.tentorLain.map((n) => <option key={n}>{n}</option>)}
                  </select>
                </Isian>
              )}
            </>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {teks('kelas', sesi ? 'Nama kelas / siswa' : 'Nama siswa / kelas', { required: true, maxLength: 200 })}
            {sesi && teks('jmlSiswa', 'Jumlah siswa hadir', { type: 'number', min: 0, required: true })}
            {!sesi && teks('accTugas', 'Admin yang meng-ACC tugas', { required: true })}
          </div>
          <Isian label={sesi ? 'Topik' : 'Uraian tugas'}>
            <textarea className={KELAS_ISIAN} rows={2} value={f.topik} onChange={set('topik')} required maxLength={1000} />
          </Isian>
          {sesi && <Chip label="Kelas tambahan?" opsi={['Tidak', 'Ya']} nilai={f.tambahan} onPilih={set('tambahan')} />}
          {teks('link', f.lokasi === K.L_ONLINE && sesi ? 'Link record Zoom (wajib)' : 'Link Zoom / PPT / hasil', { maxLength: 500 })}
          <Isian label="Catatan (opsional)">
            <textarea className={KELAS_ISIAN} rows={2} value={f.catatan} onChange={set('catatan')} maxLength={1000} />
          </Isian>
          <Isian label={`Bukti (foto / PDF, maks 5) — ${buktiLama.length + berkas.length} file`}>
            <input type="file" accept="image/*,application/pdf" multiple onChange={tambahBerkas} className="block w-full text-sm" />
          </Isian>
          <ul className="space-y-1 text-xs text-stone-600">
            {buktiLama.map((n) => (
              <li key={n} className="flex items-center gap-2">
                <button type="button" className="underline" onClick={() => bukaBukti(edit.id, n)}>{n}</button>
                <button type="button" className="font-bold text-red-700" onClick={() => setBuktiLama((x) => x.filter((y) => y !== n))}>hapus</button>
              </li>
            ))}
            {berkas.map((b, i) => (
              <li key={`${b.name}${i}`} className="flex items-center gap-2">
                <span>{b.name}</span>
                <button type="button" className="font-bold text-red-700" onClick={() => setBerkas((x) => x.filter((_, j) => j !== i))}>hapus</button>
              </li>
            ))}
          </ul>
          <Pesan jenis="galat">{galat}</Pesan>
          <Tombol type="submit" disabled={sibuk} className="w-full">{sibuk ? 'Mengirim…' : edit ? 'Simpan perubahan' : 'Kirim absen'}</Tombol>
        </div>
      </Kartu>
    </form>
  );
}

function Riwayat({ onEdit }) {
  const { data, galat, memuat, muat } = useData('/tentor/riwayat');
  const [buka, setBuka] = useState('');
  const r = data?.ringkas;
  return (
    <>
      <Status memuat={memuat} galat={galat} data={data} onUlang={muat} />
      {r && (
        <>
          <p className="text-sm font-semibold text-stone-600">{r.periode} {r.rentang && <span className="text-stone-400">({r.rentang})</span>}</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Angka label="Sesi di-ACC" nilai={r.sesiOk} ket={`${r.menunggu} menunggu`} />
            {r.tampilNominal && <Angka label="Honor di-ACC" nilai={rupiah(r.honorOk)} />}
            <Angka label="Pertemuan reguler" nilai={r.kumSemester} ket={`bonus tiap ${r.kelipatan} pertemuan`} />
            <Angka label="Minimal mengajar" nilai={`${r.kelasSemester}/${r.minimal}`} ket="kelas semester ini" />
            <Angka label="Rating" nilai={r.rating ?? '-'} ket={`${r.nRating} penilaian`} />
            <Angka label="Bintang 5 valid" nilai={r.rating5} ket={`bonus tiap ${r.kelipatanRating}`} />
            <Angka label="Poin pelanggaran" nilai={r.poin} ket="semester ini" />
          </div>
        </>
      )}
      {data?.kodeLink && <Kartu><BagikanEvaluasi kode={`t:${data.kodeLink}`} judul="Link evaluasi pribadimu (bisa dipakai untuk kelas apa pun)" /></Kartu>}
      {data && (
        <Kartu judul="Riwayat">
          {!data.daftar.length && <p className="text-sm text-stone-500">Belum ada absen.</p>}
          <ul className="divide-y divide-alba-200">
            {data.daftar.map((a) => (
              <li key={a.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-stone-800">{a.topik || a.jenis || a.klaim}</p>
                    <p className="text-xs text-stone-500">
                      {tanggal(a.tanggal)} · {a.klaim === 'Tugas Siswa' ? 'Tugas siswa' : a.jenis} · {a.kelas}{a.diedit ? ' · diedit' : ''}
                    </p>
                  </div>
                  <div className="text-right">
                    <Lencana>{a.status}</Lencana>
                    {a.nominal != null && <p className="mt-1 text-sm font-bold text-stone-700">{rupiah(a.nominal)}</p>}
                  </div>
                </div>
                {a.catatanHrd && <p className="mt-1 text-xs text-maroon-600">Catatan HRD: {a.catatanHrd}</p>}
                <div className="mt-2 flex flex-wrap gap-2">
                  {a.bisaEdit && <Tombol kecil gaya="garis" onClick={() => onEdit(a.id)}>Edit</Tombol>}
                  {a.kodeEvaluasi && (
                    <Tombol kecil gaya="garis" onClick={() => setBuka(buka === a.id ? '' : a.id)}>Link evaluasi</Tombol>
                  )}
                </div>
                {buka === a.id && <div className="mt-3"><BagikanEvaluasi kode={a.kodeEvaluasi} topik={a.topik} /></div>}
              </li>
            ))}
          </ul>
        </Kartu>
      )}
    </>
  );
}

export default function Absensi() {
  const { data: boot, galat, memuat, muat } = useData('/tentor/boot');
  const [tab, setTab] = useState('absen');
  const [edit, setEdit] = useState(null);
  const [sukses, setSukses] = useState(null);
  const [putaran, setPutaran] = useState(0);
  const [galatEdit, setGalatEdit] = useState('');

  const mulaiEdit = async (id) => {
    try {
      setEdit(await api(`/tentor/absen/${id}`));
      setSukses(null);
      setGalatEdit('');
      setTab('absen');
    } catch (e) {
      setGalatEdit(pesanGalat(e));
    }
  };

  const t = boot?.tampilan;
  return (
    <Bingkai judul={t?.judulTentor || 'Absensi Tentor'} keterangan={boot && String(t.sapaan).replace('{nama}', boot.profil.namaDepan)}
      tab={boot && [['absen', 'Absen'], ['riwayat', 'Riwayat & honor']]} aktif={tab} onTab={setTab} lebar="max-w-3xl">
      <Status memuat={memuat} galat={galat} data={boot} onUlang={muat} />
      {t?.pengumumanTentor && <Pesan>{t.pengumumanTentor}</Pesan>}
      <Pesan jenis="galat">{galatEdit}</Pesan>
      {boot && tab === 'absen' && sukses && (
        <Kartu judul={sukses.diedit ? 'Perubahan tersimpan' : t.pesanSukses}>
          <div className="space-y-3">
            <p className="text-sm text-stone-500">ID: {sukses.id}</p>
            {sukses.kodeEvaluasi && <BagikanEvaluasi kode={sukses.kodeEvaluasi} topik={sukses.topik} />}
            <div className="flex flex-wrap gap-2">
              <Tombol onClick={() => setSukses(null)}>Absen lagi</Tombol>
              {t.waHrd && (
                <a className="rounded-xl border border-alba-300 px-4 py-2.5 text-[13px] font-bold text-stone-700" target="_blank" rel="noreferrer"
                  href={`https://wa.me/${t.waHrd}`}>Hubungi HRD</a>
              )}
            </div>
          </div>
        </Kartu>
      )}
      {boot && tab === 'absen' && !sukses && (
        <Formulir key={edit?.id || `baru-${putaran}`} boot={boot} edit={edit}
          onBatal={() => setEdit(null)}
          onSelesai={(r) => { setSukses(r); setEdit(null); setPutaran((n) => n + 1); window.scrollTo({ top: 0 }); }} />
      )}
      {boot && tab === 'riwayat' && <Riwayat onEdit={mulaiEdit} />}
    </Bingkai>
  );
}
