// BARIS BIODATA (murni, tanpa jaringan)
//
// Memisahkan penyusunan baris dari pengambilan data supaya bisa diperiksa dari
// Node (scripts/check-xlsx.mjs) tanpa PocketBase, dan supaya tidak ada yang
// tergoda menambah akses data di sini. Isinya hanya fungsi: data masuk, baris
// keluar. Lihat biodata.js untuk pengambilan data dan catatan hak aksesnya.
//
// Import memakai jalur relatif (bukan "@/"): Node tidak mengenal alias itu.

import { studentTypeLabel } from './studentType.js';

const WIB = 7 * 3600000;

// "2026-12-19 03:20:11.000Z" (format PocketBase) -> "2026-12-19 10:20" (WIB).
// Kosong kalau tanggalnya tidak ada atau tidak terbaca.
export function waktuWib(iso, denganJam = true) {
  const t = Date.parse(String(iso || '').replace(' ', 'T'));
  if (!Number.isFinite(t)) return '';
  const s = new Date(t + WIB).toISOString();
  return denganJam ? `${s.slice(0, 10)} ${s.slice(11, 16)}` : s.slice(0, 10);
}

const urut = (a, b) => String(a.name || a.email || '').localeCompare(String(b.name || b.email || ''), 'id', { sensitivity: 'base' });

const daftar = (v) => (Array.isArray(v) ? v : []);

// ---------------------------------------------------------------------------
// Lembar 1: siswa web PCV
// ---------------------------------------------------------------------------
export const KOLOM_SISWA = [
  { judul: 'No', lebar: 6 },
  { judul: 'Nama', lebar: 28 },
  { judul: 'Login ID', lebar: 18 },
  { judul: 'Email', lebar: 30 },
  { judul: 'WhatsApp', lebar: 17 },
  { judul: 'Asal Kuliah', lebar: 22 },
  { judul: 'Semester', lebar: 10 },
  { judul: 'Tipe Akun', lebar: 18 },
  { judul: 'Kelas Reguler', lebar: 22 },
  { judul: 'Mata Kuliah', lebar: 42 },
  { judul: 'Aktif Sampai', lebar: 14 },
  { judul: 'Status', lebar: 14 },
  { judul: 'Terakhir Aktif', lebar: 18 },
  { judul: 'Terdaftar', lebar: 18 },
  { judul: 'Jumlah Device', lebar: 14 },
];

function statusSiswa(u) {
  if (u.signupPending) return 'Menunggu ACC';
  if (u.disabled) return 'Nonaktif';
  return 'Aktif';
}

// users: baris collection users (role student, belum dihapus).
// namaMk / namaKelas: Map id -> nama.
export function lembarSiswa(users, { namaMk = new Map(), namaKelas = new Map() } = {}) {
  const baris = [...users].sort(urut).map((u, i) => [
    i + 1,
    u.name || '',
    u.userId || '',
    u.email || '',
    u.phone || '',
    u.asalKuliah || '',
    Number(u.semester) > 0 ? Number(u.semester) : '',
    studentTypeLabel(u.studentType),
    namaKelas.get(u.kelas) || '',
    daftar(u.teachingSubjects).map((id) => namaMk.get(id)).filter(Boolean).join(', '),
    waktuWib(u.activeUntil, false),
    statusSiswa(u),
    waktuWib(u.lastActivityAt),
    waktuWib(u.created),
    daftar(u.deviceIds).length,
  ]);
  return { nama: 'Siswa PCV', kolom: KOLOM_SISWA, baris };
}

// ---------------------------------------------------------------------------
// Lembar 2: peserta Web Olimp
// ---------------------------------------------------------------------------
export const KOLOM_OLIMP = [
  { judul: 'No', lebar: 6 },
  { judul: 'Nama', lebar: 28 },
  { judul: 'Email', lebar: 30 },
  { judul: 'WhatsApp', lebar: 17 },
  { judul: 'Asal Kampus', lebar: 24 },
  { judul: 'Semester', lebar: 10 },
  { judul: 'Angkatan', lebar: 10 },
  { judul: 'Paket Langganan', lebar: 22 },
  { judul: 'Status', lebar: 14 },
  { judul: 'Aktif Sampai', lebar: 14 },
  { judul: 'Minat Lomba', lebar: 30 },
  { judul: 'Jumlah Paket Soal', lebar: 14 },
  { judul: 'Device Terdaftar', lebar: 26 },
  { judul: 'Disetujui Oleh', lebar: 18 },
  { judul: 'Disetujui Pada', lebar: 18 },
  { judul: 'Terdaftar', lebar: 18 },
];

// Sama dengan label di layar Peserta Olimp, supaya kata yang dibaca admin di
// Excel persis yang ia lihat di dashboard.
const STATUS_OLIMP = {
  pending: 'Menunggu ACC',
  active: 'Aktif',
  expired: 'Kedaluwarsa',
  rejected: 'Ditolak',
  lomba: 'Akun lomba',
};

// peserta: baris olimp_users (belum dihapus). plans: baris olimp_plans.
// devices: baris olimp_devices. Hanya yang berstatus aktif dihitung.
export function lembarOlimp(peserta, { plans = [], devices = [] } = {}) {
  const namaPaket = new Map(plans.map((p) => [p.id, p.name]));
  const perangkat = new Map();
  devices
    .filter((d) => !d.status || d.status === 'active')
    .forEach((d) => {
      const kini = perangkat.get(d.user) || [];
      kini.push(d.deviceName || 'Perangkat');
      perangkat.set(d.user, kini);
    });

  const baris = [...peserta].sort(urut).map((u, i) => [
    i + 1,
    u.name || '',
    u.email || '',
    u.whatsapp || '',
    u.asalKampus || '',
    Number(u.semester) > 0 ? Number(u.semester) : '',
    u.angkatan || '',
    namaPaket.get(u.plan) || '',
    STATUS_OLIMP[u.status] || u.status || '',
    waktuWib(u.activeUntil, false),
    daftar(u.minatLomba).join(', '),
    daftar(u.packageIds).length,
    (perangkat.get(u.id) || []).join(', '),
    u.approvedBy || '',
    waktuWib(u.approvedAt),
    waktuWib(u.created),
  ]);
  return { nama: 'Peserta Olimp', kolom: KOLOM_OLIMP, baris };
}
