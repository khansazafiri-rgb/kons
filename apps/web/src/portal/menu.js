// Satu sumber untuk menu, tab, dan siapa boleh membukanya. Server tetap
// memeriksa hak di setiap rute; ini hanya supaya yang tampil sesuai.
const ikon = {
  kinerja: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  absensi: 'M9 4h6v3H9zM15 5h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h3M9 14l2 2 4-4',
  jadwal: 'M5 5h14a1 1 0 0 1 1 1v14H4V6a1 1 0 0 1 1-1zM8 3v4M16 3v4M4 10h16',
  war: 'M6 21V4M6 4h12l-3 4 3 4H6',
  kelas: 'M3 9l9-5 9 5-9 5zM7 11.500V16c0 1.500 2.500 3 5 3s5-1.500 5-3v-4.500M21 9v6',
  hrd: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
};

export const timJadwal = (s) => s.lihat && (s.aktif || s.hrd);
// Manager: hanya Persetujuan & Rekap gaji di menu HRD.
const khususHrd = (s) => s.hrd;
export const NAMA_PERAN = { CEO: 'CEO', WEB_DEVELOPER: 'Web Developer', HRD: 'HRD', MANAGER: 'Manager' };
// Yang bisa dipilih dari portal. Web Developer hanya lewat PocketBase.
export const PERAN_PORTAL = ['CEO', 'HRD', 'MANAGER'];

export const MENU = [
  { id: 'kinerja', ke: '/pengajar', teks: 'Kinerja', ikon: ikon.kinerja, boleh: (s) => !!s.tentor },
  { id: 'absensi', ke: '/pengajar/absensi', teks: 'Absensi', ikon: ikon.absensi, boleh: (s) => !!s.tentor },
  { id: 'jadwal', ke: '/pengajar/jadwal', teks: 'Jadwal', ikon: ikon.jadwal, boleh: (s) => !!s.tentor || timJadwal(s) },
  { id: 'war', ke: '/pengajar/war', teks: 'War', ikon: ikon.war, boleh: (s) => !!s.tentor || timJadwal(s) },
  { id: 'kelas', ke: '/pengajar/kelas', teks: 'Kelas', ikon: ikon.kelas, boleh: timJadwal },
  { id: 'hrd', ke: '/pengajar/hrd', teks: 'HRD', ikon: ikon.hrd, boleh: (s) => s.acc },
];

/** `bingkai` = tampilan di halaman asli; tab tanpa itu dibuat di portal. */
export const TAB = {
  absensi: [
    { slug: '', teks: 'Beranda', bingkai: 'home' },
    { slug: 'isi', teks: 'Isi absen', bingkai: 'absen' },
    { slug: 'riwayat', teks: 'Riwayat', bingkai: 'riwayat' },
  ],
  jadwal: [
    { slug: 'saya', teks: 'Jadwal saya', boleh: (s) => !!s.tentor },
    { slug: 'tentor', teks: 'Semua tentor', bingkai: 'Tentor', boleh: timJadwal },
    { slug: 'reschedule', teks: 'Reschedule', bingkai: 'Rs', boleh: timJadwal },
    { slug: 'nama', teks: 'Cek nama', bingkai: 'Cek', boleh: timJadwal },
    { slug: 'sinkron', teks: 'Sinkron', bingkai: 'Akun', boleh: timJadwal },
  ],
  war: [
    { slug: 'daftar', teks: 'Daftar', boleh: (s) => !!s.tentor },
    { slug: 'pilih', teks: 'Pilih tentor', boleh: timJadwal },
    { slug: 'jadwal', teks: 'Jadwal kelompok', boleh: timJadwal },
    { slug: 'periode', teks: 'Periode & bab', boleh: timJadwal },
  ],
  kelas: [
    { slug: 'hari-ini', teks: 'Hari ini' },
    { slug: 'semua', teks: 'Semua kelas' },
    { slug: 'kalender', teks: 'Kalender' },
    { slug: 'kelompok', teks: 'Kelompok' },
    { slug: 'jarak', teks: 'Cek jarak' },
    { slug: 'setelan', teks: 'Setelan', boleh: khususHrd },
  ],
  hrd: [
    { slug: 'persetujuan', teks: 'Persetujuan', bingkai: 'absen' },
    { slug: 'rekap', teks: 'Rekap gaji', bingkai: 'rekap' },
    { slug: 'evaluasi', teks: 'Evaluasi', bingkai: 'eval', boleh: khususHrd },
    { slug: 'pelanggaran', teks: 'Pelanggaran', boleh: khususHrd },
    { slug: 'penghargaan', teks: 'Penghargaan', boleh: khususHrd },
    { slug: 'akses', teks: 'Akses', boleh: khususHrd },
    { slug: 'setelan', teks: 'Setelan', boleh: khususHrd },
  ],
};

export const tabUntuk = (seksi, saya) => (TAB[seksi] || []).filter((t) => !t.boleh || t.boleh(saya));
export const alamatTab = (seksi, slug) => `/pengajar/${seksi}${slug ? `/${slug}` : ''}`;
export function beranda(saya) {
  if (saya.tentor) return '/pengajar';
  if (saya.acc) return '/pengajar/hrd';
  return MENU.find((m) => m.boleh(saya))?.ke || '/pengajar/akun';
}
