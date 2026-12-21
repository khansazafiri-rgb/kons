import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle, Apple, CalendarDays, CheckCircle2, ClipboardList, Clock, Download, Lock, LogIn,
  MessageCircle, Monitor, Pencil, ShieldCheck, Timer, Trash2, Trophy, UserPlus, Users, Wallet,
} from 'lucide-react';
import LandingLayout from '@/pages/landing/LandingLayout';
import {
  GAYA_KEADAAN, PEMASANG_SEB, TIPE_EVENT, gayaStatus, keadaanEvent, identitasEvent, jamMundur, jamWib, panggilEvent, rupiah,
  sisaWaktuKalimat, tanggalPanjang, tautanPemasangSeb, tautanWaKonfirmasi, tautanWaPembayaran, unduhSebEvent,
} from '@/lib/eventLomba';
import { ambilInfoSeb } from '@/lib/seb';
import { teksInfoKeHtml } from '@/lib/teksSoal';
import KartuHasil from './KartuHasil';

// Deskripsi & aturan sering ditempel dari broadcast WA: Enter, *tebal*, dan
// tautan harus tetap tampil seperti aslinya (lihat teksInfoKeHtml).
const GAYA_INFO = 'mt-2 text-sm leading-relaxed text-stone-600 break-words [&_a]:font-semibold '
  + '[&_a]:text-maroon-600 [&_a]:underline [&_li]:ml-5 [&_li]:list-disc [&_ol>li]:list-decimal '
  + '[&_p]:mb-3 [&_strong]:font-semibold [&_em]:italic';

// DETAIL SATU LOMBA (halaman publik, /event/:slug)
//
// Halaman ini menjawab dua pertanyaan sekaligus, dan itu sebabnya ia panjang:
//   1. "Lomba ini apa?"    - banner, jadwal, harga, aturan
//   2. "Sekarang saya harus apa?" - satu tombol besar yang isinya berubah
//      menurut jadwal DAN menurut keadaan pendaftaran orang yang membukanya
//
// Bagian kedua sengaja dihitung di server (/api/event/detail mengembalikan
// `saya`), bukan disimpulkan di sini dari tanggal: jam peramban peserta bisa
// saja salah, dan yang menentukan boleh-tidaknya mengerjakan tetap server.

function Baris({ icon: Icon, label, isi, catatan }) {
  return (
    <div className="flex gap-3">
      <Icon size={16} className="mt-0.5 shrink-0 text-maroon-500" />
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">{label}</p>
        <p className="text-sm font-medium text-stone-800">{isi}</p>
        {catatan && <p className="text-[11px] text-stone-500">{catatan}</p>}
      </div>
    </div>
  );
}

// Tombol unduh APLIKASI Safe Exam Browser. Tautannya menunjuk langsung ke
// berkas pemasangnya, jadi sekali klik langsung terunduh.
function UnduhAplikasiSeb() {
  const [pemasang, setPemasang] = useState(() => tautanPemasangSeb(null));
  useEffect(() => {
    let hidup = true;
    ambilInfoSeb().then((info) => { if (hidup) setPemasang(tautanPemasangSeb(info?.installer)); });
    return () => { hidup = false; };
  }, []);
  const tombol = 'inline-flex items-center justify-center gap-2 rounded-xl border border-maroon-300 bg-alba-50 px-4 py-2.5 '
    + 'text-sm font-semibold text-maroon-600 transition-colors hover:bg-maroon-50';
  return (
    <div>
      <div className="mt-2 grid grid-cols-1 gap-2">
        <a href={pemasang.windows} className={tombol} rel="noreferrer">
          <Monitor size={15} /> SEB untuk Windows
        </a>
        <a href={pemasang.mac} className={tombol} rel="noreferrer">
          <Apple size={15} /> SEB untuk Mac
        </a>
      </div>
      <p className="mt-1.5 text-[11px] leading-relaxed text-stone-500">
        Pasang sekali saja per laptop. Tautan tidak jalan?{' '}
        <a href={PEMASANG_SEB.halaman} target="_blank" rel="noreferrer" className="font-semibold text-maroon-600 hover:underline">
          Buka halaman unduhan resmi SEB
        </a>.
      </p>
    </div>
  );
}

// Jam sekarang yang berdetak tiap detik - hanya selama `aktif`.
function useDetik(aktif) {
  const [sekarang, setSekarang] = useState(() => Date.now());
  useEffect(() => {
    if (!aktif) return undefined;
    const t = setInterval(() => setSekarang(Date.now()), 1000);
    return () => clearInterval(t);
  }, [aktif]);
  return sekarang;
}

// Ringkasan jam lomba serentak: "09.00 – 09.50 WIB · 50 menit".
function JadwalSerentak({ ev }) {
  if (ev.modelWaktu !== 'FIXED_WINDOW' || !ev.mulaiUjian || !ev.selesaiUjian) return null;
  return (
    <div className="grid grid-cols-3 gap-2 rounded-xl border border-alba-200 bg-alba-100/60 p-3 text-center">
      {[
        ['Mulai', jamWib(ev.mulaiUjian)],
        ['Durasi', ev.durasiMenit ? `${ev.durasiMenit} menit` : '-'],
        ['Selesai', jamWib(ev.selesaiUjian)],
      ].map(([k, v]) => (
        <div key={k}>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">{k}</p>
          <p className="text-sm font-semibold text-stone-800">{v}</p>
        </div>
      ))}
    </div>
  );
}

// Panel susunan tim. Ketua boleh menambah/mengeluarkan anggota dan mengganti
// nama tim SELAMA ujian belum dimulai (server yang memutuskan - `bolehKelola`
// dihitung di sana, bukan di sini). Anggota biasa hanya melihat daftarnya.
function KelolaTim({ slug, saya, ukuran, onUbah }) {
  const tim = saya.tim;
  const [identitas, setIdentitas] = useState('');
  const [namaBaru, setNamaBaru] = useState(tim?.nama || '');
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState({ jenis: '', teks: '' });
  if (!tim) return null;

  const boleh = Boolean(saya.bolehKelola);
  const penuh = tim.anggota.length >= ukuran;

  const kirim = async (body, berhasil) => {
    setSibuk(true);
    setPesan({ jenis: '', teks: '' });
    try {
      const h = await panggilEvent('/api/event/tim/kelola', { method: 'POST', body: { slug, ...body } });
      onUbah(h.tim);
      setPesan({ jenis: 'ok', teks: berhasil });
      return true;
    } catch (err) {
      setPesan({ jenis: 'galat', teks: err.message || 'Gagal mengubah tim.' });
      return false;
    } finally {
      setSibuk(false);
    }
  };

  const tambah = async (e) => {
    e.preventDefault();
    if (!identitas.trim()) return;
    if (await kirim({ aksi: 'tambah', identitas: identitas.trim() }, 'Anggota ditambahkan.')) setIdentitas('');
  };

  return (
    <div className="mt-4 rounded-xl border border-alba-200 bg-alba-100/60 p-4">
      <h4 className="inline-flex items-center gap-2 font-display text-sm font-semibold text-stone-800">
        <Users size={15} className="text-maroon-600" /> {/^tim\b/i.test(tim.nama) ? tim.nama : `Tim ${tim.nama}`}
        <span className="text-[11px] font-normal text-stone-500">({tim.anggota.length}/{ukuran} orang)</span>
      </h4>

      <ul className="mt-3 space-y-1.5">
        {tim.anggota.map((a) => {
          const ketua = a.nama === tim.ketua;
          return (
            <li key={a.id || `ketua-${a.nama}`} className="flex items-center justify-between gap-2 rounded-lg bg-alba-50 px-3 py-2 text-sm">
              <span className="min-w-0 truncate font-medium text-stone-800">
                {a.nama}
                {a.saya && <span className="ml-1.5 text-[11px] font-normal text-stone-500">(kamu)</span>}
              </span>
              <span className="flex shrink-0 items-center gap-2">
                {ketua && <span className="rounded-full bg-maroon-600 px-2 py-0.5 text-[10px] font-semibold text-alba-50">Ketua</span>}
                {boleh && !ketua && a.id && (
                  <button
                    type="button"
                    disabled={sibuk}
                    onClick={() => kirim({ aksi: 'keluarkan', anggotaId: a.id }, `${a.nama} dikeluarkan dari tim.`)}
                    aria-label={`Keluarkan ${a.nama}`}
                    className="rounded-md p-1 text-stone-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </span>
            </li>
          );
        })}
      </ul>

      {boleh && (
        <div className="mt-3 space-y-3">
          {!penuh && (
            <form onSubmit={tambah} className="flex gap-2">
              <input
                aria-label="Email atau Login ID anggota baru"
                placeholder="Email atau Login ID anggota"
                value={identitas}
                onChange={(e) => setIdentitas(e.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-alba-300 bg-alba-50 px-3.5 py-2 text-sm text-stone-800 focus:border-maroon-300 focus:outline-none"
              />
              <button
                type="submit"
                disabled={sibuk || !identitas.trim()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-maroon-600 px-4 py-2 text-sm font-semibold text-alba-50 hover:bg-maroon-700 disabled:opacity-50"
              >
                <UserPlus size={14} /> Tambah
              </button>
            </form>
          )}
          <form
            onSubmit={(e) => { e.preventDefault(); kirim({ aksi: 'nama', namaTim: namaBaru }, 'Nama tim diperbarui.'); }}
            className="flex gap-2"
          >
            <input
              aria-label="Nama tim"
              value={namaBaru}
              maxLength={60}
              onChange={(e) => setNamaBaru(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-alba-300 bg-alba-50 px-3.5 py-2 text-sm text-stone-800 focus:border-maroon-300 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sibuk || !namaBaru.trim() || namaBaru.trim() === tim.nama}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-alba-300 px-4 py-2 text-sm font-semibold text-stone-700 hover:border-maroon-300 disabled:opacity-50"
            >
              <Pencil size={14} /> Ganti nama
            </button>
          </form>
        </div>
      )}

      {pesan.teks && (
        <p
          role="status"
          className={`mt-3 whitespace-pre-line text-[12px] ${pesan.jenis === 'galat' ? 'text-red-700' : 'text-emerald-700'}`}
        >
          {pesan.teks}
        </p>
      )}
      <p className="mt-3 text-[11px] leading-relaxed text-stone-500">
        {boleh
          ? 'Susunan tim bisa diubah sampai ujian dimulai. Anggota baru harus sudah punya akun PCV Classroom atau Web Olimp.'
          : saya.ketua
            ? 'Susunan tim sudah dikunci (ujian sudah dimulai atau pendaftaran belum aktif). Hubungi admin kalau perlu perubahan.'
            : 'Susunan tim diatur oleh ketua. Tiap anggota mengerjakan di laptopnya sendiri dengan akunnya sendiri.'}
      </p>
    </div>
  );
}

// Kartu keadaan pendaftaran - yang dilihat orang yang SUDAH mendaftar.
function KartuPendaftaran({ ev, saya, identitas, onUnduh, sibuk, pesanUnduh, onMuatUlang }) {
  const gform = ev.modeDaftar === 'GFORM';
  const gaya = gayaStatus(saya.status, ev.modeDaftar);
  // Susunan tim yang baru diubah ketua langsung tampil tanpa memuat ulang halaman.
  const [timBaru, setTimBaru] = useState(null);
  const sayaTim = timBaru && saya.tim ? { ...saya, tim: timBaru } : saya;
  const waPembayaran = tautanWaPembayaran(ev.waPembayaran, identitas?.nama || '', ev.nama, ev.harga);
  const waKonfirmasi = tautanWaKonfirmasi(ev.waPembayaran, identitas?.nama || '', identitas?.email || '', ev.nama);

  // Sebelum jam mulai: tombol Masuk Ujian tampil tapi terkunci, dengan hitung
  // mundur. Begitu jamnya lewat, keadaan diminta ulang ke server - yang
  // memutuskan boleh-tidaknya tetap server, jam perangkat cuma pemicu.
  const menunggu = saya.status === 'APPROVED' && saya.kodeJendela === 'BELUM_MULAI';
  const sekarang = useDetik(menunggu);
  const keMulai = menunggu && ev.mulaiUjian ? new Date(ev.mulaiUjian).getTime() - sekarang : 0;
  const terakhirMinta = useRef(0);
  useEffect(() => {
    if (!menunggu || keMulai > 0) return;
    if (Date.now() - terakhirMinta.current < 5000) return;
    terakhirMinta.current = Date.now();
    onMuatUlang();
  }, [menunggu, keMulai, onMuatUlang]);

  return (
    <div className="rounded-2xl border border-alba-200 bg-alba-50 p-5 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-base font-semibold text-stone-800">Pendaftaranmu</h3>
        <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${gaya.cls}`}>
          {gaya.teks}
        </span>
      </div>

      {ev.tim?.aktif && sayaTim.tim && (
        <KelolaTim slug={ev.slug} saya={sayaTim} ukuran={ev.tim.ukuran || 3} onUbah={setTimBaru} />
      )}

      {gform && (saya.status === 'PENDING_PAYMENT' || saya.status === 'PAID_PENDING_APPROVAL') && (
        <div className="mt-3 space-y-3">
          <p className="text-sm leading-relaxed text-stone-600">
            Akunmu sudah tercatat di lomba ini. Langkah berikutnya:{' '}
            <span className="font-semibold">chat admin untuk konfirmasi pendaftaran akunmu</span>.
            Setelah dikonfirmasi, berkas Safe Exam Browser-mu bisa diunduh di halaman ini.
          </p>
          {waKonfirmasi && (
            <a
              href={waKonfirmasi}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-maroon-600 px-5 py-2.5 text-sm font-semibold text-alba-50 transition-colors hover:bg-maroon-700"
            >
              <MessageCircle size={15} /> Chat admin untuk konfirmasi
            </a>
          )}
        </div>
      )}

      {!gform && saya.status === 'PENDING_PAYMENT' && (
        <div className="mt-3 space-y-3">
          <p className="text-sm leading-relaxed text-stone-600">
            Pendaftaranmu sudah tercatat. Langkah berikutnya: transfer biaya lomba, lalu
            kirim bukti transfermu ke admin lewat WhatsApp. Admin yang akan menandai
            pembayaranmu dan menyetujui pendaftaran ini.
          </p>
          {waPembayaran && (
            <a
              href={waPembayaran}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-maroon-600 px-5 py-2.5 text-sm font-semibold text-alba-50 transition-colors hover:bg-maroon-700"
            >
              <Wallet size={15} /> Bayar &amp; konfirmasi lewat WhatsApp
            </a>
          )}
        </div>
      )}

      {!gform && saya.status === 'PAID_PENDING_APPROVAL' && (
        <p className="mt-3 text-sm leading-relaxed text-stone-600">
          Admin sudah menandai pembayaranmu diterima. Tinggal menunggu pendaftaranmu
          disetujui - begitu disetujui, berkas konfigurasi Safe Exam Browser-mu bisa
          diunduh di halaman ini.
        </p>
      )}

      {saya.status === 'REJECTED' && (
        <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-relaxed text-red-700">
          Pendaftaranmu tidak disetujui.
          {saya.alasanTolak ? ` Alasan dari admin: ${saya.alasanTolak}` : ' Hubungi admin kalau menurutmu ini keliru.'}
        </p>
      )}

      {saya.status === 'APPROVED' && (
        <div className="mt-3 space-y-4">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700">
            <CheckCircle2 size={15} /> Pendaftaranmu sudah disetujui.
          </p>

          {ev.wajibSeb && (
            <div className="rounded-xl border border-alba-200 bg-alba-100/60 p-4">
              <h4 className="inline-flex items-center gap-2 font-display text-sm font-semibold text-stone-800">
                <ShieldCheck size={15} className="text-maroon-600" /> Siapkan Safe Exam Browser
              </h4>
              <p className="mt-1.5 text-[13px] leading-relaxed text-stone-600">
                Lomba ini dikerjakan lewat Safe Exam Browser (SEB). Ada dua unduhan, urutannya jangan dibalik:
              </p>

              <p className="mt-3 text-[13px] font-semibold text-stone-800">1. Pasang aplikasi SEB</p>
              <UnduhAplikasiSeb />

              <p className="mt-4 text-[13px] font-semibold text-stone-800">2. Unduh berkas konfigurasi lomba</p>
              <p className="mt-0.5 text-[12px] leading-relaxed text-stone-600">
                Berkas ini <span className="font-semibold">khusus milikmu untuk lomba ini</span>, jangan
                dibagikan ke siapa pun. Klik dua kali berkasnya untuk membuka layar ujian.
              </p>
              <button
                onClick={onUnduh}
                disabled={sibuk}
                className="mt-2 inline-flex items-center gap-2 rounded-xl bg-maroon-600 px-4 py-2.5 text-sm font-semibold text-alba-50 transition-colors hover:bg-maroon-700 disabled:opacity-50"
              >
                <Download size={15} /> {sibuk ? 'Menyiapkan…' : 'Unduh berkas .seb'}
              </button>
              {pesanUnduh && <p className="mt-2 text-[12px] text-stone-600">{pesanUnduh}</p>}
              {!ev.sebSiap && (
                <p className="mt-2 inline-flex items-start gap-1.5 text-[11px] leading-relaxed text-gold-600">
                  <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                  Penguncian SEB untuk lomba ini belum sepenuhnya aktif (kunci SEB belum
                  diisi admin). Berkasnya tetap bisa dipakai.
                </p>
              )}
            </div>
          )}

          {saya.bolehUjian ? (
            <>
            <JadwalSerentak ev={ev} />
            <Link
              to={`/event/${ev.slug}/ujian`}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-maroon-600 px-6 py-3 text-sm font-semibold text-alba-50 transition-colors hover:bg-maroon-700"
            >
              <Timer size={16} /> Masuk Ujian
            </Link>
            </>
          ) : saya.sudahKumpul ? (
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm leading-relaxed text-emerald-800">
              Jawabanmu sudah dikumpulkan. Hasil akan diumumkan
              {ev.tanggalRilis ? ` pada ${tanggalPanjang(ev.tanggalRilis)}` : ' setelah semua peserta selesai'}.
            </p>
          ) : saya.kodeJendela === 'BELUM_MULAI' ? (
            <div className="space-y-2">
              <JadwalSerentak ev={ev} />
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="inline-flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-maroon-600/45 px-6 py-3 text-sm font-semibold text-alba-50"
              >
                <Lock size={15} />
                {keMulai > 0 ? `Dibuka ${jamMundur(Math.floor(keMulai / 1000))} lagi` : 'Membuka…'}
              </button>
              <p className="text-center text-[12px] leading-relaxed text-stone-500">
                Tombolnya menyala sendiri pukul <span className="font-semibold text-stone-700">{jamWib(ev.mulaiUjian)}</span>,
                tidak perlu memuat ulang halaman.
              </p>
            </div>
          ) : (
            <p className="rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm leading-relaxed text-stone-600">
              Jendela waktu ujian sudah ditutup.
            </p>
          )}
        </div>
      )}

      {ev.hasilDirilis && (
        <Link
          to={`/event/${ev.slug}/hasil`}
          className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-maroon-600 hover:underline"
        >
          <Trophy size={15} /> Lihat hasil &amp; peringkat
        </Link>
      )}
    </div>
  );
}

// Tombol besar untuk orang yang BELUM mendaftar - isinya mengikuti PRD 3.4.
function AjakanDaftar({ ev, identitas }) {
  if (ev.hasilDirilis) {
    return (
      <Link
        to={`/event/${ev.slug}/hasil`}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-maroon-600 px-6 py-3 text-sm font-semibold text-alba-50 transition-colors hover:bg-maroon-700"
      >
        <Trophy size={16} /> Lihat Hasil
      </Link>
    );
  }
  if (ev.fasePendaftaran === 'BELUM_BUKA') {
    return (
      <div className="rounded-xl border border-alba-200 bg-alba-100/60 px-5 py-4 text-center">
        <p className="text-sm font-semibold text-stone-700">Pendaftaran belum dibuka</p>
        <p className="mt-1 text-[13px] text-stone-500">
          Dibuka {tanggalPanjang(ev.bukaPendaftaran)}
          {sisaWaktuKalimat(ev.bukaPendaftaran) && ` - ${sisaWaktuKalimat(ev.bukaPendaftaran)}`}
        </p>
      </div>
    );
  }
  if (ev.fasePendaftaran !== 'BUKA') {
    return (
      <div className="rounded-xl border border-stone-200 bg-stone-50 px-5 py-4 text-center">
        <p className="text-sm font-semibold text-stone-700">Pendaftaran telah ditutup</p>
        <p className="mt-1 text-[13px] text-stone-500">
          Lomba berikutnya akan diumumkan di halaman Event &amp; Lomba.
        </p>
      </div>
    );
  }
  if (ev.kuotaPenuh) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-center">
        <p className="text-sm font-semibold text-red-700">Kuota peserta sudah penuh</p>
        <p className="mt-1 text-[13px] text-red-600">
          {ev.kuota > 0
            ? `Semua ${ev.kuota} kursi sudah terisi.`
            : 'Semua kursi yang tersedia sudah terisi.'}
        </p>
      </div>
    );
  }
  if (identitas?.isAdmin) {
    return (
      <p className="rounded-xl border border-alba-200 bg-alba-100/60 px-5 py-4 text-center text-[13px] text-stone-600">
        Kamu masuk sebagai admin - akun admin tidak ikut lomba sebagai peserta.
      </p>
    );
  }
  return (
    <Link
      to={`/event/${ev.slug}/daftar`}
      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-maroon-600 px-6 py-3 text-sm font-semibold text-alba-50 transition-colors hover:bg-maroon-700"
    >
      {identitas
        ? <>Daftar Sekarang</>
        : ev.modeDaftar === 'GFORM'
          ? <><LogIn size={16} /> Buat Akun / Masuk</>
          : <><LogIn size={16} /> Masuk &amp; Daftar</>}
    </Link>
  );
}

export default function EventDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [ev, setEv] = useState(null);
  const [error, setError] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [pesanUnduh, setPesanUnduh] = useState('');
  const identitas = identitasEvent();

  const muat = useCallback(() => {
    panggilEvent('/api/event/detail', { query: { slug } })
      .then(setEv)
      .catch((err) => setError(err.message || 'Lomba tidak ditemukan.'));
  }, [slug]);

  useEffect(muat, [muat]);

  const unduh = async () => {
    setSibuk(true);
    setPesanUnduh('');
    try {
      const nama = await unduhSebEvent(slug);
      setPesanUnduh(`Berkas ${nama} tersimpan. Jalankan berkas itu untuk membuka layar ujian.`);
    } catch (err) {
      setPesanUnduh(err.message || 'Gagal mengunduh berkas konfigurasi.');
    } finally {
      setSibuk(false);
    }
  };

  if (error) {
    return (
      <LandingLayout>
        <section className="mx-auto w-full max-w-2xl px-6 py-24 text-center">
          <p className="text-sm text-stone-600">{error}</p>
          <button
            onClick={() => navigate('/event')}
            className="mt-4 rounded-xl bg-maroon-600 px-6 py-2.5 text-sm font-semibold text-alba-50"
          >
            Kembali ke daftar lomba
          </button>
        </section>
      </LandingLayout>
    );
  }

  if (!ev) {
    return (
      <LandingLayout>
        <section className="mx-auto w-full max-w-4xl px-6 py-24">
          <p className="text-sm text-stone-500">Memuat lomba…</p>
        </section>
      </LandingLayout>
    );
  }

  const tipe = TIPE_EVENT[ev.tipe] || TIPE_EVENT.LOMBA;
  const modelWaktu = ev.modelWaktu === 'FIXED_WINDOW'
    ? `Serentak ${jamWib(ev.mulaiUjian)} – ${jamWib(ev.selesaiUjian)}${ev.durasiMenit ? ` (${ev.durasiMenit} menit)` : ''}, semua peserta mulai dan selesai bersamaan`
    : `Timer pribadi ${ev.durasiMenit || 0} menit, dimulai saat kamu menekan Mulai`;

  return (
    <LandingLayout>
      <article className="mx-auto w-full max-w-5xl px-6 py-12">
        <Link to="/event" className="text-[13px] font-semibold text-maroon-600 hover:underline">
          ← Semua lomba
        </Link>

        {/* Halaman ini bisa dibuka admin walau lombanya masih draf - itu
            memang gunanya, supaya hasilnya bisa diperiksa sebelum terbit.
            Tapi tanpa penanda, admin gampang mengira lombanya sudah terbuka
            untuk umum dan lupa menekan Terbitkan. */}
        {ev.status === 'DRAFT' && (
          <p className="mt-4 rounded-xl border border-gold-200 bg-gold-50 px-4 py-3 text-[13px] font-semibold text-gold-700">
            Ini pratinjau draf: lombanya belum terbit, jadi cuma admin yang
            bisa membuka halaman ini. Pengunjung biasa menerima
            &ldquo;Lomba tidak ditemukan&rdquo;.
          </p>
        )}

        {ev.banner ? (
          <img src={ev.banner} alt="" className="mt-4 h-48 w-full rounded-2xl object-cover sm:h-64" />
        ) : (
          <div className="mt-4 flex h-40 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-maroon-600 to-maroon-800 sm:h-52">
            <Trophy size={40} className="text-gold-200" />
          </div>
        )}

        <header className="mt-6">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${tipe.cls}`}>
              {tipe.teks}
            </span>
            {ev.subjek && (
              <span className="inline-flex rounded-full border border-alba-300 bg-alba-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-stone-600">
                {ev.subjek}
              </span>
            )}
          </div>
          <h1 className="mt-2 font-display text-3xl font-semibold text-stone-800 sm:text-4xl">
            {ev.nama}
          </h1>
          {(() => {
            const k = keadaanEvent(ev);
            return (
              <p className={`mt-3 inline-flex flex-wrap items-center gap-x-2 rounded-xl border px-3.5 py-2 text-sm font-bold ${GAYA_KEADAAN[k.nada]}`}>
                {k.teks}{k.detail && <span className="font-semibold opacity-80">· {k.detail}</span>}
              </p>
            );
          })()}
        </header>

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_340px] lg:items-start">
          <div className="min-w-0 space-y-8">
            <section className="rounded-2xl border border-alba-200 bg-alba-50 p-5 shadow-card">
              <h2 className="font-display text-lg font-semibold text-stone-800">Tanggal penting &amp; format</h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Baris icon={CalendarDays} label="Pendaftaran dibuka" isi={tanggalPanjang(ev.bukaPendaftaran)} />
                <Baris icon={CalendarDays} label="Pendaftaran ditutup" isi={tanggalPanjang(ev.tutupPendaftaran)} />
                <Baris icon={Clock} label="Ujian mulai" isi={tanggalPanjang(ev.mulaiUjian)} />
                <Baris icon={Clock} label="Ujian selesai" isi={tanggalPanjang(ev.selesaiUjian)} />
                {/* Cara pengerjaan, jumlah peserta, dan jumlah soal disembunyikan
                    dari umum (PRD Revisi 2 bagian 3.1). Peserta yang sudah di-ACC
                    melihatnya, karena mereka memang perlu tahu sebelum mengerjakan
                    (bagian 3.4) - yang menentukan itu server, bukan halaman ini. */}
                {ev.tampilkan?.caraPengerjaan && (
                  <Baris icon={Timer} label="Cara pengerjaan" isi={modelWaktu} />
                )}
                {ev.tampilkan?.jumlahPeserta && (
                  <Baris
                    icon={Users}
                    label="Peserta"
                    isi={`${ev.terdaftar} pendaftar`}
                    catatan={ev.kuota > 0 ? `Kuota ${ev.kuota} orang` : 'Tanpa batas kuota'}
                  />
                )}
                {ev.tampilkan?.jumlahSoal && (
                  <Baris icon={Trophy} label="Jumlah soal" isi={`${ev.jumlahSoal} soal`} />
                )}
                {ev.penguranganSalah > 0 && (
                  <Baris
                    icon={AlertTriangle}
                    label="Penilaian"
                    isi={`Jawaban salah mengurangi ${ev.penguranganSalah} poin`}
                    catatan="Soal yang tidak dijawab tidak dikurangi"
                  />
                )}
                <Baris
                  icon={ShieldCheck}
                  label="Pengawasan"
                  isi={ev.wajibSeb ? 'Wajib lewat Safe Exam Browser' : 'Bisa lewat browser biasa'}
                />
              </div>
            </section>
            {ev.modeDaftar !== 'GFORM' && !ev.saya && ['BUKA', 'BELUM_BUKA'].includes(ev.fasePendaftaran) && (
              <section aria-labelledby="judul-tahapan">
                <h2 id="judul-tahapan" className="font-display text-lg font-semibold text-stone-800">Tahapan pendaftaran</h2>
                <ol className="mt-3 space-y-2 text-sm text-stone-700">
                  {[
                    'Masuk dengan akun PCV atau akun Web Olimp, lalu isi data pendaftaran.',
                    ev.harga > 0 ? `Bayar ${rupiah(ev.harga)} lewat transfer, lalu kirim buktinya ke admin lewat WhatsApp.` : 'Lomba ini gratis, tidak ada pembayaran.',
                    'Admin memeriksa dan menyetujui pendaftaranmu. Statusnya terlihat di halaman ini.',
                    ev.wajibSeb ? 'Unduh berkas ujian (Safe Exam Browser) dan ikut ujian sesuai jadwal.' : 'Ikut ujian sesuai jadwal dari halaman ini.',
                  ].map((t, i) => (
                    <li key={t} className="flex gap-3">
                      <span aria-hidden className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-maroon-600 text-xs font-bold text-alba-50">{i + 1}</span>
                      <span className="pt-0.5">{t}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {ev.deskripsi && (
              <section>
                <h2 className="font-display text-lg font-semibold text-stone-800">Tentang lomba ini</h2>
                <div className={GAYA_INFO} dangerouslySetInnerHTML={{ __html: teksInfoKeHtml(ev.deskripsi) }} />
              </section>
            )}

            {ev.aturan && (
              <section>
                <h2 className="font-display text-lg font-semibold text-stone-800">Aturan &amp; instruksi</h2>
                <div className={GAYA_INFO} dangerouslySetInnerHTML={{ __html: teksInfoKeHtml(ev.aturan) }} />
              </section>
            )}

          </div>

          {/* Di HP kartu tindakan tampil tepat di bawah judul (order-first),
              supaya tombol daftar/status tidak tertimbun di bawah aturan. */}
          <aside aria-label="Pendaftaran" className="order-first space-y-4 lg:order-none lg:sticky lg:top-24">
            {!ev.saya?.hasil && (
              <div className="rounded-2xl border border-maroon-200 bg-maroon-50/40 p-5">
                {ev.modeDaftar === 'GFORM' ? (
                  <>
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-maroon-500">
                      <ClipboardList size={13} /> Pendaftaran
                    </p>
                    <p className="mt-1 font-display text-xl font-semibold text-maroon-600">
                      Lewat Google Form
                    </p>
                    <p className="mt-1.5 text-[12px] leading-relaxed text-stone-600">
                      Sudah mengisi Google Form? Buat akun (atau masuk) di sini, lalu chat admin untuk
                      konfirmasi. Tidak ada pembayaran di web ini.
                    </p>
                    {ev.gformUrl && !ev.saya && (
                      <a
                        href={ev.gformUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-block text-[12px] font-semibold text-maroon-600 hover:underline"
                      >
                        Belum mengisi? Buka Google Form →
                      </a>
                    )}
                  </>
                ) : (
                  <>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-maroon-500">
                      Biaya pendaftaran
                    </p>
                    <p className="mt-1 font-display text-3xl font-semibold text-maroon-600">
                      {rupiah(ev.harga)}
                    </p>
                    <p className="mt-1.5 text-[12px] leading-relaxed text-stone-600">
                      Pembayaran lewat transfer, dikonfirmasi manual ke admin lewat WhatsApp.
                    </p>
                  </>
                )}
                <div className="mt-4">
                  {ev.saya
                    ? (
                      <p className="text-[13px] font-semibold text-stone-600">
                        Keadaan pendaftaranmu ada di bawah ↓
                      </p>
                    )
                    : <AjakanDaftar ev={ev} identitas={identitas} />}
                </div>
              </div>
            )}

            {ev.saya?.hasil && <KartuHasil ev={ev} hasil={ev.saya.hasil} />}

            {ev.saya && !ev.saya.hasil && (
              <KartuPendaftaran
                ev={ev}
                saya={ev.saya}
                identitas={identitas}
                onMuatUlang={muat}
                onUnduh={unduh}
                sibuk={sibuk}
                pesanUnduh={pesanUnduh}
              />
            )}

            {ev.peringkatPublik && ev.hasilDirilis && ev.isiPengumuman !== 'SCORE_ONLY' && !ev.saya?.hasil && (
              <Link
                to={`/event/${ev.slug}/hasil`}
                className="flex items-center gap-2 rounded-2xl border border-alba-200 bg-alba-50 px-5 py-4 text-sm font-semibold text-maroon-600 shadow-card hover:border-maroon-300"
              >
                <Trophy size={16} /> Papan peringkat lomba ini
              </Link>
            )}
          </aside>
        </div>
      </article>
    </LandingLayout>
  );
}
