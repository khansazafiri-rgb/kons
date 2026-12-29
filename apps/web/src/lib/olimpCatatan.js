// Catatan Web Olimp: panggilan ke server dan pemecah PDF jadi gambar.

export const ambilKatalog = (klien) => klien.send('/api/olimp/catatan-katalog', { method: 'GET' });

export const ambilCatatan = (klien, id) => klien.send(`/api/olimp/catatan/${id}`, { method: 'GET' });

// Gambar halaman tidak punya tautan publik - diambil dengan token login.
export async function ambilHalaman(klien, id, signal) {
  const res = await fetch(klien.buildURL(`/api/olimp/catatan-halaman/${id}`), {
    headers: { Authorization: klien.authStore.token },
    signal,
  });
  if (!res.ok) throw new Error('Halaman gagal dimuat.');
  return res.blob();
}

const keBlob = (canvas) =>
  new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Gagal membuat gambar.'))), 'image/jpeg', 0.85);
  });

const kanvas = (lebar, tinggi) => {
  const c = document.createElement('canvas');
  c.width = Math.round(lebar);
  c.height = Math.round(tinggi);
  const ctx = c.getContext('2d');
  // JPEG tidak punya transparansi: tanpa latar putih, halaman jadi hitam.
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
};

// Pecah PDF menjadi satu gambar per halaman, di browser admin.
// pdf.js dimuat hanya saat dibutuhkan supaya peserta tidak ikut mengunduhnya.
export async function pecahPdf(file, onHalaman) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  // eslint-disable-next-line import/no-unresolved -- akhiran ?url milik Vite
  const worker = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;

  const tugas = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await tugas.promise;
  try {
    for (let i = 1; i <= doc.numPages; i += 1) {
      const page = await doc.getPage(i);
      const asli = page.getViewport({ scale: 1 });
      // Sisi terpanjang 1600px: tajam di laptop, masih ringan di HP.
      const viewport = page.getViewport({ scale: 1600 / Math.max(asli.width, asli.height) });
      const c = kanvas(viewport.width, viewport.height);
      await page.render({ canvasContext: c.getContext('2d'), viewport }).promise;
      await onHalaman(await keBlob(c), i, doc.numPages);
    }
  } finally {
    await tugas.destroy();
  }
}

// Sampul kecil dari halaman pertama.
export async function buatSampul(blob) {
  const img = await createImageBitmap(blob);
  const c = kanvas(480, (img.height / img.width) * 480);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  img.close();
  return keBlob(c);
}
