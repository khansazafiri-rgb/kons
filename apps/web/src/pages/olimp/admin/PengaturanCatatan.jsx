import React, { useEffect, useState } from 'react';
import { Loader2, Save, Send } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { olimpLog } from '@/lib/olimp';
import { inputCls, kartuCls, tombolTipis } from '@/pages/olimp/admin/gayaCatatan';

// PENGATURAN BERSAMA CATATAN - rekening, WhatsApp, dan sambungan Telegram/Google
// Drive. Satu untuk semua lomba.


function Kolom({ label, bantu, children }) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-stone-600 mb-1">{label}</span>
      {children}
      {bantu && <span className="block text-xs text-stone-500 mt-1">{bantu}</span>}
    </label>
  );
}

export default function PengaturanCatatan() {
  const [f, setF] = useState(null);
  const [sambungan, setSambungan] = useState(null);
  const [hasilTes, setHasilTes] = useState(null);
  const [sibuk, setSibuk] = useState('');
  const [pesan, setPesan] = useState({ teks: '', galat: false });

  const cekSambungan = () => pb.send('/api/olimp/catatan-sambungan', { method: 'GET' }).then(setSambungan).catch(() => {});
  useEffect(() => {
    pb.collection('olimp_note_settings').getFullList()
      .then(([r]) => setF(r))
      .catch((e) => setPesan({ teks: 'Gagal memuat pengaturan: ' + (e?.message || ''), galat: true }));
    cekSambungan();
  }, []);

  if (!f) return <p className="text-sm text-stone-500">{pesan.teks || 'Memuat…'}</p>;

  const set = (k) => (e) => { setPesan({ teks: '' }); setF({ ...f, [k]: e.target.value }); };

  const simpan = async () => {
    const galat = (teks) => { setPesan({ teks, galat: true }); return false; };
    setSibuk('simpan');
    try {
      const r = await pb.collection('olimp_note_settings').update(f.id, {
        bank: f.bank.trim(), nomorRekening: f.nomorRekening.trim(), atasNama: f.atasNama.trim(),
        waAdmin: f.waAdmin.trim(), templateWa: f.templateWa, telegramBotToken: f.telegramBotToken.trim(),
        telegramChatIds: f.telegramChatIds.trim(), driveFolderId: (f.driveFolderId.match(/folders\/([\w-]+)/)?.[1] || f.driveFolderId).trim(),
      });
      setF(r);
      setPesan({ teks: 'Tersimpan.', galat: false });
      olimpLog('note_settings', 'Ubah pengaturan catatan');
      await cekSambungan();
      return true;
    } catch (e) {
      return galat('Gagal menyimpan: ' + (e?.message || ''));
    } finally {
      setSibuk('');
    }
  };

  const tes = async () => {
    if (!(await simpan())) return;
    setSibuk('tes');
    try { setHasilTes(await pb.send('/api/olimp/catatan-sambungan', { method: 'POST' })); } catch (e) { setPesan({ teks: 'Tes gagal: ' + (e?.message || ''), galat: true }); }
    setSibuk('');
  };

  return (
    <div className="space-y-5">
      <p className="text-sm text-stone-600">Berlaku untuk semua lomba. Harga dan buka-tutup pembelian diatur di tab Lomba & katalog.</p>

      <section className={`${kartuCls} grid sm:grid-cols-3 gap-3`}>
        <div className="sm:col-span-3">
          <h3 className="font-semibold text-stone-800">Rekening</h3>
          <p className="text-xs text-stone-500 mt-1">Selama nomor rekening atau nomor WhatsApp kosong, pembelian di semua lomba tertutup.</p>
        </div>
        <Kolom label="Bank"><input className={inputCls} value={f.bank} onChange={set('bank')} /></Kolom>
        <Kolom label="Nomor rekening"><input className={inputCls} value={f.nomorRekening} onChange={set('nomorRekening')} /></Kolom>
        <Kolom label="Atas nama"><input className={inputCls} value={f.atasNama} onChange={set('atasNama')} /></Kolom>
      </section>

      <section className={`${kartuCls} space-y-3`}>
        <h3 className="font-semibold text-stone-800">WhatsApp</h3>
        <Kolom label="Nomor admin yang menerima konfirmasi"><input className={inputCls} inputMode="tel" value={f.waAdmin} onChange={set('waAdmin')} /></Kolom>
        <Kolom label="Isi pesan pembeli" bantu="Terisi otomatis: {lomba} {nomor} {urutan} {nama} {jumlah} {catatan} {total} {link}. Kosongkan untuk memakai contoh di atas.">
          <textarea className={inputCls} rows={7} value={f.templateWa} placeholder={sambungan?.templateBawaan} onChange={set('templateWa')} />
        </Kolom>
      </section>

      <section className={`${kartuCls} space-y-3`}>
        <h3 className="font-semibold text-stone-800">Telegram dan Google Drive</h3>
        {sambungan && (
          <p className="text-xs text-stone-600">
            Telegram: <b>{sambungan.telegram ? 'sudah diisi' : 'belum diisi'}</b>. Google Drive: <b>{sambungan.drive ? 'sudah diisi' : 'belum diisi'}</b>.
            {' '}Selama belum diisi, pesanan tetap masuk di tab Pesanan.
          </p>
        )}
        <Kolom label="Chat ID Telegram admin" bantu="Boleh lebih dari satu, pisahkan dengan koma. Wajib diisi supaya notifikasi jalan."><input className={inputCls} value={f.telegramChatIds} onChange={set('telegramChatIds')} /></Kolom>
        <Kolom label="Token bot Telegram" bantu="Kosongkan untuk memakai bot modul Peminjaman."><input type="password" autoComplete="off" className={inputCls} value={f.telegramBotToken} onChange={set('telegramBotToken')} /></Kolom>
        <Kolom label="Folder Google Drive untuk bukti transfer" bantu="Tempel link atau ID foldernya. Kosongkan untuk memakai folder bukti modul Peminjaman. Akun Google-nya ikut yang tersambung di Peminjaman, menu Pengaturan."><input className={inputCls} value={f.driveFolderId} onChange={set('driveFolderId')} /></Kolom>
        <button type="button" onClick={tes} disabled={!!sibuk} className={tombolTipis}>{sibuk === 'tes' ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />} Simpan dan tes sambungan</button>
        {hasilTes && <p role="status" className="text-sm text-stone-700">Telegram: {hasilTes.telegram}<br />Google Drive: {hasilTes.drive}</p>}
      </section>

      <div className="flex items-center gap-3">
        <button type="button" onClick={simpan} disabled={!!sibuk} className="inline-flex items-center gap-1.5 rounded-lg bg-maroon-600 text-alba-50 text-sm font-semibold px-5 py-2.5 hover:bg-maroon-700 disabled:opacity-50">
          {sibuk === 'simpan' ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Simpan
        </button>
        {pesan.teks && <span role="status" className={`text-sm ${pesan.galat ? 'text-red-700' : 'text-emerald-700'}`}>{pesan.teks}</span>}
      </div>
    </div>
  );
}
