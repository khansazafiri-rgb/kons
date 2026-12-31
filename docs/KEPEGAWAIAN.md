# Absensi & Gaji + Dashboard Tentor di web PCV

Pindahan dari Google Apps Script (`apps-script/absensi-gaji/`, `apps-script/dashboard-tentor/`)
ke web PCV dan PocketBase. Tidak ada Apps Script yang perlu jalan untuk dua modul ini.

## 1. Pemetaan

### Peran

| Peran | Dulu | Sekarang |
|---|---|---|
| Tentor | email di Staff Database + kode 6 digit | akun portal (`kpg_staf`) dengan email yang sama di Staff Database, tentor aktif |
| Siswa | form evaluasi tanpa login | sama: halaman publik (link sesi / link tentor / link umum) |
| CEO | pemilik spreadsheet | `kpg_staf.peran` = `CEO`: semuanya, **termasuk mengubah peran** |
| Web Developer | - | `kpg_staf.peran` = `WEB_DEVELOPER`: sama dengan CEO, hanya diberikan lewat PocketBase |
| HRD | pemilik & Editor spreadsheet absensi; peran HRD di sheet Akses | `kpg_staf.peran` = `HRD`: semuanya kecuali mengubah peran (superuser PocketBase bisa semua) |
| Manager | sheet Akses (Input) | `kpg_staf.peran` = `MANAGER`: jadwal tentor (kapasitas, alias, reschedule), ACC/revisi/tolak absen, lihat rekap gaji |

### Mengatur peran

Di dashboard PocketBase (`/_/`) → collection **`kpg_staf`** → klik orangnya → pilih **peran**:
`CEO`, `HRD`, `MANAGER`, `TENTOR`, atau `WEB_DEVELOPER`. Berlaku seketika. CEO dan Web Developer
juga bisa mengubah peran dari portal (menu **HRD → Akses**); HRD hanya melihat.

- `WEB_DEVELOPER` hanya bisa diberikan, diubah, dan dicabut di PocketBase.
- Di portal, tidak ada yang bisa mengubah perannya sendiri.

- Tentor aktif otomatis dapat akun berperan `TENTOR` setiap **Tarik Staff Database**.
- Menu tentor (Kinerja, Absensi) selalu mengikuti Staff Database, bukan kolom peran. Jadi
  tentor yang juga Manager tetap punya keduanya. `TENTOR` sendiri tidak memberi hak tambahan.
- Orang baru yang bukan tentor: CEO menambah dari **HRD → Akses** (paling mudah), atau **New record** di
  `kpg_staf` (isi email, peran, dan kata sandi apa saja; dia membuat sandinya sendiri lewat
  **Pertama kali masuk / lupa sandi**).
- Manager tidak bisa melihat atau mengubah peran, setelan, pelanggaran, penghargaan, evaluasi, memutus poin
  reschedule, atau menghapus absen.
- Dulu ada akses `Input` dan `Lihat`. Keduanya dihapus: saat update, akunnya tetap ada tanpa
  peran, pilih lagi perannya.

### Portal pengajar (`/pengajar`)

Staf punya akun sendiri (`kpg_staf`), terpisah dari akun web siswa dan admin. Akun `users`
apa pun perannya ditolak di `/api/pcv/kpg/*`, dan sesinya disimpan di kunci browser sendiri.

- **Yang bisa masuk:** email tentor aktif di Staff Database, atau akun berperan `CEO`, `HRD`,
  `MANAGER`, atau `WEB_DEVELOPER`. Tidak ada pendaftaran sendiri.
- **Satu pintu masuk (`/pengajar/masuk`):** email + kata sandi. **Pertama kali / lupa sandi:**
  isi email → kode 6 angka (10 menit, sekali pakai) → buat kata sandi. Email yang tidak
  terdaftar mendapat jawaban yang sama, tanpa email.
- **Selama sesi masih berlaku tidak diminta masuk lagi**, pindah menu atau refresh sekalipun.
  Sesi habis: ke `/pengajar/masuk?ke=…`, lalu kembali ke halaman tujuan. Tidak punya izin:
  pesan "Kamu tidak punya akses", bukan diminta masuk lagi.
- **Hak mengikuti email dan diperiksa di setiap permintaan.** Tentor dinonaktifkan, email
  diganti, atau akses dicabut: berlaku seketika.
- Email login tidak bisa diganti sendiri. Email yang dipakai dua tentor aktif tidak diberi
  hak tentor sampai Staff Database dibetulkan.

### Menu dan alamat

Menu mengikuti hak akun; akun dengan dua peran mendapat keduanya dalam sesi yang sama.

| Menu | Tab (alamat) | Tampil untuk |
|---|---|---|
| Kinerja | `/pengajar` | tentor |
| Absensi | Beranda `/pengajar/absensi`, Isi absen `…/isi`, Riwayat `…/riwayat` | tentor |
| Jadwal | Jadwal saya `/pengajar/jadwal` | tentor |
| Jadwal (tim) | Semua tentor `…/jadwal/tentor`, Reschedule `…/reschedule`, Cek nama `…/nama`, Sinkron `…/sinkron` | `MANAGER`, `HRD`, `CEO`, `WEB_DEVELOPER` |
| War | Daftar `/pengajar/war` | tentor |
| War (tim) | Pilih tentor `…/war/pilih`, Jadwal kelompok `…/war/jadwal`, Periode & bab `…/war/periode` | `MANAGER`, `HRD`, `CEO`, `WEB_DEVELOPER` |
| Kelas | Hari ini `/pengajar/kelas`, Semua kelas `…/semua`, Kalender `…/kalender`, Kelompok `…/kelompok`, Cek jarak `…/jarak`, Setelan `…/setelan` | `MANAGER`, `HRD`, `CEO`, `WEB_DEVELOPER`; Setelan tidak untuk `MANAGER` |
| HRD | Persetujuan `/pengajar/hrd/persetujuan`, Rekap gaji `…/rekap`, Evaluasi `…/evaluasi`, Pelanggaran, Penghargaan, Akses, Setelan `…/setelan` | `HRD`, `CEO`, `WEB_DEVELOPER`; `MANAGER` hanya Persetujuan dan Rekap gaji |
| Akun (avatar) | `/pengajar/akun` | semua |

Evaluasi siswa tetap publik tanpa login: `/tentor/evaluasi.html?s=…` (atau `/evaluasi?…`).

Alamat lama tetap bisa dipakai dan diarahkan ke pasangannya, lengkap dengan parameternya:

| Alamat lama | Menjadi |
|---|---|
| `/absensi`, `/tentor/absensi.html` | `/pengajar/absensi` |
| `/hrd`, `/tentor/hrd.html` (termasuk `?absen=ID` dari email) | `/pengajar/hrd/persetujuan` |
| `/dashboard-tentor`, `/tentor/dashboard.html` | `/pengajar/jadwal/tentor` |

### Susunan kodenya

Portal adalah aplikasi tersendiri (`apps/web/src/portal/`, dipilih di `src/main.jsx` menurut
alamat): tidak memuat CSS, header, atau login web siswa, dan web siswa tidak memuat miliknya.
Header, menu, tab, tombol, formulir, serta layar tunggu dan galat memakai gaya dari
`apps-script/absensi-gaji/Style.html`.

- **Kinerja, Jadwal saya, War, Kelas, Akun, Pelanggaran, Penghargaan, Akses, Setelan** halaman React.
- **Absensi, Persetujuan, Rekap gaji, Evaluasi, jadwal tim** adalah halaman asli dari
  `apps-script/`, ditampilkan di dalam portal (bingkai satu domain). Isinya hanya diubah di
  `apps-script/`, lalu build web. Jangan membuat ulang halamannya di React. Logo, menu bawah,
  tombol tema, dan login bawaannya disembunyikan karena sudah disediakan portal.
- `apps/web/plugins/web-tentor/index.js` merakitnya saat build (dan `npm run dev`);
  `jembatan.js` menggantikan `google.script.run` dan menghubungkan halaman dengan portal;
  `dalam-portal.css` menyembunyikan bagian yang dobel.
- Uji layar: `node apps/pocketbase/test/web-tentor.layar.mjs` (perlu Playwright dan hasil
  build): akun tentor, HRD, peran ganda, alamat lama, refresh, dan sesi habis.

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

### War tentor

Pembagian bab kelas reguler tiap semester. Servernya di `pb_hooks/war*.js`, halamannya di
`apps/web/src/pages/kepegawaian/war/`.

1. **Periode & bab**: buat periode, isi mata kuliah dan bab (pilih dari materi web, ketik
   sendiri, atau salin periode lama). Periode baru berstatus *Draft* dan belum terlihat tentor.
2. **Pilih tentor → Buka pendaftaran**. Tentor mencentang *Online* / *Offline* per bab sampai
   ditutup manual atau lewat batas waktu.
3. Tim memilih pemenang: boleh lebih dari satu per bab, online dan offline terpisah, dan boleh
   yang tidak mendaftar.
4. **Umumkan**. Baru setelah ini tentor melihat bab yang ia dapat.

Tentor tidak pernah menerima nama pendaftar lain, hanya jumlahnya.

#### Jadwal kelompok

1. Buat kelompok (nama, online/offline, tempat dan ruangan).
2. Isi tanggal, jam, dan tentor per bab. Pilihan tentornya hanya pemenang bab itu sesuai mode
   kelompok. Satu bab boleh lebih dari satu pertemuan. **Isi otomatis** mengisi tanggal mingguan
   sesuai urutan bab dan membagi tentor di antara pemenang yang tidak bentrok.
3. **Simpan draft** tidak mengirim apa pun. **Terbitkan ke Calendar** membuat sesi menu Kelas
   (`kpg_sesi`) dan mengundang email tentor. Sesi yang bentrok (tentor, ruangan, atau kelompok)
   ditahan sampai ditekan "Tetap terbitkan".
4. Sesudah terbit, sesi itulah yang jadi acuan: perubahan dari menu Kelas atau Google Calendar
   ikut terlihat di sini. Perubahan dari halaman ini baru berlaku setelah diterbitkan lagi.

Kalender yang dipakai mengikuti **Kelas → Setelan** per tempat; kalau kosong, sesinya tersimpan
tapi belum masuk Calendar. Tentor hanya diundang ke sesinya sendiri dan tidak bisa melihat tamu
lain, jadi **jangan bagikan kalender kelas ke akun tentor**. Kelompok war juga muncul di
Kelas → Kelompok untuk diisi link grup WhatsApp-nya.

Salinan ke Google Sheets dan notifikasi Telegram belum dibuat.

### Menu Kelas

Satu tempat untuk memantau dan menjadwalkan kelas. Servernya di `pb_hooks/kelas*.js`,
halamannya di `apps/web/src/pages/kepegawaian/kelas/`.

Daftar kelas digabung dari tiga sumber:

- **Check Out**: pendaftaran privat berstatus `diterima` (sudah lunas). Pendaftar dengan kampus
  dan nama kelompok yang sama menjadi satu kelas; materi yang dipilih siswa ikut.
- **Sheet jadwal** `[NAMA] Jadwal ... Privat`: tiap tab satu mata kuliah. Topik tanpa tanggal dan
  tentor dihitung "belum dijadwalkan".
- **Ditambah manajer** di tab Kelompok, untuk siswa lama yang tidak ada di keduanya.

Tahap kelas: *Ada sisa sesi*, *Ongoing*, *Hampir habis* (sisa 2 sesi, atau 3 hari sebelum sesi
terakhir), dan *Selesai*.

**Tambah sesi** menyimpan sesi di `kpg_sesi`, membuat acara di kalender tempatnya, dan mengundang
email tentor. Kalau Google gagal, sesinya tetap tersimpan dan ada tombol **Kirim ulang**. Jam yang
digeser langsung di Google Calendar ikut terbaca saat sinkron. Sesi dari sheet tetap diubah di sheet.
Bentrok tentor, kelompok, dan ruangan dicek terhadap sesi di menu ini; penyewaan ruangan dan sheet
"Jadwal Offline" belum ikut dicek.

**Cek jarak** membandingkan pilihan < 8 / > 8 km siswa saat mendaftar, km di jadwal, dan km di absen
tentor. Km yang terisi otomatis adalah perkiraan (1,3 x garis lurus dari FK UNAIR).

Sekali di awal, HRD atau CEO membuka **Kelas → Setelan**: isi link Zoom dan ID keempat kalender.
Tentor melihat kelas berikutnya dan sesi yang belum diabsen di beranda portal.

### Pembagian data

| Data | Sumber kebenaran |
|---|---|
| Staff Database (nama, email, rekening) | Google Sheets, **hanya dibaca** |
| Jadwal privat / semi privat | Google Sheets (`[NAMA] Jadwal ... Privat`), hanya dibaca |
| Jadwal kelas reguler | Google Calendar, hanya dibaca server |
| Periode, pilihan, dan jadwal kelompok war tentor | PocketBase (`kpg_war`, `kpg_war_pilih`, `kpg_war_kelompok`, `kpg_war_jadwal`; sesi terbit di `kpg_sesi`) |
| Sesi yang dibuat di menu Kelas, link grup WA | PocketBase (`kpg_sesi`, `kpg_kelas`), disalin ke Google Calendar |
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
| `Kapasitas`, `Alias Nama`, `Akses` | `kpg_kapasitas`, `kpg_alias`, peran di `kpg_staf` (akses lama tidak diberikan otomatis) |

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

Di `/pengajar/hrd/setelan` (menu **HRD → Setelan**; boleh tempel URL utuh atau ID-nya saja):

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
| Empat kalender di Kelas → Setelan | ubah acara |
| Spreadsheet lama (hanya saat impor) | Viewer |

## 4. Menyalakan pertama kali

1. Cadangkan dulu: `deploy/backup-pocketbase.sh`.
2. Gabungkan branch ini ke branch yang dipakai server, lalu jalankan `deploy/update.sh`.
   Modul masih **mati** setelah deploy.
3. Buat HRD atau CEO pertama di dashboard PocketBase (`/_/`): collection `kpg_staf` → **New
   record** → isi email, pilih **peran**, isi kata sandi apa saja. Dia lalu masuk di `/pengajar`
   → **Pertama kali masuk / lupa sandi**. Yang berikutnya cukup ditambah CEO dari menu **HRD → Akses**.
   Kalau server sudah punya data akses lama, migrasi memindahkan yang HRD ke `kpg_staf`.
4. Ganti refresh token Google (bagian 3).
5. Di menu **HRD → Setelan**: isi ID spreadsheet, **Tarik Staff Database**, periksa dan
   terapkan tarif & periode.
6. Hentikan sistem lama: tutup web app Apps Script dan hapus trigger-nya, supaya tidak ada
   data baru yang masuk ke sana.
7. Impor data lama (bagian 5).
8. Di **HRD → Akses**, pastikan tiap tentor punya email yang benar dan tidak ganda.
9. Centang **Aktif**, lalu bagikan alamat `/pengajar/masuk` ke tentor.

## 5. Mengimpor data lama

Di menu **HRD → Setelan** → **Impor data lama**:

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

Menu Kelas: `test/kelas.test.mjs` (server) dan `test/kelas.layar.mjs` (layar, perlu hasil build).
War tentor: `test/war.test.mjs` dan `test/war.layar.mjs`.

Portal diuji dengan server email tiruan: kode, kata sandi, email tak terdaftar, dan pencabutan
hak (`test/kepegawaian-portal.test.mjs`).

**Belum diuji:** Google asli (scope, format sheet asli, kalender asli), pengiriman email asli,
foto HEIC dari iPhone, dan data lama yang sebenarnya.
