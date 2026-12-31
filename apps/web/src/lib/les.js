// Pendaftaran les: hitungan untuk tampilan, dan pemeriksaan akses web siswa.
// Harga dan akses yang berlaku tetap dihitung server (pb_hooks/les-lib.js).
import pb from '@/lib/pocketbaseClient';

export const rupiah = (n) => `Rp${Number(n || 0).toLocaleString('id-ID')}`;
export const NAMA_JENIS = { teori: 'Kelas teori', reviewTeori: 'Review ujian teori', reviewPraktikum: 'Review ujian praktikum' };

export const ambilConfigLes = () => pb.send('/api/les/config', { method: 'GET' });

export const tarif = (cfg, orang, mode, jenis) =>
  Number(cfg.harga?.[Math.min(orang, 6)]?.[(jenis === 'teori' ? 0 : 1) + (mode === 'offline' ? 2 : 0)]) || 0;

// ---- akses ----

// Batasan akses siswa: { subjectId: {fitur, tahunan, bab} }, atau {} kalau bebas.
export async function ambilBatas(user, role) {
  if (role !== 'student' || !user?.id) return {};
  try {
    const rec = await pb.collection('users').getOne(user.id);
    return rec.webAccess?.mapel || {};
  } catch (_) {
    return user.webAccess?.mapel || {};
  }
}

// jenis: 'ppt' | 'latihan' | 'tahunan'. Mata kuliah tanpa catatan batas = bebas.
export function boleh(batas, subjectId, chapterId, jenis) {
  const a = batas?.[subjectId];
  if (!a) return true;
  if (!a.fitur?.[jenis]) return false;
  const daftar = jenis === 'tahunan' ? a.tahunan : a.bab;
  return !daftar || daftar.includes(chapterId);
}

// Sistem kunci: paket soal tahun sebelumnya yang ada di kelas siswa tapi belum
// dibuka dengan kunci.
export const terkunci = (batas, subjectId, chapterId) => {
  const a = batas?.[subjectId];
  return !!(a?.kunci && a.fitur?.tahunan && !boleh(batas, subjectId, chapterId, 'tahunan'));
};
