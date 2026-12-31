// Contoh data. Bentuk tabelnya meniru file jadwal asli.
const T = (y, m, d, j) => Date.UTC(y, m - 1, d, (j || 0) - 7);
const nama = ['dr. Sri Wulandari|2020|Sumatera Utara|sri@x.id', 'Dian Rahayu S.Ked|2022|Airlangga|dian@x.id', 'Albert Contoh Wijaya|2024|Airlangga|albert@x.id', 'dr. Jeremi Contoh Santoso|2020|Kristen Maranatha|jeremi@x.id',
  'Jonathan Samuel Contoh|2024|Airlangga|jsam@x.id', 'Samuel Contoh Putra|2024|Airlangga|samuel@x.id', 'Noviandini Contoh Ayu|2023|Airlangga|ayu@x.id', 'Annisa Contoh Asri|2023|Airlangga|annisa@x.id',
  'Edward Jonathan|2023|Airlangga|edjo4.tes@x.id', 'Daphne Contoh Mawar|2023|Airlangga|daphne@x.id', 'Nathaniel Contoh S.Ked|2022|Airlangga|nathaniel@x.id', 'Nathania Contoh Indah|2023|Airlangga|nathania@x.id',
  'Shella Contoh S.Ked|2022|Airlangga|shella@x.id', 'Diana Contoh Melati S.Ked|2022|Airlangga|diana@x.id', 'dr. Marselia Contoh|2018|Airlangga|', 'Patricia Contoh S.Ked|2020|Ciputra|pat@x.id',
  'Ayu Nazilla Contoh|2023|Airlangga|nazil@x.id', 'Luthfi Contoh|2023|Syiah Kuala|luthfi@x.id'];
const staff = [[], ['DATABASE'], ['No', 'Nama', 'Tahun', 'Mengajar Sejak', 'Universitas', 'Tanggal Lahir', 'Email', 'User IG', 'No HP', 'Bank', 'Nomor Rekening', 'Nama Rekening', 'Offline', 'Cluster 1', 'Cluster 2', 'Cluster 3', 'Bidang']]
  .concat(nama.map((x, i) => { const [n, t, u, e] = x.split('|'); return [String(i + 1), n, t, 'Agustus 2026', 'Universitas ' + u, '1-Jan-2004', e, '@ig', '08RAHASIA' + i, 'BCA', 'REK' + i, n, i % 2 ? 'Bersedia' : 'Tidak Bersedia', 'Regular', i % 3 ? 'Privat' : '', '', i % 4 ? 'All Basic' : 'Introp']; }));
const hana = [['', ''], ['', ''], ['', 'Anatomi Online', '', '', '', '', '', ''], ['', 'MATERI UTB'], ['', 'No', 'Judul Materi', 'Tentor', 'Jadwal', '', '', ''],
  ['', '1', 'Terminologi Dasar', 'Kak Luthfi', 'Jumat, 21 Agustus (19.00-21.00)', '', 'Tanggal Penting', 'Tanggal Penting'], ['', '2', 'Regio femoralis', 'Mbak Dian', 'Minggu, 23 Agustus (19.00 - 21.00)', 'resched Kamis 8 okt (18-20)', 'UTB1 Anatomi', 'Selasa, 13 Oktober 2026'],
  ['', '3', 'Hollow organ', 'Kak Jeremi', 'Rabu, 7 Oktober (19.00 -21.00)', '', '', ''], ['', 'MATERI UAB'], ['', 'No', 'Judul Materi', 'Tentor', 'Jadwal'], ['', '9', 'Regio pelvis', 'Samuel', 'Rabu, 30 Desember (19.00 - 21.00)'],
  ['', 'REVIEW UAB ANATOMI', '', 'Patricia', 'Selasa, 5 Januari (19.00 – 21.00)'], ['', '10', 'Tanpa tentor', '', 'Rabu, 6 Januari (19.00 – 21.00)']];
const kay = [['', 'Sistem Kardiovaskular Dasar', '', '', '', ''], ['', 'Anatomi', '', '', 'Tentor', 'Jadwal'], ['', '1', 'ANATOMI JANTUNG', 'PPT Dosen FK UC', 'Albert', ''], ['', '2', 'Vessels', 'PPT PCV, namun PPT Dosen tetap', 'Jeremi', 'Sabtu, 19 Desember (10.00 - 12.00)'],
  ['', 'Histologi', '', '', 'Tentor', 'Jadwal'], ['', '7', 'Histologi Cardiovascular', '', 'Sri', 'Senin, 28 Desember (17.00 - 19.00)'], ['', '8', 'Sesi Quiz', '', 'Sri', 'Senin, 28 Desember (19.00 - 21.00)'], ['', '9', 'Electrophysiology', '', 'Sri', 'Rabu, 30 Desember (17.00 - 19.00)'],
  ['', '10', 'Heart muscle', '', 'Sri', 'Jumat, 1 Januari (19.00 - 21.00)'], ['', '11', 'Vessel', '', 'Sri & Dian', 'Sabtu, 2 Januari (19.00 - 21.00)'], ['', '12', 'Cek hari', '', 'Dian', 'Senin, 3 Januari (19.00 - 21.00)']];
const ccs = [['', 'Keterampilan Medik 1 (OFFLINE)', '', '', 'Tentor', 'Jadwal'], ['', '1', 'Anamnesis', '- Tata cara', 'Nathan', 'Minggu, 17 Januari 2027 (10.00 – 12.00)']];
module.exports = { T, staff, nama,
  buku: () => ({ 'STAFF': { 'Database Tentor PCV': staff.map(r => r.slice()) },
    'ABSENSI': { Tentor: [['Nama Tentor']].concat(nama.map(x => [x.split('|')[0]])), Pelanggaran: [['Tanggal', 'Nama Tentor', 'Jenis Pelanggaran', 'Poin', 'Denda', 'Integritas', 'Ket', '', 'catatan']] },
    F1: { Anatomi: hana, Kalender: [['Tentor', 'Jadwal'], ['Albert', 'Senin, 4 Januari (19.00-21.00)']] }, F2: { 'Sistem Kardio': kay, 'Keterampilan (OFFLINE)': ccs, '✅Blok Lama': [['', 'No', 'Topik', 'Tentor', 'Hari, Tanggal, Jam'], ['', '1', 'X', 'Albert', '']] } }),
  file: () => [{ id: 'F1', nama: '[HANA] Jadwal SemiPrivat PCV Semester 1', dibuat: T(2026, 8, 10), edit: T(2026, 12, 20) }, { id: 'F2', nama: '[KIRANA] Jadwal Semiprivat PCV Semester 1', dibuat: T(2026, 9, 1), edit: T(2026, 12, 26) },
    { id: 'F3', nama: 'Jadwal Offline Integrasi', dibuat: 0, edit: T(2026, 12, 26) }],
  kal: () => [{ id: 'k1@group.calendar.google.com', nama: ' [FKUA] Semester 1 Ganjil 26/27', acara: [{ judul: 'Faal 14. Darah & Imun (novi)', mulai: T(2026, 12, 2, 19), tamu: ['annisa@x.id'] }, { judul: 'Faal 16. EKG (edjo)', mulai: T(2026, 12, 10, 19), tamu: ['daphne@x.id'] },
    { judul: 'Review UAB 1 Anat', mulai: T(2026, 12, 29, 19), tamu: ['shella@x.id', 'pcv.internal@x.id'] }, { judul: 'Faal 18 (Online)', mulai: T(2026, 12, 31, 19), tamu: ['nathaniel@x.id'] }, { judul: 'Libur Natal', mulai: T(2026, 12, 25, 8), tamu: ['shella@x.id'] }] },
    { id: 'k2@group.calendar.google.com', nama: 'Agenda Internal PCV', acara: [{ judul: 'Evaluasi', mulai: T(2026, 12, 29, 19), tamu: ['shella@x.id'] }] }] };
