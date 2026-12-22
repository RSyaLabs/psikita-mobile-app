export function deletionNotice(scheduledDeletionAt?: string | null) {
  const time = Date.parse(scheduledDeletionAt ?? "");
  if (!Number.isFinite(time)) {
    return "Permintaan penghapusan akun Anda sudah diterima. Anda akan keluar dari akun ini.";
  }
  const date = new Date(time).toLocaleDateString("id-ID", {
    day: "numeric", month: "long", year: "numeric",
  });
  return `Penghapusan akun dijadwalkan pada ${date}. Anda akan keluar dari akun ini.`;
}
