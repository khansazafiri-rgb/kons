/// <reference path="../pb_data/types.d.ts" />

// Portal pengajar (/pengajar): akun staf sendiri, terpisah dari akun siswa.
//
// - collection auth `kpg_staf`: masuk dengan kata sandi, atau kode 6 angka yang
//   dikirim ke email (dipakai saat pertama kali masuk dan saat lupa sandi).
//   Akun dibuat server hanya untuk email yang terdaftar (kepegawaian-staf.pb.js).
// - kpg_akses pindah dari "id akun PCV" ke EMAIL; data yang ada dikonversi.
migrate(
  (app) => {
    try { app.findCollectionByNameOrId("kpg_staf"); } catch (_) {
      const sendiri = "id = @request.auth.id";
      app.save(new Collection({
        type: "auth",
        name: "kpg_staf",
        listRule: sendiri, viewRule: sendiri, createRule: null, updateRule: null, deleteRule: null,
        passwordAuth: { enabled: true, identityFields: ["email"] },
        otp: {
          enabled: true, duration: 600, length: 6,
          emailTemplate: {
            subject: "Kode masuk PCV Classroom",
            body: "<p>Halo,</p><p>Kode masuk portal pengajar PCV Classroom:</p>" +
              "<p style=\"font-size:28px;font-weight:bold;letter-spacing:6px\">{OTP}</p>" +
              "<p>Berlaku 10 menit. Jangan berikan kode ini ke siapa pun.</p>" +
              "<p>Kalau kamu tidak memintanya, abaikan email ini.</p>" +
              "<p style=\"color:#666\">Email otomatis, tidak perlu dibalas.</p>",
          },
        },
        fields: [
          { name: "name", type: "text", max: 200 },
          { name: "sandiDibuat", type: "bool" },
          { name: "created", type: "autodate", onCreate: true, onUpdate: false },
          { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
        ],
      }));
      // Peringatan "login dari perangkat baru" tidak diperlukan di sini.
      const c = app.findCollectionByNameOrId("kpg_staf");
      if (c.authAlert) { c.authAlert.enabled = false; app.save(c); }
    }

    const akses = app.findCollectionByNameOrId("kpg_akses");
    akses.fields.add(new TextField({ name: "email", max: 200 }));
    app.save(akses);
    app.findRecordsByFilter("kpg_akses", "id != ''", "", 0, 0).forEach((r) => {
      try {
        r.set("email", app.findRecordById("users", r.getString("user")).email().toLowerCase());
        app.save(r);
      } catch (_) {
        app.delete(r); // akunnya sudah tidak ada
      }
    });
    akses.removeIndex("idx_kpg_akses_user");
    akses.fields.removeByName("user");
    akses.addIndex("idx_kpg_akses_email", true, "email", "");
    app.save(akses);

    // Tautan "tentor -> akun PCV" tidak dipakai lagi: haknya mengikuti email.
    const tentor = app.findCollectionByNameOrId("kpg_tentor");
    tentor.removeIndex("idx_kpg_tentor_user");
    tentor.fields.removeByName("user");
    app.save(tentor);

    // Batasi permintaan kode per alamat IP.
    const settings = app.settings();
    const aturan = [];
    (settings.rateLimits.rules || []).forEach((r) => {
      aturan.push({ label: r.label, audience: r.audience, duration: r.duration, maxRequests: r.maxRequests });
    });
    const label = "POST /api/collections/kpg_staf/request-otp";
    if (!aturan.some((r) => r.label === label)) aturan.push({ label, audience: "", duration: 60 * 60, maxRequests: 15 });
    settings.rateLimits = { enabled: true, rules: aturan };
    app.save(settings);
  },
  (app) => {
    const tentor = app.findCollectionByNameOrId("kpg_tentor");
    tentor.fields.add(new TextField({ name: "user", max: 30 }));
    tentor.addIndex("idx_kpg_tentor_user", true, "user", "user != ''");
    app.save(tentor);
    const akses = app.findCollectionByNameOrId("kpg_akses");
    akses.removeIndex("idx_kpg_akses_email");
    akses.fields.removeByName("email");
    akses.fields.add(new TextField({ name: "user", max: 30 }));
    app.save(akses);
    try { app.delete(app.findCollectionByNameOrId("kpg_staf")); } catch (_) { /* sudah tidak ada */ }
  },
);
