const labels = new Map([
  ["REQUESTED", "Pengajuan diterima"],
  ["VERIFIED", "Pengajuan terverifikasi"],
  ["REQUIRES_POLICY_APPROVAL", "Menunggu persetujuan"],
  ["QUOTED", "Estimasi tersedia"],
  ["APPROVED", "Disetujui"],
  ["REJECTED", "Ditolak"],
  ["CANCELLED", "Dibatalkan"],
  ["REVIEW_REQUIRED", "Perlu ditinjau"],
  ["UNDER_REVIEW", "Sedang ditinjau"],
  ["QUEUED", "Menunggu transfer"],
  ["PROCESSING", "Sedang diproses"],
  ["TRANSFER_FAILED", "Transfer gagal"],
  ["TRANSFER_RETURNED", "Transfer dikembalikan"],
  ["PAID_FEE_PENDING", "Dana dibayar, biaya masih diproses"],
  ["COMPLETED", "Pengembalian dana selesai"],
  ["FAILED", "Pengajuan gagal"],
  ["RETURNED", "Dana dikembalikan"],
  ["DISPUTED", "Dalam sengketa"],
  ["DELIVERED", "Dana terkirim"],
]);

export function refundStatusLabel(status?: string) {
  return labels.get(status ?? "") ?? "Status belum tersedia";
}
