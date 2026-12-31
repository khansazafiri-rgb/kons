/// <reference path="../pb_data/types.d.ts" />

// TUTUP CELAH: akun biasa bisa menaikkan hak aksesnya sendiri.
//
// updateRule lama: "id = @request.auth.id || admin" tanpa batasan field, jadi
// siapa pun yang login bisa mengirim {"role":"super_admin"} ke akunnya sendiri,
// dan pendaftar yang belum di-ACC bisa mengaktifkan akunnya sendiri.
//
// Sekarang akun non-admin hanya boleh mengubah biodata dan jejak pemakaiannya.
// Field di bawah ini milik admin/server. Pengecekan yang tidak bisa ditulis
// sebagai aturan (deviceIds, lastActivityAt, isian saat mendaftar) ada di
// pb_hooks/users-hak-akses.pb.js.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");
    const terkunci = [
      "role", "disabled", "signupPending", "teachingSubjects", "kelas", "studentType",
      "activeUntil", "webAccess", "aksesKhusus", "deletedAt", "dariLes", "userId",
    ];
    const sendiri = "id = @request.auth.id && " +
      terkunci.map((f) => "@request.body." + f + ":isset = false").join(" && ");
    users.updateRule = "(" + sendiri + ") || @request.auth.role = 'admin' || @request.auth.role = 'super_admin'";
    app.save(users);
  },
  (app) => {
    const users = app.findCollectionByNameOrId("users");
    users.updateRule = "id = @request.auth.id || (@request.auth.role = 'admin' || @request.auth.role = 'super_admin')";
    app.save(users);
  },
);
