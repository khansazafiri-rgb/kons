import React, { useEffect, useState } from 'react';
import { Loader2, Plus, Save, Send, Trash2 } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { olimpLog } from '@/lib/olimp';
import { hitungTotal, rupiah } from '@/lib/olimpCatatan';

// HARGA & PENGATURAN CATATAN - harga bertingkat, rekening, WhatsApp, dan
// sambungan Telegram/Google Drive.

const inputCls = 'w-full rounded-xl border border-alba-300 bg-alba-50 px-3.5 py-2.5 text-sm text-stone-800 focus:border-maroon-300 focus:outline-none';
const kartuCls = 'rounded-2xl border border-alba-200 bg-alba-50 shadow-card p-5';
const tombolTipis = 'inline-flex items-center gap-1.5 rounded-lg border border-alba-300 text-stone-600 text-xs font-semibold px-3 py-2 hover:border-maroon-300 hover:text-maroon-600 disabled:opacity-50 transition-colors';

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
      .then(([r]) => setF({ ...r, harga: (r.harga || []).map((h) => ({ ...h })) }))
      .catch((e) => setPesan({ teks: 'Gagal memuat pengaturan: ' + (e?.message || ''), galat: true }));
    cekSambungan();
  }, []);

  if (!f) return <p className="text-sm text-stone-500">{pesan.teks || 'Memuat…'}</p>;

  const set = (k) => (e) => { setPesan({ teks: '' }); setF({ ...f, [k]: e.target.value }); };
  const setHarga = (i, k, v) => { setPesan({ teks: '' }); setF({ ...f, harga: f.harga.map((h, j) => (j === i ? { ...h, [k]: v.replace(/\D/g, '') } : h)) }); };
  const harga = f.harga.map((h) => ({ min: Number(h.min), total: Number(h.total) })).filter((h) => h.min > 0 && h.total > 0).sort((a, b) => a.min - b.min);
  const contoh = harga.length ? Array.from({ length: Math.min(12, harga[harga.length - 1].min + 1) }, (_, i) => i + 1) : [];

  const simpan = async () => {
    const galat = (teks) => { setPesan({ teks, galat: true }); return false; };
    if (harga.length !== f.harga.length) return galat('Isi jumlah dan harga di setiap baris paket, atau hapus barisnya.');
    if (new Set(harga.map((h) => h.min)).size !== harga.length) return galat('Ada dua paket dengan jumlah catatan yang sama.');
    if (f.buka && !harga.length) return galat('Isi minimal satu paket harga sebelum membuka pembelian.');
    if (f.buka && (!f.bank.trim() || !f.nomorRekening.trim() || !f.atasNama.trim() || !f.waAdmin.trim())) return galat('Isi rekening dan nomor WhatsApp admin sebelum membuka pembelian.');
    setSibuk('simpan');
    try {
      const r = await pb.collection('olimp_note_settings').update(f.id, {
        buka: f.buka, harga, bank: f.bank.trim(), nomorRekening: f.nomorRekening.trim(), atasNama: f.atasNama.trim(),
        waAdmin: f.waAdmin.trim(), templateWa: f.templateWa, telegramBotToken: f.telegramBotToken.trim(),
        telegramChatIds: f.telegramChatIds.trim(), driveFolderId: (f.driveFolderId.match(/folders\/([\w-]+)/)?.[1] || f.driveFolderId).trim(),
      });
      setF({ ...r, harga: r.harga || [] });
      setPesan({ teks: 'Tersimpan.', galat: false });
      olimpLog('note_settings', 'Ubah harga & pengaturan catatan');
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
      <label className={`${kartuCls} flex items-center gap-3 cursor-pointer`}>
        <input type="checkbox" className="w-5 h-5 accent-maroon-600" checked={f.buka} onChange={(e) => { setPesan({ teks: '' }); setF({ ...f, buka: e.target.checked }); }} />
        <span className="text-sm font-semibold text-stone-800">Buka pembelian catatan</span>
      </label>

      <section className={kartuCls}>
        <h3 className="font-semibold text-stone-800">Paket harga</h3>
        <p className="text-xs text-stone-500 mt-1 mb-3">Isi harga total tiap paket. Jumlah di antaranya memakai harga per catatan dari paket di bawahnya, misalnya beli 4 ikut harga paket 3.</p>
        <div className="space-y-2">
          {f.harga.map((h, i) => (
            // eslint-disable-next-line react/no-array-index-key -- baris tidak punya id
            <div key={i} className="flex flex-wrap items-center gap-2 text-sm text-stone-600">
              Beli <input aria-label="Jumlah catatan" inputMode="numeric" className={`${inputCls} !w-20`} value={h.min} onChange={(e) => setHarga(i, 'min', e.target.value)} />
              catatan = Rp <input aria-label="Harga total" inputMode="numeric" className={`${inputCls} !w-36`} value={h.total ? Number(h.total).toLocaleString('id-ID') : ''} onChange={(e) => setHarga(i, 'total', e.target.value)} />
              {h.min > 1 && h.total > 0 && <span className="text-xs text-stone-500">{rupiah(Math.round(h.total / h.min))} per catatan</span>}
              <button type="button" aria-label={`Hapus paket ${h.min || ''}`} onClick={() => setF({ ...f, harga: f.harga.filter((_, j) => j !== i) })} className={`${tombolTipis} ml-auto`}><Trash2 size={13} /></button>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setF({ ...f, harga: [...f.harga, { min: '', total: '' }] })} className={`${tombolTipis} mt-3`}><Plus size={13} /> Tambah paket</button>
        {contoh.length > 0 && (
          <div className="mt-4 pt-3 border-t border-alba-200">
            <p className="text-xs font-semibold text-stone-600 mb-2">Yang dibayar pembeli</p>
            <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-stone-600">
              {contoh.map((n) => <li key={n}>{n} catatan: <b>{hitungTotal(harga, n) ? rupiah(hitungTotal(harga, n)) : 'belum bisa'}</b></li>)}
            </ul>
          </div>
        )}
      </section>

      <section className={`${kartuCls} grid sm:grid-cols-3 gap-3`}>
        <h3 className="font-semibold text-stone-800 sm:col-span-3">Rekening</h3>
        <Kolom label="Bank"><input className={inputCls} value={f.bank} onChange={set('bank')} /></Kolom>
        <Kolom label="Nomor rekening"><input className={inputCls} value={f.nomorRekening} onChange={set('nomorRekening')} /></Kolom>
        <Kolom label="Atas nama"><input className={inputCls} value={f.atasNama} onChange={set('atasNama')} /></Kolom>
      </section>

      <section className={`${kartuCls} space-y-3`}>
        <h3 className="font-semibold text-stone-800">WhatsApp</h3>
        <Kolom label="Nomor admin yang menerima konfirmasi"><input className={inputCls} inputMode="tel" value={f.waAdmin} onChange={set('waAdmin')} /></Kolom>
        <Kolom label="Isi pesan pembeli" bantu="Terisi otomatis: {nomor} {urutan} {nama} {jumlah} {catatan} {total} {link}. Kosongkan untuk memakai contoh di atas.">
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
