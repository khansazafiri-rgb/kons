import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, ClipboardList, History, Lock, PencilLine } from 'lucide-react';
import Header, { bumpStreak, fetchEnrolledSubjectIds } from '@/components/Header';
import { ambilBatas, boleh as bolehBuka } from '@/lib/les';
import pb from '@/lib/pocketbaseClient';
import { filterLatihan, filterTampilSoal, gabung } from '@/lib/chapterScope';
import { useAuth } from '@/context/AuthContext';
import QuestionRunner, { semuaEsai } from '@/components/QuestionRunner';
import { TANPA_NILAI, adaNilai } from '@/lib/esai';
import ChapterSelect from '@/components/ChapterSelect';
import { touchActivity } from '@/lib/activityLog';
import { idUrutan, susunSoal } from '@/lib/acakSoal';
import { buatAntrianSimpan } from '@/lib/antrianSimpan';
import useUrlState from '@/lib/useUrlState';
import { tautan } from '@/lib/belajar';
import GambarObjek from '@/components/GambarObjek';
import { GAMBAR } from '@/lib/gambar';

export default function CicilBelajar() {
 const { user, role } = useAuth();
 const navigate = useNavigate();
 const [params, setParams] = useSearchParams();
 // Dibuka dari halaman Mata Kuliah (/belajar/:id): tombol keluar kembali ke
 // BAB yang sama, dan buka=1 langsung membuka pengerjaan tanpa klik "Mulai".
 const dariBelajar = params.get('dari') === 'belajar';
 // kerja=1 ditaruh di alamat selama mengerjakan: refresh langsung membuka
 // lagi latihannya di soal yang belum dijawab, bukan kembali ke daftar BAB.
 const bukaLangsung = params.get('buka') === '1' || params.get('kerja') === '1';
 const kerjaDariAlamat = useRef(params.get('kerja') === '1');
 const [subjects, setSubjects] = useState([]);
 // Pilihan disimpan di URL supaya refresh tidak melempar balik ke daftar awal.
 const [subjectId, setSubjectId] = useUrlState('subject', '');
 const [chapters, setChapters] = useState([]);
 const [chapterId, setChapterId] = useUrlState('chapter', '');
 const [mode, setMode] = useUrlState('mode', ''); // 'kerjakan' | 'review'
 const [questions, setQuestions] = useState(null); // soal BAB ini dalam urutan asli (dari admin)
 const [soalJalan, setSoalJalan] = useState(null);   // soal yang dikerjakan, sesudah diacak kalau BAB ini diacak
 const [babAcak, setBabAcak] = useState(false);      // BAB ini ditandai "acak soal" oleh admin
 const [membuka, setMembuka] = useState(false);      // tombol mulai sedang diproses (mencegah klik ganda)
 const sedangMembuka = useRef(false);
 const urutanRef = useRef([]);                       // ID soal menurut urutan pengerjaan yang berjalan (disimpan untuk "lanjutkan")
 const [priorProgress, setPriorProgress] = useState(null);
 const [resume, setResume] = useState(null);
 const [progressMap, setProgressMap] = useState({}); // { subjectId: { done, total } }
 const [doneChapters, setDoneChapters] = useState(new Set());
 const [refreshKey, setRefreshKey] = useState(0);
 const [enrolled, setEnrolled] = useState(null);

 // Auto-scroll ringan: begitu memilih mata kuliah, layar turun ke langkah
 // berikutnya. Pemilihan BAB kini berupa dropdown ringkas, jadi langkah 2-3
 // dan tombol mulai selalu terlihat berdekatan tanpa scroll panjang.
 const babSectionRef = useRef(null);
 const scrollToRef = (ref) => setTimeout(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
 const pickSubject = (id) => { setSubjectId(id); setChapterId(''); scrollToRef(babSectionRef); };

 // Pembatasan akses mata kuliah untuk siswa (fresh dari server)
 useEffect(() => {
   let alive = true;
   fetchEnrolledSubjectIds(pb, user, role).then((ids) => { if (alive) setEnrolled(ids); });
   return () => { alive = false; };
 }, [user, role]);

 // Kalau subject dari URL tidak diizinkan, kosongkan (blokir akses lewat link langsung)
 useEffect(() => {
   if (enrolled && subjectId && !enrolled.includes(subjectId)) {
     setSubjectId('');
     setChapterId('');
   }
 }, [enrolled, subjectId]);

 const visibleSubjects = useMemo(
   () => (enrolled ? subjects.filter((s) => enrolled.includes(s.id)) : subjects),
   [subjects, enrolled]
 );

 // Progress bar per mata kuliah: % BAB yang latihannya sudah dituntaskan (submit)
 useEffect(() => {
   (async () => {
     const subs = await pb.collection('subjects').getFullList({ sort: 'order' });
     setSubjects(subs);
     try {
       // BAB yang di-hide tidak dihitung sebagai bagian dari progress siswa.
       const allChapters = await pb.collection('chapters').getFullList({ filter: gabung(filterTampilSoal(), filterLatihan()), fields: 'id,subject' });
       const batas = await ambilBatas(user, role);
       const bisa = allChapters.filter((c) => bolehBuka(batas, c.subject, c.id, 'latihan'));
       let doneSet = new Set();
       if (user?.id) {
         const prog = await pb
           .collection('soal_progress')
           .getFullList({ filter: `owner = '${user.id}' && status = 'completed'`, fields: 'chapter' });
         doneSet = new Set(prog.map((p) => p.chapter));
         setDoneChapters(doneSet);
       }
       const map = {};
       subs.forEach((s) => {
         const chaptersOfS = bisa.filter((c) => c.subject === s.id);
         map[s.id] = {
           done: chaptersOfS.filter((c) => doneSet.has(c.id)).length,
           total: chaptersOfS.length,
         };
       });
       setProgressMap(map);
     } catch (e) {
       setProgressMap({});
     }
   })();
 }, [user, refreshKey]);

 useEffect(() => {
   if (!subjectId) return setChapters([]);
   // BAB yang di-hide disembunyikan dari siswa (tetap bisa dikelola di Edit Soal).
   const filter = gabung(pb.filter('subject = {:s}', { s: subjectId }), filterTampilSoal(), filterLatihan());
   Promise.all([pb.collection('chapters').getFullList({ sort: 'order', filter }), ambilBatas(user, role)])
     .then(([list, batas]) => setChapters(list.filter((c) => bolehBuka(batas, subjectId, c.id, 'latihan'))));
 }, [subjectId]);

 // Dibungkus penjaga: klik ganda pada tombol mulai (atau klik ulang karena
 // layar belum berubah di koneksi lambat) tidak boleh menjalankan dua
 // pembukaan sekaligus. Dua pembukaan = dua acakan berbeda, dan yang tersimpan
 // untuk "lanjutkan" bisa bukan yang dilihat siswa.
 const openChapter = async () => {
   if (sedangMembuka.current) return;
   sedangMembuka.current = true;
   setMembuka(true);
   try {
     await bukaBab();
   } finally {
     sedangMembuka.current = false;
     setMembuka(false);
   }
 };

 const bukaBab = async () => {
   if (!chapterId || !mode) return;
   if (enrolled && subjectId && !enrolled.includes(subjectId)) {
     alert('Akun Anda tidak memiliki akses ke mata kuliah ini.');
     return;
   }
   if (!bolehBuka(await ambilBatas(user, role), subjectId, chapterId, 'latihan')) {
     alert('BAB ini belum termasuk akses akunmu. Hubungi admin kalau ini keliru.');
     return;
   }
   const qs = await pb.collection('questions').getFullList({
     filter: `chapter = '${chapterId}' && type = 'latihan'`,
     sort: 'order',
     expand: 'chapter',
   });
   if (qs.length === 0) {
     alert('Belum ada soal untuk BAB ini. Silakan pilih BAB lain.');
     return;
   }
   setQuestions(qs);

   // Status "acak soal" diambil segar dari server: admin bisa saja baru
   // mengubahnya setelah daftar BAB di layar ini dimuat.
   let acak = !!chapters.find((c) => c.id === chapterId)?.acakSoal;
   try { acak = !!(await pb.collection('chapters').getOne(chapterId, { fields: 'id,acakSoal' })).acakSoal; } catch (_) { /* pakai nilai di daftar */ }
   setBabAcak(acak);

   // Review pembahasan: langsung buka kunci jawaban + alasannya, tanpa perlu
   // pernah mengerjakan BAB ini. Progress lama sengaja tidak disentuh.
   if (mode === 'review') {
     setPriorProgress(null);
     mulai('review', qs, null, acak);
     return;
   }

   if (user) {
     const existing = await pb
       .collection('soal_progress')
       .getFullList({ filter: `owner = '${user.id}' && chapter = '${chapterId}'`, sort: '-updated' });
     const rec = existing[0];
     if (rec?.status === 'in_progress' && kerjaDariAlamat.current) {
       // Halaman di-refresh di tengah latihan: langsung lanjutkan.
       kerjaDariAlamat.current = false;
       setPriorProgress(rec);
       mulai('resume', qs, rec, acak);
     } else if (rec?.status === 'in_progress') {
       setPriorProgress(rec);      // → layar lanjutkan/ulang
     } else if (rec?.status === 'completed') {
       setPriorProgress(rec);
       setResume('completed');     // → layar pilih review / kerjakan ulang
     } else {
       mulai('restart', qs, null, acak);
     }
   } else {
     mulai('restart', qs, null, acak);
   }
 };

 // Menentukan urutan soal lalu membuka layar pengerjaan.
 //   restart : pengerjaan baru -> urutan acak baru kalau BAB ini diacak
 //             (menghindari urutan pengerjaan sebelumnya)
 //   resume  : lanjutkan -> urutan yang tersimpan, bukan acak ulang
 //   review  : baca pembahasan / jawaban sendiri -> urutan asli
 const mulai = (jenis, qs = questions, progress = priorProgress, acak = babAcak) => {
   const susun = susunSoal(qs, {
     acakAktif: acak,
     jenis: jenis === 'resume' ? 'lanjut' : jenis === 'review' ? 'review' : 'baru',
     tersimpan: progress?.urutan,
     hindari: Array.isArray(progress?.urutan) ? progress.urutan : null,
   });
   urutanRef.current = idUrutan(susun);
   // Satu antrian simpan per pembukaan BAB (lihat lib/antrianSimpan): klik
   // cepat tidak lagi membuat beberapa catatan progres sekaligus, dan simpanan
   // lama tidak bisa menimpa yang baru.
   idProgresRef.current = progress?.id || null;
   antrianRef.current = buatAntrianSimpan(kirimProgres);
   setSoalJalan(susun);
   setResume(jenis);
   setParams((p) => {
     const n = new URLSearchParams(p);
     if (jenis === 'review') n.delete('kerja'); else n.set('kerja', '1');
     return n;
   }, { replace: true });
 };

 const idProgresRef = useRef(null);
 const antrianRef = useRef(null);
 const kirimProgres = async (patch) => {
   if (!user) return;
   if (!idProgresRef.current) {
     const ada = await pb
       .collection('soal_progress')
       .getFullList({ filter: `owner = '${user.id}' && chapter = '${chapterId}'`, sort: '-updated' });
     if (ada[0]) idProgresRef.current = ada[0].id;
   }
   if (idProgresRef.current) {
     await pb.collection('soal_progress').update(idProgresRef.current, patch);
   } else {
     const rec = await pb.collection('soal_progress').create({ owner: user.id, chapter: chapterId, ...patch });
     idProgresRef.current = rec.id;
   }
 };

 // Alamat yang sudah membawa BAB + mode "review" (mis. pintasan "lihat isi" di
 // Peta Konten) langsung membuka pembahasannya, tanpa harus menekan tombol lagi.
 // Sengaja HANYA untuk mode review: mode itu tidak menyentuh progress siapa pun,
 // sedangkan membuka mode "kerjakan" otomatis bisa membuat catatan pengerjaan
 // yang tidak diminta - misalnya saat halaman sekadar di-refresh.
 // Hanya berlaku untuk alamat yang SUDAH membawa pilihannya sejak halaman
 // dibuka. Siswa yang memilih "Review" dari dalam halaman tetap menekan tombol
 // mulai seperti biasa - alurnya tidak diubah.
 const awal = useRef({ mode, chapterId });
 const sudahAutoBuka = useRef(false);
 // Pengecualian: alamat dari halaman Mata Kuliah membawa buka=1 untuk mode
 // "kerjakan". Membuka di sini juga tidak menulis apa pun: catatan pengerjaan
 // baru dibuat saat siswa menjawab soal pertama (savePartial), dan BAB yang
 // tertunda/selesai tetap menampilkan layar pilihan lebih dulu.
 useEffect(() => {
   if (sudahAutoBuka.current) return;
   const bolehAuto = awal.current.mode === 'review' || (awal.current.mode === 'kerjakan' && bukaLangsung);
   if (!bolehAuto || awal.current.chapterId !== chapterId) return;
   if (mode !== awal.current.mode || !chapterId || !chapters.length) return;
   if (!chapters.some((c) => c.id === chapterId)) return; // BAB belum termuat / tidak boleh dilihat
   sudahAutoBuka.current = true;
   openChapter();
 }, [mode, chapterId, chapters]); // eslint-disable-line react-hooks/exhaustive-deps

 // Urutan ikut disimpan (hanya untuk BAB yang diacak) supaya "lanjutkan"
 // tidak mengacak ulang di tengah jalan.
 // Selalu ditulis (null kalau acak mati): urutan basi dari pengerjaan
 // sebelumnya tidak boleh bertahan lalu dipakai "lanjutkan" belakangan.
 const savePartial = (ans) => {
   if (!user || !antrianRef.current) return undefined;
   return antrianRef.current.simpan({ answers: ans, status: 'in_progress', urutan: babAcak ? urutanRef.current : null });
 };

 const submit = async ({ answers, score, gradedTotal }) => {
   if (!user) return;
   const ok = await antrianRef.current?.simpan({
     answers, score: gradedTotal === 0 ? TANPA_NILAI : score, status: 'completed', urutan: babAcak ? urutanRef.current : null,
   });
   if (!ok) throw new Error('Hasil belum tersimpan');
   setParams((p) => { const n = new URLSearchParams(p); n.delete('kerja'); return n; }, { replace: true });
   await bumpStreak(pb, user); // streak belajar harian 🔥
   // Jejak untuk "last activity" di Dashboard Activity admin.
   const namaBab = chapters.find((c) => c.id === chapterId)?.title || '';
   const namaMk = subjects.find((s) => s.id === subjectId)?.name || '';
   touchActivity(pb, user, `Mengerjakan latihan ${namaMk}${namaBab ? ` - BAB ${namaBab}` : ''} (${gradedTotal === 0 ? 'esai, tidak dinilai' : `nilai ${score}`})`);
 };

 // Layar Peringatan Resume Pengerjaan
 if (questions && priorProgress && resume === null) {
   return (
     <div className="min-h-screen bg-grid-soft">
       <Header />
       <div className="max-w-md mx-auto px-6 py-24">
         {dariBelajar && (
           <Link to={tautan.mataKuliah(subjectId, chapterId)} className="mb-4 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-stone-600 hover:text-maroon-600">
             <ArrowLeft size={15} aria-hidden /> Kembali ke daftar BAB
           </Link>
         )}
         <div className="text-center bg-alba-50 rounded-2xl border border-alba-200 p-8 shadow-card-hover animate-fade-in">
           <div className="w-16 h-16 bg-gold-100 text-gold-600 rounded-full flex items-center justify-center mx-auto mb-5">
             <History size={26} />
           </div>
           <h2 className="font-display text-xl font-semibold text-maroon-700 mb-2">Latihan ini belum selesai</h2>
           <p className="text-sm font-medium text-stone-600 mb-8 leading-relaxed">
             Jawabanmu yang terakhir sudah tersimpan. Lanjutkan dari situ, atau mulai lagi dari soal pertama (jawaban lama akan dihapus).
           </p>
           <div className="flex flex-col gap-3">
             <button
               onClick={() => mulai('resume')}
               className="w-full rounded-xl bg-maroon-600 text-alba-50 px-5 py-3.5 text-sm font-bold shadow-card hover:bg-maroon-700 transition-colors"
             >
               Lanjutkan Pengerjaan Sebelumnya
             </button>
             <button
               onClick={async () => {
                 mulai('restart');
                 await savePartial({});
               }}
               className="w-full rounded-xl border border-alba-300 text-stone-600 px-5 py-3.5 text-sm font-bold hover:bg-alba-100 transition-colors"
             >
               Hapus History &amp; Kerjakan dari Awal
             </button>
           </div>
         </div>
       </div>
     </div>
   );
 }

 // Layar Pilihan untuk BAB yang SUDAH selesai: review atau kerjakan ulang
 if (questions && resume === 'completed' && priorProgress) {
   return (
     <div className="min-h-screen bg-grid-soft">
       <Header />
       <div className="max-w-md mx-auto px-6 py-24">
         {dariBelajar && (
           <Link to={tautan.mataKuliah(subjectId, chapterId)} className="mb-4 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-stone-600 hover:text-maroon-600">
             <ArrowLeft size={15} aria-hidden /> Kembali ke daftar BAB
           </Link>
         )}
         <div className="text-center bg-alba-50 rounded-2xl border border-alba-200 p-8 shadow-card-hover animate-fade-in">
           <div className="w-16 h-16 bg-green-50 text-green-700 rounded-full flex items-center justify-center mx-auto mb-5">
             <ClipboardList size={26} />
           </div>
           <h2 className="font-display text-xl font-semibold text-maroon-700 mb-2">BAB Ini Sudah Kamu Selesaikan</h2>
           <p className="text-sm font-medium text-stone-600 mb-2 leading-relaxed">
             {semuaEsai(questions) || !adaNilai(priorProgress.score)
               ? 'Soal di BAB ini berupa esai, jadi tidak ada nilai.'
               : <>Nilai terakhirmu: <span className="font-bold text-maroon-600">{priorProgress.score ?? 0}</span>.</>}
             {' '}Mau lihat kembali jawabanmu, atau kerjakan ulang dari awal?
           </p>
           <div className="flex flex-col gap-3 mt-6">
             <button
               onClick={() => mulai('review')}
               className="w-full rounded-xl bg-maroon-600 text-alba-50 px-5 py-3.5 text-sm font-bold shadow-card hover:bg-maroon-700 transition-colors"
             >
               Lihat jawaban dan pembahasan saya
             </button>
             <button
               onClick={() => mulai('restart')}
               className="w-full rounded-xl border border-alba-300 text-stone-600 px-5 py-3.5 text-sm font-bold hover:bg-alba-100 transition-colors"
             >
               Kerjakan Ulang dari Awal
             </button>
           </div>
         </div>
       </div>
     </div>
   );
 }

 // Layar Utama Pengerjaan Ujian (atau Review)
 if (questions && soalJalan && resume !== null && resume !== 'completed') {
   const isReview = resume === 'review';
   return (
     <div className="min-h-screen bg-grid-soft">
       <Header />
       <div className="max-w-5xl mx-auto px-6 py-10">
         <QuestionRunner
           questions={soalJalan}
           mode={isReview ? 'review' : 'learning'}
           initialAnswers={(resume === 'resume' || isReview) ? priorProgress?.answers || {} : {}}
           initialIdx={resume === 'resume' ? 'belum-dijawab' : 0}
           konfirmasiKeluar={!isReview}
           onAnswerChange={savePartial}
           onExit={() => {
             setParams((p) => { const n = new URLSearchParams(p); n.delete('kerja'); n.delete('buka'); return n; }, { replace: true });
             if (dariBelajar) {
               navigate(tautan.mataKuliah(subjectId, chapterId));
               return;
             }
             setQuestions(null);
             setSoalJalan(null);
             setPriorProgress(null);
             setResume(null);
             setRefreshKey((k) => k + 1); // refresh progress bar
           }}
           onSubmit={submit}
         />
       </div>
     </div>
   );
 }

 // Layar Awal Pemilihan Bab
 return (
   <div className="min-h-screen bg-grid-soft">
     <Header />
     <div className="max-w-3xl mx-auto px-6 py-14">
       {dariBelajar && subjectId && (
         <Link to={tautan.mataKuliah(subjectId, chapterId)} className="mb-4 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-stone-600 hover:text-maroon-600">
           <ArrowLeft size={15} aria-hidden /> Kembali ke daftar BAB
         </Link>
       )}
       <GambarObjek utama src={GAMBAR.fitur.soalTiapBab} className="-ml-1 mb-4 h-20 w-20 animate-pop drop-shadow-[0_12px_16px_rgba(66,32,6,0.2)]" />
       <p className="text-maroon-600 font-bold tracking-[0.2em] text-xs mb-2 flex items-center gap-2">
         <ClipboardList size={14} />
         KERJAKAN SOAL TIAP BAB
       </p>
       <h1 className="font-display text-3xl font-semibold mb-2">Latihan Soal per BAB</h1>
       <p className="text-stone-600 font-medium mb-8">Pilih mata kuliah dan BAB, lalu kerjakan latihan soalnya secara bertahap, atau langsung baca pembahasannya dulu.</p>

       {enrolled && enrolled.length === 0 && (
         <div className="mb-6 flex items-start gap-3 rounded-2xl border border-gold-200 bg-gold-100/60 p-5 text-sm text-stone-700">
           <Lock size={16} className="text-gold-600 mt-0.5 shrink-0" />
           <p>Akunmu belum dipilihkan mata kuliah oleh admin. Hubungi admin agar mata kuliahmu diaktifkan.</p>
         </div>
       )}

       <div className="bg-alba-50 rounded-2xl border border-alba-200 p-8 shadow-card space-y-6">
         <div>
           <label className="block text-sm font-bold text-stone-700 mb-3">1. Pilih Mata Kuliah</label>
           <div className="grid sm:grid-cols-2 gap-2.5">
             {visibleSubjects.map((s) => {
               const prog = progressMap[s.id] || { done: 0, total: 0 };
               const pct = prog.total ? Math.round((prog.done / prog.total) * 100) : 0;
               const active = subjectId === s.id;
               return (
                 <button
                   key={s.id}
                   onClick={() => pickSubject(s.id)}
                   className={`text-left rounded-xl border p-4 transition-all ${
                     active ? 'border-maroon-600 bg-maroon-50' : 'border-alba-200 hover:border-maroon-200 hover:bg-alba-100/60'
                   }`}
                 >
                   <div className="flex items-center justify-between gap-2 mb-2">
                     <p className={`text-sm font-bold min-w-0 ${active ? 'text-maroon-700' : 'text-stone-700'}`}>{s.name}</p>
                     {<span className="text-[11px] font-bold text-maroon-500 shrink-0">{prog.done}/{prog.total}</span>}
                   </div>
                   {(
                     <div className="h-1.5 rounded-full bg-alba-200 overflow-hidden">
                       <div className="h-full bg-maroon-600 rounded-full transition-all" style={{ width: `${pct}%` }} />
                     </div>
                   )}
                 </button>
               );
             })}
             {visibleSubjects.length === 0 && enrolled?.length !== 0 && (
               <p className="text-sm text-stone-400 col-span-2">Belum ada mata kuliah tersedia.</p>
             )}
           </div>
         </div>

         {subjectId && (
           <div ref={babSectionRef} className="animate-fade-in scroll-mt-24 space-y-6">
             <div>
               <label className="block text-sm font-bold text-stone-700 mb-2">2. Pilih BAB Pembelajaran</label>
               <ChapterSelect
                 chapters={chapters}
                 value={chapterId}
                 onChange={setChapterId}
                 doneIds={doneChapters}
                 openSignal={subjectId}
                 placeholder="Pilih BAB yang mau kamu kerjakan..."
               />
             </div>

             <div>
               <label className="block text-sm font-bold text-stone-700 mb-2">3. Mau Ngapain di BAB Ini?</label>
               <div className="grid sm:grid-cols-2 gap-4">
                 <button
                   onClick={() => setMode('kerjakan')}
                   className={`rounded-xl border-2 p-4 text-left transition-all ${
                     mode === 'kerjakan'
                       ? 'border-maroon-600 bg-maroon-50'
                       : 'border-alba-200 hover:border-maroon-200 hover:bg-alba-100/60'
                   }`}
                 >
                   <span className="flex items-center gap-2.5 mb-1.5">
                     <span className={`inline-flex w-8 h-8 rounded-lg items-center justify-center ${mode === 'kerjakan' ? 'bg-maroon-600 text-alba-50' : 'bg-alba-100 text-stone-500'}`}>
                       <PencilLine size={15} />
                     </span>
                     <span className={`text-sm font-bold ${mode === 'kerjakan' ? 'text-maroon-700' : 'text-stone-700'}`}>Kerjakan Soal</span>
                   </span>
                   <p className="text-xs text-stone-500 leading-relaxed">Jawab satu per satu. Jawaban bebas diganti sampai kamu menekan &quot;Cek Jawaban&quot;.</p>
                 </button>
                 <button
                   onClick={() => setMode('review')}
                   className={`rounded-xl border-2 p-4 text-left transition-all ${
                     mode === 'review'
                       ? 'border-maroon-600 bg-maroon-50'
                       : 'border-alba-200 hover:border-maroon-200 hover:bg-alba-100/60'
                   }`}
                 >
                   <span className="flex items-center gap-2.5 mb-1.5">
                     <span className={`inline-flex w-8 h-8 rounded-lg items-center justify-center ${mode === 'review' ? 'bg-maroon-600 text-alba-50' : 'bg-alba-100 text-stone-500'}`}>
                       <BookOpen size={15} />
                     </span>
                     <span className={`text-sm font-bold ${mode === 'review' ? 'text-maroon-700' : 'text-stone-700'}`}>Review Pembahasan</span>
                   </span>
                   <p className="text-xs text-stone-500 leading-relaxed">Langsung baca soal, kunci jawaban, dan pembahasannya tanpa harus mengerjakan dulu.</p>
                 </button>
               </div>
             </div>

             <div className="pt-4 border-t border-alba-200">
               <button
                 disabled={!chapterId || !mode || membuka}
                 onClick={openChapter}
                 className="w-full rounded-xl bg-maroon-600 text-alba-50 font-bold py-3.5 shadow-card hover:bg-maroon-700 disabled:opacity-40 transition-colors"
               >
                 {membuka ? 'Membuka…' : mode === 'review' ? 'Buka Pembahasan Sekarang' : 'Mulai Latihan Sekarang'}
               </button>
               {(!chapterId || !mode) && (
                 <p className="text-[11px] text-stone-400 mt-2 text-center">Pilih BAB dan mode dulu untuk memulai.</p>
               )}
             </div>
           </div>
         )}
       </div>
     </div>
   </div>
 );
}
