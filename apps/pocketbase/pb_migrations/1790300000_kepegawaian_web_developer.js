/// <reference path="../pb_data/types.d.ts" />

// Peran WEB_DEVELOPER: haknya sama dengan CEO. Hanya bisa diberikan (dan
// dicabut) dari dashboard PocketBase, tidak dari portal.
migrate(
  (app) => {
    const staf = app.findCollectionByNameOrId("kpg_staf");
    staf.fields.getByName("peran").values = ["CEO", "HRD", "MANAGER", "TENTOR", "WEB_DEVELOPER"];
    app.save(staf);
  },
  (app) => {
    app.findRecordsByFilter("kpg_staf", "peran = 'WEB_DEVELOPER'", "", 0, 0).forEach((r) => {
      r.set("peran", "CEO");
      app.save(r);
    });
    const staf = app.findCollectionByNameOrId("kpg_staf");
    staf.fields.getByName("peran").values = ["CEO", "HRD", "MANAGER", "TENTOR"];
    app.save(staf);
  },
);
