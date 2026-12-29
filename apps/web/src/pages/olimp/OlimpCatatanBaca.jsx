import React, { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import OlimpShell from '@/components/olimp/OlimpShell';
import { useOlimpAuth } from '@/context/OlimpAuthContext';
import { ensureOlimpDevice } from '@/lib/olimp';
import { ambilCatatan, ambilHalaman } from '@/lib/olimpCatatan';

// PEMBACA CATATAN
//
// Halaman digambar ke <canvas> lengkap dengan nama pembacanya, tanpa tombol
// unduh, tanpa menu klik kanan, dan kosong saat dicetak. Ini membuat menyalin
// jadi repot dan bisa dilacak - BUKAN mustahil: tangkapan layar tidak bisa
// dicegah oleh web mana pun.

function tandaAir(ctx, lebar, tinggi, teks) {
  ctx.save();
  ctx.globalAlpha = 0.13;
  ctx.fillStyle = '#8E0100';
  ctx.font = `600 ${Math.round(lebar / 38)}px sans-serif`;
  ctx.translate(lebar / 2, tinggi / 2);
  ctx.rotate(-Math.PI / 6);
  const langkahX = ctx.measureText(teks).width + lebar / 10;
  const langkahY = tinggi / 5;
  const jauh = Math.max(lebar, tinggi);
  for (let y = -jauh, baris = 0; y <= jauh; y += langkahY, baris += 1) {
    for (let x = -jauh - (baris % 2) * (langkahX / 2); x <= jauh; x += langkahX) ctx.fillText(teks, x, y);
  }
  ctx.restore();
}

function Halaman({ klien, id, nomor, teks }) {
  const wadah = useRef(null);
  const canvas = useRef(null);
  const [dekat, setDekat] = useState(false);
  const [status, setStatus] = useState('muat');

  useEffect(() => {
    const pengamat = new IntersectionObserver(
      ([masuk]) => { if (masuk.isIntersecting) { setDekat(true); pengamat.disconnect(); } },
      { rootMargin: '900px 0px' },
    );
    pengamat.observe(wadah.current);
    return () => pengamat.disconnect();
  }, []);

  useEffect(() => {
    if (!dekat) return undefined;
    const batal = new AbortController();
    ambilHalaman(klien, id, batal.signal)
      .then(createImageBitmap)
      .then((img) => {
        const c = canvas.current;
        if (!c || batal.signal.aborted) return;
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0);
        tandaAir(ctx, c.width, c.height, teks);
        img.close();
        setStatus('jadi');
      })
      .catch(() => { if (!batal.signal.aborted) setStatus('gagal'); });
    return () => batal.abort();
  }, [dekat, klien, id, teks]);

  return (
    <div ref={wadah} className={`relative bg-white rounded-lg overflow-hidden shadow-card ${status === 'jadi' ? '' : 'aspect-[4/3]'}`}>
      <canvas ref={canvas} role="img" aria-label={`Halaman ${nomor}`} className={status === 'jadi' ? 'block w-full h-auto' : 'hidden'} />
      {status !== 'jadi' && (
        <p className="absolute inset-0 flex items-center justify-center text-sm text-stone-500">
          {status === 'gagal' ? `Halaman ${nomor} gagal dimuat. Muat ulang halaman ini.` : `Memuat halaman ${nomor}…`}
        </p>
      )}
    </div>
  );
}

export default function OlimpCatatanBaca() {
  const { noteId } = useParams();
  const sesi = useOlimpAuth();
  const [catatan, setCatatan] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!sesi.user?.id) return undefined;
    let hidup = true;
    setCatatan(null);
    setError('');
    (async () => {
      // Kunci 1 device yang sama dengan bank soal, supaya akun tidak dioper.
      const device = await ensureOlimpDevice(sesi);
      if (device.status === 'ditolak') {
        throw new Error('Akun ini terkunci di device lain. Kalau kamu ganti HP/laptop, minta admin melakukan Reset Device Olimp.');
      }
      return ambilCatatan(sesi.pbFor, noteId);
    })()
      .then((c) => hidup && setCatatan(c))
      .catch((e) => hidup && setError(e?.response?.message || e?.message || 'Gagal membuka catatan.'));
    return () => { hidup = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteId, sesi.user?.id]);

  if (!sesi.user?.id) {
    return <Navigate to={`/olimp/masuk?return_to=${encodeURIComponent(`/olimp/catatan/${noteId}`)}`} replace />;
  }

  const teks = `${sesi.user.name || ''} · ${sesi.user.email || ''}`;

  return (
    <OlimpShell>
      <div className="max-w-3xl mx-auto">
        <Link to="/olimp/catatan" className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-maroon-600 mb-4">
          <ArrowLeft size={13} /> Semua catatan
        </Link>
        {error && <p className="rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm px-4 py-3">{error}</p>}
        {!catatan && !error && <p className="text-sm text-stone-500">Memuat…</p>}
        {catatan && (
          <>
            <h1 className="font-display text-2xl font-semibold text-stone-800">{catatan.title}</h1>
            <p className="mt-1 mb-5 text-xs text-stone-500">{catatan.pages.length} halaman · khusus untuk {teks}</p>
            <div className="space-y-4 select-none print:hidden" onContextMenu={(e) => e.preventDefault()} onDragStart={(e) => e.preventDefault()}>
              {catatan.pages.map((p, i) => (
                <Halaman key={p.id} klien={sesi.pbFor} id={p.id} nomor={i + 1} teks={teks} />
              ))}
            </div>
          </>
        )}
      </div>
    </OlimpShell>
  );
}
