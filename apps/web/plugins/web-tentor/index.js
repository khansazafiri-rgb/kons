// WEB TENTOR: halaman absensi, evaluasi, panel HRD, dan dashboard tentor dengan
// tampilan ASLI-nya (kaca gelap/terang). Sumber tampilannya tetap satu, yaitu
// berkas HTML di apps-script/; di sini hanya ditempel ke server PocketBase lewat
// jembatan.js. Halamannya berdiri sendiri, tidak memuat React / CSS web siswa.
//
//   /tentor/absensi.html   /tentor/hrd.html
//   /tentor/evaluasi.html  /tentor/dashboard.html
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SINI = dirname(fileURLToPath(import.meta.url));
const ASAL = join(SINI, '../../../../apps-script');

// Kalimat yang masih menyebut spreadsheet, dan sedikit perilaku yang bergantung
// pada Google. Teks asal yang tidak ketemu membuat build gagal, supaya
// perubahan di apps-script/ tidak diam-diam menghilangkan penggantinya.
export const HALAMAN = {
  absensi: { berkas: 'absensi-gaji/Index.html', judul: 'Absensi Tentor', ganti: [] },
  evaluasi: { berkas: 'absensi-gaji/Evaluasi.html', judul: 'Evaluasi Kelas', ganti: [] },
  hrd: {
    berkas: 'absensi-gaji/Hrd.html',
    judul: 'Panel HRD',
    ganti: [
      ['Hanya pemilik &amp; Editor spreadsheet absensi yang bisa masuk. Kode', 'Hanya email yang diberi akses HRD yang bisa masuk. Kode'],
      ['id="akSheet" target="_blank"', 'id="akSheet"'],
      ['📊 Buka spreadsheet absensi', '⚙️ Tarif, akses, pelanggaran & impor'],
      ['Pelanggaran, Penghargaan, tarif, pengaturan, dan ganti email tentor tetap diubah langsung di spreadsheet.',
        'Email tentor diganti di Staff Database.'],
      ['Baris dihapus permanen dari spreadsheet, foto bukti dipindah ke Trash Drive.', 'Absen dan foto buktinya dihapus permanen.'],
      ['Buka di Drive', 'Buka file'],
      // bukti dibuka sebagai blob karena filenya dilindungi login
      ['/^(https?:\\/\\/|\\/)/.test(', '/^(https?:\\/\\/|\\/|blob:)/.test('],
      // tautan "Bukti" di laporan Google Sheets: ?absen=<ID>
      ["isiPeriode($('rPeriode'), info.periodeAktif, false);", `isiPeriode($('rPeriode'), info.periodeAktif, false);
  const cariAwal = new URLSearchParams(location.search).get('absen');
  if (cariAwal) { st.status = 'Semua'; st.periode = $('fPeriode').value = ''; st.cari = $('fCari').value = cariAwal; }`],
    ],
  },
  dashboard: {
    berkas: 'dashboard-tentor/Index.html',
    judul: 'Dashboard Tentor',
    ganti: [
      ['Kode 6 digit dikirim ke email yang terdaftar di sheet Akses.', 'Kode 6 digit dikirim ke email yang diberi akses.'],
      ['<a class="btn btn-ghost" target="_blank" rel="noopener" style="margin-bottom:10px" href="', '<a class="btn btn-ghost" style="margin-bottom:10px" href="'],
      ['Buka spreadsheet dan atur akses', 'Atur akses dan setelan'],
    ],
  },
};

function gantiSekali(teks, dari, ke, nama) {
  const bagian = teks.split(dari);
  if (bagian.length !== 2) throw new Error(`web-tentor: "${dari.slice(0, 60)}" ditemukan ${bagian.length - 1}x di ${nama}, harusnya 1x`);
  return bagian.join(ke);
}

export function rakit(nama) {
  const h = HALAMAN[nama];
  let html = readFileSync(join(ASAL, h.berkas), 'utf8');
  h.ganti.forEach(([dari, ke]) => { html = gantiSekali(html, dari, ke, h.berkas); });
  const gaya = readFileSync(join(ASAL, dirname(h.berkas), 'Style.html'), 'utf8');
  html = gantiSekali(html, "<?!= include('Style'); ?>", `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="robots" content="noindex, nofollow">
  <title>${h.judul} — PCV Classroom</title>
  <link rel="icon" href="/favicon.ico">
${gaya}`, h.berkas);
  // Kode halaman ditahan sampai jembatan selesai mengambil data awalnya (BOOT).
  const jembatan = readFileSync(join(SINI, 'jembatan.js'), 'utf8').replaceAll('__HALAMAN__', nama);
  html = gantiSekali(html, '<script>\nconst BOOT = <?!= boot ?>;', '<script type="text/plain" id="kodeHalaman">\nconst BOOT = window.PCV_BOOT;', h.berkas);
  html = gantiSekali(html, '</body>', `<script>\n${jembatan}</script>\n</body>`, h.berkas);
  if (html.includes('<?')) throw new Error(`web-tentor: sisa kode templat di ${h.berkas}`);
  return html;
}

export default function webTentor() {
  return {
    name: 'web-tentor',
    generateBundle() {
      Object.keys(HALAMAN).forEach((n) => this.emitFile({ type: 'asset', fileName: `tentor/${n}.html`, source: rakit(n) }));
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = /^\/tentor\/([a-z]+)\.html(\?|$)/.exec(req.url);
        if (!m || !HALAMAN[m[1]]) return next();
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.end(rakit(m[1]));
      });
    },
  };
}
