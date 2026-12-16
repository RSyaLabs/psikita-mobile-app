export function consultationRestriction(status?: string) {
  switch (status) {
    case "PENDING_MANUAL_REVIEW":
      return {
        title: "Profil sedang ditinjau",
        message: "Kamu bisa memulai konsultasi setelah profil disetujui. Tidak perlu mendaftar ulang.",
      };
    case "REJECTED":
      return {
        title: "Pengajuan profil belum disetujui",
        message: "Buka pusat bantuan untuk mengetahui cara memperbaiki pengajuanmu.",
      };
    case "SUSPENDED":
      return {
        title: "Akses konsultasi ditangguhkan",
        message: "Hubungi tim dukungan lewat pusat bantuan untuk memeriksa status akunmu.",
      };
    default:
      return undefined;
  }
}
