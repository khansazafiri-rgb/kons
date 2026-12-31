// Dua aplikasi dalam satu build, masing-masing dengan stylesheet sendiri supaya
// tidak saling menimpa: portal pengajar (tentor & HRD) dan web siswa/admin.
const PORTAL = /^\/(pengajar|absensi|hrd|dashboard-tentor)(\/|$)/;

if (PORTAL.test(window.location.pathname)) import('./portal/index.jsx');
else import('./web.jsx');
