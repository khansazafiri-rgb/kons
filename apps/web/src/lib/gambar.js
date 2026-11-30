// ASET GAMBAR 3D PCV
//
// Semua ilustrasi ada di public/img/pcv/ sebagai WebP berlatar transparan
// (sudah dipotong rapi dan dikecilkan ke 560px, rata-rata ~45 KB). Gambar
// hanya diunduh di halaman yang memakainya, dan selalu dengan loading="lazy"
// kecuali yang ada di layar pertama.
//
// Gayanya dua keluarga:
//   - sampul mata kuliah + hero: objek dominan ivory, dibuat untuk duduk di
//     atas latar maroon;
//   - fitur, program, layar kosong: objek dominan maroon, untuk latar terang
//     (tetap terbaca di mode gelap).

const DIR = '/img/pcv/';
const g = (nama) => `${DIR}${nama}.webp`;

export const GAMBAR = {
  hero: g('hero-landing'),
  fitur: {
    bacaPpt: g('fitur-baca-ppt'),
    soalTiapBab: g('fitur-soal-tiap-bab'),
    soalTahunLalu: g('fitur-soal-tahun-lalu'),
    jadwalKelas: g('fitur-jadwal-kelas'),
    kalkulatorKlinis: g('fitur-kalkulator-klinis'),
    bankSoal: g('cover-umum'),
  },
  program: {
    akademik: g('program-akademik'),
    olimpiade: g('program-olimpiade'),
    penelitian: g('program-penelitian'),
    private: g('program-private'),
    tryout: g('program-tryout'),
    webinar: g('program-webinar'),
    freeClass: g('program-free-class'),
    lainnya: g('program-lainnya'),
  },
  kosongMataKuliah: g('kosong-mata-kuliah'),
  kosongJadwal: g('kosong-jadwal'),
  tuntas: g('tuntas-semua-bab'),
  galat: g('galat-halaman'),
  sampulUmum: g('cover-umum'),
};

// SAMPUL MATA KULIAH
//
// Daftar mata kuliah hidup di database dan admin bisa menambah kapan saja,
// jadi sampul dipilih dari NAMA-nya, bukan dari id. Urutan aturan penting:
// "Patologi Anatomi" harus tertangkap sebagai patologi sebelum aturan
// "anatomi"; "Mikrobiologi" sebelum aturan "biologi"; "Kardiorespi" ikut kardio. Nama yang tidak cocok dengan apa
// pun memakai sampul umum (buku + stetoskop), jadi kartu tidak pernah kosong.
const ATURAN_SAMPUL = [
  [/patologi|histopato/, 'patologi-anatomi'],
  [/histolog/, 'histologi'],
  [/anatomi/, 'anatomi'],
  [/mikrobio|bakteri/, 'mikrobiologi'],
  [/parasit/, 'parasitologi'],
  [/fisiolog|faal/, 'fisiologi'],
  [/biokimia|biokim|biologi|genetik|molekul/, 'biokimia'],
  [/farmako|obat|terapi/, 'farmakologi'],
  [/kardio|jantung|vaskul|sirkulasi|hemato|darah/, 'kardiovaskular'],
  [/respira|pernap|paru|pulmo/, 'respirasi'],
  [/cerna|digest|gastro|hepato|hepar/, 'pencernaan'],
  [/neuro|saraf|otak|psikiatri|indera|indra/, 'neurologi'],
  [/ginjal|renal|urin|urogenital|nefro/, 'ginjal-urogenital'],
  [/muskulo|skelet|tulang|otot|orto/, 'muskuloskeletal'],
  [/reproduksi|obstetri|obgyn|ginek|kandungan|embrio/, 'reproduksi'],
  [/infeksi|tropis|imun|virus/, 'infeksi-tropis'],
];

function cocokkan(teks) {
  const t = String(teks || '').toLowerCase();
  if (!t) return null;
  const hit = ATURAN_SAMPUL.find(([re]) => re.test(t));
  return hit ? g(`cover-${hit[1]}`) : null;
}

// Sampul untuk satu mata kuliah berdasarkan namanya.
export function sampulMataKuliah(nama) {
  return cocokkan(nama) || GAMBAR.sampulUmum;
}

// Sampul paling spesifik dari beberapa teks, dicoba berurutan. Dipakai kartu
// "Lanjutkan" di beranda: judul BAB ("Sistem Kardiovaskular") lebih spesifik
// daripada nama mata kuliahnya ("Anatomi").
export function sampulDari(...teks) {
  for (const x of teks) {
    const s = cocokkan(x);
    if (s) return s;
  }
  return GAMBAR.sampulUmum;
}
