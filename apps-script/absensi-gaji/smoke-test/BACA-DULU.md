# Smoke Test Lokal — Web Absensi & Gaji PCV

Versi uji yang berjalan **di laptop sendiri**, tanpa Google dan tanpa deploy.

Isinya **kode yang sama persis** dengan yang nanti dipasang di Apps Script (`Code.gs` & `Web.gs`). Bedanya, Google Sheets diganti spreadsheet tiruan yang datanya disimpan di file `smoke-test/data/data.json`. Jadi alur pengisian, perhitungan gaji, dan rekapnya sama dengan versi asli.

## Yang dibutuhkan
**Node.js** versi 18 ke atas (gratis): unduh versi **LTS** di https://nodejs.org lalu install seperti aplikasi biasa.
Tidak perlu `npm install` apa pun.

## Cara menjalankan

1. Ekstrak ZIP `pcv-absensi-gaji.zip`. Folder `smoke-test` harus tetap berada di dalam folder `pcv-absensi-gaji`, bersama `Code.gs`, `Web.gs`, dan file `.html`.
2. Jalankan servernya:
   - **Windows:** buka folder `smoke-test`, lalu klik dua kali **`MULAI (Windows).bat`**.
   - **Mac / Linux:** buka aplikasi **Terminal**, ketik `cd ` (pakai spasi), seret folder `smoke-test` ke jendela Terminal, tekan Enter, lalu ketik:
     ```
     node server.js
     ```
3. Buka di browser:
   - **Web tentor:** http://localhost:3000
   - **Web evaluasi siswa:** http://localhost:3000/?p=evaluasi
   - **Panel HRD (web, sama seperti versi asli):** http://localhost:3000/?p=hrd. Login pakai `hrd@demo.pcv`; kodenya langsung muncul di layar.
   - **Panel tiruan spreadsheet:** http://localhost:3000/admin
4. Untuk berhenti, tutup jendela hitamnya atau tekan `Ctrl + C`.

**Mau coba dari HP?** Pastikan HP terhubung ke WiFi yang sama dengan laptop. Buka alamat `http://192.168.x.x:3000` yang tercetak di jendela server, atau yang tertera di Panel HRD bagian "Buka dari HP".

## Skenario uji yang disarankan

1. **Login tentor.** Buka web tentor, masukkan `bunga@demo.pcv`, lalu klik *Kirim kode*.
   Di mode uji, kode 6 digit **langsung muncul di layar** (di versi asli dikirim ke email). Masukkan kodenya.
2. **Isi absen.** Klik menu *Absen* dan coba beberapa variasi:
   - kelas online dengan PPT Standarisasi;
   - offline di tempat siswa dengan jarak lebih dari 8 km;
   - review ujian;
   - Kebut CCS;
   - tugas siswa.

   Upload foto apa saja sebagai bukti (**wajib**). Kelas online juga wajib mengisi link Zoom.
   Coba juga pilih tanggal lebih dari 10 hari lalu: absen ditolak, dan muncul tombol WA ke HRD.
   Honor **tidak** tampil saat mengisi absen; nominalnya baru muncul di Riwayat setelah di-ACC HRD.
3. **Evaluasi siswa.** Setelah absen terkirim, muncul link dan QR evaluasi.
   Buka linknya di **jendela penyamaran (incognito)** atau HP lain. HP yang sedang login sebagai tentor sengaja diblokir. Beri rating.
4. **Panel HRD** (http://localhost:3000/admin):
   - lihat absen yang masuk, peringatan sistem, dan foto bukti;
   - isi **nilai QC** dan ubah status jadi **Disetujui**, lalu lihat nominalnya berubah;
   - tambah **pelanggaran**, lalu lihat poin, denda, dan potongannya di rekap;
   - pilih periode dan klik **Perbarui Rekap Gaji**;
   - **ganti email tentor** (bagian *Sheet "Ganti Email"*): pilih nama, isi email baru, lalu coba login. Email lama ditolak, email baru bisa.
5. **Edit absen.** Di menu *Riwayat*, klik **✏️ Edit** pada absen yang masih *Menunggu ACC* atau *Perlu Revisi*. Ubah sesuatu (jam, topik, foto), lalu simpan. Di Panel HRD, perubahannya tercatat di bawah topik (kotak biru ✏️).
6. **Lihat sisi tentor lagi.** Di menu *Riwayat* (klik ikon refresh di beranda kalau perlu), status sudah berubah jadi Disetujui dan angka beranda ikut ter-update.
7. **Contoh data.** Tombol **"Isi contoh data"** di Panel HRD membuat 14 sesi disetujui dan 16 rating untuk `andi@demo.pcv`. Login pakai akun itu untuk melihat beranda yang sudah "ramai": progress bonus pertemuan, rating 4,9, dan seterusnya.

**Akun contoh:** `andi@demo.pcv`, `bunga@demo.pcv`, `citra@demo.pcv`. Tentor baru bisa ditambah di Panel HRD.
**Ulangi dari nol:** klik **Reset semua data** di Panel HRD.
**Sudah pernah menjalankan versi sebelumnya?** Data uji lama otomatis dibuat ulang saat server dijalankan, karena format kolomnya berubah (ada sheet baru *Ganti Email*). File lama disimpan sebagai cadangan di folder `data`.

## Bedanya dengan versi asli

| Bagian | Smoke test lokal | Versi asli (Google) |
|---|---|---|
| Kode login | Langsung tampil di layar | Dikirim ke email tentor |
| Spreadsheet | Tiruan, tampil di Panel HRD | Google Sheets sungguhan |
| Foto bukti | Disimpan di `smoke-test/data/bukti/` | Folder Google Drive |
| Data tentor | 3 akun contoh | Disalin dari *PCV Staff Database* |
| Alamat web | `localhost:3000` | Link Web App Google (`script.google.com/...`) |

Pita kuning "🧪 Mode smoke test" di bagian atas halaman hanya muncul di versi uji ini.
Kalau ada yang ingin diubah setelah mencoba (pertanyaan, urutan form, tampilan), kabari saja. Perubahan di versi uji otomatis berlaku juga untuk versi asli, karena kodenya sama.
