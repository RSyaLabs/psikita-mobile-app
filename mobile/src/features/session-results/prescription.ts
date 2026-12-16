import type { PatientConsultationResultDto } from "@/api/patient.service";

type Prescription = Pick<PatientConsultationResultDto,
  "consultationId" | "prescriptionCode" | "prescriptionStatus" | "prescriptionExpiresAt">;

export function hasActivePrescription(result: Prescription, now = Date.now()) {
  if (result.prescriptionStatus !== "ACTIVE" || !result.consultationId.trim()) return false;
  const expiry = result.prescriptionExpiresAt;
  return expiry == null || Date.parse(expiry) > now;
}

// Core can issue a missing code only on the patient result detail request.
export function redemptionCode(result: Prescription | undefined, consultationId: string, now = Date.now()) {
  if (!result || result.consultationId !== consultationId || !hasActivePrescription(result, now)) {
    return undefined;
  }
  return result.prescriptionCode?.trim() || undefined;
}
