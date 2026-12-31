/// <reference path="../pb_data/types.d.ts" />

// Menu "Kelas" di portal pengajar (/api/pcv/kpg/kelas/*). CEO, HRD, dan Manager;
// setelan hanya CEO & HRD. Hak diperiksa di kelas-rute.js.
routerAdd("GET", "/api/pcv/kpg/kelas", (e) => require(`${__hooks}/kelas-rute.js`).data(e));
routerAdd("POST", "/api/pcv/kpg/kelas/sesi", (e) => require(`${__hooks}/kelas-rute.js`).simpan(e));
routerAdd("POST", "/api/pcv/kpg/kelas/sesi/{kode}/batal", (e) => require(`${__hooks}/kelas-rute.js`).batal(e));
routerAdd("POST", "/api/pcv/kpg/kelas/sesi/{kode}/kirim", (e) => require(`${__hooks}/kelas-rute.js`).kirimUlang(e));
routerAdd("POST", "/api/pcv/kpg/kelas/kelompok", (e) => require(`${__hooks}/kelas-rute.js`).kelompok(e));
routerAdd("POST", "/api/pcv/kpg/kelas/baru", (e) => require(`${__hooks}/kelas-rute.js`).baru(e));
routerAdd("POST", "/api/pcv/kpg/kelas/ingat", (e) => require(`${__hooks}/kelas-rute.js`).ingat(e));
routerAdd("GET", "/api/pcv/kpg/kelas/setelan", (e) => require(`${__hooks}/kelas-rute.js`).ambilSetelan(e));
routerAdd("POST", "/api/pcv/kpg/kelas/setelan", (e) => require(`${__hooks}/kelas-rute.js`).simpanSetelan(e));
