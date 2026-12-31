import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Kerangka from './Kerangka';
import Masuk from './Masuk';
import Halaman from './Halaman';

// Tautan lama tetap jalan; ?absen=… dan sejenisnya ikut terbawa.
function Alih({ ke }) {
  const { search } = useLocation();
  return <Navigate to={`${ke}${search}`} replace />;
}

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/absensi" element={<Alih ke="/pengajar/absensi" />} />
        <Route path="/hrd" element={<Alih ke="/pengajar/hrd" />} />
        <Route path="/dashboard-tentor" element={<Alih ke="/pengajar/jadwal/tentor" />} />
        <Route path="/pengajar/masuk" element={<Masuk />} />
        <Route path="/pengajar" element={<Kerangka />}>
          <Route index element={<Halaman seksi="kinerja" />} />
          <Route path="absensi/:tab?" element={<Halaman seksi="absensi" />} />
          <Route path="jadwal/:tab?" element={<Halaman seksi="jadwal" />} />
          <Route path="war/:tab?" element={<Halaman seksi="war" />} />
          <Route path="kelas/:tab?" element={<Halaman seksi="kelas" />} />
          <Route path="hrd/:tab?" element={<Halaman seksi="hrd" />} />
          <Route path="akun" element={<Halaman seksi="akun" />} />
          <Route path="*" element={<Navigate to="/pengajar" replace />} />
        </Route>
        <Route path="*" element={<Navigate to="/pengajar" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
