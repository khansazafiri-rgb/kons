// Pemeriksaan penulis Excel dan baris biodata (src/lib/xlsx.js, biodataBaris.js).
// Jalankan: npm run check:xlsx
//
// Tidak membuka Excel sungguhan, jadi yang dibuktikan di sini adalah hal-hal
// yang paling sering membuat Excel menolak atau salah membaca berkas:
// struktur ZIP (CRC dibandingkan dengan zlib milik Node), karakter terlarang
// di XML, nama lembar, urutan elemen, dan teks yang tidak boleh jadi rumus.
import { crc32 as crcNode } from 'node:zlib';
import { buatXlsx, crc32, escXml, hurufKolom, namaLembarAman } from '../src/lib/xlsx.js';
import { lembarOlimp, lembarSiswa, waktuWib } from '../src/lib/biodataBaris.js';

let lulus = 0;
let gagal = 0;
const cek = (kondisi, pesan) => {
  if (kondisi) lulus += 1;
  else { gagal += 1; console.log('GAGAL ' + pesan); }
};
const dec = new TextDecoder();

// Pembaca ZIP sederhana berdasarkan central directory - sengaja ditulis
// terpisah dari penulisnya supaya salah paham yang sama tidak lolos dua kali.
function bacaZip(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let e = bytes.length - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e -= 1;
  if (e < 0) return null;
  const jumlah = dv.getUint16(e + 10, true);
  let p = dv.getUint32(e + 16, true);
  const hasil = [];
  for (let i = 0; i < jumlah; i += 1) {
    if (dv.getUint32(p, true) !== 0x02014b50) return null;
    const crc = dv.getUint32(p + 16, true);
    const ukuran = dv.getUint32(p + 24, true);
    const panjangNama = dv.getUint16(p + 28, true);
    const posisiLokal = dv.getUint32(p + 42, true);
    const nama = dec.decode(bytes.subarray(p + 46, p + 46 + panjangNama));
    if (dv.getUint32(posisiLokal, true) !== 0x04034b50) return null;
    const namaLokal = dv.getUint16(posisiLokal + 26, true);
    const mulai = posisiLokal + 30 + namaLokal;
    hasil.push({ nama, crc, ukuran, isi: bytes.subarray(mulai, mulai + ukuran) });
    p += 46 + panjangNama;
  }
  return hasil;
}

// 1. Dasar-dasar
cek(crc32(new TextEncoder().encode('123456789')) === 0xcbf43926, 'CRC-32 nilai baku "123456789"');
cek(hurufKolom(0) === 'A' && hurufKolom(25) === 'Z' && hurufKolom(26) === 'AA' && hurufKolom(701) === 'ZZ' && hurufKolom(702) === 'AAA',
  'huruf kolom A, Z, AA, ZZ, AAA');
cek(escXml('a&b<c>"d"\u0000\u0001\u000B\u001F\uFFFE') === 'a&amp;b&lt;c&gt;&quot;d&quot;', 'karakter terlarang XML dibuang, lainnya di-escape');
cek(escXml('baris\nbaru\tdan tab') === 'baris\nbaru\tdan tab', 'baris baru dan tab dipertahankan');

// 2. Nama lembar
cek(namaLembarAman('Peserta [Olimp]: ?*/\\') === 'Peserta -Olimp-- ----', 'karakter terlarang di nama lembar diganti');
cek(namaLembarAman('x'.repeat(50)).length === 31, 'nama lembar paling panjang 31');
cek(namaLembarAman('') === 'Lembar', 'nama lembar kosong diberi nama bawaan');
cek(namaLembarAman("'abc'") === 'abc', 'tanda petik di tepi nama dibuang');
cek(namaLembarAman('Data', ['data']) === 'Data (2)', 'nama kembar (tanpa beda huruf besar) dibuat unik');

// 3. Berkas hasil: ZIP sah, isi lengkap
const ganas = [
  [1, 'Aisyah Rahma', '081234567890'],
  [2, '=HYPERLINK("http://jahat.example","klik")', '+6281234567890'],
  [3, 'Tanda "kutip" & <tag>', '0812-3456'],
  [4, 'Kontrol\u0000\u0001 hilang', '00123'],
  [5, '', null],
];
const bytes = buatXlsx([
  { nama: 'Siswa PCV', kolom: [{ judul: 'No', lebar: 6 }, { judul: 'Nama', lebar: 30 }, { judul: 'WhatsApp' }], baris: ganas },
  { nama: 'Siswa PCV', kolom: [{ judul: 'A' }], baris: [] },
], new Date(2026, 11, 19, 10, 20, 30));
const zip = bacaZip(bytes);
cek(Array.isArray(zip), 'ZIP terbaca lewat central directory');
const nama = (zip || []).map((z) => z.nama);
['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml',
  'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet2.xml'].forEach((n) => cek(nama.includes(n), `berkas ${n} ada`));
(zip || []).forEach((z) => {
  cek(crcNode(z.isi) === z.crc, `CRC ${z.nama} cocok dengan zlib Node`);
  cek(z.isi.length === z.ukuran, `ukuran ${z.nama} cocok`);
});

const isi = (n) => dec.decode((zip || []).find((z) => z.nama === n)?.isi || new Uint8Array());
const lembar1 = isi('xl/worksheets/sheet1.xml');
const buku = isi('xl/workbook.xml');

cek(!/<f[ >]/.test(lembar1), 'tidak ada satu pun sel rumus (<f>)');
cek(lembar1.includes('<is><t xml:space="preserve">=HYPERLINK(&quot;http://jahat.example&quot;,&quot;klik&quot;)</t></is>'),
  'teks yang diawali "=" tetap teks');
cek(lembar1.includes('<c r="C2" t="inlineStr"><is><t xml:space="preserve">081234567890</t></is></c>'),
  'nomor WhatsApp berawalan 0 tetap teks, nol tidak hilang');
cek(lembar1.includes('+6281234567890'), 'nomor berawalan + tetap teks');
cek(lembar1.includes('Kontrol hilang'), 'karakter kontrol di dalam teks dibuang');
cek(!/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(lembar1), 'tidak ada karakter kontrol terlarang di XML lembar');
cek(lembar1.includes('r="A6"') && !lembar1.includes('r="B6"') && !lembar1.includes('r="C6"'),
  'isian kosong/null tidak menulis sel (hanya nomor di A6)');
cek(lembar1.includes('<c r="A2"><v>1</v></c>'), 'angka ditulis sebagai angka');
cek(lembar1.includes('<autoFilter ref="A1:C6"/>'), 'filter mencakup baris judul sampai baris data terakhir');
cek(lembar1.includes('state="frozen"'), 'baris judul dibekukan');
const urutan = ['<sheetViews', '<sheetFormatPr', '<cols>', '<sheetData>', '<autoFilter'].map((t) => lembar1.indexOf(t));
cek(urutan.every((v, i) => v >= 0 && (i === 0 || v > urutan[i - 1])), 'urutan elemen lembar sesuai spesifikasi');
cek(lembar1.includes('tabSelected="1"') && !isi('xl/worksheets/sheet2.xml').includes('tabSelected'),
  'hanya lembar pertama yang terpilih (kalau semua terpilih, Excel membuka mode kelompok)');
cek(buku.includes('name="Siswa PCV"') && buku.includes('name="Siswa PCV (2)"'), 'dua lembar bernama sama dibuat unik di workbook');
cek(buku.includes("'Siswa PCV (2)'!$A$1:$A$1"), 'nama terdefinisi filter memakai nama lembar yang sudah unik');

// Teks panjang dipotong di batas Excel (32767), bukan membuat berkas rusak.
{
  const b = bacaZip(buatXlsx([{ nama: 'Besar', kolom: [{ judul: 'x' }], baris: [['y'.repeat(40000)]] }]));
  const x = dec.decode(b.find((z) => z.nama === 'xl/worksheets/sheet1.xml').isi);
  const panjang = (x.match(/y{100,}/) || [''])[0].length;
  cek(panjang === 32767, `teks 40000 karakter dipotong jadi 32767 (${panjang})`);
}

// Tanpa lembar = galat jelas, bukan berkas kosong
{
  let galat = false;
  try { buatXlsx([]); } catch (_) { galat = true; }
  cek(galat, 'tanpa lembar melempar galat');
}

// 4. Baris biodata
cek(waktuWib('2026-12-19 03:20:11.000Z') === '2026-12-19 10:20', 'waktu WIB dari format PocketBase');
cek(waktuWib('2026-12-19 18:30:00.000Z') === '2026-12-20 01:30', 'waktu WIB melewati tengah malam');
cek(waktuWib('2026-12-19 18:30:00.000Z', false) === '2026-12-20', 'tanggal saja');
cek(waktuWib('') === '' && waktuWib(null) === '' && waktuWib('bukan tanggal') === '', 'tanggal kosong/rusak jadi kosong');

{
  const lembar = lembarSiswa(
    [
      { id: 'b', name: 'Budi', userId: 'budi01', email: 'budi@x.id', phone: '0812', asalKuliah: 'FK UNAIR', semester: 3, studentType: 'web', kelas: 'k1', teachingSubjects: ['m1', 'm2', 'hilang'], activeUntil: '2027-01-31 00:00:00.000Z', deviceIds: ['d1', 'd2'], created: '2026-11-01 00:00:00.000Z' },
      { id: 'a', name: 'Ani', email: 'ani@x.id', signupPending: true, deviceIds: [] },
      { id: 'c', name: 'Citra', email: 'c@x.id', disabled: true },
    ],
    { namaMk: new Map([['m1', 'Anatomi'], ['m2', 'Fisiologi']]), namaKelas: new Map([['k1', 'Kelas Semester 3']]) },
  );
  cek(lembar.baris.length === 3 && lembar.baris.every((b) => b.length === lembar.kolom.length), 'baris siswa selebar kolom');
  cek(lembar.baris.map((b) => b[1]).join() === 'Ani,Budi,Citra', 'siswa diurutkan menurut nama');
  const budi = lembar.baris[1];
  cek(budi[9] === 'Anatomi, Fisiologi', 'mata kuliah dipetakan ke nama, id tak dikenal dibuang');
  cek(budi[8] === 'Kelas Semester 3' && budi[7] === 'Student - Web' && budi[6] === 3, 'kelas, tipe akun, semester');
  cek(budi[10] === '2027-01-31' && budi[14] === 2, 'aktif sampai dan jumlah device');
  cek(lembar.baris[0][11] === 'Menunggu ACC' && budi[11] === 'Aktif' && lembar.baris[2][11] === 'Nonaktif', 'status siswa');
  cek(lembar.baris[0][6] === '' && lembar.baris[0][5] === '', 'isian kosong tetap kosong, bukan "undefined"');
  const json = JSON.stringify(lembar.baris);
  cek(!/undefined|null|NaN/.test(json), 'tidak ada undefined/null/NaN di baris');
}

{
  const lembar = lembarOlimp(
    [
      { id: 'o2', name: 'Dewi', email: 'd@x.id', whatsapp: '0856', asalKampus: 'UNPAD', semester: 5, angkatan: '2023', plan: 'p1', status: 'active', minatLomba: ['IMO', 'RMO'], packageIds: ['x', 'y', 'z'], approvedBy: 'Admin', approvedAt: '2026-12-01 01:00:00.000Z' },
      { id: 'o1', name: 'Eko', email: 'e@x.id', status: 'lomba' },
    ],
    {
      plans: [{ id: 'p1', name: 'Paket Intensif' }],
      devices: [
        { user: 'o2', deviceName: 'Windows · Chrome', status: 'active' },
        { user: 'o2', deviceName: 'Lama', status: 'inactive' },
      ],
    },
  );
  cek(lembar.baris.every((b) => b.length === lembar.kolom.length), 'baris Olimp selebar kolom');
  const dewi = lembar.baris[0];
  cek(dewi[1] === 'Dewi' && dewi[7] === 'Paket Intensif' && dewi[8] === 'Aktif', 'paket langganan dan status Olimp');
  cek(dewi[10] === 'IMO, RMO' && dewi[11] === 3, 'minat lomba dan jumlah paket soal');
  cek(dewi[12] === 'Windows · Chrome', 'hanya perangkat aktif yang dicantumkan');
  cek(dewi[14] === '2026-12-01 08:00', 'disetujui pada dalam WIB');
  cek(lembar.baris[1][8] === 'Akun lomba', 'status akun lomba');
  cek(!/undefined|null|NaN/.test(JSON.stringify(lembar.baris)), 'tidak ada undefined/null/NaN di baris Olimp');
}

// 5. Tidak ada kolom yang bocorkan rahasia
{
  const semuaJudul = [...lembarSiswa([]).kolom, ...lembarOlimp([]).kolom].map((k) => k.judul.toLowerCase()).join(' ');
  ['password', 'sandi', 'token', 'fingerprint', 'sidik'].forEach((kata) => cek(!semuaJudul.includes(kata), `tidak ada kolom "${kata}"`));
}

console.log(`${lulus} lulus, ${gagal} gagal`);
if (gagal > 0) process.exit(1);
