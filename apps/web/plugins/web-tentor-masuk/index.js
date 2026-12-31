// Laman masuk web tentor (/tentor/masuk.html): kode email → buat kata sandi →
// pilih halaman. Laman tambahan; halaman web tentor yang asli tidak diubah.
// Gayanya dibaca langsung dari Style.html asli, jadi tampilannya ikut ke mana pun
// tampilan asli berubah.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SINI = dirname(fileURLToPath(import.meta.url));
const GAYA = join(SINI, '../../../../apps-script/absensi-gaji/Style.html');

export function rakit() {
  // Style asli belum mengenal kolom kata sandi: samakan dengan kolom email.
  const gaya = readFileSync(GAYA, 'utf8').replaceAll('input[type=email]', 'input:is([type=email],[type=password])');
  const bagian = readFileSync(join(SINI, 'masuk.html'), 'utf8').split('<!--GAYA-->');
  if (bagian.length !== 2) throw new Error('web-tentor-masuk: penanda <!--GAYA--> harus ada tepat satu');
  return bagian.join(gaya);
}

export default function webTentorMasuk() {
  return {
    name: 'web-tentor-masuk',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'tentor/masuk.html', source: rakit() });
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!/^\/tentor\/masuk\.html(\?|$)/.test(req.url)) return next();
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.end(rakit());
      });
    },
  };
}
