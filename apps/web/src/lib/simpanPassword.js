// Meminta browser menawarkan "Simpan password". Chrome dan Edge mendukungnya
// langsung; Safari dan Firefox menawarkan sendiri dari form-nya (karena itu
// isiannya wajib punya autocomplete username / new-password).
export default async function simpanPassword(email, password) {
  if (!window.PasswordCredential || !navigator.credentials?.store) return;
  try {
    await navigator.credentials.store(new window.PasswordCredential({ id: email, name: email, password }));
  } catch (_) { /* hanya tawaran, tidak boleh mengganggu pesanan */ }
}
