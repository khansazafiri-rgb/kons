// PENULIS BERKAS EXCEL (.xlsx) TANPA PAKET TAMBAHAN
//
// Dipakai untuk unduhan biodata di dashboard admin. Sengaja ditulis sendiri
// (sekitar 200 baris) dan bukan memasang pustaka Excel, karena:
//   - fitur ini memegang data pribadi siswa; satu dependensi baru berarti satu
//     lagi pihak luar yang kodenya ikut berjalan di halaman admin;
//   - cuma butuh satu hal: tabel teks dengan baris judul. Pustaka lengkap
//     membawa ratusan KB untuk kemampuan yang tidak dipakai.
//
// .xlsx hanyalah berkas ZIP berisi beberapa XML. Di sini ZIP-nya ditulis tanpa
// kompresi ("stored") - sah menurut spesifikasi, dan tabel teks sekecil ini
// memang tidak perlu dikompres.
//
// KEPUTUSAN PENTING: semua teks ditulis sebagai teks (`inlineStr`), tidak
// pernah sebagai rumus. Itu menutup dua masalah sekaligus yang selalu muncul di
// unduhan CSV:
//   1. nomor WhatsApp "0812..." tidak berubah jadi angka 812... (nol di depan
//      hilang) dan "+62..." tidak dibaca sebagai rumus;
//   2. isian yang diawali = + - @ (mis. nama yang diketik "=HYPERLINK(...)")
//      tidak dijalankan Excel sebagai rumus. Di CSV ini celah injeksi rumus
//      yang terkenal; di sini tidak mungkin terjadi.
//
// Berjalan di peramban dan di Node (dipakai skrip pemeriksaan).

const enc = new TextEncoder();

// ---------------------------------------------------------------------------
// CRC-32 (dibutuhkan format ZIP)
// ---------------------------------------------------------------------------
const TABEL_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) c = TABEL_CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// ---------------------------------------------------------------------------
// ZIP tanpa kompresi
// ---------------------------------------------------------------------------
// berkas: [{ nama: 'xl/workbook.xml', isi: Uint8Array }]
export function buatZip(berkas, waktu = new Date()) {
  // Format tanggal-jam DOS. Tahun paling awal yang sah 1980.
  const tahun = Math.max(1980, waktu.getFullYear());
  const dosJam = (waktu.getHours() << 11) | (waktu.getMinutes() << 5) | (waktu.getSeconds() >> 1);
  const dosTanggal = ((tahun - 1980) << 9) | ((waktu.getMonth() + 1) << 5) | waktu.getDate();

  const bagian = [];
  const pusat = [];
  let posisi = 0;

  berkas.forEach((b) => {
    const nama = enc.encode(b.nama);
    const crc = crc32(b.isi);
    const ukuran = b.isi.length;

    const lokal = new Uint8Array(30 + nama.length);
    const dv = new DataView(lokal.buffer);
    dv.setUint32(0, 0x04034b50, true); // tanda tangan "local file header"
    dv.setUint16(4, 20, true); // versi minimal
    dv.setUint16(6, 0x0800, true); // bendera: nama berkas UTF-8
    dv.setUint16(8, 0, true); // metode 0 = stored
    dv.setUint16(10, dosJam, true);
    dv.setUint16(12, dosTanggal, true);
    dv.setUint32(14, crc, true);
    dv.setUint32(18, ukuran, true); // ukuran terkompresi
    dv.setUint32(22, ukuran, true); // ukuran asli
    dv.setUint16(26, nama.length, true);
    dv.setUint16(28, 0, true); // tanpa field tambahan
    lokal.set(nama, 30);

    const entri = new Uint8Array(46 + nama.length);
    const dc = new DataView(entri.buffer);
    dc.setUint32(0, 0x02014b50, true); // tanda tangan "central directory"
    dc.setUint16(4, 20, true); // dibuat oleh
    dc.setUint16(6, 20, true); // versi minimal
    dc.setUint16(8, 0x0800, true);
    dc.setUint16(10, 0, true);
    dc.setUint16(12, dosJam, true);
    dc.setUint16(14, dosTanggal, true);
    dc.setUint32(16, crc, true);
    dc.setUint32(20, ukuran, true);
    dc.setUint32(24, ukuran, true);
    dc.setUint16(28, nama.length, true);
    // 30..45: field tambahan, komentar, disk, atribut - semua nol
    dc.setUint32(42, posisi, true); // posisi "local file header"
    entri.set(nama, 46);

    bagian.push(lokal, b.isi);
    pusat.push(entri);
    posisi += lokal.length + b.isi.length;
  });

  const ukuranPusat = pusat.reduce((n, p) => n + p.length, 0);
  const akhir = new Uint8Array(22);
  const da = new DataView(akhir.buffer);
  da.setUint32(0, 0x06054b50, true); // tanda tangan "end of central directory"
  da.setUint16(8, berkas.length, true);
  da.setUint16(10, berkas.length, true);
  da.setUint32(12, ukuranPusat, true);
  da.setUint32(16, posisi, true);

  const semua = [...bagian, ...pusat, akhir];
  const hasil = new Uint8Array(semua.reduce((n, p) => n + p.length, 0));
  let o = 0;
  semua.forEach((p) => { hasil.set(p, o); o += p.length; });
  return hasil;
}

// ---------------------------------------------------------------------------
// XML
// ---------------------------------------------------------------------------
const BATAS_SEL = 32767; // batas teks satu sel di Excel

// Karakter kontrol yang DILARANG XML 1.0. Satu saja di dalam sel, Excel menolak
// membuka berkasnya ("ditemukan konten yang tidak dapat dibaca"). Data isian
// pengguna bisa memuatnya (mis. hasil tempel dari PDF), jadi dibuang di sini.
// eslint-disable-next-line no-control-regex
const KONTROL_DILARANG = /[\u0000-\u0008\u000B\u000C\u000D\u000E-\u001F\uFFFE\uFFFF]/g;

export function escXml(teks) {
  return String(teks)
    .replace(KONTROL_DILARANG, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// 0 -> A, 25 -> Z, 26 -> AA ... (Excel: sampai XFD = 16384 kolom)
export function hurufKolom(indeks) {
  let n = indeks + 1;
  let s = '';
  while (n > 0) {
    const sisa = (n - 1) % 26;
    s = String.fromCharCode(65 + sisa) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

// Nama lembar: maksimal 31 karakter, tanpa [ ] : * ? / \ dan tidak diapit
// tanda petik tunggal; tidak boleh kosong atau sama dengan lembar lain.
export function namaLembarAman(nama, dipakai = []) {
  let n = String(nama || '')
    .replace(KONTROL_DILARANG, '')
    .replace(/[[\]:*?/\\]/g, '-')
    .replace(/^'+|'+$/g, '')
    .trim()
    .slice(0, 31);
  if (!n) n = 'Lembar';
  const kecil = (s) => s.toLowerCase();
  let calon = n;
  let i = 2;
  while (dipakai.some((d) => kecil(d) === kecil(calon))) {
    const akhiran = ` (${i})`;
    calon = n.slice(0, 31 - akhiran.length) + akhiran;
    i += 1;
  }
  return calon;
}

const BIDANG = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const XML_DEKLARASI = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

// Satu sel. `s` = indeks gaya (0 biasa, 1 judul).
function sel(ref, nilai, s) {
  const gaya = s ? ` s="${s}"` : '';
  if (nilai === null || nilai === undefined || nilai === '') return '';
  if (typeof nilai === 'number' && Number.isFinite(nilai)) {
    return `<c r="${ref}"${gaya}><v>${nilai}</v></c>`;
  }
  const teks = escXml(typeof nilai === 'boolean' ? (nilai ? 'Ya' : 'Tidak') : nilai).slice(0, BATAS_SEL);
  if (teks === '') return '';
  return `<c r="${ref}"${gaya} t="inlineStr"><is><t xml:space="preserve">${teks}</t></is></c>`;
}

function xmlLembar(lembar, pertama) {
  const kolom = lembar.kolom || [];
  const baris = lembar.baris || [];
  const jumlahKolom = Math.max(kolom.length, ...baris.map((b) => b.length), 1);
  const akhirKolom = hurufKolom(jumlahKolom - 1);
  const jumlahBaris = baris.length + 1; // + baris judul

  const lebar = kolom
    .map((k, i) => `<col min="${i + 1}" max="${i + 1}" width="${Number(k.lebar) > 0 ? Number(k.lebar) : 16}" customWidth="1"/>`)
    .join('');

  let data = `<row r="1" ht="24" customHeight="1">${kolom.map((k, i) => sel(`${hurufKolom(i)}1`, k.judul, 1)).join('')}</row>`;
  baris.forEach((b, r) => {
    const nomor = r + 2;
    data += `<row r="${nomor}">${b.map((v, i) => sel(`${hurufKolom(i)}${nomor}`, v, 0)).join('')}</row>`;
  });

  return (
    `${XML_DEKLARASI}<worksheet xmlns="${BIDANG}">`
    + `<dimension ref="A1:${akhirKolom}${jumlahBaris}"/>`
    // Baris judul dibekukan; hanya lembar pertama yang "terpilih", kalau
    // semuanya terpilih Excel membukanya dalam mode kelompok.
    + `<sheetViews><sheetView${pertama ? ' tabSelected="1"' : ''} workbookViewId="0">`
    + '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>'
    + '<selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>'
    + '<sheetFormatPr defaultRowHeight="15"/>'
    + (lebar ? `<cols>${lebar}</cols>` : '')
    + `<sheetData>${data}</sheetData>`
    + `<autoFilter ref="A1:${akhirKolom}${jumlahBaris}"/>`
    + '</worksheet>'
  );
}

const XML_GAYA = `${XML_DEKLARASI}<styleSheet xmlns="${BIDANG}">`
  // 0 = isi biasa, 1 = judul: tebal, putih
  + '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font>'
  + '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>'
  // Dua isian pertama wajib ada menurut spesifikasi (none, gray125); ketiga =
  // maroon PCV #8E0100 untuk judul.
  + '<fills count="3"><fill><patternFill patternType="none"/></fill>'
  + '<fill><patternFill patternType="gray125"/></fill>'
  + '<fill><patternFill patternType="solid"><fgColor rgb="FF8E0100"/><bgColor indexed="64"/></patternFill></fill></fills>'
  + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
  + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
  + '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
  + '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1">'
  + '<alignment vertical="center" wrapText="1"/></xf></cellXfs>'
  + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>'
  + '</styleSheet>';

// lembar: [{ nama, kolom: [{ judul, lebar }], baris: [[sel, sel, ...]] }]
// Mengembalikan Uint8Array isi berkas .xlsx.
export function buatXlsx(daftarLembar, waktu = new Date()) {
  if (!Array.isArray(daftarLembar) || daftarLembar.length === 0) {
    throw new Error('Minimal satu lembar diperlukan.');
  }
  const nama = [];
  daftarLembar.forEach((l) => nama.push(namaLembarAman(l.nama, nama)));

  const NS_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const jenis = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

  const tipeKonten = `${XML_DEKLARASI}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">`
    + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
    + '<Default Extension="xml" ContentType="application/xml"/>'
    + `<Override PartName="/xl/workbook.xml" ContentType="${jenis}.sheet.main+xml"/>`
    + nama.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${jenis}.worksheet+xml"/>`).join('')
    + `<Override PartName="/xl/styles.xml" ContentType="${jenis}.styles+xml"/>`
    + '</Types>';

  const relAkar = `${XML_DEKLARASI}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`
    + `<Relationship Id="rId1" Type="${NS_REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`;

  // Nama terdefinisi untuk filter otomatis; Excel sendiri menuliskannya, dan
  // sebagian versi lebih rapi membuka berkas yang memilikinya.
  const namaTerdefinisi = daftarLembar
    .map((l, i) => {
      const kol = Math.max((l.kolom || []).length, ...(l.baris || []).map((b) => b.length), 1);
      const rujuk = `'${nama[i].replace(/'/g, "''")}'!$A$1:$${hurufKolom(kol - 1)}$${(l.baris || []).length + 1}`;
      return `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">${escXml(rujuk)}</definedName>`;
    })
    .join('');

  const buku = `${XML_DEKLARASI}<workbook xmlns="${BIDANG}" xmlns:r="${NS_REL}">`
    + `<sheets>${nama.map((n, i) => `<sheet name="${escXml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>`
    + `<definedNames>${namaTerdefinisi}</definedNames></workbook>`;

  const relBuku = `${XML_DEKLARASI}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`
    + nama.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${NS_REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')
    + `<Relationship Id="rId${nama.length + 1}" Type="${NS_REL}/styles" Target="styles.xml"/></Relationships>`;

  const berkas = [
    { nama: '[Content_Types].xml', isi: enc.encode(tipeKonten) },
    { nama: '_rels/.rels', isi: enc.encode(relAkar) },
    { nama: 'xl/workbook.xml', isi: enc.encode(buku) },
    { nama: 'xl/_rels/workbook.xml.rels', isi: enc.encode(relBuku) },
    { nama: 'xl/styles.xml', isi: enc.encode(XML_GAYA) },
    ...daftarLembar.map((l, i) => ({
      nama: `xl/worksheets/sheet${i + 1}.xml`,
      isi: enc.encode(xmlLembar(l, i === 0)),
    })),
  ];
  return buatZip(berkas, waktu);
}

export const MIME_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// Simpan sebagai unduhan dari memori (tanpa server).
export function unduhBerkas(bytes, namaBerkas, mime = MIME_XLSX) {
  const blob = new Blob([bytes], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = namaBerkas;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Ditunda: menarik URL langsung setelah click() membatalkan unduhan di
  // sebagian peramban (Safari).
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
