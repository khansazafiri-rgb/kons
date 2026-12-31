# Absensi & Gaji + Dashboard Tentor di web PCV

Pindahan dari Google Apps Script (`apps-script/absensi-gaji/`, `apps-script/dashboard-tentor/`)
ke web PCV dan PocketBase. Tidak ada Apps Script yang perlu jalan untuk dua modul ini.

## 1. Pemetaan

### Peran

| Peran | Dulu | Sekarang |
|---|---|---|
| Tentor | email di Staff Database + kode 6 digit | akun portal (`kpg_staf`) dengan email yang sama di Staff Database, tentor aktif |
| Siswa | form evaluasi tanpa login | sama: halaman publik (link sesi / link tentor / link umum) |
| HRD | pemilik & Editor spreadsheet absensi; peran HRD di sheet Akses | daftar akses `kpg_akses` peran `HRD` (atau superuser PocketBase) |
| Input | sheet Akses | `kpg_akses` peran `INPUT`: kapasitas, nama alias, catat/batal reschedule |
| Lihat | sheet Akses | `kpg_akses` peran `LIHAT`: dashboard saja |

### Portal pengajar (`/pengajar`)

Staf punya akun sendiri (`kpg_staf`), terpisah dari akun web siswa dan admin. Akun `users`
apa pun perannya ditolak di `/api/pcv/kpg/*`, dan sesinya disimpan di kunci browser sendiri.

- **Yang bisa masuk:** email tentor aktif di Staff Database, atau email di daftar akses
  (`kpg_akses`). Tidak ada pendaftaran sendiri.
- **Pertama kali / lupa sandi:** isi email → kode 6 angka (10 menit, sekali pakai) → buat
  kata sandi. Email yang tidak terdaftar mendapat jawaban yang sama, tanpa email.
- **Hak mengikuti email dan diperiksa di setiap permintaan.** Tentor dinonaktifkan, email
  diganti, atau akses dicabut: berlaku seketika.
- Email login tidak bisa diganti sendiri. Email yang dipakai dua tentor aktif tidak diberi
  hak tentor sampai Staff Database dibetulkan.

### Fitur

| Fitur | Halaman / rute |
|---|---|
| Masuk, kode email, kata sandi | `/pengajar/masuk` (membuka `/tentor/masuk.html`), ganti sandi di `/pengajar/akun` |
| **Dashboard kinerja** (baru) | `/pengajar` |
| Absen sesi & klaim tugas siswa, upload bukti, edit, riwayat | `/tentor/absensi.html` (pendek: `/absensi`) |
| Evaluasi siswa (bintang + pertanyaan bebas) | `/tentor/evaluasi.html` (pendek: `/evaluasi`; publik, tanpa login) |
| Panel HRD: ACC / revisi / tolak / hapus, ACC banyak, rekap, evaluasi "Perlu cek" | `/tentor/hrd.html` (pendek: `/hrd`) |
| Pelanggaran & Penghargaan, tarif, akses, impor | Setelan HRD: `/pengajar/hrd` |
| Daftar tentor, jadwal, kapasitas, alias nama, reschedule | `/tentor/dashboard.html` (pendek: `/dashboard-tentor`) |

### Web tentor: tampilan asli (`/tentor/*.html`)

Keempat halaman itu memakai **tampilan asli** (kaca gelap/terang) dan berdiri sendiri: tidak
memuat React, CSS, header, atau login web siswa.

- **Sumber tampilannya hanya satu:** HTML di `apps-script/`. Ubah di sana, lalu build web.
  Jangan membuat ulang halamannya di React.
- `apps/web/plugins/web-tentor/index.js` merakitnya saat build (dan `npm run dev`), termasuk
  mengganti sedikit kalimat yang menyebut spreadsheet.
- `apps/web/plugins/web-tentor/jembatan.js` menggantikan `google.script.run`: panggilan lama
  (`apiKirimAbsen`, `apiAdminAbsen`, ...) diterjemahkan ke `/api/pcv/kpg/*`.
- Laman masuk `/tentor/masuk.html` (`plugins/web-tentor-masuk/`): pertama kali minta kode, buat
  kata sandi, lalu pilih halaman; berikutnya cukup kata sandi. Gayanya dibaca dari `Style.html`
  asli dan tidak mengubah keempat halaman. Uji: `node apps/pocketbase/test/web-tentor-masuk.layar.mjs`.
- Login di halaman itu sendiri tetap: email + kode 6 angka, seperti dulu. Akunnya sama dengan portal (`kpg_staf`), jadi
  sekali masuk berlaku untuk semua halaman yang memang boleh dibuka.
- `Absensi.jsx`, `Evaluasi.jsx`, `HrdAbsen.jsx`, dan `DashboardTentor.jsx` di
  `apps/web/src/pages/kepegawaian/` adalah versi React sebelumnya dan tidak dipakai lagi.
- Uji layar: `node apps/pocketbase/test/web-tentor.layar.mjs` (perlu Playwright dan hasil build).

Dashboard kinerja hanya menampilkan data tentor yang sedang masuk: sesi, jam, honor, dan
rating (periode berjalan, selama ini, 12 bulan terakhir), target semester, jenis kelas, dan
jadwal mendatang. Angka sesi/jam/honor hanya dari absen yang sudah di-ACC.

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

- Mengoreksi data dilakukan di Panel HRD (`/hrd`), bukan di sheet. Tab laporan ditulis ulang tiap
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

**Sandi aplikasi Gmail pernah tertulis di repo publik** (migrasi `1784790000_signup_system.js`).
Sudah dibuang dari kode, tetapi masih ada di riwayat git. Cabut sandi itu di akun Google, buat
yang baru, isi `PCV_SMTP_PASSWORD` di `pocketbase.env`, dan ganti juga di `/_/` → Settings →
Mail settings (server yang sudah berjalan memakai nilai tersimpan itu).

Saat memetakan, ditemukan celah lama di web PCV: akun biasa bisa mengubah `role` miliknya
sendiri menjadi `super_admin`, dan pendaftar bisa mengaktifkan dirinya sendiri. Perbaikannya
ada di branch ini (migrasi `1789900000_users_kunci_hak_akses.js` +
`pb_hooks/users-hak-akses.pb.js`) sebagai commit tersendiri.

Perbaikan ini sudah dipindahkan ke branch server (`claude/web-project-revisions-a36o3b`,
commit `8aae18a`), tetapi **server baru terlindungi setelah `deploy/update.sh` dijalankan**.
Setelah deploy, periksa daftar akun `admin`/`super_admin` di dashboard PocketBase
dan turunkan yang tidak dikenal.

Selama memetakan juga terlihat hal berikut. **Belum diubah**, karena mengubahnya bisa
memengaruhi halaman lain:

- Semua akun yang bisa login (termasuk yang pendaftarannya belum di-ACC) bisa membaca daftar
  `users`.
- Akun `disabled` / `signupPending` belum ditolak server saat membaca data.
- `admin` biasa bisa menaikkan siapa pun menjadi `super_admin` dan mengubah emailnya.

## 2. Konfigurasi server

Tidak ada variabel lingkungan baru. Yang dipakai ulang:

| Pengaturan | Di mana | Dipakai untuk |
|---|---|---|
| `APP_URL` | `pocketbase.env` | tautan bukti di tab laporan |
| SMTP (`PCV_SMTP_PASSWORD`) | `pocketbase.env` | **kode masuk portal**, email reschedule & poin |
| `PCV_NOREPLY_EMAIL` (opsional) | `pocketbase.env` | alamat pengirim kode; kosong = alamat pengirim web |
| `googleClientId`, `googleClientSecret`, `googleRefreshToken` | Peminjaman → Pengaturan → Google Workspace | semua akses Google modul ini |

Di `/pengajar/hrd` → **Setelan & impor** (boleh tempel URL utuh atau ID-nya saja):

| Nama | Isi | Bawaan |
|---|---|---|
| `staffSheetId` | `<ID_SPREADSHEET_STAFF_DATABASE>` | wajib |
| `staffTab` | nama tab Staff Database | `Database Tentor PCV` |
| `configSheetId` | `<ID_SPREADSHEET_KONFIGURASI_HRD>` | kosong = diatur dari web |
| `tabPengaturan`, `tabTarif`, `tabJenis`, `tabPertanyaan` | nama tab konfigurasi; kosongkan untuk melewati | `Pengaturan`, `Tarif`, `Jenis Kelas`, `Pertanyaan Evaluasi` |
| `reportSheetId` | `<ID_SPREADSHEET_LAPORAN_HRD>` | kosong = laporan ditahan di antrean |
| `awalanTab` | awalan tab laporan | `PCV ` |

Tab laporan: `PCV Absensi`, `PCV Evaluasi`, `PCV Pelanggaran`, `PCV Reschedule`,
`PCV Rekap Gaji`. Isinya ditulis ulang penuh, jadi jangan menaruh catatan di tab itu.

**Format yang dibaca**

- Staff Database: baris judul harus memuat kolom `Nama` dan `Email`. Opsional:
  `Mengajar Sejak`, `Bank`, `No Rek`, `Nama Rekening`, `Aktif`.
- Tab konfigurasi: tata letaknya sama dengan spreadsheet Absensi & Gaji lama. `Pengaturan`
  kolom A:B = aturan, kolom D:G = nama periode, semester, mulai, selesai. Tanggal harus sel
  tanggal atau `yyyy-mm-dd`.
- Tarif & periode **tidak** berubah sendiri: tekan **Periksa tarif & periode**, baca
  dampaknya, lalu **Terapkan**. Kalau ada baris yang salah, tidak ada yang diterapkan.

**Jadwal otomatis** (hanya saat modul aktif)

| Tugas | Kapan |
|---|---|
| Kirim antrean laporan ke Sheets | tiap menit; bila gagal, jeda makin panjang sampai 60 menit |
| Baca jadwal Calendar & berkas privat | menit ke-7 dan ke-37 |
| Tarik Staff Database | 01.41 WIB |

Keputusan HRD disimpan di PocketBase dulu. Google yang sedang bermasalah hanya menunda
laporannya.

## 3. Izin Google

Scope pada refresh token:

```
https://www.googleapis.com/auth/calendar
https://www.googleapis.com/auth/spreadsheets
https://www.googleapis.com/auth/drive.file
https://www.googleapis.com/auth/drive.metadata.readonly
```

Tiga yang pertama sudah dipakai Peminjaman. Yang keempat **baru**: server perlu mencari berkas
jadwal privat yang namanya memuat "Jadwal", sedangkan `drive.file` hanya melihat berkas buatan
aplikasi sendiri. Scope ini cuma membaca nama dan waktu ubah; isi berkas dibaca lewat Sheets API.

Menambah scope berarti membuat **refresh token baru** dengan keempatnya sekaligus, lalu
menggantinya di pengaturan Google (langkahnya di `PEMINJAMAN.md`, "Ambil refresh token").
Aktifkan juga Calendar API, Sheets API, dan Drive API. Kalau consent screen bertipe
*External* berstatus *Testing*, token mati setelah 7 hari.

Akun Google pemilik token perlu akses ini:

| Berkas | Akses |
|---|---|
| Staff Database, spreadsheet konfigurasi | Viewer |
| Spreadsheet laporan HRD | Editor |
| Berkas jadwal privat (`[NAMA] Jadwal ... Privat`) | Viewer |
| Kalender kelas | lihat semua detail, dan sudah ditambahkan ke daftar kalender akun itu |
| Spreadsheet lama (hanya saat impor) | Viewer |

## 4. Menyalakan pertama kali

1. Cadangkan dulu: `deploy/backup-pocketbase.sh`.
2. Gabungkan branch ini ke branch yang dipakai server, lalu jalankan `deploy/update.sh`.
   Modul masih **mati** setelah deploy.
3. Buat HRD pertama di dashboard PocketBase (`/_/`): buat record di `kpg_akses` dengan
   `email` = emailnya dan `peran` = `HRD`. HRD itu lalu masuk di `/pengajar` → **Pertama kali
   masuk**. HRD berikutnya cukup ditambah dari `/pengajar/hrd` → **Tentor & akses**.
   Kalau server sudah punya data `kpg_akses` lama, migrasi mengubahnya ke email sendiri.
4. Ganti refresh token Google (bagian 3).
5. Di `/pengajar/hrd` → **Setelan & impor**: isi ID spreadsheet, **Tarik Staff Database**, periksa dan
   terapkan tarif & periode.
6. Hentikan sistem lama: tutup web app Apps Script dan hapus trigger-nya, supaya tidak ada
   data baru yang masuk ke sana.
7. Impor data lama (bagian 5).
8. Di **Tentor & akses**, pastikan tiap tentor punya email yang benar dan tidak ganda.
9. Centang **Aktif**, lalu bagikan alamat `/pengajar/masuk` ke tentor.

## 5. Mengimpor data lama

Di `/pengajar/hrd` → **Setelan & impor** → **Impor data lama**:

1. Isi spreadsheet Absensi & Gaji lama dan Dashboard Tentor lama.
2. Jawaban Google Form lama (opsional): isi ID-nya **dan** tanggal "sejak", supaya data yang
   sudah ada di spreadsheet utama tidak terbawa lagi.
3. Pilih periode pembanding, tekan **Simulasikan**. Tidak ada yang disimpan.
4. Periksa jumlah baru / sudah ada / dilewati, peringatan, dan selisih rekap per tentor
   (bisa diunduh CSV).
5. Tekan **Terapkan**. Kalau isi spreadsheet lama berubah sejak simulasi, server menolak dan
   minta simulasi ulang.

Aman diulang: ID lama dipakai lagi, jadi absen, evaluasi, dan poin tidak dobel. Nominal absen
lama dipertahankan. Daftar akses dashboard lama hanya **ditampilkan**, tidak diberikan
otomatis. File bukti lama tetap di Drive; yang disimpan tautannya.

## 6. Hasil perbandingan rekap

Ini dari **data contoh** (tiga tentor fiktif, periode "Ganjil - Periode 2"), dengan rekap lama
dihitung oleh kode Apps Script asli. Spreadsheet asli belum pernah dibaca.

| Tentor | Rekap lama | Rekap baru | Selisih | Sebab |
|---|---:|---:|---:|---|
| Alya Contoh | Rp900.000 | Rp1.000.000 | +Rp100.000 | satu absen di-ACC setelah rekap lama dihitung |
| Bima Contoh | Rp910.000 | Rp910.000 | 0 | |
| Citra Contoh | Rp185.000 | Rp185.000 | 0 | |
| **Total** | **Rp1.995.000** | **Rp2.095.000** | **+Rp100.000** | |

Untuk data asli, jalankan simulasi (bagian 5) dan cocokkan selisihnya sebelum menerapkan.

## 7. Menguji

```bash
cd apps/pocketbase && npm test
```

Tes memakai PocketBase sementara dan Google **tiruan**. Yang tercakup antara lain: izin tiap
peran, persetujuan reschedule dua kali, kirim ulang laporan setelah Google API gagal, dan impor
diulang. Halaman web diuji jalan sekali di Chromium untuk alur HRD, tentor, siswa, dan
reschedule.

Portal diuji dengan server email tiruan: kode, kata sandi, email tak terdaftar, dan pencabutan
hak (`test/kepegawaian-portal.test.mjs`).

**Belum diuji:** Google asli (scope, format sheet asli, kalender asli), pengiriman email asli,
foto HEIC dari iPhone, dan data lama yang sebenarnya.
