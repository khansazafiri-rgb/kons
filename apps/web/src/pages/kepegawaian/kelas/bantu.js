// Format waktu WIB, jarak dari FK UNAIR, dan teks reminder untuk menu Kelas.
import { TEMPAT } from './tempat';

const fmt = (ms, opsi) => new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', ...opsi }).format(new Date(ms));
export const kunciHari = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date(ms));
export const jamWib = (ms) => fmt(ms, { hour: '2-digit', minute: '2-digit' }).replace(':', '.');
export const jamIsian = (ms) => jamWib(ms).replace('.', ':');
export const rentangJam = (s) => `${jamWib(s.mulai)}–${jamWib(s.selesai)} WIB`;
export const hariPanjang = (ms) => fmt(ms, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const hariPendek = (ms) => fmt(ms, { weekday: 'short', day: 'numeric', month: 'short' });
export const awalHari = (kunci) => Date.parse(`${kunci}T00:00:00+07:00`);
export const geserHari = (kunci, n) => kunciHari(awalHari(kunci) + n * 86400000);
export const akhirPekan = (kunci) => [0, 6].includes(new Date(`${kunci}T00:00:00Z`).getUTCDay());

/** "Hari ini", "Besok", "3 hari lagi" */
export function kapan(ms, now) {
  const n = Math.round((awalHari(kunciHari(ms)) - awalHari(kunciHari(now))) / 86400000);
  if (n === 0) return 'Hari ini';
  if (n === 1) return 'Besok';
  return n > 1 ? `${n} hari lagi` : `${-n} hari lalu`;
}

// ---------------------------------------------------------------- jarak ----
const FK_UNAIR = [-7.2655, 112.7583];
/** Perkiraan jarak jalan = 1,3 x garis lurus. */
export function km(la, lo) {
  const r = Math.PI / 180, [a, b] = FK_UNAIR;
  const h = Math.sin(((la - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(la * r) * Math.sin(((lo - b) * r) / 2) ** 2;
  return Math.round(12742 * Math.asin(Math.sqrt(h)) * 13) / 10;
}
/** Koordinat dari tautan Google Maps lengkap atau "lat, lng" yang ditempel. */
export function titik(t) {
  const m = t.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || t.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/)
    || t.match(/[?&](?:q|query|destination)=(-?\d+\.\d+)(?:,|%2C)(-?\d+\.\d+)/) || t.match(/^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*$/);
  return m ? [Number(m[1]), Number(m[2])] : null;
}
export const teksKm = (n) => `${String(n).replace('.', ',')} km`;
export const OPSI_TEMPAT = TEMPAT.map(([nama, wilayah, la, lo]) => {
  const jarak = km(la, lo);
  return { id: `${nama}, ${wilayah}`, teks: nama, ket: `${wilayah}, sekitar ${teksKm(jarak)}`, isi: `${nama}, ${wilayah}`, km: jarak };
});
export function rute(alamat) {
  const t = titik(alamat);
  const tujuan = t ? t.join(',') : /surabaya|sidoarjo|gresik/i.test(alamat) || /^https?:/.test(alamat) ? alamat : `${alamat}, Surabaya`;
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent('Fakultas Kedokteran Universitas Airlangga, Surabaya')}&destination=${encodeURIComponent(tujuan)}&travelmode=driving`;
}

// ---------------------------------------------------------------- pesan ----
export const panggilan = (nama) => String(nama || '').split(',')[0].trim();
export function noWa(v) {
  const n = String(v || '').split('/')[0].replace(/\D/g, '').replace(/^0/, '62').replace(/^8/, '628');
  return n.length > 9 ? n : '';
}
export const tautanWa = (no, teks) => `https://wa.me/${noWa(no)}?text=${encodeURIComponent(teks)}`;

export function tempatSesi(s, d) {
  if (s.loc === 'online') return ['Online lewat Zoom', d.setelan.zoom].filter(Boolean).join('\n');
  return [s.ruangan, s.alamat || (s.asal === 'portal' ? d.lokasi[s.loc]?.nama : '')].filter(Boolean).join(', ') || d.lokasi[s.loc]?.nama || 'menyusul';
}
const rincian = (s) => [`Hari: ${hariPanjang(s.mulai)}`, `Jam: ${rentangJam(s)}`, s.paket && `Matkul: ${s.paket}`, `Materi: ${s.materi}`].filter(Boolean).join('\n');

export function pesanTentor(s, k, d) {
  const n = k?.anggota?.length || 0;
  return `Halo Kak ${panggilan(s.tentorNama)}, reminder jadwal mengajar PCV ya.\n\n${rincian(s)}\nKelas: ${s.kelasNama}${n > 1 ? ` (${n} orang)` : ''}${k?.kampus ? `, ${k.kampus}` : ''}\nTempat: ${tempatSesi(s, d)}\n\nMohon konfirmasi kalau sudah siap ya, Kak. Terima kasih.`;
}
export const pesanGrup = (s, d) => `Halo semuanya, reminder jadwal les PCV ya.\n\n${rincian(s)}\nTentor: ${s.tentorNama ? `Kak ${panggilan(s.tentorNama)}` : 'menyusul'}\nTempat: ${tempatSesi(s, d)}\n\nSampai ketemu di kelas. Terima kasih.`;
export function pesanLanjut(k, now) {
  const matkul = k.paket.map((p) => p.nama).join(', ');
  const buka = `Halo Kak ${panggilan(k.anggota[0]?.nama || k.nama)}, terima kasih sudah belajar bareng PCV.`;
  return k.tahap === 'hampir'
    ? `${buka}\n\nKelas ${matkul} tinggal ${k.terjadwal} sesi lagi, terakhir ${hariPanjang(k.terakhir)}. Mau lanjut tambah sesi atau matkul berikutnya? Kalau iya, jadwalnya kami siapkan dari sekarang supaya tidak putus.`
    : `${buka}\n\nKelas ${matkul} sudah selesai${k.terakhir ? ` (${kapan(k.terakhir, now).toLowerCase()})` : ''}. Boleh cerita gimana hasil ujian dan kelasnya kemarin? Kalau mau lanjut ke matkul berikutnya, kami bantu atur jadwalnya ya.`;
}

export async function salin(teks) {
  try { await navigator.clipboard.writeText(teks); return true; } catch { return false; }
}

export const TAHAP = {
  sisa: { angka: 'Kelas Masih Ada Sisa sesi', ajakan: 'Jadwalkan sekarang !', label: 'Ada sisa sesi', lencana: 'rev' },
  jalan: { angka: 'Kelas Ongoing', ajakan: 'Pastikan Lancar !', label: 'Ongoing', lencana: 'ok' },
  hampir: { angka: 'Kelas Hampir Habis,', ajakan: 'Siapkan Penawaran Baru !', label: 'Hampir habis', lencana: 'rev' },
  habis: { angka: 'Kelas Selesai,', ajakan: 'Evaluasi Delivery, Nilai Siswa, dan Tawarkan Penawaran Baru !', label: 'Selesai', lencana: 'wait' },
};
export const kunciIngat = (jenis, s) => `${jenis}|${s.kode || s.kelas}|${s.mulai}`;
export const kunciLanjut = (k) => `followup|${k.id}|${k.total}`;
