const labels: Record<string, string> = {
  VERIFIED: "Terverifikasi",
  PENDING: "Menunggu verifikasi",
  REJECTED: "Ditolak",
  BLOCKED: "Diblokir",
  REVOKED: "Dicabut",
  NOT_CONFIGURED: "Belum diatur",
};

export function bankStatus(status?: string) {
  return labels[status ?? ""] ?? "Status belum tersedia";
}
