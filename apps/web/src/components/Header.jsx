import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, CalendarDays, Flame, Home, LogOut, Medal, Menu, Moon, Sun, UserRound, X } from 'lucide-react';
import PilAktif from '@/components/PilAktif';
import { PEGAS, varianPop } from '@/lib/gerak';
import { useAuth, isAdminRole } from '@/context/AuthContext';
import pb from '@/lib/pocketbaseClient';

// Logo asli PCV, dari link Google Drive. Kalau link gagal dimuat, jatuh ke
// salinan lokal gambar yang sama di public/ - jadi logo PCV selalu tampil.
export const PCV_LOGO_URL = 'https://lh3.googleusercontent.com/d/1lhXOXrxkfutAv0d13IBZoqYsJMmis5Ex';
export const PCV_LOGO_LOCAL = '/logo-pcv.png';

// size: 'sm' (header) | 'md' (landing/login)
export function Logo({ size = 'sm', light = false }) {
 const [imgFailed, setImgFailed] = useState(false);
 const box = size === 'md' ? 'w-10 h-10 text-lg rounded-xl' : 'w-8 h-8 text-sm rounded-lg';
 const word = size === 'md' ? 'text-lg' : 'text-base';
 return (
   <span className="inline-flex items-center gap-2.5">
     <img
       src={imgFailed ? PCV_LOGO_LOCAL : PCV_LOGO_URL}
       alt="Logo PCV Classroom"
       referrerPolicy="no-referrer"
       onError={() => setImgFailed(true)}
       className={`${box} object-cover shadow-sm ${light ? 'ring-1 ring-alba-50/40' : ''}`}
     />
     <span className={`${word} font-display font-semibold tracking-tight ${light ? 'text-alba-50' : 'text-maroon-600'}`}>
       PCV <span className={light ? 'text-alba-200' : 'text-stone-800'}>Classroom</span>
     </span>
   </span>
 );
}

// Update streak belajar harian. Dipanggil dari CicilBelajar & SimulasiCBT
// setiap kali siswa menyelesaikan latihan/tryout. Aman dipanggil walau
// field streak/lastActive belum ada di database (error ditelan diam-diam).
export async function bumpStreak(pb, user) {
 if (!user?.id) return;
 try {
   const today = new Date().toISOString().slice(0, 10);
   const last = String(user.lastActive || '').slice(0, 10);
   if (last === today) return;
   const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
   const streak = last === yesterday ? (user.streak || 0) + 1 : 1;
   await pb.collection('users').update(user.id, { streak, lastActive: today });
 } catch (e) {
   /* field belum ada di schema - abaikan */
 }
}

// Ambil daftar id mata kuliah yang BOLEH diakses siswa (dipilihkan admin, disimpan
// di teachingSubjects). Diambil FRESH dari server supaya perubahan assign oleh admin
// langsung berlaku tanpa harus login ulang.
// Mengembalikan:
//   null        -> tidak ada pembatasan (teacher/admin, atau bukan siswa)
//   []          -> siswa belum dipilihkan mata kuliah apa pun (tidak boleh buka apa-apa)
//   [id, id...] -> daftar mata kuliah yang boleh diakses
export async function fetchEnrolledSubjectIds(pb, user, role) {
 if (role !== 'student' || !user?.id) return null;
 try {
   const rec = await pb.collection('users').getOne(user.id);
   return Array.isArray(rec.teachingSubjects) ? rec.teachingSubjects : [];
 } catch (e) {
   return Array.isArray(user.teachingSubjects) ? user.teachingSubjects : [];
 }
}

// Ambil kelas reguler siswa beserta jadwalnya, FRESH dari server.
// Penting: record di authStore adalah salinan saat login, jadi kalau admin baru
// memilihkan kelas SETELAH siswa login, field `kelas` di sana masih kosong dan
// jadwal tidak akan pernah muncul. Karena itu record user diambil ulang.
// Mengembalikan { kelas, events } - kelas null kalau siswa belum punya kelas.
export async function fetchMyClass(pb, user) {
 if (!user?.id) return { kelas: null, events: [], reason: 'no-class' };
 try {
   const me = await pb.collection('users').getOne(user.id);
   if (!me.kelas) return { kelas: null, events: [], reason: 'no-class' };
   const kelas = await pb.collection('classes').getOne(me.kelas);
   let events = Array.isArray(kelas.scheduleCache) ? kelas.scheduleCache : [];
   let reason = events.length ? 'ok' : 'empty';
   let status = kelas.scheduleStatus || '';

   // Kalau jadwalnya kosong, minta server menyinkronkan saat itu juga. Ini yang
   // membuat jadwal muncul sendiri tanpa admin harus menekan tombol refresh,
   // sekaligus memberi tahu sebab persisnya kalau tetap kosong.
   if (!events.length) {
     try {
       const r = await pb.send('/api/pcv/class-schedule/ensure', { method: 'POST' });
       if (Array.isArray(r?.events)) events = r.events;
       reason = r?.reason || reason;
       status = r?.status || status;
     } catch (_) {
       /* endpoint belum ada (server versi lama) - pakai apa adanya */
     }
   }
   return { kelas, events, reason, status };
 } catch (_) {
   return { kelas: null, events: [], reason: 'no-class' };
 }
}

// Catat "masih memakai web" secara hemat: paling sering sekali per 10 menit,
// disimpan di users.lastActivityAt. Tanpa ini, siswa yang sedang membaca-baca
// tidak pernah terdeteksi online di Dashboard Activity admin, karena jejak
// hanya tertulis saat menyelesaikan latihan.
const HEARTBEAT_MS = 10 * 60 * 1000;
export async function heartbeat(pb, user) {
 if (!user?.id) return;
 const key = `pcv_hb_${user.id}`;
 try {
   const last = Number(localStorage.getItem(key) || 0);
   if (Date.now() - last < HEARTBEAT_MS) return;
   localStorage.setItem(key, String(Date.now()));
   await pb.collection('users').update(user.id, { lastActivityAt: new Date().toISOString() });
 } catch (_) {
   /* jejak aktivitas bukan data kritis - abaikan kegagalannya */
 }
}

// Tautan menu atas. Penanda aktifnya bukan latar yang langsung berganti, tapi
// pil maroon yang meluncur dari menu sebelumnya (PilAktif).
// `shrink-0` supaya pil menu tidak ikut dikempiskan waktu menunya kepenuhan -
// yang mengempis akan jadi kotak sempit dengan teks terpotong. Kalau tempatnya
// habis, yang terjadi menu digeser (lihat catatan di Header), bukan diciutkan.
function TautanMenu({ to, grup, children }) {
 return (
   <NavLink
     to={to}
     className={({ isActive }) =>
       `relative shrink-0 rounded-full px-2.5 py-1.5 whitespace-nowrap transition-colors duration-300 xl:px-3 ${
         isActive ? 'text-alba-50' : 'text-stone-600 hover:bg-stone-900/[0.05] hover:text-maroon-600'
       }`}
   >
     {({ isActive }) => (
       <>
         {isActive && <PilAktif grup={grup} className="rounded-full bg-maroon-600 shadow-[0_1px_2px_rgba(66,32,6,0.2),0_4px_12px_-2px_rgba(142,1,0,0.35)]" />}
         <span className="relative">{children}</span>
       </>
     )}
   </NavLink>
 );
}

// Menu Kepegawaian ditentukan server (tautan tentor & daftar akses), bukan peran
// akun. Disimpan per akun supaya tidak bertanya ulang di tiap halaman.
const cacheStaf = new Map();
function useMenuStaf(userId) {
  const [saya, setSaya] = useState(() => cacheStaf.get(userId));
  useEffect(() => {
    if (!userId) return undefined;
    let batal = false;
    const lama = cacheStaf.get(userId);
    setSaya(lama);
    if (lama) return undefined;
    pb.send('/api/pcv/kpg/saya', {}).then((r) => {
      cacheStaf.set(userId, r);
      if (!batal) setSaya(r);
    }).catch(() => { /* server lama tanpa modul ini: menu tidak tampil */ });
    return () => { batal = true; };
  }, [userId]);
  if (!saya) return [];
  return [
    saya.aktif && saya.tentor && { to: '/absensi', label: 'Absensi' },
    saya.hrd && { to: '/hrd', label: 'HRD' },
    (saya.lihat || saya.input) && { to: '/dashboard-tentor', label: 'Dashboard Tentor' },
  ].filter(Boolean);
}

const navItems = [
 { to: '/beranda', label: 'Beranda' },
 { to: '/belajar', label: 'Mata Kuliah' },
 { to: '/jadwal-kelas', label: 'Jadwal Kelas' },
 { to: '/perdalam-materi', label: 'Baca PPT' },
 { to: '/cicil-belajar', label: 'Soal Tiap BAB' },
 { to: '/simulasi-test', label: 'Soal Tahun Sebelumnya' },
 { to: '/kalkulator-klinis', label: 'Kalkulator Klinis' },
];

export default function Header() {
 const { user, role, logout } = useAuth();
 const navigate = useNavigate();
 // Pintu ke Web Olimp hanya untuk admin & pengajar.
 //
 // Siswa web PCV sengaja TIDAK melihat menu ini: peserta Olimp punya akun
 // sendiri di basis data terpisah, jadi menu di sini cuma akan mengantar
 // mereka ke halaman "masuk dulu" dengan akun yang belum tentu mereka punya.
 // Ajakan mendaftarnya ada di halaman landing Olympiad Program.
 const bolehOlimp = isAdminRole(role) || role === 'teacher';
  const menuStaf = useMenuStaf(user?.id);
 const [dark, setDark] = useState(() => localStorage.getItem('pcv_theme') === 'dark');

 useEffect(() => {
   document.documentElement.classList.toggle('dark', dark);
   localStorage.setItem('pcv_theme', dark ? 'dark' : 'light');
 }, [dark]);

 // Header ada di semua halaman web siswa, jadi ini sekaligus penanda "online".
 useEffect(() => { heartbeat(pb, user); }, [user]);

 // Apakah menunya sedang menyembunyikan sesuatu di sebelah kanan? Dipakai untuk
 // memudarkan tepinya (lihat .tepi-memudar). Diperiksa ulang saat jendela
 // diubah ukurannya dan saat menunya digeser - bukan sekali di awal, sebab
 // jawabannya berubah persis pada dua kejadian itu.
 const navRef = useRef(null);
 const [adaLanjutan, setAdaLanjutan] = useState(false);
 const periksaLanjutan = useCallback(() => {
   const n = navRef.current;
   if (!n) return;
   setAdaLanjutan(n.scrollLeft + n.clientWidth < n.scrollWidth - 1);
 }, []);
 useEffect(() => {
   const n = navRef.current;
   if (!n || typeof ResizeObserver === 'undefined') return undefined;
   periksaLanjutan();
   const pengamat = new ResizeObserver(periksaLanjutan);
   pengamat.observe(n);
   return () => pengamat.disconnect();
 }, [periksaLanjutan, role]);

 const doLogout = async () => {
   // Logout cuma membersihkan sesi di device ini; kunci device-nya tetap
   // dipegang akun (lihat catatan di AuthContext.logout), jadi setelah ini
   // device yang sama masih bisa login lagi, device lain tetap ditolak.
   await logout();
   navigate('/login');
 };

 // KENAPA BARIS ATAS HEADER DITATA SEPERTI DI BAWAH INI
 //
 // Dulu barisnya cuma `justify-between` dengan dua kelompok yang dua-duanya
 // tidak boleh menyusut. Menunya memakai `whitespace-nowrap`, jadi lebar
 // minimum kelompok kiri = lebar seluruh pil menu dijejer. Begitu jumlahnya
 // lewat dari muatan layar - dan itu paling cepat terjadi pada ADMIN, yang
 // dapat dua pil tambahan ("Web Olimp" + "Admin Panel") - kelompok kanan
 // terdorong keluar batas dan tombol "Keluar" berakhir di luar layar, tidak
 // bisa diklik sama sekali. Di layar MacBook 13" (1280px) ini pasti terjadi:
 // menu admin butuh ~1230px, sedangkan ruang yang ada cuma ~1100px.
 //
 // Tiga hal yang membuatnya tidak bisa terulang:
 //   1. kelompok kanan `shrink-0` + `ml-auto` - isinya (tema, profil, Keluar)
 //      selalu dapat lebar penuhnya lebih dulu dan tidak pernah terdorong;
 //   2. kelompok kiri `min-w-0` - tanpa ini flexbox menolak menyusutkan
 //      kelompok yang isinya nowrap, dan dorongannya kembali lagi;
 //   3. menunya sendiri `overflow-x-auto` - kalau memang tidak muat, menu yang
 //      digeser ke samping (masih bisa dijangkau), bukan tombol yang hilang.
 //
 // Ambang menu sebaris juga dinaikkan dari `md` (768px) ke `lg` (1024px):
 // di 768-1023px menu itu tidak pernah benar-benar muat, jadi lebih baik
 // memakai baris menu khusus di bawah yang memang sudah bisa digeser.
 const siswa = role === 'student';
 return (
   <>
   {/* Lewati navigasi: pengguna keyboard/pembaca layar langsung ke isi. */}
   <a
     href="#isi"
     onClick={(e) => {
       const target = document.getElementById('isi') || document.querySelector('main') || document.querySelector('h1');
       if (target) { e.preventDefault(); target.setAttribute('tabindex', '-1'); target.focus(); }
     }}
     className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-maroon-700 focus:shadow-card"
   >
     Lewati ke isi
   </a>
   <header className="kaca sticky top-0 z-20 border-b border-alba-200">
     <div className="max-w-6xl mx-auto flex items-center gap-3 px-4 sm:px-6 py-3">
       <div className="flex min-w-0 items-center gap-4 xl:gap-8">
         <Link to="/beranda" aria-label="Beranda PCV Classroom" className="shrink-0">
           <Logo />
         </Link>
         <nav
           ref={navRef}
           onScroll={periksaLanjutan}
           className={`hidden lg:flex min-w-0 items-center gap-1 overflow-x-auto scrollbar-thin text-sm font-semibold ${adaLanjutan ? 'tepi-memudar' : ''}`}
         >
           {navItems.map((item) => (
             <TautanMenu key={item.to} to={item.to} grup="atas">
               {item.label}
             </TautanMenu>
           ))}
           {bolehOlimp && (
             <TautanMenu to="/olimp" grup="atas">
               <span className="inline-flex items-center gap-1.5"><Medal size={13} /> Web Olimp</span>
             </TautanMenu>
           )}
           {isAdminRole(role) && <TautanMenu to="/admin" grup="atas">Admin Panel</TautanMenu>}
           {role === 'teacher' && <TautanMenu to="/teacher" grup="atas">Teacher Panel</TautanMenu>}
           {menuStaf.map((m) => <TautanMenu key={m.to} to={m.to} grup="atas">{m.label}</TautanMenu>)}
         </nav>
       </div>
       <div className="ml-auto flex shrink-0 items-center gap-2">
         {(user?.streak || 0) > 0 && (
           <span
             title={`Streak belajar ${user.streak} hari berturut-turut`}
             className="hidden xl:inline-flex items-center gap-1 rounded-full bg-gold-100 border border-gold-200 text-gold-600 text-xs font-bold px-3 py-1.5"
           >
             <Flame size={13} />
             {user.streak}
           </span>
         )}
         <button
           type="button"
           onClick={() => setDark((d) => !d)}
           title={dark ? 'Mode terang' : 'Mode gelap'}
           aria-label={dark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
           className="relative w-10 h-10 sm:w-8 sm:h-8 overflow-hidden rounded-full border border-alba-300 text-stone-500 flex items-center justify-center hover:border-maroon-300 hover:text-maroon-600 hover:bg-maroon-50 transition-colors"
         >
           {/* Ikon berputar keluar-masuk saat tema diganti, bukan sekadar berganti. */}
           <AnimatePresence initial={false} mode="popLayout">
             <motion.span
               key={dark ? 'matahari' : 'bulan'}
               initial={{ rotate: -90, scale: 0.4, opacity: 0 }}
               animate={{ rotate: 0, scale: 1, opacity: 1 }}
               exit={{ rotate: 90, scale: 0.4, opacity: 0 }}
               transition={PEGAS}
               className="flex"
             >
               {dark ? <Sun size={14} /> : <Moon size={14} />}
             </motion.span>
           </AnimatePresence>
         </button>
         <button
           type="button"
           onClick={() => navigate('/profile')}
           aria-label="Profil saya"
           className="flex items-center gap-2.5 rounded-full border border-alba-200 bg-alba-100/60 pl-1.5 pr-4 py-1.5 hover:border-maroon-200 hover:bg-maroon-50 transition-colors"
         >
           <span className="w-7 h-7 rounded-full bg-maroon-600 text-alba-50 flex items-center justify-center">
             <UserRound size={15} />
           </span>
           {/* Lebarnya dibatasi: kalau siswa belum mengisi nama, yang tampil
               emailnya, dan email panjang bisa memakan 250px sendirian - ruang
               itu diambil dari menu di sebelah kiri. */}
           <span className="text-left hidden sm:block max-w-[8.5rem] xl:max-w-[11rem]">
             <span className="block truncate text-xs font-bold leading-tight text-stone-800">
               {user?.name || user?.email}
             </span>
             <span className="block text-[10px] uppercase tracking-widest text-maroon-500 font-semibold leading-tight">
               {role}
             </span>
           </span>
         </button>
         <button
           type="button"
           onClick={doLogout}
           title="Keluar"
           aria-label="Keluar"
           className="flex min-h-[40px] items-center gap-1.5 text-xs font-semibold rounded-full border border-alba-300 text-stone-600 px-3.5 py-2 hover:border-maroon-300 hover:text-maroon-600 hover:bg-maroon-50 transition-colors"
         >
           <LogOut size={13} />
           <span className="hidden sm:inline">Keluar</span>
         </button>
       </div>
     </div>
     {/* Navigasi layar sempit - sampai 1023px, karena di bawah itu menu sebaris
         di atas tidak pernah muat. Barisnya memang digeser ke samping. */}
     {/* Siswa di HP memakai bilah bawah (NavBawahSiswa) untuk tindakan yang
         paling sering; baris geser ini tetap untuk pengajar/admin. */}
     <nav aria-label="Menu utama" className={`${siswa ? 'hidden' : 'flex'} lg:hidden items-center gap-1 overflow-x-auto scrollbar-thin px-4 pb-2.5 text-xs font-semibold`}>
       {navItems.map((item) => (
         <TautanMenu key={item.to} to={item.to} grup="atas-sempit">
           {item.label}
         </TautanMenu>
       ))}
       {bolehOlimp && <TautanMenu to="/olimp" grup="atas-sempit">Olimp</TautanMenu>}
       {isAdminRole(role) && <TautanMenu to="/admin" grup="atas-sempit">Admin</TautanMenu>}
       {role === 'teacher' && <TautanMenu to="/teacher" grup="atas-sempit">Teacher</TautanMenu>}
       {menuStaf.map((m) => <TautanMenu key={m.to} to={m.to} grup="atas-sempit">{m.label}</TautanMenu>)}
     </nav>
   </header>
   {siswa && <NavBawahSiswa menuStaf={menuStaf} />}
   </>
 );
}

// Bilah navigasi bawah untuk siswa di layar HP: empat tujuan paling sering,
// sisanya di "Lainnya". Pola yang sudah akrab dari aplikasi belajar/bank.
function NavBawahSiswa({ menuStaf }) {
 const [buka, setBuka] = useState(false);
 const lokasi = useLocation();
 const tombolRef = useRef(null);
 const panelRef = useRef(null);

 useEffect(() => { setBuka(false); }, [lokasi.pathname]);
 // Ruang kosong di bawah halaman supaya isi terakhir tidak tertutup bilah ini.
 useEffect(() => {
   document.body.classList.add('ada-nav-bawah');
   return () => document.body.classList.remove('ada-nav-bawah');
 }, []);
 useEffect(() => {
   if (!buka) return undefined;
   panelRef.current?.querySelector('a,button')?.focus();
   const tutup = (e) => {
     if (e.key === 'Escape') { setBuka(false); tombolRef.current?.focus(); }
   };
   const luar = (e) => {
     if (!panelRef.current?.contains(e.target) && !tombolRef.current?.contains(e.target)) setBuka(false);
   };
   document.addEventListener('keydown', tutup);
   document.addEventListener('mousedown', luar);
   return () => { document.removeEventListener('keydown', tutup); document.removeEventListener('mousedown', luar); };
 }, [buka]);

 const utama = [
   { to: '/beranda', label: 'Beranda', ikon: Home },
   { to: '/belajar', label: 'Mata Kuliah', ikon: BookOpen },
   { to: '/jadwal-kelas', label: 'Jadwal', ikon: CalendarDays },
 ];
 const lainnya = [...navItems.filter((n) => !utama.some((u) => u.to === n.to)), ...menuStaf, { to: '/profile', label: 'Profil' }];
 const cls = ({ isActive }) =>
   `flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors duration-300 ${isActive ? 'text-maroon-700' : 'text-stone-500'}`;

 return (
   <nav aria-label="Navigasi siswa" className="nav-bawah kaca fixed inset-x-0 bottom-0 z-30 border-t border-alba-200 lg:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
     {/* Panel "Lainnya": membesar dari tombolnya (pojok kanan bawah) dengan
         pegas, lalu mengecil kembali ke sana saat ditutup. */}
     <AnimatePresence>
       {buka && (
         <motion.div
           ref={panelRef}
           id="menu-lainnya"
           variants={varianPop}
           initial="awal"
           animate="tampil"
           exit="keluar"
           style={{ transformOrigin: '88% 100%' }}
           className="kaca-tebal absolute bottom-full right-2 mb-2 w-64 rounded-[1.35rem] border border-alba-200 p-2 shadow-pop"
         >
           <ul>
             {lainnya.map((n) => (
               <li key={n.to}>
                 <NavLink to={n.to} className={({ isActive }) => `flex min-h-[44px] items-center rounded-xl px-3 text-sm font-semibold transition-colors ${isActive ? 'bg-maroon-600 text-alba-50' : 'text-stone-700 hover:bg-stone-900/[0.05]'}`}>
                   {n.label}
                 </NavLink>
               </li>
             ))}
           </ul>
         </motion.div>
       )}
     </AnimatePresence>
     <div className="mx-auto flex max-w-md">
       {utama.map((n) => (
         <NavLink key={n.to} to={n.to} className={cls}>
           {({ isActive }) => (
             <>
               {/* Ikon aktif duduk di dalam pil kecil yang meluncur antar-tab. */}
               <span className="relative flex h-8 w-14 items-center justify-center">
                 {isActive && <PilAktif grup="bawah" className="rounded-full bg-maroon-600/10" />}
                 <n.ikon size={20} aria-hidden className="relative" strokeWidth={isActive ? 2.4 : 2} />
               </span>
               {n.label}
             </>
           )}
         </NavLink>
       ))}
       <button
         ref={tombolRef}
         type="button"
         aria-expanded={buka}
         aria-controls="menu-lainnya"
         onClick={() => setBuka((v) => !v)}
         className={`flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 text-[11px] font-bold ${buka ? 'text-maroon-700' : 'text-stone-500'}`}
       >
         <span className="flex h-8 w-14 items-center justify-center">
           <motion.span animate={{ rotate: buka ? 90 : 0 }} transition={PEGAS} className="flex">
             {buka ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />}
           </motion.span>
         </span>
         Lainnya
       </button>
     </div>
   </nav>
 );
}
