/// <reference path="../pb_data/types.d.ts" />

// War tentor (/api/pcv/kpg/war). Tentor mendaftar per bab; CEO, Web Developer, HRD,
// dan Manager memilih pemenang lalu mengumumkan. Hak diperiksa di war-rute.js.
routerAdd("GET", "/api/pcv/kpg/war", (e) => require(`${__hooks}/war-rute.js`).data(e));
routerAdd("POST", "/api/pcv/kpg/war/periode", (e) => require(`${__hooks}/war-rute.js`).simpanPeriode(e));
routerAdd("POST", "/api/pcv/kpg/war/{id}/status", (e) => require(`${__hooks}/war-rute.js`).ubahStatus(e));
routerAdd("DELETE", "/api/pcv/kpg/war/{id}", (e) => require(`${__hooks}/war-rute.js`).hapusPeriode(e));
routerAdd("POST", "/api/pcv/kpg/war/{id}/daftar", (e) => require(`${__hooks}/war-rute.js`).daftar(e));
routerAdd("POST", "/api/pcv/kpg/war/{id}/menang", (e) => require(`${__hooks}/war-rute.js`).menang(e));
