import { ApiError } from "@/api/response";
import { isKycVerifiedStatus } from "@/utils/profile-name";

export function verificationState(query: {
  data?: { status: string };
  isError: boolean;
  isPending: boolean;
  isFetching: boolean;
}): keyof typeof verificationLabel {
  if (query.isFetching || query.isPending) return "loading";
  if (query.isError) return "unknown";
  const status = query.data?.status;
  if (isKycVerifiedStatus(status)) return "verified";
  switch (status) {
    case "PENDING": return "pending";
    case "NOT_STARTED": return "new";
    case "DECLINED": return "declined";
    default: return "unknown";
  }
}

export const verificationLabel = {
  loading: "Memeriksa status…",
  unknown: "Status belum tersedia",
  verified: "Terverifikasi",
  pending: "Menunggu tinjauan",
  new: "Belum diverifikasi",
  declined: "Perlu verifikasi ulang",
};

export function registrationError(error: unknown) {
  if (!(error instanceof ApiError) || error.statusCode !== 422) return;
  const fields = [error.error, error.message, JSON.stringify(error.details)].join(" ");
  if (/phone_?number|nomor telepon/i.test(fields)) return "Periksa kembali nomor telepon Anda.";
  if (/medical_?record_?number|nomor rekam medis/i.test(fields)) return "Periksa nomor rekam medis Anda.";
  if (/health_?insurance_?id|bpjs/i.test(fields)) return "Hubungi bantuan untuk memeriksa data kepesertaan BPJS.";
  return "Profil belum tersimpan. Periksa kembali data Anda atau hubungi bantuan.";
}
