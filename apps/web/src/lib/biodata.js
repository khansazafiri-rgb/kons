// UNDUH BIODATA SISWA (EXCEL)
//
// Dua kelompok orang yang berbeda tinggal di dua basis data akun yang
// TERPISAH, dan keduanya perlu bisa dilihat admin dalam satu daftar:
//   - siswa web PCV (collection `users`, role student): peserta les/bimbel;
//   - peserta Web Olimp (collection `olimp_users`): yang ikut olimpiade.
//
// Berkas ini hanya menyusun BARIS dari data yang sudah ada dan memanggil
// penulis .xlsx (lib/xlsx.js). Tidak ada hak akses baru di sini: yang menjaga
// siapa boleh membaca tetap aturan di server (API Rules). Khusus peserta Olimp
// aturannya hanya super_admin, jadi pemanggil tidak boleh meminta lembar itu
// untuk admin biasa - daftar kosong dari server bukan galat, dan lembarnya akan
// tampil kosong tanpa penjelasan.
//
// Isinya data pribadi (email, WhatsApp, kampus). Hanya kolom yang berguna untuk
// mengenali dan menghubungi orangnya yang ikut; tidak ada kata sandi, token,
// kode persetujuan, atau sidik jari perangkat mentah.

import pb from '@/lib/pocketbaseClient';
import { saringAktif, yangAktif } from '@/lib/akun';
import { lembarOlimp, lembarSiswa, waktuWib } from '@/lib/biodataBaris';
import { buatXlsx, unduhBerkas } from '@/lib/xlsx';

// ---------------------------------------------------------------------------
// Mengambil data
// ---------------------------------------------------------------------------

// Hanya kolom yang dipakai: peramban admin tidak perlu menarik hash kata sandi
// atau token persetujuan hanya untuk membuat satu tabel.
const FIELD_SISWA = 'id,name,userId,email,phone,asalKuliah,semester,studentType,kelas,teachingSubjects,activeUntil,disabled,signupPending,lastActivityAt,created,deviceIds';
const FIELD_OLIMP = 'id,name,email,whatsapp,asalKampus,semester,angkatan,minatLomba,plan,status,activeUntil,packageIds,approvedBy,approvedAt,created,deletedAt';

export async function muatLembarSiswa() {
  const [users, subjects, kelas] = await Promise.all([
    pb.collection('users').getFullList({ filter: saringAktif("role = 'student'"), fields: FIELD_SISWA }),
    pb.collection('subjects').getFullList({ fields: 'id,name' }),
    pb.collection('classes').getFullList({ fields: 'id,name' }).catch(() => []),
  ]);
  return lembarSiswa(users, {
    namaMk: new Map(subjects.map((s) => [s.id, s.name])),
    namaKelas: new Map(kelas.map((k) => [k.id, k.name])),
  });
}

// HANYA untuk super_admin - lihat catatan di atas berkas.
export async function muatLembarOlimp() {
  const [peserta, plans, devices] = await Promise.all([
    pb.collection('olimp_users').getFullList({ fields: FIELD_OLIMP }),
    pb.collection('olimp_plans').getFullList({ fields: 'id,name' }).catch(() => []),
    pb.collection('olimp_devices').getFullList({ fields: 'user,deviceName,status' }).catch(() => []),
  ]);
  return lembarOlimp(yangAktif(peserta), { plans, devices });
}

// ---------------------------------------------------------------------------
// Unduhan
// ---------------------------------------------------------------------------

// "Biodata-PCV-2026-12-19.xlsx" - tanggal WIB, supaya berkas dari hari berbeda
// tidak saling menimpa di folder Unduhan.
export function namaBerkas(awalan, sekarang = new Date()) {
  return `${awalan}-${waktuWib(sekarang.toISOString(), false)}.xlsx`;
}

export function unduhLembar(daftarLembar, awalan) {
  const bytes = buatXlsx(daftarLembar);
  const nama = namaBerkas(awalan);
  unduhBerkas(bytes, nama);
  return nama;
}
