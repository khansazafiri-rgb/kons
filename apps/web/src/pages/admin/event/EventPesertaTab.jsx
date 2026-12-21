import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Download, Laptop, Plus, RotateCcw, Search, Trash2, Users, Wallet, X } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { useAuth } from '@/context/AuthContext';
import { gayaStatus, tanggalPendek } from '@/lib/eventLomba';
import { hapusLunak, konfirmasiHapus, yangAktif } from '@/lib/akun';

// TAB 3 - PESERTA (PRD bagian 9.2)
//
// Di sinilah alur pembayaran manual dijalankan (PRD bagian 4.1 langkah 6-7):
//   PENDING_PAYMENT -> [Tandai Sudah Bayar] -> PAID_PENDING_APPROVAL
//                   -> [ACC]                -> APPROVED
//
// Dua langkah, bukan satu, supaya jejaknya jelas: "sudah bayar" dan "boleh
// ikut" adalah dua keputusan berbeda, dan yang kedua kadang ditunda (mis. data
// pesertanya belum lengkap).
//
// Begitu APPROVED, peserta bisa mengunduh berkas .seb miliknya sendiri dari
// halaman lomba - tidak ada yang perlu dikirim admin satu per satu.
//
// Lomba mode Google Form tidak punya langkah bayar: pembayarannya sudah lewat
// Google Form. Pendaftar masuk sebagai "Menunggu konfirmasi" (PENDING_PAYMENT
// di basis data) dan admin langsung ACC setelah mencocokkannya.

const SARINGAN = [
  { key: 'PAID_PENDING_APPROVAL', label: 'Menunggu ACC' },
  { key: 'PENDING_PAYMENT', label: 'Belum bayar' },
  { key: 'APPROVED', label: 'Disetujui' },
  { key: '', label: 'Semua' },
];
const SARINGAN_GFORM = [
  { key: 'PENDING_PAYMENT', label: 'Menunggu konfirmasi' },
  { key: 'APPROVED', label: 'Disetujui' },
  { key: '', label: 'Semua' },
];

// Status yang dianggap "antrean ACC" - yang dihitung, disaring pertama kali,
// dan ikut "ACC semua".
const statusAntre = (gform) => (gform ? ['PENDING_PAYMENT', 'PAID_PENDING_APPROVAL'] : ['PAID_PENDING_APPROVAL']);

// ANGGOTA TIM (hanya untuk lomba berformat tim)
//
// Satu pendaftaran = satu tim. Yang mendaftar menjadi ketua (otomatis anggota
// pertama); anggota lain ditambahkan di sini lewat email/Login ID akunnya.
// Kunci perangkat ada di tiap anggota: "Reset" mengosongkannya, dan anggota itu
// bergabung lagi dari laptop barunya dengan menekan tombol di layar ujian.
//
// Ketua baru punya baris anggota saat ia pertama membuka lomba. Sebelum itu ia
// tetap anggota tim, jadi daftarnya menampilkan ketua sebagai baris sementara
// (tanpa tombol), supaya hitungan "n/maks anggota" dan daftarnya cocok.
export function anggotaTimLengkap(r, anggota) {
  const milik = anggota.filter((a) => a.registration === r.id);
  const kolomPemilik = r.user ? 'user' : 'olimpUser';
  const ketuaAda = milik.some((a) => a[kolomPemilik] === r[kolomPemilik]);
  if (ketuaAda) return milik;
  return [{ id: `ketua-${r.id}`, nama: r.pesertaNama, [kolomPemilik]: r[kolomPemilik], deviceId: '', sementara: true }, ...milik];
}

function PanelTim({ r, ev, anggota, muatAnggota, simpanReg, setError }) {
  const [identitas, setIdentitas] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [nama, setNama] = useState(r.teamName || '');
  const milik = anggotaTimLengkap(r, anggota);
  const kolomPemilik = r.user ? 'user' : 'olimpUser';
  const ukuran = Math.min(10, Math.max(2, Number(ev.teamSize) || 3));
  const jumlah = milik.length;

  const tambah = async () => {
    if (!identitas.trim()) return;
    setSibuk(true);
    setError('');
    try {
      await pb.send('/api/event/tim/tambah-anggota', {
        method: 'POST',
        body: { pendaftaranId: r.id, identitas: identitas.trim() },
      });
      setIdentitas('');
      muatAnggota();
    } catch (err) {
      setError(err?.response?.message || err?.message || 'Gagal menambahkan anggota.');
    } finally {
      setSibuk(false);
    }
  };

  const keluarkan = async (a) => {
    if (!window.confirm(`Keluarkan ${a.nama} dari tim ini? Jawaban yang sudah ia isi tetap ada di lembar tim.`)) return;
    try {
      await pb.collection('event_team_members').delete(a.id);
      muatAnggota();
    } catch (err) {
      setError('Gagal mengeluarkan anggota: ' + (err?.message || ''));
    }
  };

  const resetAnggota = async (a) => {
    if (!window.confirm(`Reset perangkat ${a.nama}? Laptop lamanya langsung tidak bisa dipakai; ia harus menekan tombol masuk di layar ujian dari laptop barunya.`)) return;
    try {
      await pb.collection('event_team_members').update(a.id, { deviceId: '', deviceInfo: null, deviceResetPending: false });
      muatAnggota();
    } catch (err) {
      setError('Gagal mereset perangkat: ' + (err?.message || ''));
    }
  };

  return (
    <div className="mt-3 rounded-xl border border-alba-200 bg-alba-100/50 p-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[180px] flex-1">
          <label htmlFor={`tim-${r.id}`} className="text-[11px] font-bold uppercase tracking-wider text-stone-500">Nama tim</label>
          <input
            id={`tim-${r.id}`}
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            onBlur={() => { if (nama.trim() !== (r.teamName || '')) simpanReg(r, { teamName: nama.trim() }); }}
            placeholder="mis. Tim Garuda"
            maxLength={120}
            className="mt-1 w-full rounded-lg border border-alba-300 bg-alba-50 px-3 py-1.5 text-sm text-stone-800 focus:border-maroon-300 focus:outline-none"
          />
        </div>
        <p className="pb-1.5 text-[12px] font-semibold text-stone-600">{jumlah}/{ukuran} anggota</p>
      </div>

      <ul className="mt-3 space-y-1.5">
        {milik.map((a) => {
          const ketua = a[kolomPemilik] === r[kolomPemilik];
          return (
            <li key={a.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-alba-50 px-3 py-1.5">
              <span aria-hidden className={`h-2 w-2 rounded-full ${a.deviceId ? 'bg-emerald-500' : 'bg-stone-300'}`} />
              <span className="text-[13px] font-semibold text-stone-800">{a.nama || '(tanpa nama)'}</span>
              {ketua && <span className="rounded-full bg-maroon-50 px-2 py-0.5 text-[10px] font-bold text-maroon-700">Ketua</span>}
              <span className="text-[11px] text-stone-500">
                {a.deviceId ? `laptop tercatat${a.deviceInfo?.nama ? ` · ${a.deviceInfo.nama}` : ''}` : 'belum bergabung'}
              </span>
              <span className="ml-auto flex items-center gap-1">
                {a.deviceId && (
                  <button onClick={() => resetAnggota(a)} className="inline-flex items-center gap-1 rounded-lg border border-alba-300 px-2.5 py-1 text-[11px] font-semibold text-stone-600 hover:border-maroon-300">
                    <RotateCcw size={11} /> Reset
                  </button>
                )}
                {!ketua && (
                  <button onClick={() => keluarkan(a)} aria-label={`Keluarkan ${a.nama}`} className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600">
                    <Trash2 size={12} />
                  </button>
                )}
              </span>
            </li>
          );
        })}
      </ul>

      {jumlah < ukuran && (
        <form
          className="mt-3 flex flex-wrap gap-2"
          onSubmit={(e) => { e.preventDefault(); tambah(); }}
        >
          <label htmlFor={`tambah-${r.id}`} className="sr-only">Email atau Login ID anggota</label>
          <input
            id={`tambah-${r.id}`}
            value={identitas}
            onChange={(e) => setIdentitas(e.target.value)}
            placeholder="Email atau Login ID anggota"
            className="min-w-[200px] flex-1 rounded-lg border border-alba-300 bg-alba-50 px-3 py-1.5 text-sm text-stone-800 focus:border-maroon-300 focus:outline-none"
          />
          <button
            type="submit"
            disabled={sibuk || !identitas.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-maroon-600 px-3.5 py-1.5 text-[12px] font-semibold text-alba-50 hover:bg-maroon-700 disabled:opacity-50"
          >
            <Plus size={12} /> Tambah anggota
          </button>
        </form>
      )}
    </div>
  );
}

export default function EventPesertaTab({ ev }) {
  const { user: admin } = useAuth();
  const gform = ev.registrationMode === 'GFORM';
  const antreKey = statusAntre(gform);
  const [baris, setBaris] = useState(null);
  const [cari, setCari] = useState('');
  // Saringan awal ditentukan SETELAH data masuk (lihat muat()): membuka tab ini
  // langsung di "Menunggu ACC" berguna kalau memang ada antrean, tapi kalau
  // antreannya kosong yang terlihat cuma layar kosong - dan itu terbaca seolah
  // lombanya belum punya pendaftar sama sekali.
  const [saring, setSaring] = useState('');
  const [sibuk, setSibuk] = useState('');
  const [error, setError] = useState('');
  const [buka, setBuka] = useState(null);
  const [pertama, setPertama] = useState(true);

  const muat = useCallback(() => {
    pb.collection('event_registrations')
      .getFullList({ filter: `event = "${ev.id}"`, sort: '-created' })
      .then((semua) => {
        // Pendaftaran yang sudah dihapus admin tidak ikut ditampilkan.
        const r = yangAktif(semua);
        setBaris(r);
        setPertama((awal) => {
          if (!awal) return false;
          const antre = statusAntre(ev.registrationMode === 'GFORM');
          if (r.some((x) => x.paymentStatus === antre[antre.length - 1])) {
            setSaring(antre[antre.length - 1]);
          } else if (r.some((x) => antre.includes(x.paymentStatus))) {
            setSaring(antre[0]);
          }
          return false;
        });
      })
      .catch((err) => setError('Gagal memuat peserta: ' + (err?.message || '')));
  }, [ev.id, ev.registrationMode]);

  useEffect(muat, [muat]);

  // Anggota semua tim di lomba ini (hanya lomba berformat tim).
  const [anggota, setAnggota] = useState([]);
  const muatAnggota = useCallback(() => {
    if (!ev.teamMode) return;
    pb.collection('event_team_members')
      .getFullList({ filter: `event = "${ev.id}"`, sort: 'created' })
      .then(setAnggota)
      .catch((err) => setError('Gagal memuat anggota tim: ' + (err?.message || '')));
  }, [ev.id, ev.teamMode]);
  useEffect(muatAnggota, [muatAnggota]);

  const simpan = async (r, patch) => {
    setSibuk(r.id);
    setError('');
    try {
      const hasil = await pb.collection('event_registrations').update(r.id, patch);
      setBaris((lama) => (lama || []).map((x) => (x.id === r.id ? hasil : x)));
      if (buka?.id === r.id) setBuka(hasil);
    } catch (err) {
      setError('Gagal menyimpan: ' + (err?.message || ''));
    } finally {
      setSibuk('');
    }
  };

  const tandaiBayar = (r) => simpan(r, { paymentStatus: 'PAID_PENDING_APPROVAL' });

  const acc = (r) => simpan(r, {
    paymentStatus: 'APPROVED',
    approvedBy: admin?.name || admin?.email || 'admin',
    approvedAt: new Date().toISOString(),
    rejectionReason: '',
  });

  const tolak = (r) => {
    const alasan = window.prompt(`Alasan menolak pendaftaran ${r.pesertaNama || r.pesertaEmail}?`, '');
    if (alasan === null) return;
    // PRD bagian 16.2: menolak SETELAH perangkat terkunci harus ikut melepas
    // kuncinya - kalau tidak, perangkat itu tetap tercatat memegang kursi yang
    // sudah dibatalkan.
    simpan(r, {
      paymentStatus: 'REJECTED',
      rejectionReason: alasan,
      deviceId: '',
      deviceResetPending: false,
    });
  };

  // Reset perangkat: TIDAK langsung mengosongkan kuncinya, melainkan membuka
  // izin sekali pakai. Login berikutnya yang mendaftarkan perangkat baru, lalu
  // izinnya tertutup lagi - jadi tidak ada jendela waktu ketika lomba ini bisa
  // dibuka dari perangkat mana pun.
  const resetDevice = (r) => {
    if (!window.confirm(`Izinkan ${r.pesertaNama || r.pesertaEmail} memakai perangkat baru untuk lomba ini?`)) return;
    simpan(r, { deviceResetPending: true });
  };

  // Hapus LUNAK sebuah pendaftaran. Tokennya ikut mati seketika: server
  // menolak token milik pendaftaran yang bertanda terhapus, jadi berkas .seb
  // yang sudah terlanjur diunduh tidak bisa dipakai lagi (PRD Revisi 2 bagian 7.3).
  const hapus = async (r) => {
    if (!window.confirm(konfirmasiHapus(r.pesertaEmail || r.pesertaNama || 'pendaftar ini', 'pendaftaran'))) return;
    setSibuk(r.id);
    setError('');
    try {
      await hapusLunak('event_registrations', r.id);
      setBaris((lama) => (lama || []).filter((x) => x.id !== r.id));
      if (buka?.id === r.id) setBuka(null);
    } catch (err) {
      setError('Gagal menghapus pendaftaran: ' + (err?.message || ''));
    } finally {
      setSibuk('');
    }
  };

  const accSemua = async () => {
    const antre = (baris || []).filter((r) => antreKey.includes(r.paymentStatus));
    if (!antre.length) return;
    const tanya = gform
      ? `Setujui ${antre.length} pendaftar yang menunggu konfirmasi? Pastikan semuanya sudah kamu cocokkan dengan isian Google Form.`
      : `Setujui ${antre.length} pendaftar yang sudah bayar?`;
    if (!window.confirm(tanya)) return;
    setSibuk('massal');
    setError('');
    try {
      for (const r of antre) {
        await pb.collection('event_registrations').update(r.id, {
          paymentStatus: 'APPROVED',
          approvedBy: admin?.name || admin?.email || 'admin',
          approvedAt: new Date().toISOString(),
        });
      }
      muat();
    } catch (err) {
      setError('Gagal menyetujui semua: ' + (err?.message || ''));
    } finally {
      setSibuk('');
    }
  };

  const unduhCsv = () => {
    const tim = Boolean(ev.teamMode);
    const kolom = ['Nama', 'Email', 'WhatsApp', 'Asal', 'Status', 'Daftar', 'Mulai', 'Kumpul', 'Perangkat'];
    if (tim) kolom.unshift('Nama Tim', 'Jumlah Anggota', 'Anggota');
    // Nama tim dan nama anggota diketik peserta; sel yang diawali = atau @
    // dibaca Excel sebagai rumus, jadi diberi tanda petik di depan.
    const aman = (t) => (/^[=@\t\r]/.test(t) ? `'${t}` : t);
    const isi = (baris || []).map((r) => {
      const dasar = [
        r.pesertaNama, r.pesertaEmail, r.pesertaWa, r.pesertaAsal,
        gayaStatus(r.paymentStatus, ev.registrationMode).teks,
        tanggalPendek(r.created), tanggalPendek(r.examStartedAt), tanggalPendek(r.examSubmittedAt),
        r.deviceId ? 'terkunci' : 'belum',
      ];
      if (!tim) return dasar;
      const milik = anggotaTimLengkap(r, anggota);
      // Ketua di depan, yang lain urut gabung; "Anggota" memuat semua nama
      // termasuk ketua supaya satu kolom itu cukup untuk daftar hadir.
      return [
        aman(r.teamName || ''),
        milik.length,
        aman(milik.map((a) => a.nama).filter(Boolean).join('; ')),
        ...dasar,
      ];
    });
    // Tanda kutip di dalam sel digandakan - itu cara CSV meloloskan kutip,
    // dan tanpanya satu nama berapostrof merusak seluruh kolom di Excel.
    const csv = [kolom, ...isi]
      .map((b) => b.map((sel) => `"${String(sel ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `peserta-${ev.slug}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const tersaring = useMemo(() => {
    const t = cari.trim().toLowerCase();
    return (baris || []).filter((r) => {
      if (saring && r.paymentStatus !== saring) return false;
      if (!t) return true;
      return `${r.pesertaNama || ''} ${r.pesertaEmail || ''} ${r.pesertaWa || ''}`.toLowerCase().includes(t);
    });
  }, [baris, cari, saring]);

  const antreAcc = (baris || []).filter((r) => antreKey.includes(r.paymentStatus)).length;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold text-stone-800">Peserta</h3>
          <p className="mt-0.5 text-[13px] text-stone-500">
            {baris ? `${baris.length} pendaftar` : 'Memuat…'}
            {antreAcc > 0 && ` · ${antreAcc} ${gform ? 'menunggu konfirmasi' : 'menunggu ACC'}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {antreAcc > 0 && (
            <button
              onClick={accSemua}
              disabled={sibuk === 'massal'}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-[13px] font-semibold text-alba-50 hover:bg-emerald-700 disabled:opacity-50"
            >
              <Check size={14} /> {sibuk === 'massal' ? 'Memproses…' : `ACC semua (${antreAcc})`}
            </button>
          )}
          <button
            onClick={unduhCsv}
            disabled={!baris?.length}
            className="inline-flex items-center gap-1.5 rounded-xl border border-alba-300 px-4 py-2.5 text-[13px] font-semibold text-stone-600 hover:border-maroon-300 disabled:opacity-40"
          >
            <Download size={14} /> Ekspor CSV
          </button>
        </div>
      </header>

      {error && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari nama, email, WA…"
            className="w-full rounded-xl border border-alba-300 bg-alba-50 py-2.5 pl-9 pr-3.5 text-sm text-stone-800 focus:border-maroon-300 focus:outline-none"
          />
        </div>
        {(gform ? SARINGAN_GFORM : SARINGAN).map((s) => (
          <button
            key={s.key || 'semua'}
            onClick={() => setSaring(s.key)}
            className={`rounded-xl px-3.5 py-2 text-[12px] font-semibold transition-colors ${
              saring === s.key ? 'bg-maroon-600 text-alba-50' : 'border border-alba-300 text-stone-600 hover:border-maroon-300'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {baris && tersaring.length === 0 && (
        <div className="rounded-2xl border border-alba-200 bg-alba-100/50 px-6 py-10 text-center">
          <p className="font-display text-base font-semibold text-stone-700">
            {baris.length === 0 ? 'Belum ada pendaftar' : 'Tidak ada yang cocok'}
          </p>
          <p className="mt-1 text-[13px] text-stone-500">
            {baris.length === 0
              ? 'Pendaftar akan muncul di sini begitu mengisi formulir di halaman lomba.'
              : 'Coba ganti saringan statusnya.'}
          </p>
        </div>
      )}

      <div className="space-y-2.5">
        {tersaring.map((r) => {
          const gaya = gayaStatus(r.paymentStatus, ev.registrationMode);
          const kerja = sibuk === r.id;
          return (
            <div key={r.id} className="rounded-2xl border border-alba-200 bg-alba-50 p-4 shadow-card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <button onClick={() => setBuka(buka?.id === r.id ? null : r)} className="min-w-0 flex-1 text-left">
                  <p className="font-display text-sm font-semibold text-stone-800">
                    {ev.teamMode && r.teamName ? r.teamName : (r.pesertaNama || '(tanpa nama)')}
                  </p>
                  <p className="truncate text-[12px] text-stone-500">
                    {ev.teamMode && r.teamName ? `Ketua: ${r.pesertaNama || '-'} · ` : ''}{r.pesertaEmail}{r.pesertaWa && ` · ${r.pesertaWa}`}
                  </p>
                </button>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${gaya.cls}`}>
                    {gaya.teks}
                  </span>
                  {ev.teamMode && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-alba-300 bg-alba-100 px-2 py-1 text-[10px] font-semibold text-stone-600">
                      <Users size={10} /> {anggotaTimLengkap(r, anggota).filter((a) => a.deviceId).length}/{anggotaTimLengkap(r, anggota).length} bergabung
                    </span>
                  )}
                  {!ev.teamMode && r.deviceId && (
                    <span
                      title={r.deviceResetPending ? 'Menunggu perangkat baru didaftarkan' : 'Terkunci ke satu perangkat'}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-semibold ${
                        r.deviceResetPending
                          ? 'border-gold-200 bg-gold-100 text-gold-600'
                          : 'border-alba-300 bg-alba-100 text-stone-600'
                      }`}
                    >
                      <Laptop size={10} /> {r.deviceResetPending ? 'reset dibuka' : 'terkunci'}
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2 border-t border-alba-200 pt-3">
                {!gform && r.paymentStatus === 'PENDING_PAYMENT' && (
                  <button onClick={() => tandaiBayar(r)} disabled={kerja} className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-1.5 text-[12px] font-semibold text-alba-50 hover:bg-sky-700 disabled:opacity-50">
                    <Wallet size={12} /> Tandai sudah bayar
                  </button>
                )}
                {(r.paymentStatus === 'PAID_PENDING_APPROVAL' || r.paymentStatus === 'PENDING_PAYMENT') && (
                  <button onClick={() => acc(r)} disabled={kerja} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-[12px] font-semibold text-alba-50 hover:bg-emerald-700 disabled:opacity-50">
                    <Check size={12} /> ACC
                  </button>
                )}
                {r.paymentStatus !== 'REJECTED' && (
                  <button onClick={() => tolak(r)} disabled={kerja} className="inline-flex items-center gap-1.5 rounded-lg border border-alba-300 px-3.5 py-1.5 text-[12px] font-semibold text-stone-600 hover:border-red-300 hover:text-red-600 disabled:opacity-50">
                    <X size={12} /> Tolak
                  </button>
                )}
                {!ev.teamMode && r.deviceId && !r.deviceResetPending && (
                  <button onClick={() => resetDevice(r)} disabled={kerja} className="inline-flex items-center gap-1.5 rounded-lg border border-alba-300 px-3.5 py-1.5 text-[12px] font-semibold text-stone-600 hover:border-maroon-300 disabled:opacity-50">
                    <RotateCcw size={12} /> Reset perangkat
                  </button>
                )}
                <button onClick={() => setBuka(buka?.id === r.id ? null : r)} className="rounded-lg px-3 py-1.5 text-[12px] font-semibold text-maroon-600 hover:bg-maroon-50">
                  {buka?.id === r.id ? 'Tutup detail' : 'Detail'}
                </button>
                <button
                  onClick={() => hapus(r)}
                  disabled={kerja}
                  title="Hapus pendaftaran ini"
                  aria-label={`Hapus pendaftaran ${r.pesertaEmail || r.pesertaNama}`}
                  className="ml-auto rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                >
                  <Trash2 size={14} />
                </button>
              </div>

              {ev.teamMode && (
                <PanelTim r={r} ev={ev} anggota={anggota} muatAnggota={muatAnggota} simpanReg={simpan} setError={setError} />
              )}

              {buka?.id === r.id && (
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-alba-200 pt-3 text-[12px] sm:grid-cols-3">
                  {[
                    ['Asal', r.pesertaAsal || '-'],
                    ['Mendaftar', tanggalPendek(r.created)],
                    ['Mulai ujian', r.examStartedAt ? tanggalPendek(r.examStartedAt) : 'belum'],
                    ['Mengumpulkan', r.examSubmittedAt ? tanggalPendek(r.examSubmittedAt) : 'belum'],
                    ['Cara kumpul', r.submitMode || '-'],
                    ['Disetujui oleh', r.approvedBy || '-'],
                    ['Catatan peserta', r.contactInfo?.catatan || '-'],
                    ['Semester', r.contactInfo?.semester || '-'],
                    ['Alasan ditolak', r.rejectionReason || '-'],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-stone-400">{k}</dt>
                      <dd className="font-medium text-stone-700">{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
