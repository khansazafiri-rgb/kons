// Catatan Web Olimp: panggilan ke server, unduhan, dan pembaca sampul PDF.

export { hitungHarga, saranTambah } from '@/lib/hargaCatatan';
export { rupiah } from '@/lib/les';

// "Catatan 2" sebelum "Catatan 10".
export const urutJudul = (daftar, kolom) => [...daftar].sort((a, b) => a[kolom].localeCompare(b[kolom], 'id', { numeric: true }));
const rapi = (catatan) => ({ ...catatan, files: urutJudul(catatan.files, 'judul') });

export const ambilLomba = (klien) => klien.send('/api/olimp/catatan-lomba', { method: 'GET' }).then((r) => r.lomba);
export const ambilKatalog = (klien, slug) => klien.send('/api/olimp/catatan-katalog', { method: 'GET', query: { lomba: slug } })
  .then((d) => ({ ...d, catatan: urutJudul(d.catatan, 'title').map(rapi) }));
export const ambilPesanan = (klien) => klien.send('/api/olimp/catatan-pesanan', { method: 'GET' }).then((r) => r.orders.map((o) => ({ ...o, items: o.items.map(rapi) })));
export const kirimPesanan = (klien, body) => klien.send('/api/olimp/catatan-pesan', { method: 'POST', body });

export const STATUS_PESANAN = {
  menunggu: { teks: 'Menunggu konfirmasi', cls: 'bg-gold-100 border-gold-200 text-gold-600' },
  diterima: { teks: 'Diterima', cls: 'bg-emerald-50 border-emerald-200 text-emerald-700' },
  ditolak: { teks: 'Ditolak', cls: 'bg-red-50 border-red-200 text-red-700' },
};

// PDF tidak punya tautan publik: diambil dengan token login, dan sudah
// bertanda air dari server.
export async function unduhCatatan(klien, id, judul) {
  const res = await fetch(klien.buildURL(`/api/olimp/catatan-unduh/${id}`), {
    headers: { Authorization: klien.authStore.token },
  });
  if (!res.ok) {
    const isi = await res.json().catch(() => null);
    throw new Error(isi?.message || 'PDF gagal diunduh. Coba lagi.');
  }
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = `${judul.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'catatan'}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// Jumlah halaman dan gambar sampul dari halaman pertama, di browser admin.
// pdf.js dimuat hanya saat dibutuhkan supaya pembeli tidak ikut mengunduhnya.
export async function bacaPdf(file) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  // eslint-disable-next-line import/no-unresolved -- akhiran ?url milik Vite
  const worker = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;

  const tugas = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const doc = await tugas.promise;
    const page = await doc.getPage(1);
    const viewport = page.getViewport({ scale: 480 / page.getViewport({ scale: 1 }).width });
    const c = document.createElement('canvas');
    c.width = Math.round(viewport.width);
    c.height = Math.round(viewport.height);
    await page.render({ canvasContext: c.getContext('2d'), viewport }).promise;
    const sampul = await new Promise((resolve, reject) => {
      c.toBlob((b) => (b ? resolve(b) : reject(new Error('Gagal membuat sampul.'))), 'image/jpeg', 0.85);
    });
    return { halaman: doc.numPages, sampul };
  } finally {
    await tugas.destroy();
  }
}
