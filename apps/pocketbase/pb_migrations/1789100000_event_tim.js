/// <reference path="../pb_data/types.d.ts" />

// MODE TIM UNTUK EVENT/LOMBA
//
// Satu tim (mis. 3 orang) mengerjakan SATU lembar jawaban bersama, masing-
// masing di laptopnya sendiri, dan jawaban yang diisi satu anggota langsung
// terlihat oleh yang lain.
//
// MODEL DATA - sengaja SEKECIL MUNGKIN
//
// Tim BUKAN entitas baru. Tim adalah satu baris `event_registrations` yang
// sudah ada - jawaban, skor, peringkat, jendela waktu, status ACC, dan
// pengumpulan semuanya sudah per pendaftaran, jadi yang berubah hanyalah
// "siapa saja yang boleh memakai pendaftaran itu". Itu dijawab satu collection
// baru, `event_team_members`: satu baris per orang per tim.
//
//   events.teamMode        -> lomba ini berformat tim (bawaan mati)
//   events.teamSize        -> jumlah anggota paling banyak per tim (bawaan 3)
//   event_registrations.teamName -> nama tim, tampil di papan peringkat
//   event_team_members     -> anggota tim + KUNCI PERANGKATNYA masing-masing
//   event_answers.answeredBy -> nama anggota yang terakhir mengisi jawaban itu
//
// KENAPA KUNCI PERANGKAT PINDAH KE ANGGOTA
//
// Kunci lama ada di `event_registrations.deviceId` - satu pendaftaran, satu
// perangkat. Untuk tim itu persis yang harus diubah: tiga laptop memakai satu
// pendaftaran, jadi tiap orang perlu kuncinya sendiri. Pada lomba individual
// kolom lama tetap dipakai seperti biasa; lomba yang `teamMode`-nya mati tidak
// tersentuh sama sekali oleh migrasi ini.
//
// Satu orang hanya boleh ada di SATU tim per lomba. Itu dijaga indeks unik
// sebagian (hanya baris yang relasinya terisi), karena tiap baris hanya
// mengisi salah satu dari `user` / `olimpUser`.
//
// Collection ini tertutup untuk admin saja. Peserta tidak pernah membacanya
// langsung: yang mereka lihat (nama teman setim) dilayani endpoint khusus yang
// memeriksa dulu bahwa mereka memang anggota tim itu.

migrate(
  (app) => {
    const ADMIN =
      "@request.auth.collectionName = 'users' && " +
      "(@request.auth.role = 'admin' || @request.auth.role = 'super_admin')";

    const has = (name) => {
      try { app.findCollectionByNameOrId(name); return true; } catch (_) { return false; }
    };

    // --- events: saklar tim ---------------------------------------------
    const events = app.findCollectionByNameOrId("events");
    if (!events.fields.getByName("teamMode")) {
      events.fields.add(new BoolField({ name: "teamMode" }));
    }
    if (!events.fields.getByName("teamSize")) {
      events.fields.add(new NumberField({ name: "teamSize", min: 2, max: 10, onlyInt: true }));
    }
    app.save(events);

    // --- event_registrations: nama tim -----------------------------------
    const registrations = app.findCollectionByNameOrId("event_registrations");
    if (!registrations.fields.getByName("teamName")) {
      registrations.fields.add(new TextField({ name: "teamName", max: 120 }));
    }
    app.save(registrations);

    // --- event_answers: siapa yang mengisi ------------------------------
    const answers = app.findCollectionByNameOrId("event_answers");
    if (!answers.fields.getByName("answeredBy")) {
      answers.fields.add(new TextField({ name: "answeredBy", max: 160 }));
    }
    app.save(answers);

    // --- event_team_members ---------------------------------------------
    if (!has("event_team_members")) {
      const users = app.findCollectionByNameOrId("users");
      let olimpUsers = null;
      try { olimpUsers = app.findCollectionByNameOrId("olimp_users"); } catch (_) { olimpUsers = null; }

      const fields = [
        {
          name: "event",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: events.id,
          cascadeDelete: true,
        },
        {
          name: "registration",
          type: "relation",
          required: true,
          maxSelect: 1,
          collectionId: registrations.id,
          cascadeDelete: true,
        },
        { name: "user", type: "relation", maxSelect: 1, collectionId: users.id, cascadeDelete: false },
      ];
      if (olimpUsers) {
        fields.push({ name: "olimpUser", type: "relation", maxSelect: 1, collectionId: olimpUsers.id, cascadeDelete: false });
      }
      fields.push(
        // Nama tampilan, disalin saat anggota ditambahkan supaya daftar tim
        // tetap terbaca walau akunnya kemudian diganti namanya.
        { name: "nama", type: "text", max: 160 },
        // Kunci perangkat PER ANGGOTA. Kosong = belum bergabung.
        { name: "deviceId", type: "text", max: 200 },
        { name: "deviceInfo", type: "json", maxSize: 4000 },
        { name: "deviceResetPending", type: "bool" },
        { name: "joinedAt", type: "date" },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      );

      const indexes = [
        "CREATE INDEX `idx_etm_reg` ON `event_team_members` (`registration`)",
        "CREATE UNIQUE INDEX `idx_etm_event_user` ON `event_team_members` (`event`, `user`) WHERE `user` != ''",
      ];
      if (olimpUsers) {
        indexes.push(
          "CREATE UNIQUE INDEX `idx_etm_event_olimp` ON `event_team_members` (`event`, `olimpUser`) WHERE `olimpUser` != ''",
        );
      }

      app.save(new Collection({
        type: "base",
        name: "event_team_members",
        listRule: ADMIN,
        viewRule: ADMIN,
        createRule: ADMIN,
        updateRule: ADMIN,
        deleteRule: ADMIN,
        fields,
        indexes,
      }));
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId("event_team_members");
      app.delete(col);
    } catch (_) { /* sudah tidak ada */ }

    const lepas = (nama, kolom) => {
      try {
        const col = app.findCollectionByNameOrId(nama);
        const f = col.fields.getByName(kolom);
        if (f) { col.fields.removeById(f.id); app.save(col); }
      } catch (_) { /* sudah tidak ada */ }
    };
    lepas("events", "teamMode");
    lepas("events", "teamSize");
    lepas("event_registrations", "teamName");
    lepas("event_answers", "answeredBy");
  },
);
