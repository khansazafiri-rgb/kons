/// <reference path="../pb_data/types.d.ts" />

// Peran staf dipilih langsung di akun portal (kpg_staf): CEO, HRD, MANAGER, TENTOR.
// Menggantikan daftar terpisah kpg_akses (HRD|INPUT|LIHAT).
//
// Pindahan data:
// - tentor aktif mendapat akun (tanpa email apa pun) berperan TENTOR;
// - akses HRD tetap HRD;
// - akses INPUT / LIHAT tidak punya padanan: akunnya dibawa TANPA peran tambahan
//   (tidak ada hak yang naik diam-diam). Pilih perannya lagi di kpg_staf.
migrate(
  (app) => {
    const staf = app.findCollectionByNameOrId("kpg_staf");
    if (!staf.fields.getByName("peran")) {
      staf.fields.addAt(1, new SelectField({ name: "peran", maxSelect: 1, values: ["CEO", "HRD", "MANAGER", "TENTOR"] }));
      app.save(staf);
    }

    const akunUntuk = (email, nama) => {
      try { return app.findAuthRecordByEmail("kpg_staf", email); } catch (_) {
        const r = new Record(staf);
        r.setEmail(email);
        r.setPassword($security.randomString(40));
        r.set("name", nama || "");
        return r;
      }
    };

    const tentor = app.findRecordsByFilter("kpg_tentor", "aktif = true && email != ''", "", 0, 0);
    const jumlah = {};
    tentor.forEach((t) => { jumlah[t.getString("email")] = (jumlah[t.getString("email")] || 0) + 1; });
    tentor.forEach((t) => {
      const email = t.getString("email");
      if (jumlah[email] > 1 || email.indexOf("@") < 1) return;
      const r = akunUntuk(email, t.getString("nama"));
      if (!r.getString("peran")) r.set("peran", "TENTOR");
      app.save(r);
    });

    let akses = null;
    try { akses = app.findCollectionByNameOrId("kpg_akses"); } catch (_) { return; }
    app.findRecordsByFilter("kpg_akses", "email != ''", "", 0, 0).forEach((a) => {
      const r = akunUntuk(a.getString("email"), "");
      if (a.getString("peran") === "HRD") r.set("peran", "HRD");
      else console.log("kpg_peran: " + a.getString("email") + " dulu " + a.getString("peran") + ", pilih perannya di kpg_staf.");
      app.save(r);
    });
    app.delete(akses);
  },
  (app) => {
    const akses = new Collection({
      type: "base",
      name: "kpg_akses",
      listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
      fields: [
        { name: "email", type: "text", max: 200 },
        { name: "peran", type: "select", maxSelect: 1, values: ["HRD", "INPUT", "LIHAT"] },
      ],
      indexes: ["CREATE UNIQUE INDEX idx_kpg_akses_email ON kpg_akses (email)"],
    });
    app.save(akses);
    app.findRecordsByFilter("kpg_staf", "peran = 'HRD' || peran = 'CEO'", "", 0, 0).forEach((s) => {
      const r = new Record(akses);
      r.set("email", s.email().toLowerCase());
      r.set("peran", "HRD");
      app.save(r);
    });
    const staf = app.findCollectionByNameOrId("kpg_staf");
    staf.fields.removeByName("peran");
    app.save(staf);
  },
);
