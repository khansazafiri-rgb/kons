import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight, BookOpenText, CalendarClock, CheckCircle2, ClipboardList,
  Maximize2, Minimize2, ShieldCheck, Timer, UserPlus,
} from 'lucide-react';
import LandingLayout, { fadeUp } from './LandingLayout';
import pb from '@/lib/pocketbaseClient';
import GambarObjek from '@/components/GambarObjek';
import { GAMBAR, sampulMataKuliah } from '@/lib/gambar';

const FEATURES = [
  {
    icon: BookOpenText,
    title: 'Baca PPT',
    gambar: GAMBAR.fitur.bacaPpt,
    desc: 'PPT high-yield per topik yang sudah distandarisasi tentor. Baca ringkas, fokus ke materi yang sering keluar.',
  },
  {
    icon: ClipboardList,
    title: 'Kerjakan Soal Tiap BAB',
    gambar: GAMBAR.fitur.soalTiapBab,
    desc: 'Latihan soal yang terpisah otomatis per BAB. Jawab, langsung dapat pembahasan tiap opsi, termasuk soal essai bergambar yang dinilai otomatis.',
  },
  {
    icon: Timer,
    title: 'Kerjakan Soal Tahun Sebelumnya',
    gambar: GAMBAR.fitur.soalTahunLalu,
    desc: 'Kerjakan soal-soal ujian tahun sebelumnya, bisa dalam mode ujian bertimer persis suasana exam asli: timer berjalan, submit di akhir, skor langsung keluar.',
  },
  {
    icon: CalendarClock,
    title: 'Reminder Ujian',
    gambar: GAMBAR.fitur.jadwalKelas,
    desc: 'Countdown jadwal ujian tiap mata kuliah tampil di beranda, biar persiapanmu selalu terukur.',
  },
];

const SUBJECTS = [
  'Anatomi', 'Fisiologi', 'Histologi', 'Biologi Kedokteran', 'Farmakologi',
  'Biokimia', 'Mikrobiologi', 'Parasitologi', 'Patologi Anatomi', 'Patologi Klinis',
];

export default function StudentWebPage() {
  return (
    <LandingLayout>
      {/* Intro */}
      <section className="max-w-6xl mx-auto px-6 pt-16 pb-14 grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:pt-20">
        <motion.div {...fadeUp} className="max-w-3xl">
          <p className="text-maroon-600 font-bold tracking-[0.2em] text-xs mb-3">STUDENT WEB</p>
          <h1 className="font-display text-4xl font-semibold leading-tight mb-5">
            Web Belajar Interaktif <span className="text-maroon-600 italic">Khusus Sobat PCV</span>
          </h1>
          <p className="text-stone-600 text-lg leading-relaxed">
            Student Web adalah rumah belajar mandirimu: baca PPT high-yield, kerjakan soal
            tiap BAB dan soal tahun sebelumnya dalam satu tempat, pendamping kelas PCV
            yang bisa diakses kapan pun.
          </p>
        </motion.div>
        <KolaseMataKuliah />
      </section>

      {/* Fitur */}
      <section className="bg-alba-100/70 border-y border-alba-200">
        <div className="max-w-6xl mx-auto px-6 py-16">
          <motion.div {...fadeUp} className="grid sm:grid-cols-2 gap-6">
            {FEATURES.map((f) => (
              <div key={f.title} className="gulir-muncul kartu-hidup group rounded-[1.75rem] bg-alba-50 border border-alba-200 p-7 shadow-card">
                <GambarObjek src={f.gambar} className="-ml-1 -mt-2 mb-3 h-24 w-24 drop-shadow-[0_12px_14px_rgba(66,32,6,0.2)] transition-transform duration-500 ease-pegas group-hover:-translate-y-1 group-hover:-rotate-3 group-hover:scale-110" />
                <h3 className="font-display text-lg font-semibold mb-2">{f.title}</h3>
                <p className="text-sm text-stone-600 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </motion.div>

          <motion.div {...fadeUp} className="mt-10">
            <IsiWeb />
            <div className="max-w-2xl mt-8 rounded-xl border border-gold-200 bg-gold-100/50 px-4 py-3 flex gap-2.5">
              <span className="font-bold text-gold-600 shrink-0">Notes:</span>
              <p className="text-sm text-stone-600 leading-relaxed">
                Website saat ini masih dalam tahap pengembangan dan sementara dapat diakses
                oleh mahasiswa Semester 1 &amp; 3 Kurikulum FK UNAIR.
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Video tour */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <motion.div {...fadeUp} className="text-center max-w-2xl mx-auto mb-10">
          <p className="text-maroon-600 font-bold tracking-[0.2em] text-xs mb-3">CINEMATIC TOUR</p>
          <h2 className="font-display text-3xl font-semibold mb-3">Intip Student Web dalam 30 Detik</h2>
          <p className="text-stone-600 leading-relaxed">
            Video berjalan otomatis saat terlihat di layarmu. Klik tombol di pojok untuk
            menonton layar penuh, klik lagi untuk kembali.
          </p>
        </motion.div>
        <TourVideo />
      </section>

      {/* Akses & CTA */}
      <section className="bg-maroon-texture">
        <div className="max-w-6xl mx-auto px-6 py-16">
          <div className="grid md:grid-cols-[1fr_auto] gap-10 items-center text-alba-50">
            <div>
              <h2 className="font-display text-3xl font-semibold mb-4">Siap Mulai Belajar?</h2>
              <ul className="space-y-2.5 text-sm text-alba-100 max-w-lg">
                <li className="flex gap-2.5 items-start">
                  <CheckCircle2 size={16} className="text-gold-400 shrink-0 mt-0.5" />
                  Sudah punya akun dari admin? Langsung masuk ke web siswa.
                </li>
                <li className="flex gap-2.5 items-start">
                  <UserPlus size={16} className="text-gold-400 shrink-0 mt-0.5" />
                  Belum punya akun? Daftar lewat tombol Sign Up di halaman login, admin
                  akan meng-ACC dan mengirim notifikasi ke emailmu.
                </li>
                <li className="flex gap-2.5 items-start">
                  <ShieldCheck size={16} className="text-gold-400 shrink-0 mt-0.5" />
                  Akun kelas reguler &amp; privat aktif di 1 device; akun Student - Web di 2 device.
                </li>
              </ul>
            </div>
            <Link
              to="/login"
              className="group inline-flex items-center gap-2 rounded-full bg-alba-50 text-maroon-700 font-bold px-8 py-4 hover:bg-alba-100 transition-colors shadow-card self-start md:self-center"
            >
              Pergi Ke Web Siswa
              <ArrowRight size={17} className="group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </div>
      </section>
    </LandingLayout>
  );
}

// Keterangan isi web yang benar-benar ada saat ini: mata kuliah beserta jumlah
// BAB, PPT, dan soalnya. Angkanya dihitung server lewat /api/pcv/konten-stats —
// collection soal & PPT sendiri tertutup untuk pengunjung, jadi yang dikirim ke
// sini hanya ringkasannya.
//
// Kalau endpointnya belum ada (PocketBase belum di-restart setelah deploy) atau
// admin mematikan saklarnya, bagian ini kembali ke daftar nama mata kuliah
// biasa, supaya halaman tidak pernah tampil kosong.
function IsiWeb() {
  const [data, setData] = useState(null);
  const [gagal, setGagal] = useState(false);

  useEffect(() => {
    let alive = true;
    pb.send('/api/pcv/konten-stats', { method: 'GET' })
      .then((r) => { if (alive) setData(r); })
      .catch(() => { if (alive) setGagal(true); });
    return () => { alive = false; };
  }, []);

  const daftar = data?.enabled && Array.isArray(data.subjects) ? data.subjects : [];

  if (gagal || (data && !daftar.length)) {
    return (
      <>
        <p className="text-sm font-bold text-stone-700 mb-3">Mata kuliah yang tersedia:</p>
        <div className="flex flex-wrap gap-3">
          {SUBJECTS.map((s) => (
            <span key={s} className="rounded-full border border-alba-300 bg-alba-50 px-5 py-2.5 text-sm font-semibold text-stone-700 hover:border-maroon-300 hover:text-maroon-600 hover:bg-maroon-50 transition-colors cursor-default">
              {s}
            </span>
          ))}
        </div>
      </>
    );
  }

  // Selama data belum datang, tahan tampilan daftar supaya tidak ada kedipan
  // "kosong lalu terisi".
  if (!data) return <div className="h-24" />;

  const t = data.total || {};
  return (
    <>
      <p className="text-sm font-bold text-stone-700 mb-1">Isi web saat ini:</p>
      <p className="text-sm text-stone-600 mb-4 leading-relaxed">
        {t.mataKuliah} mata kuliah · {t.bab} BAB · {t.babPpt} PPT materi · {t.soal} soal latihan
        {t.soalSimulasi > 0 && <> · {t.soalSimulasi} soal tahun sebelumnya</>}
      </p>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {daftar.map((s, i) => (
          <div key={s.id || `${s.nama}-${i}`} className="rounded-xl border border-alba-300 bg-alba-50 px-4 py-3 hover:border-maroon-300 transition-colors">
            <p className="font-semibold text-stone-800 text-sm mb-1.5 break-words">{s.nama}</p>
            {/* Angka nol tidak ditulis: mata kuliah yang materinya belum
                lengkap cukup menyebut jumlah BAB-nya, tanpa deretan "0". */}
            <div className="flex flex-wrap gap-x-2 gap-y-1 text-xs text-stone-500">
              {[
                s.bab > 0 && `${s.bab} BAB`,
                s.babPpt > 0 && `${s.babPpt} PPT`,
                s.soal > 0 && `${s.soal} soal`,
              ]
                .filter(Boolean)
                .map((teks, i) => (
                  <span key={teks}>
                    {i > 0 && <span className="text-alba-300 mr-2">|</span>}
                    {teks}
                  </span>
                ))}
              {s.soalSimulasi > 0 && (
                <span>
                  <span className="text-alba-300 mr-2">|</span>
                  <span className="text-maroon-600 font-semibold">{s.soalSimulasi} soal tahun sebelumnya</span>
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs text-stone-400 mt-3">
        Angka di atas terhitung otomatis dari isi web, jadi selalu mengikuti materi terbaru
        yang sudah diunggah tentor.
      </p>
    </>
  );
}

// Panel video tour (iframe /tour.html):
// - AUTO-PLAY tanpa suara begitu ±40% panel masuk ke layar (pesan {pcvTour:'play'}),
//   jeda otomatis saat keluar layar, lanjut lagi saat terlihat. Suara bisa
//   dinyalakan lewat tombol musik di dalam video.
// - Tombol fullscreen: membesarkan panel ke satu layar penuh dan kembali lagi.
function TourVideo() {
  const boxRef = useRef(null);
  const frameRef = useRef(null);
  const startedRef = useRef(false);
  const [isFull, setIsFull] = useState(false);

  const send = (cmd) => {
    frameRef.current?.contentWindow?.postMessage({ pcvTour: cmd }, '*');
  };

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio >= 0.4) {
          send(startedRef.current ? 'resume' : 'play');
          startedRef.current = true;
        } else if (startedRef.current) {
          send('pause');
        }
      },
      { threshold: [0, 0.4] }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const onChange = () => setIsFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFull = () => {
    const el = boxRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else el.requestFullscreen?.();
  };

  return (
    <motion.div
      {...fadeUp}
      ref={boxRef}
      className={`relative rounded-2xl overflow-hidden border border-alba-200 shadow-card-hover bg-stone-900 ${
        isFull ? '' : 'aspect-video'
      }`}
    >
      <iframe
        ref={frameRef}
        src="/tour.html"
        title="PCV Classroom - Cinematic Tour"
        allow="autoplay; fullscreen"
        allowFullScreen
        className="absolute inset-0 w-full h-full border-0"
      />
      <button
        onClick={toggleFull}
        aria-label={isFull ? 'Keluar dari layar penuh' : 'Tonton layar penuh'}
        className="absolute top-3 right-3 z-10 inline-flex items-center gap-2 rounded-full bg-stone-900/70 text-alba-50 text-xs font-bold px-4 py-2.5 backdrop-blur hover:bg-maroon-600 transition-colors"
      >
        {isFull ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        {isFull ? 'Kembali' : 'Layar Penuh'}
      </button>
    </motion.div>
  );
}

// Kolase sampul mata kuliah di samping intro: panel maroon dengan tiga objek
// 3D yang melayang bergantian. Murni dekoratif - daftar mata kuliah yang
// sebenarnya ada di bagian "isi web" di bawah.
function KolaseMataKuliah() {
  const objek = [
    ['Anatomi', 'left-[4%] top-[8%] h-40 w-40 sm:h-48 sm:w-48', '0s'],
    ['Fisiologi Kardiovaskular', 'right-[2%] top-[22%] h-36 w-36 sm:h-44 sm:w-44', '-2.3s'],
    ['Histologi', 'bottom-[2%] left-[26%] h-36 w-36 sm:h-40 sm:w-40', '-4.6s'],
  ];
  return (
    <div aria-hidden className="relative h-[19rem] overflow-hidden rounded-[2.25rem] bg-maroon-weave shadow-float sm:h-[22rem]">
      <span className="absolute -right-16 -top-16 h-72 w-72 animate-melayang rounded-full bg-[radial-gradient(circle,rgba(255,214,170,0.3),transparent_65%)]" />
      <span className="absolute -bottom-24 -left-10 h-64 w-64 rounded-full border border-alba-50/15" />
      <span className="absolute inset-0 texture-noise opacity-[0.05]" />
      {objek.map(([nama, posisi, tunda]) => (
        <GambarObjek
          key={nama}
          src={sampulMataKuliah(nama)}
          className={`absolute animate-ambang drop-shadow-[0_24px_28px_rgba(0,0,0,0.45)] ${posisi}`}
          style={{ animationDelay: tunda }}
        />
      ))}
    </div>
  );
}
