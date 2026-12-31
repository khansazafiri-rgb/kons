# Prompt lanjutan: Dashboard Database Tentor PCV Classroom

Salin seluruh isi file ini ke chat baru.

---

## Siapa saya dan bisnis saya

Saya CEO **PCV Classroom** (Primus Coltus Virtus), bimbel kedokteran di Surabaya. Kelasnya preklinik (kelompok/reguler dan privat/semi privat), ilmiah, olimpiade, praktik tramed, review ujian blok (UTB/UAB), dan Kebut CCS/Tramed. Ada sekitar 90 tentor (mahasiswa FK dan dokter muda). Kelas berjalan online, offline di kantor PCV (Wisma Permai), atau offline di tempat siswa (cafe, coworking, rumah, kos).

Semua tools saya ada di Google Workspace dengan akun Google PCV. HRD saya **Deva**. Bahasa santai: "gue/lu" boleh, jawab dalam Bahasa Indonesia.

## Yang sudah jadi di chat sebelumnya (jangan dibangun ulang)

### 1. Sistem absensi + gaji tentor (Google Apps Script web app, sudah live)
- **Spreadsheet sistem:** "PCV - Absensi & Gaji Tentor" di Drive akun PCV. Kode terikat ke spreadsheet ini (Extensions → Apps Script). File: `Code.gs`, `WebScript.gs` (isinya file Web.gs), `Index.html` (web tentor), `Evaluasi.html` (web siswa), `Style.html` (tampilan bersama), `Hrd.html` (Panel HRD).
- **Link web:** `https://script.google.com/macros/s/AKfycbxT2xDCyofmeyOovxC3vfs3KiQzBSI8HYe6JmSjMEWzligQEXn929lVxmW9VOzGHw/exec`
  - Web tentor: link itu. Login tentor pakai kode 6 digit ke **1 email terdaftar** (email lain ditolak).
  - Evaluasi siswa: `…/exec?p=evaluasi` (link khusus sesi `&s=KODE`, link khusus tentor `&t=KODE`).
  - Panel HRD: `…/exec?p=hrd`. Hanya pemilik & Editor spreadsheet yang bisa masuk. Fitur: ACC/Revisi/Tolak absen dengan foto bukti, isi Nilai QC/koreksi, ACC massal, hapus absen, rekap gaji, validasi rating siswa.
  - Sudah ada link pendek bitly.
- **Sheet di spreadsheet sistem:** Pengaturan (setelan + periode gaji), Tampilan Web, Jenis Kelas, Tarif, Tentor, Absensi, Pertanyaan Evaluasi, Evaluasi Siswa, Pelanggaran, Penghargaan, Rekap Gaji, Ganti Email.
- **Sheet "Tentor"** (kolom): Nama Tentor | Email Utama (satu-satunya email login) | Email Lama (riwayat) | Mengajar Sejak | Semester Aktif | Koreksi Semester | Aktif? | Bank | No. Rekening | Nama Rekening | Kode Link Evaluasi.
- **Sheet "Absensi"**: 1 baris per sesi/klaim, berisi ID (ABS-xxxxx), email, nama tentor, jenis klaim (Sesi Mengajar / Tugas Siswa), tanggal, jam mulai–selesai, durasi, jenis kelas, review ujian, lokasi, alamat, jarak, PPT, sendiri/berpasangan, nama kelas/siswa, topik, jumlah siswa, kelas tambahan, bukti, link, Nilai QC, koreksi, Status ACC (Menunggu ACC / Disetujui / Ditolak / Perlu Revisi), catatan HRD, periode, nominal, peringatan sistem.
- **Sinkron dengan PCV Staff Database sudah otomatis:** trigger `saatDatabaseDiubah` (onEdit + onChange pada spreadsheet Database) menyalin data tentor ke sheet Tentor beberapa detik setelah Database diedit, plus sinkron cadangan tiap malam. Kolom opsional di Database: "Aktif Absensi" (Ya/Tidak). Ganti email tentor lewat sheet "Ganti Email" di spreadsheet sistem (ikut mengubah kolom Email di Database).
- **Aturan gaji & bonus Semester Genap 2026/2027** (berlaku 1 Jan – 31 Jul 2027) sudah diterapkan:
  - tarif per sesi sesuai Kontrak Pasal 6;
  - bonus pertemuan Rp50rb per 20 pertemuan Kelas Reguler (Kelompok + Privat/Semi Privat);
  - bonus rating Rp50rb per 20 rating bintang 5 valid Kelas Reguler per periode, minimal dari 5 pertemuan berbeda;
  - Tentor Awards Rp50rb/kategori; Golden/Silver/Bronze Rp150/100/50rb di akhir semester;
  - bonus loyalitas & kualitas sudah dihapus;
  - SP: 3 poin SP I, 6 SP II (semua bonus gugur), 8 SP III, 12 evaluasi pemutusan;
  - minimal mengajar 10 kelas per semester, kurang dari itu otomatis +6 poin di akhir semester;
  - denda dipotong maksimal 50% per periode;
  - absen maksimal 10 hari setelah tanggal mengajar, bukti foto wajib, kelas online wajib link record Zoom;
  - honor baru terlihat tentor setelah Disetujui HRD.
- **Desain web:** gelap/terang dengan tombol ☀️/🌙, latar hitam elegan + cahaya merah PCV lembut + tekstur titik (tema terang: putih kemerahan), kartu kaca (glassmorphism), warna utama merah PCV **#8B0000**, aksen emas #FFB547, font **Plus Jakarta Sans**, logo PCV (vektor) bawaan, menu bawah melayang bentuk pil, responsif HP dan laptop. Dashboard baru sebaiknya memakai gaya yang sama.

### 2. File penting (ID Google)
- **PCV Staff Database** (sumber data tentor): `(ID disimpan di luar repo)`. Sheet "Database Tentor PCV", judul kolom di **baris 3**, data mulai baris 4. Kolom A–Q antara lain: B Nama, D Mengajar Sejak (sengaja dibulatkan ke awal semester, **jangan diubah**), G Email, J Bank, K No. Rekening, L Nama Rekening. Spreadsheet ini memakai **locale Indonesia** (argumen rumus dipisah titik koma `;`).
- **Kontrak Tentor 26/27 Genap:** `(ID disimpan di luar repo)`. Pasal 3 Ayat 4–5 mengatur reschedule: pengajuan paling lambat **H-5** dengan alasan jelas; reschedule di hari H wajib mencari tentor pengganti. Pasal 3 Ayat 6: minimal mengajar 10 kelas per semester.
- **Peraturan Tambahan (bonus & disiplin):** `(ID disimpan di luar repo)`. Pasal 5: reschedule/pembatalan kurang dari 24 jam tanpa alasan darurat = **2 poin + denda Rp25.000**, bisa jadi 3 poin kalau berulang; no-show 3 poin Rp50rb; no-show kedua dst 4 poin.
- Jawaban Google Form absen lama: `(ID disimpan di luar repo)`. Jawaban form evaluasi lama: `(ID disimpan di luar repo)`.
- Ceklis data tentor Tahap 2 (untuk HRD): `(ID disimpan di luar repo)`.
- Halaman bantu tempel kode ke Apps Script: https://claude.ai/artifact/VewZ4eQerGz9WYUZmA88kq
- Kode sumber lengkap + smoke test lokal (Node, tanpa dependensi) ada di folder proyek `pcv-absensi-gaji` (ZIP `pcv-absensi-gaji.zip`).

## Yang ingin saya bangun sekarang

**Dashboard Database Tentor** tersendiri: perkembangan dan perluasan dari sheet "Database Tentor PCV".

1. **Selalu sinkron dengan sheet asal.** PCV Staff Database tetap jadi sumber utama data tentor. Dashboard membaca dan memperluasnya, dan perubahan di sheet asal langsung terlihat di dashboard.
2. **Sinkron dengan dashboard operasional** (data jadwal/job mengajar) untuk **occupancy rate tentor**: tiap tentor sedang memegang berapa job mengajar, baik yang sudah diajarkan maupun yang masih akan datang, dibandingkan kapasitasnya.
3. **Akses beberapa email lain (manager operasional)** untuk mendata **jatah reschedule** tiap tentor. Reschedule dihitung total per tentor; kalau melewati batas jatah, tentor mendapat **peringatan** (dan bila perlu tersambung ke sheet Pelanggaran di sistem absensi, yang poin & dendanya otomatis masuk rekap gaji).
4. Tampilan sebaiknya mengikuti desain web absensi (merah PCV, glassmorphism, terang/gelap), bisa dibuka di HP dan laptop.

## Yang perlu ditanyakan ke saya sebelum membangun
- Link dan struktur **dashboard operasional** (jadwal/job mengajar): spreadsheet apa, kolom apa saja, dan bagaimana 1 "job" didefinisikan (per kelas/topik atau per sesi).
- Definisi **occupancy rate**: kapasitas maksimal job per tentor itu angka tetap, per tentor, atau dari ketersediaan jadwal?
- **Jatah reschedule:** berapa kali per semester atau periode, apakah reschedule H-5 yang sah dihitung juga atau hanya yang mendadak, dan apa bentuk peringatannya (notifikasi di dashboard, email, WA, atau otomatis jadi poin pelanggaran).
- **Daftar email manager operasional** dan hak aksesnya (lihat saja atau boleh input reschedule).
- Apakah dashboard ini dibangun di Apps Script yang sama dengan sistem absensi (lebih mudah berbagi data dan login), atau terpisah.

## Catatan teknis dari chat sebelumnya
- Apps Script web app: deploy dengan *Execute as: Me*, *Who has access: Anyone*. Setiap ubah kode: **Deploy → Manage deployments → Edit → New version** (jangan New deployment, link berubah). Nama file HTML harus persis sesuai `createTemplateFromFile`.
- Jangan bagikan link yang mengandung `/u/0/` atau `/u/2/`; pakai link bersih berakhiran `/exec`.
- Rumus di spreadsheet berlocale Indonesia pakai `;`.
- Saya lebih suka diberi halaman bantu dengan tombol Salin per file untuk menempel kode, panduan langkah demi langkah, dan tes sebelum diserahkan.
