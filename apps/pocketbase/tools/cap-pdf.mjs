// Mencap nama pembeli di setiap halaman PDF. Dipanggil pb_hooks/olimp-catatan-lib.js:
//   node cap-pdf.mjs asli.pdf hasil.pdf '{"nama":"..","email":"..","nomor":".."}'
// Mencetak "OK" kalau berhasil.
import { readFile, writeFile } from 'node:fs/promises';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';

const [, , asal, tujuan, data] = process.argv;

// Font bawaan PDF hanya punya huruf Latin; huruf lain diganti supaya tidak gagal.
const aman = (s) => String(s || '').normalize('NFKD').replace(/[^\x20-\x7e]/g, (c) => (/\p{M}/u.test(c) ? '' : '?')).trim();

try {
  const siapa = JSON.parse(data);
  const nama = aman(siapa.nama);
  const email = aman(siapa.email);
  const doc = await PDFDocument.load(await readFile(asal));
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const tegas = `Milik ${[nama, email, aman(siapa.nomor)].filter(Boolean).join(' - ')}. Dilarang disebarluaskan.`;
  const warna = rgb(0.55, 0, 0);

  for (const page of doc.getPages()) {
    const kotak = page.getCropBox();
    const putar = ((page.getRotation().angle % 360) + 360) % 360;
    const lebar = putar % 180 ? kotak.height : kotak.width;
    const tinggi = putar % 180 ? kotak.width : kotak.height;
    // (x, y) menurut halaman seperti yang terlihat -> koordinat asli PDF.
    const titik = (x, y) => {
      const [a, b] = { 0: [x, y], 90: [kotak.width - y, x], 180: [kotak.width - x, kotak.height - y], 270: [y, kotak.height - x] }[putar] || [x, y];
      return { x: kotak.x + a, y: kotak.y + b };
    };
    const tulis = (teks, x, y, size, sudut, opacity) =>
      page.drawText(teks, { ...titik(x, y), size, font, color: warna, opacity, rotate: degrees(sudut + putar) });

    const besar = Math.min(lebar, tinggi) / 24;
    const jarakX = Math.max(font.widthOfTextAtSize(nama, besar), font.widthOfTextAtSize(email, besar)) + besar * 3;
    const jarakY = besar * 5.5;
    const rad = Math.PI / 6;
    const jauh = Math.hypot(lebar, tinggi) / 2 + jarakX;
    let baris = 0;
    for (let v = -jauh; v <= jauh; v += jarakY, baris += 1) {
      for (let u = -jauh - (baris % 2) * (jarakX / 2); u <= jauh; u += jarakX) {
        [nama, email].forEach((teks, i) => {
          const w = v - i * besar * 1.25;
          const x = lebar / 2 + u * Math.cos(rad) - w * Math.sin(rad);
          const y = tinggi / 2 + u * Math.sin(rad) + w * Math.cos(rad);
          if (x > -jarakX && x < lebar + besar && y > -jarakX && y < tinggi + besar) tulis(teks, x, y, besar, 30, 0.16);
        });
      }
    }

    const kecil = Math.min(9, (lebar - 24) / font.widthOfTextAtSize(tegas, 1));
    tulis(tegas, (lebar - font.widthOfTextAtSize(tegas, kecil)) / 2, 8, kecil, 0, 0.75);
  }

  doc.setSubject(tegas);
  await writeFile(tujuan, await doc.save());
  process.stdout.write('OK');
} catch (err) {
  process.stdout.write(`GAGAL ${/encrypted/i.test(err?.message) ? 'PDF-nya terkunci password. Simpan ulang tanpa password.' : err?.message || err}`);
}
