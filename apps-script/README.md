# Apps Script: absensi & dashboard tentor

Kode sumber dua web Google Apps Script yang sudah berjalan. **Datanya tidak ada di sini.**
Spreadsheet berdiri sendiri di Google Drive, dan kode terhubung lewat ID yang disimpan di setelan.

| Folder | Isi |
|---|---|
| `absensi-gaji/` | Absen tentor, evaluasi siswa, Panel HRD, rekap gaji. Mulai dari `PANDUAN.md`. |
| `dashboard-tentor/` | Occupancy rate, jadwal mengajar, reschedule. Mulai dari `BACA-DULU.txt`. |

## Repo ini publik

Jangan commit ID spreadsheet, email pribadi, nomor HP, rekening, atau data tentor/siswa.
Data di folder `tes/` dan `smoke-test/` adalah data contoh.

## Menghubungkan ke spreadsheet

Apps Script > **Project Settings > Script Properties**:

| Project | Properti | Isi |
|---|---|---|
| Dashboard | `ID_STAFF` | ID PCV Staff Database (wajib) |
| Dashboard | `ID_ABSENSI` | ID PCV - Absensi & Gaji Tentor (wajib) |
| Absensi | `ID_STAFF` | ID PCV Staff Database (hanya pemasangan baru) |
| Absensi | `ID_FORM_ABSEN_LAMA`, `ID_FORM_EVALUASI_LAMA` | Opsional, untuk impor form lama |

**Dashboard yang sudah live:** isi kedua properti **sebelum** menempel kode dari repo ini, karena
versi sebelumnya menyimpan ID di dalam kode. Absensi yang sudah live membaca ID dari sheet
Pengaturan, jadi tidak perlu diubah.

Push ke GitHub tidak mengubah web yang live. Kode tetap ditempel ke Apps Script, lalu
Deploy > Manage deployments > Edit > New version.

## Tes

```bash
node apps-script/dashboard-tentor/tes/tes.js
node apps-script/absensi-gaji/smoke-test/server.js   # buka http://localhost:3000
```

## Hubungan antarsistem

Sudah berjalan: dashboard membaca Staff Database, Google Calendar, dan file jadwal privat.
Reschedule yang disetujui HRD ditulis ke sheet Pelanggaran di absensi, lalu masuk rekap gaji.

Belum dibuat:
1. Mencocokkan setiap absen dengan jadwal (tentor, tanggal, jam) dan menandai absen tanpa jadwal,
   jam yang berbeda, atau jadwal yang tidak diabsen.
2. Status "sudah diajarkan" di dashboard berdasarkan absen yang disetujui, bukan hanya waktu yang sudah lewat.
3. Menampilkan reschedule dan poin pelanggaran di web absen tentor.
