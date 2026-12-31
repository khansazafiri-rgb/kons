# Absensi & Gaji + Dashboard Tentor di web PCV

Pindahan dari Google Apps Script (`apps-script/absensi-gaji/`, `apps-script/dashboard-tentor/`)
ke web PCV dan PocketBase. Tidak ada Apps Script yang perlu jalan untuk dua modul ini.

## 1. Pemetaan

### Peran

| Peran | Dulu | Sekarang |
|---|---|---|
| Tentor | email di Staff Database + kode 6 digit | akun web PCV yang **ditautkan HRD** ke data tentor |
| Siswa | form evaluasi tanpa login | sama: halaman publik (link sesi / link tentor / link umum) |
| HRD | pemilik & Editor spreadsheet absensi; peran HRD di sheet Akses | daftar akses `kpg_akses` peran `HRD` (atau superuser PocketBase) |
| Input | sheet Akses | `kpg_akses` peran `INPUT`: kapasitas, nama alias, catat/batal reschedule |
| Lihat | sheet Akses | `kpg_akses` peran `LIHAT`: dashboard saja |

Akses modul ini sengaja **tidak** memakai kolom `users.role`: daftar aksesnya terpisah dan
hanya bisa diubah lewat server. (Celah lama "akun bisa mengubah perannya sendiri" sudah
ditutup di branch yang sama, lihat bagian Keamanan.)

### Fitur

| Fitur lama | Halaman / rute baru |
|---|---|
| Absen sesi & klaim tugas siswa, upload bukti, edit, riwayat | `/absensi` |
| Evaluasi siswa (bintang + pertanyaan bebas) | `/evaluasi` |
| Panel HRD: ACC / revisi / tolak / hapus, ACC banyak, rekap, evaluasi "Perlu cek" | `/hrd` |
| Sheet Pelanggaran & Penghargaan (diisi HRD) | tab di `/hrd` |
| Dashboard: daftar tentor, jadwal, kapasitas, alias nama, reschedule | `/dashboard-tentor` |

### Aturan gaji

Disalin **apa adanya** dari kode lama ke `pb_hooks/kepegawaian-aturan.js` dan
`kepegawaian-jadwal.js`; `test/kepegawaian-aturan.test.mjs` menjalankan versi lama dan
baru berdampingan.

- Nominal per absen: aturan `PREKLINIK` (PPT, nilai QC, review, onsite menurut jarak),
  `DURASI`, `FLAT`, `TRAMED`, `MANUAL`; tambahan offline; tarif manual HRD menimpa.
- Hanya absen **Disetujui** yang dibayar.
- Bonus pertemuan per 20 pertemuan kelas reguler (kumulatif semester), bonus rating per 20
  bintang 5 valid dari minimal 5 pertemuan, Tentor Awards, medali.
- Semua bonus gugur pada SP II (6 poin) atau pelanggaran integritas.
- Denda dipotong maksimal 50% dari bruto, sisanya dicatat.
- Minimal 10 kelas per semester: 6 poin, dinilai setelah periode terakhir semester lewat.
- Reschedule: tentor, lewat batas 120 jam → 2 poin; tanpa alasan sah → 4 poin; poin baru
  berlaku setelah HRD menyetujui.

### Pembagian data

| Data | Sumber kebenaran |
|---|---|
| Staff Database (nama, email, rekening) | Google Sheets, **hanya dibaca** |
| Jadwal privat / semi privat | Google Sheets (`[NAMA] Jadwal ... Privat`), hanya dibaca |
| Jadwal kelas | Google Calendar, hanya dibaca server |
| Tarif, periode, aturan bonus, jenis kelas, pertanyaan | tab di spreadsheet konfigurasi HRD (opsional), divalidasi dulu |
| Absen, evaluasi, persetujuan, reschedule, pelanggaran, rekap | PocketBase (`kpg_*`) |
| Laporan untuk HRD | tab di Google Sheets laporan, ditulis server lewat antrean |

Perubahan perilaku yang perlu diketahui HRD:

- Mengoreksi data dilakukan di `/hrd`, bukan di sheet. Tab laporan ditulis ulang tiap
  sinkron, jadi ketikan manual di sana akan hilang.
- Ganti email tentor dilakukan di Staff Database. Server tidak pernah menulis ke sana.

### Data yang dimigrasikan

| Dari | Ke |
|---|---|
| Absensi & Gaji: `Absensi` | `kpg_absen` (ID lama dipakai: `ABS-00001`, `LAMA-<baris>`) |
| `Evaluasi Siswa` | `kpg_evaluasi` (`EV-…`, `EVLAMA-<baris>`) |
| `Pelanggaran` | `kpg_pelanggaran` (ID dari tag `[RS-…]` atau sidik isi baris) |
| `Penghargaan` | `kpg_penghargaan` (unik per periode + tentor) |
| `Tentor` | koreksi semester, email lama, kode link evaluasi |
| Dashboard Tentor: `Reschedule` | `kpg_reschedule` (`RS-0001`) |
| `Kapasitas`, `Alias Nama`, `Akses` | `kpg_kapasitas`, `kpg_alias`, `kpg_akses` (akses tetap disetujui ulang) |

## Keamanan

Saat memetakan, ditemukan celah lama di web PCV: akun biasa bisa mengubah `role` miliknya
sendiri menjadi `super_admin`, dan pendaftar bisa mengaktifkan dirinya sendiri. Perbaikannya
ada di branch ini (migrasi `1789900000_users_kunci_hak_akses.js` +
`pb_hooks/users-hak-akses.pb.js`) sebagai commit tersendiri.

**Server produksi belum berubah** sampai commit itu masuk ke branch yang dipakai server dan
di-deploy. Setelah deploy, periksa daftar akun `admin`/`super_admin` di dashboard PocketBase
dan turunkan yang tidak dikenal.
