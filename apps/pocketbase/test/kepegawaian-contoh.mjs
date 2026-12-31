// Data contoh: isi tab "Tarif" sama dengan bawaan kontrak.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const modul = { exports: {} };
vm.runInContext(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'pb_hooks', 'kepegawaian-aturan.js'), 'utf8'),
  vm.createContext({ module: modul, exports: modul.exports, console }));
export const A = modul.exports;
export const TARIF = JSON.parse(JSON.stringify(A.TARIF_DEFAULT));
