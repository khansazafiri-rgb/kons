import React, { useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Check, CheckCircle2, ChevronDown, Minus, Plus } from 'lucide-react';
import { Logo } from '@/components/Header';
import pb from '@/lib/pocketbaseClient';
import { useAuth } from '@/context/AuthContext';
import { GAMBAR, sampulMataKuliah } from '@/lib/gambar';
import { NAMA_JENIS, ambilConfigLes, rupiah, tarif } from '@/lib/les';
import Syarat from './Syarat';
import Rincian, { KunciGratis } from './Rincian';
import './les.css';

// PENDAFTARAN LES (sekaligus membuat akun web)
//
// Kampus -> program -> kelas -> data & bayar. Isi pilihan, harga, rekening, dan
// syaratnya diatur admin (Dashboard Admin -> Pendaftaran Les). Harga yang
// berlaku dihitung ulang di server.

const TAHU = ['Instagram PCV', 'TikTok', 'Teman atau kakak tingkat', 'CIMSA / organisasi kampus', 'Grup WhatsApp angkatan', 'Lainnya'];
const tombol = 'inline-flex items-center justify-center gap-2 rounded-xl bg-maroon-600 text-alba-50 text-sm font-semibold px-6 py-3 hover:bg-maroon-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors';
const tombolTipis = 'inline-flex items-center justify-center gap-2 rounded-xl border border-maroon-200 text-maroon-600 text-sm font-semibold px-5 py-3 hover:bg-maroon-50 transition-colors';
const waLink = (nomor, teks) => `https://wa.me/${nomor}?text=${encodeURIComponent(teks)}`;

function Stepper({ nilai, min = 0, maks, ubah, label }) {
  const bulat = 'w-9 h-9 rounded-full border border-maroon-200 text-maroon-600 flex items-center justify-center disabled:opacity-30';
  return (
    <span className="inline-flex items-center gap-3">
      <button type="button" className={bulat} disabled={nilai <= min} onClick={() => ubah(nilai - 1)} aria-label={`Kurangi ${label}`}><Minus size={15} /></button>
      <span className="w-8 text-center font-bold tabular-nums" aria-live="polite">{nilai}</span>
      <button type="button" className={bulat} disabled={nilai >= maks} onClick={() => ubah(nilai + 1)} aria-label={`Tambah ${label}`}><Plus size={15} /></button>
    </span>
  );
}

function Pilihan({ aktif, onClick, children, className = '' }) {
  return (
    <button type="button" aria-pressed={aktif} onClick={onClick} className={`les-kaca les-pilih text-left ${className}`}>
      {children}
    </button>
  );
}

const Isian = ({ label, children, lebar }) => (
  <label className={`block ${lebar ? 'sm:col-span-2' : ''}`}>
    <span className="block text-xs font-semibold text-stone-600 mb-1">{label}</span>
    {children}
  </label>
);

function KartuMapel({ cfg, id, orang, mode, pilihan, ubah }) {
  const m = cfg.mapel[id];
  const [buka, setBuka] = useState(false);
  const teori = pilihan.teori || { bab: {}, bebas: 0 };
  const dicentang = Object.values(teori.bab).reduce((a, b) => a + b, 0);
  const jumlahTeori = dicentang + teori.bebas;
  const penuh = jumlahTeori >= m.maks.teori;
  const setTeori = (t) => ubah({ ...pilihan, teori: t });
  const setBab = (bid, kali) => {
    const bab = { ...teori.bab };
    if (kali > 0) bab[bid] = kali; else delete bab[bid];
    setTeori({ ...teori, bab });
  };
  const semua = m.bab.length > 0 && m.bab.every((b) => teori.bab[b.id]);

  return (
    <div className="les-kaca">
      <div className="flex items-center gap-3">
        <img src={sampulMataKuliah(m.nama)} alt="" className="w-16 h-16 object-contain" />
        <h3 className="font-display text-lg font-semibold">{m.nama}</h3>
      </div>

      {m.maks.teori > 0 && (
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold text-sm">{NAMA_JENIS.teori}</p>
          <p className="text-xs text-stone-500">{rupiah(tarif(cfg, orang, mode, 'teori'))} per pertemuan · kurang lebih 90-120 menit · maksimal {m.maks.teori}</p>
        </div>
        <Stepper nilai={jumlahTeori} min={dicentang} maks={m.maks.teori} label={`${NAMA_JENIS.teori} ${m.nama}`} ubah={(v) => setTeori({ ...teori, bebas: v - dicentang })} />
      </div>
      )}
      {m.maks.teori > 0 && m.bab.length > 0 && (
        <>
          <button type="button" onClick={() => setBuka((v) => !v)} aria-expanded={buka} className="mt-3 w-full flex items-center justify-between rounded-xl border border-maroon-200 px-4 py-2.5 text-sm font-semibold text-maroon-600">
            <span>Pilih materi teori <span className="font-normal text-stone-500">({Object.keys(teori.bab).length} dari {m.bab.length})</span></span>
            <ChevronDown size={16} className={buka ? 'rotate-180' : ''} />
          </button>
          {buka && (
            <div className="mt-2 rounded-xl border border-maroon-100 p-3">
              <label className="flex items-center gap-3 pb-2 mb-1 border-b border-maroon-100 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={semua}
                  disabled={m.bab.length > m.maks.teori}
                  onChange={(e) => setTeori({ bab: e.target.checked ? Object.fromEntries(m.bab.map((b) => [b.id, 1])) : {}, bebas: 0 })}
                />
                Centang semua materi
              </label>
              <ul>
                {m.bab.map((b) => {
                  const n = teori.bab[b.id] || 0;
                  return (
                    <li key={b.id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
                      <label className="flex items-center gap-3 min-w-0">
                        <input type="checkbox" checked={!!n} disabled={!n && penuh} onChange={(e) => setBab(b.id, e.target.checked ? 1 : 0)} />
                        <span>{b.judul}</span>
                      </label>
                      {n > 0 && <Stepper nilai={n} min={1} maks={n + Math.max(0, m.maks.teori - jumlahTeori)} label={`ulangan ${b.judul}`} ubah={(v) => setBab(b.id, v)} />}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </>
      )}

      {['reviewTeori', 'reviewPraktikum'].filter((j) => m.maks[j] > 0).map((j) => (
        <div key={j} className="mt-4 pt-4 border-t border-maroon-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-sm">{NAMA_JENIS[j]}</p>
            <p className="text-xs text-stone-500">{rupiah(tarif(cfg, orang, mode, j))} per pertemuan · maksimal {m.maks[j]}</p>
          </div>
          <Stepper nilai={pilihan[j] || 0} maks={m.maks[j]} label={`${NAMA_JENIS[j]} ${m.nama}`} ubah={(v) => ubah({ ...pilihan, [j]: v })} />
        </div>
      ))}
    </div>
  );
}

export default function DaftarLes() {
  const { user, role } = useAuth();
  const siswa = role === 'student' && user?.id ? user : null;
  const [cfg, setCfg] = useState(null);
  const [gagalMuat, setGagalMuat] = useState(false);
  const [step, setStep] = useState(0);
  const [f, setF] = useState({
    kampus: '', program: '', jumlahOrang: 1, mode: 'online', tempat: 'kantor', alamat: '', zona: '', semester: '', paket: [], pilih: {},
    nama: '', loginId: '', email: '', wa: '', password: '', password2: '', semesterSekarang: '', angkatan: '',
    tahuDari: '', tahuLain: '', grup: '', tentor: '', mekanisme: '', harapan: '', pemilik: '', bankAsal: '', setuju: false,
  });
  const [bukti, setBukti] = useState(null);
  const [follow, setFollow] = useState(null);
  const [error, setError] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [hasil, setHasil] = useState(null);
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const isi = (k) => (e) => set({ [k]: e.target.value });

  useEffect(() => {
    ambilConfigLes().then(setCfg).catch(() => setGagalMuat(true));
  }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [step, hasil]);

  const kampus = cfg?.kampus.find((k) => k.id === f.kampus);
  const semesters = kampus ? Object.keys(kampus.semester || {}).filter((s) => kampus.semester[s].length).sort((a, b) => a - b) : [];
  const semester = semesters.includes(String(f.semester)) ? String(f.semester) : semesters[0];
  const orang = f.jumlahOrang;
  const paketReguler = cfg ? cfg.reguler.filter((r) => r.kampus === f.kampus) : [];

  const items = useMemo(() => {
    if (!cfg || f.program !== 'privat') return [];
    return Object.entries(f.pilih).flatMap(([id, p]) => {
      const m = cfg.mapel[id];
      if (!m) return [];
      return ['teori', 'reviewTeori', 'reviewPraktikum'].map((jenis) => {
        const jumlah = jenis === 'teori'
          ? Object.values(p.teori?.bab || {}).reduce((a, b) => a + b, 0) + (p.teori?.bebas || 0)
          : p[jenis] || 0;
        return { subjectId: id, jenis, jumlah, nama: m.nama, bab: p.teori?.bab || {}, bebas: p.teori?.bebas || 0, sub: jumlah * tarif(cfg, orang, f.mode, jenis) };
      }).filter((i) => i.jumlah > 0);
    });
  }, [cfg, f.program, f.pilih, f.mode, orang]);

  const total = f.program === 'reguler'
    ? paketReguler.filter((r) => f.paket.includes(r.id)).reduce((a, r) => a + r.promo, 0)
    : items.reduce((a, i) => a + i.sub, 0);
  const adaPilihan = f.program === 'reguler' ? f.paket.length > 0 : items.length > 0;
  const paketDipilih = f.program === 'reguler' ? paketReguler.filter((r) => f.paket.includes(r.id)) : [];
  // Bentuk pesanan yang dikirim ke server (dipakai juga untuk pratinjau kunci).
  const pesanan = {
    kampus: f.kampus, program: f.program, jumlahOrang: f.jumlahOrang, mode: f.mode, paket: f.paket,
    items: items.map((i) => (i.jenis === 'teori'
      ? { subjectId: i.subjectId, jenis: i.jenis, bab: i.bab, bebas: i.bebas }
      : { subjectId: i.subjectId, jenis: i.jenis, jumlah: i.jumlah })),
  };
  const perluGrup = f.program === 'privat' && orang > 1;

  const kurang = () => {
    const k = [];
    if (!siswa) {
      if (!f.nama.trim()) k.push('nama lengkap');
      if (!/^[A-Za-z0-9._-]{3,30}$/.test(f.loginId.trim())) k.push('Login ID (3-30 huruf/angka, tanpa spasi)');
      if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) k.push('email');
      const d = f.wa.replace(/\D/g, '');
      if (d.length < 10 || d.length > 15) k.push('nomor WhatsApp');
      if (f.password.length < 8) k.push('password minimal 8 karakter');
      else if (f.password !== f.password2) k.push('ulangan password yang sama');
      if (!f.semesterSekarang) k.push('semester kamu sekarang');
    }
    if (perluGrup && !f.grup.trim()) k.push('nama kelompok');
    if (!/^20\d\d$/.test(f.angkatan.trim())) k.push('angkatan (tahun masuk)');
    if (!(f.tahuDari === 'Lainnya' ? f.tahuLain.trim() : f.tahuDari)) k.push('tahu PCV dari mana');
    if (f.program === 'privat' && f.mode === 'offline' && f.tempat === 'sendiri' && !f.alamat.trim()) k.push('tempat offline pilihanmu');
    if (f.program === 'privat' && f.mode === 'offline' && f.tempat === 'sendiri' && !f.zona) k.push('jarak tempat dari FK UNAIR');
    if (!f.pemilik.trim()) k.push('nama pemilik rekening');
    if (!f.bankAsal.trim()) k.push('bank asal');
    if (!bukti) k.push('bukti transfer');
    if (!follow) k.push('bukti follow PCV');
    if (!f.setuju) k.push('persetujuan syarat dan ketentuan');
    return k;
  };

  const kirim = async () => {
    setError('');
    const k = kurang();
    if (k.length) { setError(`Masih kurang: ${k.join(', ')}.`); return; }
    if ([bukti, follow].some((x) => x.size > 5 * 1024 * 1024)) { setError('Ukuran tiap berkas paling besar 5 MB.'); return; }
    const data = {
      ...f,
      pilih: undefined,
      password2: undefined,
      tahuDari: f.tahuDari === 'Lainnya' ? f.tahuLain : f.tahuDari,
      items: pesanan.items,
    };
    const badan = new FormData();
    badan.append('data', JSON.stringify(data));
    badan.append('bukti', bukti);
    badan.append('follow', follow);
    setSibuk(true);
    try {
      setHasil(await pb.send('/api/les/daftar', { method: 'POST', body: badan }));
    } catch (e) {
      setError(e?.response?.message || 'Gagal mengirim. Coba lagi.');
    } finally {
      setSibuk(false);
    }
  };

  const pengelola = role === 'admin' || role === 'super_admin';
  if (cfg && !cfg.buka && !pengelola) return <Navigate to="/signup" replace />;

  const bingkai = (anak) => (
    <div className="les-latar text-stone-800">
      <div className="max-w-3xl mx-auto px-4 py-6 sm:py-10">
        <div className="flex items-center justify-between gap-3 mb-6">
          <Link to="/"><Logo size="md" /></Link>
          {!siswa && <Link to="/login?return_to=%2Fdaftar" className="text-sm font-semibold text-maroon-600 underline whitespace-nowrap"><span className="hidden sm:inline">Sudah punya akun? </span>Masuk</Link>}
        </div>
        {cfg && !cfg.buka && <p className="les-kaca text-sm mb-4">Pratinjau admin: pendaftaran belum dibuka, jadi kiriman akan ditolak.</p>}
        {anak}
      </div>
    </div>
  );

  if (gagalMuat) return bingkai(<p className="les-kaca text-sm">Halaman pendaftaran gagal dimuat. Coba muat ulang.</p>);
  if (!cfg) return bingkai(<p className="text-sm text-stone-500">Memuat…</p>);

  if (hasil) {
    return bingkai(
      <div className="les-kaca text-center !p-8">
        <CheckCircle2 size={40} className="mx-auto text-maroon-600" />
        <h1 className="font-display text-2xl font-semibold mt-3">Pendaftaran terkirim</h1>
        <p className="mt-2 text-sm">Nomor pendaftaran <b>{hasil.nomor}</b> · total {rupiah(hasil.total)}</p>
        <p className="mt-3 text-sm text-stone-600 leading-relaxed">
          {siswa
            ? 'Setelah admin memeriksa pembayaranmu, aksesnya langsung bertambah di akunmu.'
            : <>Setelah admin memeriksa pembayaranmu, masuk ke web PCV dengan Login ID <b>{f.loginId}</b> dan password yang kamu buat tadi.</>}
        </p>
        {hasil.kunci?.length > 0 && (
          <div className="mt-4 inline-block text-left">
            <KunciGratis daftar={hasil.kunci} persen={cfg.persenKunci} />
            <p className="mt-1 text-xs text-stone-500">Kunci masuk ke akunmu setelah pembayaran dikonfirmasi.</p>
          </div>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a className={tombol} target="_blank" rel="noopener noreferrer" href={waLink(cfg.wa, `Halo Admin PCV, saya ${hasil.nama} sudah mendaftar les.\nNomor: ${hasil.nomor}\nTotal: ${rupiah(hasil.total)}`)}>Konfirmasi ke admin</a>
          <Link to="/" className={tombolTipis}>Ke beranda</Link>
        </div>
      </div>,
    );
  }

  const langkah = ['Kampus', 'Program', 'Kelas', 'Data & bayar'];
  const bolehKe = [true, !!kampus, !!kampus && !!f.program, !!kampus && !!f.program && adaPilihan && f.setuju];
  const nav = (lanjut) => (
    <div className="flex justify-between gap-3 pt-2">
      <button type="button" className={tombolTipis} onClick={() => setStep(step - 1)}>Kembali</button>
      {lanjut && <button type="button" className={tombol} disabled={!bolehKe[step + 1]} onClick={() => setStep(step + 1)}>Lanjut</button>}
    </div>
  );

  return bingkai(
    <div className="space-y-4">
      <ol className="flex flex-wrap gap-2 text-xs font-semibold">
        {langkah.map((l, i) => (
          <li key={l}>
            <button type="button" disabled={!bolehKe[i]} onClick={() => setStep(i)} aria-current={step === i ? 'step' : undefined} className={`rounded-full px-3 py-1.5 border ${step === i ? 'bg-maroon-600 text-alba-50 border-maroon-600' : 'border-maroon-200 text-maroon-600 disabled:opacity-40'}`}>
              {i + 1}. {l}
            </button>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <>
          <h1 className="font-display text-2xl font-semibold">Kamu kuliah di mana?</h1>
          <div className="grid sm:grid-cols-2 gap-3">
            {cfg.kampus.map((k) => (
              <Pilihan key={k.id} aktif={f.kampus === k.id} onClick={() => { set({ kampus: k.id, paket: [], pilih: {} }); setStep(1); }}>
                <h2 className="font-display text-lg font-semibold">{k.nama}</h2>
                <p className="text-xs text-stone-500 mt-1">Kurikulum tersedia</p>
              </Pilihan>
            ))}
            <Pilihan aktif={f.kampus === 'lain'} onClick={() => set({ kampus: 'lain' })}>
              <h2 className="font-display text-lg font-semibold">Universitas lain</h2>
              <p className="text-xs text-stone-500 mt-1">Kurikulum kampusmu disiapkan dulu bersama admin.</p>
            </Pilihan>
          </div>
          {f.kampus === 'lain' && (
            <div className="les-kaca">
              <p className="text-sm mb-3">Chat admin dulu, sebutkan kampus, semester, dan daftar mata kuliahmu.</p>
              <a className={tombol} target="_blank" rel="noopener noreferrer" href={waLink(cfg.wa, 'Halo admin PCV, kampus saya belum ada di daftar pendaftaran. Kampus saya: ')}>Chat admin di WhatsApp</a>
            </div>
          )}
        </>
      )}

      {step === 1 && (
        <>
          <h1 className="font-display text-2xl font-semibold">Pilih program</h1>
          <div className="grid sm:grid-cols-2 gap-3">
            <Pilihan aktif={f.program === 'reguler'} onClick={() => { set({ program: 'reguler' }); setStep(2); }}>
              <img src={GAMBAR.program.akademik} alt="" className="h-20 object-contain mb-2" />
              <h2 className="font-display text-lg font-semibold">Reguler</h2>
              <p className="text-xs text-stone-500 mt-1">Paket per semester dengan jadwal tetap.</p>
            </Pilihan>
            <Pilihan aktif={f.program === 'privat'} onClick={() => set({ program: 'privat' })}>
              <img src={GAMBAR.program.private} alt="" className="h-20 object-contain mb-2" />
              <h2 className="font-display text-lg font-semibold">Privat / Semi privat</h2>
              <p className="text-xs text-stone-500 mt-1">Kelas by Request: kamu yang pilih materi dan anggotanya.</p>
            </Pilihan>
          </div>
          {f.program === 'privat' && (
            <div className="les-kaca space-y-4">
              <div>
                <p className="text-sm font-semibold mb-2">Berapa orang?</p>
                <div className="flex flex-wrap gap-2">
                  {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                    <button key={n} type="button" aria-pressed={n === 7 ? orang > 6 : orang === n} onClick={() => set({ jumlahOrang: n })} className="les-pilih rounded-xl border border-maroon-200 px-3 py-2 text-sm font-semibold">
                      {n === 7 ? 'Lebih dari 6' : `${n} orang`}
                    </button>
                  ))}
                </div>
                {orang > 6 && <p className="mt-3 flex items-center gap-3 text-sm">Tepatnya <Stepper nilai={orang} min={7} maks={50} label="jumlah orang" ubah={(v) => set({ jumlahOrang: v })} /></p>}
              </div>
              <div className="flex flex-wrap gap-2">
                {[['online', 'Online'], ['offline', 'Offline']].map(([v, l]) => (
                  <button key={v} type="button" aria-pressed={f.mode === v} onClick={() => set({ mode: v })} className="les-pilih rounded-xl border border-maroon-200 px-4 py-2 text-sm font-semibold">{l}</button>
                ))}
              </div>
              {f.mode === 'offline' && (
                <div className="space-y-2 text-sm">
                  {[['kantor', 'Di kantor PCV'], ['sendiri', 'Di tempat pilihanmu (cafe, coworking space, kos)']].map(([v, l]) => (
                    <label key={v} className="flex items-center gap-2"><input type="radio" name="tempat" checked={f.tempat === v} onChange={() => set({ tempat: v })} /> {l}</label>
                  ))}
                  {f.tempat === 'sendiri' && (
                    <>
                      <input className="les-isian" placeholder="Nama dan alamat tempatnya" value={f.alamat} onChange={isi('alamat')} />
                      <fieldset className="space-y-2">
                        <legend className="mb-1 font-semibold">Jarak dari FK UNAIR</legend>
                        {[['dekat', 'Kurang dari 8 km'], ['jauh', 'Lebih dari 8 km']].map(([v, l]) => (
                          <label key={v} className="flex items-center gap-2"><input type="radio" name="zona" checked={f.zona === v} onChange={() => set({ zona: v })} /> {l}</label>
                        ))}
                      </fieldset>
                    </>
                  )}
                </div>
              )}
              <p className="text-sm">Harga per orang per pertemuan: teori <b>{rupiah(tarif(cfg, orang, f.mode, 'teori'))}</b>, review ujian <b>{rupiah(tarif(cfg, orang, f.mode, 'reviewTeori'))}</b>.</p>
            </div>
          )}
          {nav(true)}
        </>
      )}

      {step === 2 && (
        <>
          <h1 className="font-display text-2xl font-semibold">{f.program === 'reguler' ? 'Pilih paket' : 'Pilih kelas'}</h1>
          {f.program === 'reguler' ? (
            <div className="grid sm:grid-cols-2 gap-3">
              {paketReguler.map((r) => (
                <Pilihan key={r.id} aktif={f.paket.includes(r.id)} onClick={() => set({ paket: f.paket.includes(r.id) ? f.paket.filter((x) => x !== r.id) : [...f.paket, r.id] })}>
                  <h2 className="font-display text-lg font-semibold flex items-center gap-2">{r.nama} {f.paket.includes(r.id) && <Check size={17} className="text-maroon-600" />}</h2>
                  <p className="text-xs text-stone-500">{r.perMinggu}</p>
                  <ul className="my-3 text-sm space-y-1">
                    {Object.entries(r.sesi || {}).map(([sid, n]) => <li key={sid}>{cfg.mapel[sid]?.nama || 'Mata kuliah'}: {n} kelas</li>)}
                  </ul>
                  <p>{r.asli > r.promo && <s className="text-stone-400 text-sm mr-2">{rupiah(r.asli)}</s>}<b className="text-maroon-600 text-lg">{rupiah(r.promo)}</b></p>
                </Pilihan>
              ))}
              {!paketReguler.length && <p className="les-kaca text-sm">Belum ada paket reguler untuk kampus ini.</p>}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {semesters.map((s) => (
                  <button key={s} type="button" aria-pressed={semester === s} onClick={() => set({ semester: s })} className="les-pilih rounded-xl border border-maroon-200 bg-white/50 px-4 py-2 text-sm font-semibold">Semester {s}</button>
                ))}
              </div>
              {(kampus?.semester[semester] || []).filter((id) => cfg.mapel[id]).map((id) => (
                <KartuMapel key={id} cfg={cfg} id={id} orang={orang} mode={f.mode} pilihan={f.pilih[id] || {}} ubah={(p) => set({ pilih: { ...f.pilih, [id]: p } })} />
              ))}
              <p className="text-xs text-stone-600">Kalau nanti mau menambah kelas lagi, masuk ke akunmu lalu ikuti alur ini sekali lagi.</p>
            </>
          )}
          <Rincian cfg={cfg} data={pesanan} paket={paketDipilih} items={items} total={total} />
          <Syarat cfg={cfg} setuju={f.setuju} ubah={(v) => set({ setuju: v })} />
          {nav(true)}
        </>
      )}

      {step === 3 && (
        <>
          <h1 className="font-display text-2xl font-semibold">Data dan pembayaran</h1>
          {!siswa && (
            <p className="les-kaca text-sm">
              Pernah terdaftar semester lalu? Isi <b>Login ID, email, dan password yang lama</b> supaya akunmu dipakai lagi.
            </p>
          )}

          <div className="les-kaca grid sm:grid-cols-2 gap-3">
            {siswa ? (
              <p className="sm:col-span-2 text-sm">Didaftarkan untuk akun <b>{siswa.name}</b> ({siswa.userId}).</p>
            ) : (
              <>
                <p className="sm:col-span-2 text-sm text-stone-600">Login ID dan password ini yang dipakai masuk ke web PCV.</p>
                <Isian label="Nama lengkap" lebar><input className="les-isian" value={f.nama} onChange={isi('nama')} autoComplete="name" /></Isian>
                <Isian label="Login ID"><input className="les-isian" value={f.loginId} onChange={isi('loginId')} autoComplete="username" /></Isian>
                <Isian label="Semester kamu sekarang">
                  <select className="les-isian" value={f.semesterSekarang} onChange={isi('semesterSekarang')}>
                    <option value="">Pilih…</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>Semester {n}</option>)}
                  </select>
                </Isian>
                <Isian label="Password"><input className="les-isian" type="password" value={f.password} onChange={isi('password')} autoComplete="new-password" /></Isian>
                <Isian label="Ulangi password"><input className="les-isian" type="password" value={f.password2} onChange={isi('password2')} autoComplete="new-password" /></Isian>
                <Isian label="Email"><input className="les-isian" type="email" value={f.email} onChange={isi('email')} autoComplete="email" /></Isian>
                <Isian label="Nomor WhatsApp"><input className="les-isian" inputMode="tel" value={f.wa} onChange={isi('wa')} autoComplete="tel" /></Isian>
              </>
            )}
            <Isian label="Angkatan (tahun masuk)"><input className="les-isian" inputMode="numeric" value={f.angkatan} onChange={isi('angkatan')} /></Isian>
            <Isian label="Tahu PCV dari mana">
              <select className="les-isian" value={f.tahuDari} onChange={isi('tahuDari')}>
                <option value="">Pilih…</option>
                {TAHU.map((t) => <option key={t}>{t}</option>)}
              </select>
            </Isian>
            {f.tahuDari === 'Lainnya' && <Isian label="Sebutkan" lebar><input className="les-isian" value={f.tahuLain} onChange={isi('tahuLain')} /></Isian>}
            {perluGrup && (
              <Isian label="Nama kelompok (nama ketua) - pilih yang sudah ada atau ketik baru" lebar>
                <input className="les-isian" list="daftar-kelompok" value={f.grup} onChange={isi('grup')} />
                <datalist id="daftar-kelompok">
                  {cfg.grup.filter((g) => g.kampus === f.kampus).map((g) => <option key={g.nama} value={g.nama}>{`${g.terdaftar} dari ${g.anggota} orang sudah daftar`}</option>)}
                </datalist>
              </Isian>
            )}
          </div>

          <div className="les-kaca space-y-3">
            <h2 className="font-semibold">Catatan khusus <span className="font-normal text-stone-500">(opsional)</span></h2>
            <Isian label="Tentor yang diinginkan"><input className="les-isian" value={f.tentor} onChange={isi('tentor')} /></Isian>
            <Isian label="Mekanisme les"><textarea className="les-isian" rows={2} value={f.mekanisme} onChange={isi('mekanisme')} /></Isian>
            <Isian label="Harapan saat les"><textarea className="les-isian" rows={2} value={f.harapan} onChange={isi('harapan')} /></Isian>
          </div>

          <Rincian cfg={cfg} data={pesanan} paket={paketDipilih} items={items} total={total} />

          <div className="les-kaca grid sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <p className="text-sm">Transfer <b className="text-maroon-600 text-lg">{rupiah(total)}</b> ke</p>
              <p className="font-semibold">{cfg.rekening.bank} {cfg.rekening.nomor} <span className="font-normal text-stone-500">a.n. {cfg.rekening.atasNama}</span></p>
            </div>
            <Isian label="Nama pemilik rekening pengirim"><input className="les-isian" value={f.pemilik} onChange={isi('pemilik')} /></Isian>
            <Isian label="Bank asal"><input className="les-isian" value={f.bankAsal} onChange={isi('bankAsal')} /></Isian>
            <Isian label="Bukti transfer (foto atau PDF)"><input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="text-sm" onChange={(e) => setBukti(e.target.files?.[0] || null)} /></Isian>
            <Isian label="Bukti follow PCV"><input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="text-sm" onChange={(e) => setFollow(e.target.files?.[0] || null)} /></Isian>
          </div>

          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm px-4 py-3">{error}</p>}
          <div className="flex justify-between gap-3">
            <button type="button" className={tombolTipis} onClick={() => setStep(2)}>Kembali</button>
            <button type="button" className={tombol} disabled={sibuk} onClick={kirim}>{sibuk ? 'Mengirim…' : 'Kirim pendaftaran'}</button>
          </div>
        </>
      )}
    </div>,
  );
}
