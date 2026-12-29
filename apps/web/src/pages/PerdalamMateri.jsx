import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpenText, Lock } from 'lucide-react';
import Header, { fetchEnrolledSubjectIds } from '@/components/Header';
import { ambilBatas, boleh as bolehBuka } from '@/lib/les';
import pb from '@/lib/pocketbaseClient';
import useUrlState from '@/lib/useUrlState';
import { filterLatihan, filterTampilMateri, gabung } from '@/lib/chapterScope';
import { useAuth } from '@/context/AuthContext';
import ChapterSelect from '@/components/ChapterSelect';
import GambarObjek from '@/components/GambarObjek';
import { GAMBAR } from '@/lib/gambar';

export default function PerdalamMateri() {
 const { user, role } = useAuth();
 const navigate = useNavigate();
 const [subjects, setSubjects] = useState([]);
 // Pilihan disimpan di URL supaya refresh tidak melempar balik ke daftar awal.
 const [subjectId, setSubjectId] = useUrlState('subject', '');
 const [chapters, setChapters] = useState([]);
 const [chapterId, setChapterId] = useUrlState('chapter', '');
 const mkSebelumnya = useRef(subjectId);
 const [progressMap, setProgressMap] = useState({}); // { subjectId: { done, total } }
 const [doneChapters, setDoneChapters] = useState(new Set());
 const [enrolled, setEnrolled] = useState(null); // null=tanpa batasan, []=belum dipilihkan, [..]=boleh
 const [pptUrl, setPptUrl] = useState(''); // URL PPT BAB terpilih (di-prefetch agar bisa dibuka saat klik "Pelajari")

 // Auto-scroll ringan: pilih mata kuliah -> turun ke pemilih BAB. BAB kini
 // berupa dropdown ringkas sehingga tombol "Pelajari" selalu terlihat.
 const babSectionRef = useRef(null);
 const scrollToRef = (ref) => setTimeout(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
 const pickSubject = (id) => { setSubjectId(id); scrollToRef(babSectionRef); };

 // Pembatasan akses: siswa hanya bisa membuka mata kuliah yang dipilihkan admin.
 // Diambil FRESH dari server (bukan dari sesi login yang bisa basi).
 useEffect(() => {
   let alive = true;
   fetchEnrolledSubjectIds(pb, user, role).then((ids) => { if (alive) setEnrolled(ids); });
   return () => { alive = false; };
 }, [user, role]);

 const visibleSubjects = useMemo(
   () => (enrolled ? subjects.filter((s) => enrolled.includes(s.id)) : subjects),
   [subjects, enrolled]
 );

 // Progress bar per mata kuliah: % BAB yang sudah selesai dibaca
 useEffect(() => {
   (async () => {
     const subs = await pb.collection('subjects').getFullList({ sort: 'order' });
     setSubjects(subs);
     try {
       // BAB yang di-hide tidak dihitung sebagai bagian dari progress siswa.
       // Yang dipakai di sini penyembunyian khusus Baca PPT - BAB yang
       // cuma disembunyikan dari halaman soal tetap ikut dihitung di sini.
       const allChapters = await pb.collection('chapters').getFullList({ filter: gabung(filterTampilMateri(), filterLatihan()), fields: 'id,subject' });
       const batas = await ambilBatas(user, role);
       const bisa = allChapters.filter((c) => bolehBuka(batas, c.subject, c.id, 'ppt'));
       const totals = {};
       bisa.forEach((c) => { totals[c.subject] = (totals[c.subject] || 0) + 1; });
       let doneSet = new Set();
       if (pb.authStore.record?.id) {
         const prog = await pb
           .collection('materi_progress')
           .getFullList({ filter: `owner = '${pb.authStore.record.id}' && completed = true`, fields: 'chapter' });
         doneSet = new Set(prog.map((p) => p.chapter));
         setDoneChapters(doneSet);
       }
       const map = {};
       subs.forEach((s) => {
         const total = totals[s.id] || 0;
         const done = bisa.filter((c) => c.subject === s.id && doneSet.has(c.id)).length;
         map[s.id] = { done, total };
       });
       setProgressMap(map);
     } catch (e) {
       setProgressMap({});
     }
   })();
 }, []);

 useEffect(() => {
   if (!subjectId) return setChapters([]);
   // Yang menentukan di sini cuma tombol 👁 di "PPT Mata Kuliah"; BAB yang
   // disembunyikan dari Soal Tiap BAB TETAP tampil di sini selama PPT/videonya
   // memang mau dibaca siswa.
   const filter = gabung(pb.filter('subject = {:s}', { s: subjectId }), filterTampilMateri(), filterLatihan());
   Promise.all([pb.collection('chapters').getFullList({ sort: 'order', filter }), ambilBatas(user, role)]).then(([list, batas]) => {
     setChapters(list.filter((c) => bolehBuka(batas, subjectId, c.id, 'ppt')));
     // BAB pilihan hanya dikosongkan kalau mata kuliahnya BENAR-BENAR berganti.
     // Kalau tidak dijaga, BAB yang dipulihkan dari URL ikut terhapus tiap kali
     // halaman dibuka ulang.
     if (mkSebelumnya.current !== subjectId) {
       setChapterId('');
       mkSebelumnya.current = subjectId;
     }
   });
 }, [subjectId]); // eslint-disable-line react-hooks/exhaustive-deps

 // Prefetch URL PPT begitu BAB dipilih, supaya saat user menekan "Pelajari"
 // (gesture langsung) tab baru bisa dibuka seketika tanpa diblokir popup.
 useEffect(() => {
   setPptUrl('');
   if (!chapterId) return;
   let alive = true;
   pb.collection('ppt_files')
     .getFirstListItem(`chapter = '${chapterId}'`)
     .then((rec) => { if (alive) setPptUrl(pb.files.getURL(rec, rec.file)); })
     .catch(() => { if (alive) setPptUrl(''); });
   return () => { alive = false; };
 }, [chapterId]);

 const start = () => {
   if (!subjectId || !chapterId) return;
   if (enrolled && !enrolled.includes(subjectId)) {
     alert('Akun Anda tidak memiliki akses ke mata kuliah ini.');
     return;
   }
   if (!chapters.some((c) => c.id === chapterId)) {
     alert('BAB ini belum termasuk akses akunmu. Hubungi admin kalau ini keliru.');
     return;
   }
   // Langsung buka materi di tab baru dari gesture klik ini (tidak diblokir popup).
   // Kalau URL belum sempat ter-prefetch, halaman tujuan yang akan membukanya.
   let openedHere = false;
   if (pptUrl) {
     const w = window.open(pptUrl, '_blank', 'noopener,noreferrer');
     openedHere = !!w;
   }
   navigate(`/pembelajaran-ppt?subject=${subjectId}&chapter=${chapterId}`, {
     state: { pptOpened: openedHere },
   });
 };

 return (
   <div className="min-h-screen bg-paper">
     <Header />
     <div className="max-w-3xl mx-auto px-6 py-14">
       <GambarObjek utama src={GAMBAR.fitur.bacaPpt} className="-ml-1 mb-4 h-20 w-20 animate-pop drop-shadow-[0_12px_16px_rgba(66,32,6,0.2)]" />
       <p className="text-maroon-600 font-bold tracking-[0.2em] text-xs mb-2 flex items-center gap-2">
         <BookOpenText size={14} />
         BACA PPT
       </p>
       <h1 className="font-display text-3xl font-semibold mb-2">Pilih Materi Belajarmu</h1>
       <p className="text-stone-600 mb-8">Pilih mata kuliah dan BAB yang ingin kamu pelajari.</p>

       {enrolled && enrolled.length === 0 && (
         <div className="mb-6 flex items-start gap-3 rounded-2xl border border-gold-200 bg-gold-100/60 p-5 text-sm text-stone-700">
           <Lock size={16} className="text-gold-600 mt-0.5 shrink-0" />
           <p>Akunmu belum dipilihkan mata kuliah oleh admin. Hubungi admin agar mata kuliahmu diaktifkan.</p>
         </div>
       )}

       <div className="bg-alba-50 rounded-2xl border border-alba-200 shadow-card p-7 space-y-6">
         <div>
           <label className="block text-sm font-bold text-stone-700 mb-3">1. Mata Kuliah</label>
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
               <label className="block text-sm font-bold text-stone-700 mb-2">2. BAB</label>
               <ChapterSelect
                 chapters={chapters}
                 value={chapterId}
                 onChange={setChapterId}
                 doneIds={doneChapters}
                 openSignal={subjectId}
                 placeholder="Pilih BAB yang mau kamu pelajari..."
               />
             </div>

             <button
               disabled={!subjectId || !chapterId}
               onClick={start}
               className="w-full rounded-xl bg-maroon-600 text-alba-50 font-bold py-3.5 shadow-card disabled:opacity-40 hover:bg-maroon-700 transition-colors"
             >
               Pelajari
             </button>
           </div>
         )}
       </div>
     </div>
   </div>
 );
}
