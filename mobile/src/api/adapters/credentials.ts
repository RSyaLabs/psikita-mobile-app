import { z } from "zod";

const statuses: Record<string, string> = {
  PENDING: "Menunggu pemeriksaan", UNDER_REVIEW: "Sedang ditinjau",
  VERIFIED: "Terverifikasi", REJECTED: "Ditolak", EXPIRED: "Kedaluwarsa",
  SUSPENDED: "Ditangguhkan", REVOKED: "Dicabut", MISSING: "Belum dilengkapi",
};

export function credentialAdapter(value: unknown) {
  const { credentials } = z.object({
    credentials: z.array(z.object({ kind: z.string(), status: z.string() })),
  }).parse(value);
  function label(kind: string) {
    const rows = credentials.filter(item => item.kind === kind);
    return rows.length === 1 && Object.hasOwn(statuses, rows[0].status)
      ? statuses[rows[0].status] : "Status belum tersedia";
  }
  return { STR: label("STR"), SIP: label("SIP"), SIPP: label("SIPP") };
}

export function competencyAdapter(id: string) {
  return (value: unknown) => z.object({
    practitionerId: z.literal(id),
    verifiedApproaches: z.array(z.string()).nullish(),
    verifiedConditionsTreated: z.array(z.string()).nullish(),
    canHandleCrisis: z.boolean(),
    crisisCapabilityVerifiedAt: z.string().nullish(),
  }).parse(value);
}
