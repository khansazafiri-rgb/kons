# Website Absensi Tentor + Evaluasi Siswa + Rekap Gaji Otomatis — PCV Classroom

## Gambaran

```
Tentor buka website → login (kode 6 digit dikirim ke Gmail) → isi absen + upload foto (wajib)
   │  nominal dihitung otomatis sesuai Kontrak Tentor (hanya terlihat oleh HRD di sheet)
   ▼
Sheet "Absensi" ── HRD cek bukti, isi Nilai QC, ubah status jadi "Disetujui"
   │  baru setelah "Disetujui", honor sesi itu muncul di menu Riwayat tentor
   │
   │  Setelah absen, tentor dapat link + QR evaluasi khusus sesi itu → dibagikan ke siswa
   ▼
Web Evaluasi Siswa (rating bintang, dll) → sheet "Evaluasi Siswa" (otomatis tersambung ke sesi)
   ▼
Sheet "Rekap Gaji" per periode = honor + tugas siswa + bonus pertemuan + bonus kualitas (dari rating)
                                 + bonus loyalitas + Tentor Awards + Golden/Silver/Bronze − denda
```

Semuanya gratis, berjalan di akun Google PCV (Google Sheets + Apps Script). Bisa dibuka di HP (Android/iPhone) maupun laptop/Mac.

**Desain:**
- latar hitam elegan dengan cahaya merah PCV yang lembut di tepi dan tekstur titik halus (seperti dashboard Laporan Keuangan);
- kotak kaca gelap (glassmorphism), dengan tombol dan pilihan aktif berwarna merah PCV;
- tata letak dashboard seperti aplikasi;
- logo PCV bawaan berupa vektor (tetap tajam di semua layar);
- di laptop, tampilan otomatis jadi 2 kolom;
- ada **versi terang dan gelap**. Tombol ☀️/🌙 di pojok kanan atas mengganti tema, dan pilihannya diingat di perangkat masing-masing. Tema awal diatur di sheet Tampilan Web → *Tema Default* (Gelap / Terang / Ikuti Perangkat).

Contoh tampilan ada di folder `contoh-tampilan/terang/` dan `contoh-tampilan/gelap/`.

## Aturan pengisian absen (untuk tentor)

| Aturan | Keterangan |
|---|---|
| **Batas waktu** | Absen hanya bisa diisi **maksimal 10 hari** setelah tanggal mengajar. Lewat dari itu, web menampilkan tombol **Hubungi HRD via WhatsApp** dan absen tidak bisa dikirim. |
| **Bukti wajib** | Minimal **1 foto/file bukti** wajib diupload, baik untuk *Sesi Mengajar* maupun *Tugas Siswa*. Kelas **online** juga **wajib** mengisi link record Zoom. |
| **Edit absen** | Tentor bisa mengedit absennya sendiri (sesi mengajar & tugas siswa) dari menu **Riwayat → ✏️ Edit**, selama statusnya *Menunggu ACC* atau *Perlu Revisi*. Absen yang sudah *Disetujui* atau *Ditolak* terkunci. Setelah diedit, status *Perlu Revisi* kembali jadi *Menunggu ACC*, dan semua perubahan tercatat di kolom **Riwayat Edit Tentor** di sheet Absensi. |
| **Email login** | Hanya **email yang terdaftar** di HRD yang bisa dipakai login dan absen. Mau ganti email → ajukan ke HRD. |
| **Honor** | Tentor **tidak** melihat estimasi honor saat mengisi absen. Honor tiap sesi baru tampil di menu Riwayat setelah statusnya **Disetujui** HRD. Selama *Menunggu ACC* atau *Perlu Revisi*, nominalnya tidak ditampilkan. |

Batas 10 hari bisa diubah di sheet **Pengaturan** (*Absen paling lama boleh diisi* dan *Batas Lapor Absen*). Nomor WA HRD diubah di sheet **Tampilan Web**.

## Isi folder

| File | Ditempel ke Apps Script sebagai |
|---|---|
| `Code.gs` | Script **Code** (inti: perhitungan gaji, rekap, menu admin) |
| `Web.gs` | Script **Web** (website: login, absen, riwayat, evaluasi) |
| `Index.html` | HTML **Index** (web tentor) |
| `Evaluasi.html` | HTML **Evaluasi** (web siswa) |
| `Style.html` | HTML **Style** (tampilan/warna bersama) |
| `Hrd.html` | HTML **Hrd** (Panel HRD versi web) |

---

## Langkah pemasangan (±30 menit, sekali saja)

> Pakai **akun Google PCV**, yaitu pemilik *PCV Staff Database* dan form lama.

### 1. Buat spreadsheet
Buka **sheets.new** dan beri nama `PCV - Absensi & Gaji Tentor`.

### 2. Tempel kode
Di spreadsheet itu, buka **Extensions → Apps Script**, lalu:
1. **Code.gs**: hapus semua isinya, lalu tempel isi file `Code.gs`.
2. Klik **＋** (sebelah "Files") → **Script**, beri nama `Web`, lalu tempel isi `Web.gs`.
3. Klik **＋ → HTML**, beri nama `Index`, lalu tempel isi `Index.html`.
4. Klik **＋ → HTML**, beri nama `Evaluasi`, lalu tempel isi `Evaluasi.html`.
5. Klik **＋ → HTML**, beri nama `Style`, lalu tempel isi `Style.html`.
6. Klik **＋ → HTML**, beri nama `Hrd`, lalu tempel isi `Hrd.html`.
7. Klik 💾 **Save**.

Nama file harus persis `Index`, `Evaluasi`, `Style`, dan `Hrd` (Apps Script menambahkan `.html` sendiri).

### 3. Jalankan setup
0. Buka **Project Settings → Script Properties**, tambah `ID_STAFF` berisi ID *PCV Staff Database* (opsional: `ID_FORM_ABSEN_LAMA`, `ID_FORM_EVALUASI_LAMA`).
1. Di toolbar Apps Script, pilih fungsi **`setupAwal`** di dropdown, lalu klik **Run**.
2. Akan muncul permintaan izin. Klik **Review permissions**, pilih akun PCV, lalu **Advanced → Go to … (unsafe) → Allow**.
   Peringatan "unsafe" itu normal, karena skrip ini buatan sendiri dan bukan dari Google.
3. Tunggu sampai muncul *Execution completed*.

Setelah setup selesai, sistem sudah:
- membuat semua sheet;
- menyalin data tentor dari Database Staff;
- membuat folder Drive **"Bukti Absensi Tentor PCV (web)"**;
- memasang trigger otomatis.

### 4. Terbitkan website (deploy)
1. Di Apps Script, klik **Deploy → New deployment**.
2. Klik ikon ⚙️ di sebelah "Select type", lalu pilih **Web app**.
3. Isi:
   - Description: `v1`
   - Execute as: **Me (akun Google PCV)**
   - Who has access: **Anyone**
4. Klik **Deploy** (kalau diminta izin lagi, Allow) dan **salin Web app URL**-nya.
   - **Web tentor** = URL itu.
   - **Web evaluasi siswa** = URL itu + `?p=evaluasi`.
   - **Panel HRD** = URL itu + `?p=hrd`.
5. Di spreadsheet, refresh tab. Menu **PCV Gaji → Tampilkan link website & Panel HRD** juga menampilkan ketiga link.

Agar link lebih rapi, singkat pakai s.id atau bit.ly, misal `s.id/absen-pcv` dan `s.id/evaluasi-pcv`.

### 5. Sesuaikan data
- **Tampilan Web**:
  - **No. WA HRD** isi dengan format `628...`;
  - ubah teks sapaan atau pengumuman kalau perlu;
  - logo PCV dan warna merah PCV (`#8B0000`) sudah terpasang otomatis. Kalau mau logo lain, isi URL Logo.
  - kalau merah PCV diganti warna lain, seluruh latar dan tombol ikut berubah.
- **Email login tentor**: absen **hanya bisa pakai email yang terdaftar** (kolom *Email* di PCV Staff Database, tersalin ke sheet **Tentor** → *Email Utama*). Email lain tidak bisa dipakai login. Kalau tentor mengajukan ganti email, pakai sheet **Ganti Email** (lihat *Rutinitas HRD → Ganti email tentor*).
- **Status aktif tentor**: tambahkan kolom **`Aktif Absensi`** (`Ya` / `Tidak`) di kanan tabel PCV Staff Database, judulnya di baris 3 sejajar judul kolom lain. Tentor `Tidak` tidak bisa login. Isinya disalin ke sheet **Tentor** **otomatis beberapa detik setelah Database Staff diedit** (plus sinkron cadangan setiap malam), atau langsung lewat menu **PCV Gaji → Sinkron data tentor**. Kalau kolom itu tidak dibuat, isi langsung kolom *Aktif?* di sheet **Tentor**.
- Hasil pengecekan Tahap 2 ada di Google Sheet **"Tahap 2 – Ceklis Data Tentor (untuk HRD)"**.
- **Pengaturan → Periode gaji**: sudah diisi *Periode 1: 1 Agu – 30 Sep 2026* dan *Periode 2: 1 Okt – 20 Des 2026*. Tambah baris tiap semester baru.

### 6. Uji coba
1. Buka web tentor di HP dan login pakai email tentor kamu sendiri (misal email Yasir di sheet Tentor). Kode masuk akan dikirim ke email.
2. Isi satu absen tes, lalu cek: baris baru muncul di sheet **Absensi** dan foto masuk ke folder bukti.
3. Buka link evaluasi yang muncul, isi dari **HP lain**. HP yang sedang login sebagai tentor memang sengaja diblokir.
4. Di sheet Absensi, ubah **Status ACC** jadi `Disetujui`, lalu klik **PCV Gaji → Perbarui Rekap Gaji sekarang**.
5. Setelah selesai, hapus baris tes di Absensi dan Evaluasi Siswa.

### 7. (Opsional) Pindahkan data lama periode berjalan
- **PCV Gaji → Impor absen dari Google Form lama**, isi `2026-10-01`. Durasi teks, PPT, jenis kelas, dan lokasi dipetakan otomatis. Kolom jarak dan nilai QC dicek HRD.
- **PCV Gaji → Impor evaluasi dari Google Form lama**, isi `2026-10-01`. Rating otomatis dicocokkan ke absen (nama tentor + tanggal).
  - Rating **anonim ("-")** dianggap **sah khusus semester Ganjil 2026/2027**. Ini diatur di Pengaturan → *Rating anonim dianggap sah untuk semester*; kosongkan nilainya mulai semester depan.
  - Rating yang tidak ketemu absennya ditandai **Perlu cek**. HRD bisa ubah kolom *Valid?* jadi `Ya` kalau dianggap sah.
  - Di web evaluasi yang baru, siswa tetap wajib mengisi nama.

### 8. Go-live
1. Bagikan link web tentor ke grup tentor, dan link evaluasi ke siswa. Tentor juga otomatis dapat link + QR per sesi.
2. Matikan form lama: buka form lama → *Responses* → matikan *Accepting responses*.
3. Share spreadsheet **dan** folder bukti ke HRD sebagai **Editor**.

---

## Cara mengubah web (untuk kamu & HRD)

**Langsung berubah, tanpa deploy ulang.** Cukup edit sheet, lalu refresh website:

| Mau ubah | Edit di |
|---|---|
| Logo, warna latar/tombol, tema awal (gelap/terang), judul, sapaan, pengumuman (banner), pesan terima kasih, tampil/sembunyikan nominal ke tentor | **Tampilan Web** |
| Pertanyaan evaluasi siswa (tambah, hapus, urutan, wajib/tidak, pilihan jawaban, email siswa opsional) | **Pertanyaan Evaluasi** |
| Jenis kelas (tambah program baru, nonaktifkan) | **Jenis Kelas** |
| Nominal tarif | **Tarif** |
| Nilai bonus, kelipatan bonus, poin SP, minimal mengajar, batas jarak 8 km, periode gaji | **Pengaturan** |
| Jenis kelas yang dihitung Kelas Reguler (bonus) dan Minimal Mengajar | **Jenis Kelas** |
| Ganti email login tentor (kalau ada yang mengajukan) | **Ganti Email** |
| Tentor keluar / nonaktif | kolom *Aktif Absensi* di PCV Staff Database (atau *Aktif?* di sheet **Tentor**) → `Tidak` |

**Contoh: tambah program baru "Kelas UKMPPD" Rp180.000/sesi**
1. Di sheet **Tarif**, tambah baris: Kode `UKMPPD`, lebih dari `0`, s/d `99999`, nominal `180000`.
2. Di sheet **Jenis Kelas**, tambah baris: `Kelas UKMPPD` | `FLAT` | `UKMPPD` | +25rb offline `Ya`/`Tidak` | Aktif `Ya`.
3. Pilihannya langsung muncul di web tentor.

**Perlu deploy ulang** kalau mengubah desain HTML/CSS atau logika di Apps Script:
1. Edit filenya di Apps Script, lalu Save.
2. Klik **Deploy → Manage deployments → ✏️ (Edit) → Version: New version → Deploy**.

⚠️ Jangan pakai "New deployment", karena URL-nya akan berubah.

---

## Rutinitas HRD

### Panel HRD (web) — paling praktis, bisa dari HP
Buka **link web + `?p=hrd`** (lihat menu **PCV Gaji → Tampilkan link website & Panel HRD**). Login pakai kode 6 digit yang dikirim ke email.

- **Siapa yang bisa masuk:** hanya **pemilik dan Editor spreadsheet** absensi. Untuk memberi akses ke HRD baru, *Share* spreadsheet ke emailnya sebagai **Editor**. Untuk mencabut, hapus dari *Share*; aksesnya berhenti paling lama 10 menit kemudian.
- **Menu Absen:** daftar absen per status (Menunggu ACC, Perlu Revisi, Disetujui, Ditolak), filter periode, dan pencarian. Klik satu absen untuk melihat semua isian, **foto bukti** (langsung tampil, tidak perlu buka Drive), link Zoom, peringatan sistem, riwayat edit, dan nominal. Di situ HRD bisa:
  - mengisi Nilai QC, Koreksi Durasi, Koreksi Jarak, atau Tarif Manual;
  - klik **✓ Setujui**, **✏️ Revisi**, atau **✕ Tolak**. Revisi dan Tolak wajib mengisi Catatan HRD, yang akan terlihat oleh tentor.
  - ACC banyak sekaligus: centang beberapa absen di tab *Menunggu ACC*, lalu klik **ACC terpilih**.
  - **🗑 Hapus absen ini** (di bagian bawah detail, klik 2 kali untuk konfirmasi): khusus absen uji coba atau salah input. Barisnya dihapus permanen dari sheet Absensi, foto bukti yang diupload lewat web dipindah ke Trash Drive (masih bisa dipulihkan 30 hari), dan rating siswa untuk sesi itu tidak dihitung lagi. Untuk absen asli yang tidak layak dibayar, lebih baik pakai **Tolak** supaya jejak dan alasannya tetap tersimpan.
- **Menu Rekap:** total gaji per periode, rincian per tentor (honor, bonus, potongan, rekening), dan tombol **Simpan ke sheet Rekap Gaji** untuk diunduh sebagai PDF/Excel.
- **Menu Evaluasi:** rating siswa berstatus *Perlu cek*, tinggal klik **Sah** atau **Tidak sah**.
- Semua perubahan langsung tersimpan di spreadsheet yang sama, jadi Panel HRD dan spreadsheet selalu sinkron.
- Bukti berupa PDF dibuka lewat Google Drive. Supaya HRD bisa membukanya, *Share* folder Drive **"Bukti Absensi Tentor PCV (web)"** ke HRD sebagai **Viewer**.
- Yang tetap dikerjakan di spreadsheet: Pelanggaran, Penghargaan, Ganti Email, Tarif, Pengaturan, dan Tampilan Web.

### Lewat spreadsheet

**Rutin** di sheet **Absensi**:
1. Filter kolom *Status ACC* = `Menunggu ACC`.
2. Buka link bukti dan baca kolom **Peringatan Sistem** (oranye). Contoh peringatannya:
   - nilai QC belum diisi;
   - jarak belum diisi;
   - kemungkinan dobel;
   - lapor lebih dari 10 hari;
   - tanggal di luar periode.
3. Isi **Nilai QC** (per sesi), dan kalau perlu **Koreksi Durasi**, **Koreksi Jarak**, atau **Tarif Manual**. Nominal langsung dihitung ulang.
4. Ubah **Status ACC**:
   - `Disetujui`;
   - `Ditolak`;
   - `Perlu Revisi`: isi juga **Catatan HRD**, yang akan terlihat oleh tentor di menu *Riwayat*. Tentor lalu bisa mengedit absennya, dan statusnya otomatis kembali ke `Menunggu ACC`.
5. Kalau absen pernah diedit tentor, lihat kolom **Riwayat Edit Tentor**. Contoh isinya: `21/12 13:29 — Jam selesai: 20:40 → 21:00; foto bukti +1`.

Bisa ACC sekaligus: blok beberapa baris lalu klik **PCV Gaji → Setujui (ACC) baris yang dipilih**.

**Evaluasi Siswa**: baris berstatus `Perlu cek` (belum cocok dengan absen / 1 HP mengisi banyak nama / anonim di luar semester yang diizinkan) tidak dihitung untuk bonus sampai HRD mengubahnya jadi `Ya`.

**Pelanggaran**: tambah baris dan pilih jenisnya. Poin, denda, dan status SP otomatis masuk ke rekap.

**Ganti email tentor** (kalau ada yang mengajukan): buka sheet **Ganti Email** (atau menu **PCV Gaji → Ganti email tentor**), lalu isi satu baris:
1. **Nama Tentor**: pilih dari daftar. *Email Lama* terisi otomatis.
2. **Email Baru**: ketik email barunya.
3. **Alasan / Catatan**: opsional.

Kolom **Status** langsung terisi:
- `✅ Diterapkan …`: email baru sudah aktif. Email di sheet **Tentor** dan di **PCV Staff Database** ikut diganti, jadi sinkron malam tidak mengembalikan email lama. Email lama langsung tidak bisa login (tentor yang sedang login otomatis keluar), dan disimpan di kolom *Email Lama* sebagai riwayat supaya absen lamanya tidak ditandai.
- `❌ …`: tidak diterapkan, misalnya format email salah atau email sudah dipakai tentor lain. Perbaiki Email Baru di baris yang sama.

Baris yang sudah ✅ terkunci. Kalau tentor ganti email lagi, buat baris baru. Sheet ini sekaligus jadi catatan semua pengajuan ganti email.

**Akhir periode:**
1. Isi sheet **Penghargaan**: Tentor Awards, dan medali di periode akhir semester.
2. Buka **Rekap Gaji**, pilih periode di sel B2, dan cek kolom *Absen Belum di-ACC*.
3. Unduh lewat **File → Download → PDF / Excel**, lalu transfer sesuai **TOTAL DIBAYAR**.

---

## Cara sistem menghitung

**Gaji per sesi** (Kontrak Pasal 6):
- **PPT Standarisasi**: 6.1.b, QC 0–7 = Kategori 1, QC 8–12 = Kategori 2.
- **PPT lain**: 6.1.a. PPT dosen/tentor lain = K1, PPT sendiri lama = K2, PPT sendiri baru = K2 (QC 0–7) atau K3 (QC 8–12).
- **Review UTB/UAB**: 6.1.e.
- **Ilmiah**: 6.1.c.
- **Olimpiade**: 6.1.f.
- **Tramed**: 6.1.d.
- **Di tempat siswa**: 6.1.g, dengan batas ≤ / > 8 km dari FK Unair.
- **Kebut CCS / Kebut Tramed**: Rp200.000 per sesi, sama untuk online maupun offline.
- **Tambahan offline +Rp25.000** untuk kelas offline, kecuali 6.1.g, Tramed, dan Kebut CCS.
- **Tugas siswa**: Rp30.000 per tugas.

Sebelum HRD mengisi QC, nominal dihitung pakai kategori terendah.

**Bonus** (Peraturan Tambahan Semester Genap 2026/2027, berlaku 1 Januari – 31 Juli 2027):
- **Bonus pertemuan**: Rp50rb setiap kelipatan **20 pertemuan Kelas Reguler** yang sah (status Disetujui), termasuk kelas tambahan. Dihitung kumulatif per semester, jadi sisa pertemuan Periode 1 terbawa ke Periode 2.
- **Bonus rating**: Rp50rb setiap kelipatan **20 rating bintang 5 valid** dari siswa Kelas Reguler dalam satu periode, dan rating itu harus berasal dari **minimal 5 pertemuan berbeda**. Dihitung otomatis dari sheet Evaluasi Siswa.
- **Tentor Awards**: Rp50rb per kategori, tiap periode. **Golden / Silver / Bronze**: Rp150rb / Rp100rb / Rp50rb di akhir semester. Keduanya diisi HRD di sheet Penghargaan.
- **Bonus loyalitas dan bonus kualitas (rata-rata rating) sudah dihapus.**
- **Semua bonus gugur** kalau poin pelanggaran semester mencapai **6 (SP II)** atau lebih, atau ada pelanggaran integritas (bisa dimatikan di Pengaturan: *Pelanggaran Integritas Menggugurkan Semua Bonus?*). Honor mengajar dan tugas siswa tetap dibayar.
- **Tingkat disiplin**: 1–2 poin Teguran, 3–5 SP I, 6–7 SP II, 8–11 SP III, 12+ evaluasi pemutusan kerja sama.
- **Minimal mengajar 10 kelas per semester** (Kontrak Pasal 3 Ayat 6): dihitung dari kelas yang disetujui dengan jenis yang bertanda *Dihitung Minimal Mengajar? = Ya*. Dicek di **periode terakhir semester**: selama periode berjalan, rekap hanya menampilkan "sementara x/10 kelas"; setelah periode itu selesai, tentor aktif yang kurang dari 10 kelas otomatis mendapat **6 poin** (jadi SP II dan semua bonus gugur). Berlaku mulai Semester Genap 2026/2027. Jangan input pelanggaran ini manual di sheet Pelanggaran, supaya tidak terhitung dua kali.
- **Potongan denda** maksimal 50% dari bruto. Sisanya dipotong di periode berikutnya.

**Kelas Reguler dan Minimal Mengajar diatur per jenis kelas** di sheet **Jenis Kelas**, kolom *Kelas Reguler (Bonus Pertemuan & Rating)?* dan *Dihitung Minimal Mengajar?*. Bawaannya: Kelas Reguler = *Reguler Preklinik - Kelompok* dan *Reguler Preklinik - Privat / Semi Privat*; Minimal Mengajar = Kelompok, Privat/Semi Privat, Ilmiah, Olimpiade. Semua angka bonus, kelipatan, dan poin bisa diubah di sheet **Pengaturan**.

**Rating tanpa sesi** (dari link evaluasi umum yang tidak cocok dengan absen) dihitung sebagai Kelas Reguler kalau siswa memilih "Kelas Regular" di pertanyaan *Dari kelas apa?*.

## Keamanan
- **Login tentor**: kode sekali pakai dikirim ke email terdaftar. Kode berlaku 10 menit, maksimal 5 kali salah, dan login tersimpan 30 hari di HP tentor.
- **Spreadsheet dan folder bukti** hanya bisa diakses akun PCV dan HRD. Tentor dan siswa hanya bisa lewat website.
- **Menu admin** hanya bisa dijalankan pemilik atau editor spreadsheet.
- **Evaluasi siswa**:
  - 1 nama hanya bisa mengisi 1 kali per sesi;
  - HP yang sedang login sebagai tentor tidak bisa mengisi;
  - 1 HP yang mengisi banyak nama ditandai `Perlu cek`.

## Catatan
- Di bagian atas website muncul tulisan kecil *"This application was created by a Google Apps Script user"*. Ini normal untuk akun Gmail biasa (bukan Google Workspace).
- Kuota email gratis Gmail untuk kode login sekitar 100 email/hari. Cukup, karena tiap tentor cukup login sekali per 30 hari per HP.
- Kelas tanggal 21 Des – 31 Jan tidak masuk periode mana pun dan akan ditandai di Peringatan Sistem. Kalau ada, tambahkan periode di sheet Pengaturan.
- **Kalau ada error**: buka Apps Script → **Executions** untuk melihat pesannya.
