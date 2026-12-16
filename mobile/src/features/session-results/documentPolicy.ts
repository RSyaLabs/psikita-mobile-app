import type { PractitionerResponseDto } from "@/types/api";
import type { DocumentKind } from "./documents";

type Clinician = Pick<PractitionerResponseDto, "id" | "userId" | "type" | "verificationStatus">;

export function permittedClinicalDocument(
  clinician: Clinician | undefined,
  owner?: string,
  assignedId?: string,
): DocumentKind | undefined {
  if (!owner || !assignedId || clinician?.userId !== owner ||
      clinician.verificationStatus !== "VERIFIED" ||
      (assignedId !== owner && assignedId !== clinician.id)) return;
  if (clinician.type === "PSYCHIATRIST") return "prescription";
  if (clinician.type === "PSYCHOLOGIST") return "referral";
}

const submittedReferrals = new Set([
  "PENDING_PSYCHIATRIST_VALIDATION", "VALIDATED", "SENT",
  "PENDING_INSTITUTION_APPROVAL", "ACCEPTED", "COMPLETED",
]);

export function usableDocument(kind: DocumentKind, record: {
  status: string;
  expiresAt?: string;
}, now = Date.now()) {
  if (kind === "referral") return submittedReferrals.has(record.status);
  if (record.status === "USED" || record.status === "CLAIMED") return true;
  return record.status === "ACTIVE" &&
    (record.expiresAt === undefined || Date.parse(record.expiresAt) > now);
}
