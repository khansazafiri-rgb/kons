/// <reference path="../pb_data/types.d.ts" />

// War tentor (/api/pcv/kpg/war). Tentor mendaftar per bab; CEO, Web Developer, HRD,
// dan Manager memilih pemenang lalu mengumumkan. Hak diperiksa di war-rute.js.
routerAdd("GET", "/api/pcv/kpg/war", (e) => require(`${__hooks}/war-rute.js`).data(e));
routerAdd("POST", "/api/pcv/kpg/war/periode", (e) => require(`${__hooks}/war-rute.js`).simpanPeriode(e));
routerAdd("POST", "/api/pcv/kpg/war/{id}/status", (e) => require(`${__hooks}/war-rute.js`).ubahStatus(e));
routerAdd("DELETE", "/api/pcv/kpg/war/{id}", (e) => require(`${__hooks}/war-rute.js`).hapusPeriode(e));
routerAdd("POST", "/api/pcv/kpg/war/{id}/daftar", (e) => require(`${__hooks}/war-rute.js`).daftar(e));
routerAdd("POST", "/api/pcv/kpg/war/{id}/menang", (e) => require(`${__hooks}/war-rute.js`).menang(e));

// jadwal kelompok
routerAdd("GET", "/api/pcv/kpg/war/{id}/jadwal", (e) => require(`${__hooks}/war-jadwal.js`).ambil(e));
routerAdd("POST", "/api/pcv/kpg/war/{id}/jadwal", (e) => require(`${__hooks}/war-jadwal.js`).simpan(e));
routerAdd("POST", "/api/pcv/kpg/war/{id}/jadwal/terbit", (e) => require(`${__hooks}/war-jadwal.js`).terbitkan(e));
routerAdd("POST", "/api/pcv/kpg/war/{id}/jadwal/{baris}/batal", (e) => require(`${__hooks}/war-jadwal.js`).batalBaris(e));
routerAdd("POST", "/api/pcv/kpg/war/{id}/kelompok", (e) => require(`${__hooks}/war-jadwal.js`).simpanKelompok(e));
routerAdd("DELETE", "/api/pcv/kpg/war/{id}/kelompok/{kelompok}", (e) => require(`${__hooks}/war-jadwal.js`).hapusKelompok(e));
