// Sesi portal pengajar (collection kpg_staf). Disimpan di kunci sendiri, jadi
// sama sekali terpisah dari login web siswa/admin di peramban yang sama.
import PocketBase, { LocalAuthStore } from 'pocketbase';

const pbs = new PocketBase(
  import.meta.env.VITE_POCKETBASE_URL || '/',
  new LocalAuthStore('kpg_staf_auth'),
);
pbs.autoCancellation(false);

export default pbs;
