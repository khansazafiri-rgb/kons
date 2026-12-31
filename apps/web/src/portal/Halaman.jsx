// Isi tiap menu: pemeriksaan hak, lalu halaman di bingkai atau halaman portal.
import React, { useCallback } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import Kinerja from '../pages/pengajar/Kinerja';
import Akun from '../pages/pengajar/Akun';
import JadwalSaya from '../pages/pengajar/JadwalSaya';
import Hrd from '../pages/kepegawaian/Hrd';
import Kelas from '../pages/kepegawaian/kelas/Kelas';
import War from '../pages/kepegawaian/war/War';
import { useStaf } from './Kerangka';
import Bingkai from './Bingkai';
import { MENU, TAB, alamatTab, beranda, tabUntuk } from './menu';
import { Pemberitahuan } from './Potongan';

const BINGKAI = { absensi: ['absensi', 'Absensi tentor'], jadwal: ['dashboard', 'Jadwal tentor'], hrd: ['hrd', 'Persetujuan dan rekap'] };
const AKSES = { kinerja: 'halaman tentor', absensi: 'absensi tentor', jadwal: 'jadwal', war: 'war tentor', kelas: 'kelas', hrd: 'HRD' };

function Ditolak({ apa }) {
  const { saya, keluar } = useStaf();
  return (
    <Pemberitahuan label="Akses" judul="Kamu tidak punya akses."
      aksi={(
        <>
          <Link className="btn btn-primary" to={beranda(saya)}>Kembali ke beranda</Link>
          <button type="button" className="btn btn-ghost" onClick={keluar}>Masuk dengan akun lain</button>
        </>
      )}>
      Akun {saya.email} tidak punya akses {apa}. Kalau seharusnya bisa, minta HRD menambahkan aksesnya.
    </Pemberitahuan>
  );
}

export default function Halaman({ seksi }) {
  const { saya, setTitik } = useStaf();
  const { tab: slug = '' } = useParams();
  const { search } = useLocation();
  const navigate = useNavigate();
  const tab = TAB[seksi]?.find((t) => t.slug === slug);

  // Perpindahan dari dalam halaman (mis. "Isi absen sekarang", edit) ikut memindah tab.
  const onTampilan = useCallback((tampilan, titik) => {
    setTitik(titik);
    const t = TAB[seksi].find((x) => x.bingkai === tampilan);
    if (t && t.slug !== slug) navigate(alamatTab(seksi, t.slug), { replace: true });
  }, [navigate, seksi, setTitik, slug]);

  if (seksi === 'akun') return <div className="wrap"><Akun /></div>;
  // Beranda portal: yang bukan tentor langsung ke tugasnya.
  if (seksi === 'kinerja') {
    return saya.tentor ? <div className="wrap wide"><Kinerja /></div> : <Navigate to={beranda(saya)} replace />;
  }
  if (!MENU.find((m) => m.id === seksi).boleh(saya)) return <Ditolak apa={AKSES[seksi]} />;
  const boleh = tabUntuk(seksi, saya);
  if (!tab || (tab.boleh && !tab.boleh(saya))) {
    if (tab) {
      const apa = seksi === 'jadwal' ? 'jadwal semua tentor'
        : seksi === 'war' ? `${tab.teks} war (${tab.slug === 'daftar' ? 'khusus tentor' : 'khusus CEO, HRD, dan Manager'})`
          : `${tab.teks} (khusus HRD dan CEO)`;
      return <Ditolak apa={apa} />;
    }
    return <Navigate to={`${alamatTab(seksi, boleh[0].slug)}${search}`} replace />;
  }

  if (!tab.bingkai) {
    if (seksi === 'jadwal') return <div className="wrap wide"><JadwalSaya /></div>;
    if (seksi === 'kelas') return <div className="wrap wide"><Kelas tab={slug} /></div>;
    if (seksi === 'war') return <div className="wrap wide"><War tab={slug} /></div>;
    return <div className="wrap wide"><Hrd tab={slug} /></div>;
  }
  const [hal, judul] = BINGKAI[seksi];
  return <Bingkai key={hal} hal={hal} judul={judul} tampilan={tab.bingkai} cari={search} onTampilan={onTampilan} />;
}
