// Portal pengajar (/pengajar): aplikasi terpisah dari web siswa, dengan gaya
// yang sama dengan halaman tentor asli.
import React from 'react';
import ReactDOM from 'react-dom/client';
import './dasar.css';
import 'virtual:gaya-tentor.css'; // eslint-disable-line import/no-unresolved
import './portal.css';
import App from './App';

let tema = null;
try { tema = localStorage.getItem('pcv_tema'); } catch { /* mode privat */ }
if (!tema) tema = window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
document.documentElement.setAttribute('data-theme', tema);
document.title = 'Portal Pengajar — PCV Classroom';

const meta = document.createElement('meta');
meta.name = 'robots';
meta.content = 'noindex, nofollow';
const huruf = document.createElement('link');
huruf.rel = 'stylesheet';
huruf.href = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap';
document.head.append(meta, huruf);

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
