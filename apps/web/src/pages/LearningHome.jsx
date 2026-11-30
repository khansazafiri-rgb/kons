import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight, CalendarClock, CalendarDays, History, MapPin,
} from 'lucide-react';
import Header, { fetchEnrolledSubjectIds, fetchMyClass } from '@/components/Header';
import pb from '@/lib/pocketbaseClient';
import { useAuth } from '@/context/AuthContext';
import { muatRingkasan, tautan } from '@/lib/belajar';
import CincinProgres from '@/components/CincinProgres';
import GambarObjek from '@/components/GambarObjek';
import KartuMataKuliah from '@/components/belajar/KartuMataKuliah';
import { GAMBAR, sampulDari } from '@/lib/gambar';
import { useMasukSekali, useSorot, varianAnak, varianInduk } from '@/lib/gerak';

// BERANDA SISWA
//
// Menjawab satu pertanyaan: "apa yang perlu saya lakukan sekarang?"
//   1. Pintasan ke semua fitur, paling atas: siswa yang sudah tahu mau ke mana
//      (mis. langsung Baca PPT) tidak perlu menggulir dulu. Ubin bergambar 3D,
//      di HP berupa rak yang digeser ke samping supaya tidak memakan layar.
//   2. Satu tindakan utama: lanjutkan latihan yang tertunda, atau BAB berikutnya
//      yang belum tuntas. Diambil dari soal_progress / materi_progress, bukan
//      tebakan. Kartunya memakai gambar 3D sesuai BAB/mata kuliahnya.
//   3. Yang mendesak di sampingnya: ujian terdekat dan kelas berikutnya.
//   4. Progres per mata kuliah, kartu bersampul.

// GERAK: beranda dibuka siswa berkali-kali sehari, dan konten yang memudar
// masuk TIAP kali dibuka terasa lambat. Karena itu kartu-kartunya hanya masuk
// bergantian pada kunjungan pertama di tab ini (useMasukSekali); setelahnya
// langsung tampil. Gerak yang selalu ada adalah gerak yang menjawab sentuhan:
// kartu terangkat saat disorot, sorotan cahaya mengikuti kursor di kartu
// utama, dan cincin progres yang terisi.

const WIB = 7 * 3600000;
const wibDate = (iso) => new Date(new Date(iso).getTime() + WIB).toISOString().slice(0, 10);
const wibTime = (iso) => new Date(new Date(iso).getTime() + WIB).toISOString().slice(11, 16);

export default function LearningHome() {
  const { user, role } = useAuth();
  const [subjects, setSubjects] = useState(null);
  const [enrolled, setEnrolled] = useState(null);
  const [ringkasan, setRingkasan] = useState(null);
  const [exams, setExams] = useState([]);
  const [kelas, setKelas] = useState(null);
  const [classEventsAll, setClassEventsAll] = useState([]);
  const [showBank, setShowBank] = useState(false);

  useEffect(() => {
    let alive = true;
    pb.collection('landing_settings').getFullList()
      .then((rows) => { if (alive) setShowBank(!!rows[0]?.showBankSoal); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  // Jadwal kelas reguler (record user diambil fresh, lihat fetchMyClass).
  useEffect(() => {
    let alive = true;
    fetchMyClass(pb, user).then((res) => {
      if (!alive) return;
      setKelas(res.kelas);
      setClassEventsAll(res.events);
    });
    return () => { alive = false; };
  }, [user]);

  // Mata kuliah + progres + ujian. Semuanya dari data tersimpan.
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [subs, ids] = await Promise.all([
          pb.collection('subjects').getFullList({ sort: 'order', fields: 'id,name' }),
          fetchEnrolledSubjectIds(pb, user, role),
        ]);
        const boleh = ids ? subs.filter((s) => ids.includes(s.id)) : subs;
        const r = await muatRingkasan(user, boleh.map((s) => s.id));
        if (!alive) return;
        setEnrolled(ids);
        setSubjects(boleh);
        setRingkasan(r);

        // Ujian: siswa hanya melihat mata kuliah yang diambil dan FK-nya.
        const rows = await pb.collection('exam_schedules').getFullList({ sort: 'examDate' }).catch(() => []);
        const hariIni = new Date();
        hariIni.setHours(0, 0, 0, 0);
        const fkSaya = String(user?.asalKuliah || '').trim();
        const up = rows
          .filter((x) => !ids || ids.includes(x.subject))
          .filter((x) => {
            if (!ids) return true;
            const fk = Array.isArray(x.universities) ? x.universities : [];
            return fk.length === 0 || (fkSaya && fk.includes(fkSaya));
          })
          .filter((x) => x.examDate && x.examName)
          .map((x) => {
            const d = new Date(String(x.examDate).slice(0, 10));
            return { id: x.id, subject: x.subject, examName: x.examName, date: d, days: Math.ceil((d - hariIni) / 86400000) };
          })
          .filter((x) => x.days >= 0)
          .sort((a, b) => a.days - b.days)
          .slice(0, 3);
        if (alive) setExams(up);
      } catch (_) {
        if (alive) { setSubjects([]); setRingkasan({ perMk: {}, sedang: [], sedangCbt: [] }); }
      }
    })();
    return () => { alive = false; };
  }, [user, role]);

  const namaMk = useMemo(() => new Map((subjects || []).map((s) => [s.id, s.name])), [subjects]);

  const todayWib = wibDate(new Date().toISOString());
  const tomorrowWib = wibDate(new Date(Date.now() + 86400000).toISOString());
  const kelasBerikut = classEventsAll
    .filter((ev) => ev?.start && (ev.end ? new Date(ev.end) > new Date() : wibDate(ev.start) >= todayWib))
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 2);

  // Tindakan utama. Urutan prioritas: latihan yang tertunda > BAB berikutnya
  // di mata kuliah yang ujiannya paling dekat > BAB berikutnya di mata kuliah
  // pertama yang belum tuntas.
  const utama = useMemo(() => {
    if (!ringkasan || !subjects) return null;
    const tertunda = ringkasan.sedang[0];
    const cbtTertunda = (ringkasan.sedangCbt || [])[0];
    // Dua-duanya ada: yang terakhir disentuh siswa yang ditawarkan.
    const waktu = (x) => Date.parse(String(x?.updated || '').replace(' ', 'T')) || 0;
    if (cbtTertunda && (!tertunda || waktu(cbtTertunda) >= waktu(tertunda))) {
      return {
        jenis: 'lanjut',
        eyebrow: 'Lanjutkan',
        judul: cbtTertunda.judul,
        sub: `Soal tahun sebelumnya ${namaMk.get(cbtTertunda.subject) || ''} (${cbtTertunda.mode === 'simulasi' ? 'mode simulasi' : 'mode learning'}) yang belum selesai. Jawaban${cbtTertunda.mode === 'simulasi' ? ' dan sisa waktumu' : 'mu'} sudah tersimpan.`,
        ke: tautan.lanjutTahunLalu(cbtTertunda),
        gambar: sampulDari(namaMk.get(cbtTertunda.subject)),
        tombol: 'Lanjutkan soal',
        sekunder: { ke: tautan.mataKuliah(cbtTertunda.subject), label: 'Lihat mata kuliah ini' },
      };
    }
    if (tertunda) {
      return {
        jenis: 'lanjut',
        eyebrow: 'Lanjutkan',
        judul: tertunda.bab.title,
        sub: `Latihan soal ${namaMk.get(tertunda.bab.subject) || ''} yang belum selesai. Jawabanmu sudah tersimpan.`,
        ke: tautan.latihan(tertunda.bab.subject, tertunda.chapter),
        gambar: sampulDari(tertunda.bab.title, namaMk.get(tertunda.bab.subject)),
        tombol: 'Lanjutkan latihan',
        sekunder: { ke: tautan.mataKuliah(tertunda.bab.subject, tertunda.chapter), label: 'Lihat BAB ini' },
      };
    }
    const urutanMk = [
      ...exams.map((e) => e.subject),
      ...subjects.map((s) => s.id),
    ];
    const sid = urutanMk.find((id) => ringkasan.perMk[id]?.babBerikutnya);
    if (sid) {
      const b = ringkasan.perMk[sid].babBerikutnya;
      return {
        jenis: 'berikut',
        eyebrow: 'Langkah berikutnya',
        judul: b.title,
        sub: `${namaMk.get(sid)} · ${b.belumBaca ? 'Mulai dari membaca PPT-nya, lalu kerjakan latihannya.' : 'PPT sudah dibaca. Saatnya mengerjakan latihan soal BAB ini.'}`,
        ke: tautan.mataKuliah(sid, b.id),
        gambar: sampulDari(b.title, namaMk.get(sid)),
        tombol: b.belumBaca ? 'Buka BAB ini' : 'Kerjakan latihan',
        sekunder: { ke: '/belajar', label: 'Pilih mata kuliah lain' },
      };
    }
    if (!subjects.length) return { jenis: 'kosong' };
    return {
      jenis: 'tuntas',
      eyebrow: 'Semua BAB tuntas',
      judul: 'Uji dirimu dengan soal tahun sebelumnya',
      sub: 'Semua BAB yang tersedia sudah kamu baca dan kerjakan. Latihan paling mirip ujian ada di soal tahun sebelumnya.',
      ke: '/simulasi-test',
      gambar: GAMBAR.tuntas,
      tombol: 'Buka soal tahun sebelumnya',
      sekunder: { ke: '/belajar', label: 'Ulangi BAB tertentu' },
    };
  }, [ringkasan, subjects, exams, namaMk]);

  const firstName = (user?.name || '').split(' ')[0];
  const tanggal = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Jakarta' });

  const pintasan = [
    { gambar: GAMBAR.fitur.bacaPpt, title: 'Baca PPT', to: '/perdalam-materi' },
    { gambar: GAMBAR.fitur.soalTiapBab, title: 'Soal Tiap BAB', to: '/cicil-belajar' },
    { gambar: GAMBAR.fitur.soalTahunLalu, title: 'Soal Tahun Sebelumnya', to: '/simulasi-test' },
    ...(kelas ? [{ gambar: GAMBAR.fitur.jadwalKelas, title: 'Jadwal Kelas', to: '/jadwal-kelas' }] : []),
    { gambar: GAMBAR.fitur.kalkulatorKlinis, title: 'Kalkulator Klinis', to: '/kalkulator-klinis' },
    ...(showBank ? [{ gambar: GAMBAR.fitur.bankSoal, title: 'Bank Soal', to: '/bank-soal' }] : []),
  ];

  const mkTampil = (subjects || []).slice(0, 6);
  const masuk = useMasukSekali('beranda');
  const sorot = useSorot();

  // Total progres semua mata kuliah, untuk cincin di kartu utama.
  const total = useMemo(() => {
    const t = { pptDibaca: 0, pptTotal: 0, latihanSelesai: 0, latihanTotal: 0 };
    Object.values(ringkasan?.perMk || {}).forEach((r) => {
      t.pptDibaca += r.pptDibaca || 0;
      t.pptTotal += r.pptTotal || 0;
      t.latihanSelesai += r.latihanSelesai || 0;
      t.latihanTotal += r.latihanTotal || 0;
    });
    return t;
  }, [ringkasan]);
  const persen = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const adaProgres = total.pptTotal + total.latihanTotal > 0;

  return (
    <div className="min-h-screen bg-glow-soft">
      <Header />
      <motion.main id="isi" variants={varianInduk} {...masuk} className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 sm:pt-10">
        <motion.header variants={varianAnak} className="mb-6">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-maroon-600">{tanggal}</p>
          <h1 className="font-display text-4xl font-semibold tracking-tight md:text-5xl">Halo{firstName ? `, ${firstName}` : ''}.</h1>
          <p className="mt-2 text-[17px] text-stone-600">Ini yang perlu kamu kerjakan sekarang.</p>
        </motion.header>

        {/* PINTASAN - paling atas. Di HP: rak geser; di layar lebar: satu baris. */}
        <motion.nav variants={varianAnak} aria-label="Pintasan fitur" className="mb-8">
          <ul className="tanpa-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 sm:scroll-px-0 gap-3 overflow-x-auto px-4 pb-3 pt-1 sm:mx-0 sm:grid sm:grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] sm:overflow-visible sm:px-0">
            {pintasan.map((c) => (
              <li key={c.title} className="w-[7.25rem] shrink-0 snap-start sm:w-auto">
                <Link
                  to={c.to}
                  className="kartu-hidup group flex h-full flex-col items-center gap-1.5 rounded-[1.5rem] border border-alba-200 bg-card px-2 pb-3.5 pt-2.5 text-center shadow-card hover:border-maroon-200"
                >
                  <GambarObjek
                    utama
                    src={c.gambar}
                    className="h-16 w-16 drop-shadow-[0_10px_12px_rgba(66,32,6,0.18)] transition-transform duration-500 ease-pegas group-hover:-translate-y-1 group-hover:scale-110 sm:h-24 sm:w-24"
                  />
                  <span className="text-[12.5px] font-semibold leading-tight text-stone-700">{c.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </motion.nav>

        {enrolled && enrolled.length === 0 && (
          <p className="mb-6 rounded-2xl border border-gold-200 bg-gold-100/60 p-5 text-sm text-stone-700">
            Akunmu belum dipilihkan mata kuliah oleh admin. Hubungi admin agar mata kuliahmu diaktifkan.
          </p>
        )}

        {/* BENTO: kartu utama besar di kiri, dua kartu "yang mendesak" di kanan. */}
        <div className="grid gap-5 lg:grid-cols-3">
          {/* Tindakan utama */}
          <motion.section variants={varianAnak} aria-labelledby="judul-utama" className="lg:col-span-2">
            {!utama ? (
              <div className="h-full min-h-[280px] animate-pulse rounded-[2rem] bg-maroon-100/60" aria-busy="true" />
            ) : utama.jenis === 'kosong' ? (
              <div className="flex items-center gap-5 rounded-[2rem] border border-alba-200 bg-card p-7 shadow-card">
                <GambarObjek src={GAMBAR.kosongMataKuliah} className="h-24 w-24 shrink-0" />
                <div>
                  <h2 id="judul-utama" className="font-display text-2xl font-semibold">Belum ada mata kuliah</h2>
                  <p className="mt-2 text-sm text-stone-600">Begitu admin mengaktifkan mata kuliahmu, langkah belajarmu akan muncul di sini.</p>
                </div>
              </div>
            ) : (
              <div
                ref={sorot.ref}
                onPointerMove={sorot.onPointerMove}
                onPointerLeave={sorot.onPointerLeave}
                className="sorot relative flex h-full min-h-[280px] flex-col overflow-hidden rounded-[2rem] bg-maroon-weave p-7 text-alba-50 shadow-float md:p-9"
              >
                {/* Cahaya ambien yang bergeser sangat pelan + butiran halus. */}
                <span aria-hidden className="pointer-events-none absolute -right-24 -top-28 -z-10 h-80 w-80 animate-melayang rounded-full bg-[radial-gradient(circle,rgba(255,214,170,0.28),transparent_65%)]" />
                <span aria-hidden className="pointer-events-none absolute inset-0 -z-10 texture-noise opacity-[0.05]" />
                <span aria-hidden className="pointer-events-none absolute -bottom-24 right-10 -z-10 h-64 w-64 rounded-full border border-alba-50/10" />

                {/* Objek 3D BAB/mata kuliahnya: kecil di pojok pada HP, besar dan
                    melayang di kanan pada layar lebar. */}
                <div aria-hidden className="pointer-events-none absolute right-3 top-3 h-28 w-28 sm:h-32 sm:w-32 md:right-6 md:top-1/2 md:h-64 md:w-64 md:-translate-y-[58%]">
                  <span className="absolute inset-[12%] rounded-full bg-[radial-gradient(circle,rgba(255,214,170,0.38),transparent_70%)] blur-2xl" />
                  <GambarObjek utama src={utama.gambar} className="relative h-full w-full animate-ambang drop-shadow-[0_26px_30px_rgba(0,0,0,0.45)]" />
                </div>

                <div className="relative flex flex-1 flex-col md:pr-64">
                  <p className="mb-3 inline-flex items-center gap-2 self-start rounded-full kaca-gelap px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-alba-50/90">
                    {utama.jenis === 'lanjut' ? <History size={13} aria-hidden /> : <ArrowRight size={13} aria-hidden />}
                    {utama.eyebrow}
                  </p>
                  <h2 id="judul-utama" className="pr-24 font-display text-[1.7rem] font-semibold leading-tight tracking-tight sm:pr-28 md:pr-0 md:text-[2.1rem]">{utama.judul}</h2>
                  <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-alba-50/85">{utama.sub}</p>
                  <div className="mt-auto flex flex-wrap items-center gap-3 pt-8">
                    <Link to={utama.ke} className="kartu-hidup group inline-flex min-h-[48px] items-center gap-2 rounded-full bg-white px-6 text-sm font-bold text-maroon-800 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.45)]">
                      {utama.tombol} <ArrowRight size={15} aria-hidden className="transition-transform duration-300 group-hover:translate-x-1" />
                    </Link>
                    {utama.sekunder && (
                      <Link to={utama.sekunder.ke} className="inline-flex min-h-[48px] items-center rounded-full kaca-gelap px-5 text-sm font-semibold transition-colors hover:bg-white/15">
                        {utama.sekunder.label}
                      </Link>
                    )}
                  </div>
                </div>

                {/* Progres keseluruhan: cincin mini ala Apple Watch. */}
                {adaProgres && (
                  <div className="relative mt-6 flex items-center gap-3 self-start rounded-full kaca-gelap py-1.5 pl-1.5 pr-4 md:absolute md:bottom-7 md:right-8 md:mt-0 md:self-auto">
                    <CincinProgres
                      ukuran={42}
                      tebal={5}
                      jarak={2}
                      label={`Progres belajar: PPT dibaca ${persen(total.pptDibaca, total.pptTotal)} persen, latihan selesai ${persen(total.latihanSelesai, total.latihanTotal)} persen`}
                      cincin={[
                        { nilai: total.pptTotal ? total.pptDibaca / total.pptTotal : 0, warna: '#FDFBF7', jejak: 'rgba(255,255,255,0.16)' },
                        { nilai: total.latihanTotal ? total.latihanSelesai / total.latihanTotal : 0, warna: '#E9C766', jejak: 'rgba(233,199,102,0.2)' },
                      ]}
                    />
                    <dl className="flex gap-3 whitespace-nowrap text-[11.5px]">
                      <div className="flex items-center gap-1.5">
                        <span aria-hidden className="h-2 w-2 rounded-full bg-[#FDFBF7]" />
                        <dt className="text-alba-50/75">PPT</dt>
                        <dd className="font-bold tabular-nums">{total.pptDibaca}/{total.pptTotal}</dd>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span aria-hidden className="h-2 w-2 rounded-full bg-[#E9C766]" />
                        <dt className="text-alba-50/75">Latihan</dt>
                        <dd className="font-bold tabular-nums">{total.latihanSelesai}/{total.latihanTotal}</dd>
                      </div>
                    </dl>
                  </div>
                )}
              </div>
            )}
          </motion.section>

          {/* Yang mendesak */}
          <div className="grid gap-5">
            <motion.section variants={varianAnak} aria-labelledby="judul-ujian" className="rounded-[1.75rem] border border-alba-200 bg-card p-5 shadow-card">
              <h2 id="judul-ujian" className="mb-3 flex items-center gap-2 text-sm font-bold text-stone-800">
                <CalendarClock size={16} aria-hidden className="text-maroon-600" /> Ujian terdekat
              </h2>
              {exams.length === 0 ? (
                <div className="flex items-center gap-3">
                  <GambarObjek src={GAMBAR.kosongJadwal} className="h-14 w-14 shrink-0" />
                  <p className="text-sm text-stone-500">Belum ada jadwal ujian untuk mata kuliahmu.</p>
                </div>
              ) : (
                <ul className="space-y-1.5">
                  {exams.map((e, i) => (
                    <li key={e.id}>
                      <Link to={tautan.mataKuliah(e.subject)} className="group flex items-center gap-3 rounded-2xl p-1.5 transition-colors hover:bg-alba-100/70">
                        <span className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-[0.9rem] transition-transform duration-500 ease-pegas group-hover:scale-105 ${i === 0 ? 'bg-maroon-600 text-alba-50 shadow-[0_6px_16px_-6px_rgba(142,1,0,0.6)]' : 'bg-alba-100 text-stone-700'}`}>
                          <span className="text-lg font-bold leading-none tabular-nums">{e.days}</span>
                          <span className="text-[10px] font-semibold">hari</span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-stone-800">{e.examName} · {namaMk.get(e.subject) || ''}</span>
                          <span className="block text-xs text-stone-500">
                            {e.days === 0 ? 'Hari ini' : e.date.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}
                          </span>
                        </span>
                        <ArrowRight size={14} aria-hidden className="shrink-0 -translate-x-1 text-stone-300 opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:text-maroon-600 group-hover:opacity-100" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </motion.section>

            <motion.section variants={varianAnak} aria-labelledby="judul-kelas" className="rounded-[1.75rem] border border-alba-200 bg-card p-5 shadow-card">
              <h2 id="judul-kelas" className="mb-3 flex items-center gap-2 text-sm font-bold text-stone-800">
                <CalendarDays size={16} aria-hidden className="text-maroon-600" /> Kelas berikutnya
              </h2>
              {!kelas || kelasBerikut.length === 0 ? (
                <div className="flex items-center gap-3">
                  <GambarObjek src={GAMBAR.fitur.jadwalKelas} className="h-14 w-14 shrink-0" />
                  <p className="text-sm text-stone-500">{!kelas ? 'Kamu belum terdaftar di kelas reguler.' : 'Belum ada jadwal kelas mendatang.'}</p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {kelasBerikut.map((ev, i) => {
                    const d = wibDate(ev.start);
                    const hari = d === todayWib ? 'Hari ini' : d === tomorrowWib ? 'Besok'
                      : new Date(ev.start).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' });
                    return (
                      <li key={`${ev.start}-${i}`} className="border-l-2 border-maroon-600/70 pl-3 text-sm">
                        <p className="font-bold text-stone-800">{ev.title}</p>
                        <p className="text-xs text-stone-600">{hari}{!ev.allDay && ` · ${wibTime(ev.start)} WIB`}</p>
                        {ev.location && <p className="mt-0.5 flex items-center gap-1 text-xs text-stone-500"><MapPin size={12} aria-hidden />{ev.location}</p>}
                      </li>
                    );
                  })}
                </ul>
              )}
              {kelas && (
                <Link to="/jadwal-kelas" className="mt-3 inline-flex min-h-[40px] items-center gap-1 text-sm font-bold text-maroon-700 hover:underline">
                  Lihat jadwal lengkap <ArrowRight size={14} aria-hidden />
                </Link>
              )}
            </motion.section>
          </div>
        </div>

        {ringkasan && ringkasan.sedang.length > 1 && (
          <motion.section variants={varianAnak} aria-labelledby="judul-tertunda" className="mt-12">
            <h2 id="judul-tertunda" className="mb-4 font-display text-2xl font-semibold tracking-tight">Latihan yang belum selesai</h2>
            <ul className="grid gap-3 md:grid-cols-3">
              {ringkasan.sedang.slice(1, 4).map((r) => (
                <li key={r.chapter}>
                  <Link to={tautan.latihan(r.bab.subject, r.chapter)} className="kartu-hidup group flex min-h-[64px] items-center gap-3 rounded-2xl border border-gold-200 bg-gold-100/40 p-3 hover:border-gold-400">
                    <GambarObjek src={sampulDari(r.bab.title, namaMk.get(r.bab.subject))} className="h-12 w-12 shrink-0 drop-shadow-[0_6px_8px_rgba(66,32,6,0.2)]" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-stone-800">{r.bab.title}</span>
                      <span className="block truncate text-xs text-stone-600">{namaMk.get(r.bab.subject)}</span>
                    </span>
                    <ArrowRight size={15} aria-hidden className="shrink-0 text-gold-600 transition-transform duration-300 group-hover:translate-x-1" />
                  </Link>
                </li>
              ))}
            </ul>
          </motion.section>
        )}

        {mkTampil.length > 0 && (
          <motion.section variants={varianAnak} aria-labelledby="judul-mk" className="mt-12">
            <div className="mb-4 flex items-end justify-between gap-3">
              <h2 id="judul-mk" className="font-display text-2xl font-semibold tracking-tight">Mata kuliahmu</h2>
              <Link to="/belajar" className="group inline-flex min-h-[40px] items-center gap-1 text-sm font-bold text-maroon-700">
                Semua<span className="hidden sm:inline">mata kuliah</span> <ArrowRight size={14} aria-hidden className="transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </div>
            {/* Di HP: rak geser ke samping seperti App Store, supaya enam kartu
                bersampul tidak membuat beranda sangat panjang. */}
            <ul className="tanpa-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 sm:scroll-px-0 gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">
              {mkTampil.map((s) => (
                <li key={s.id} className="w-[78%] shrink-0 snap-start sm:w-auto">
                  <KartuMataKuliah ringkas subject={s} r={ringkasan?.perMk?.[s.id]} />
                </li>
              ))}
            </ul>
          </motion.section>
        )}
      </motion.main>
    </div>
  );
}
