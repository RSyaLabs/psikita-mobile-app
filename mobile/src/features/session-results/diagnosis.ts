import type { consultationService } from "@/api/consultation.service";
import type { DiagnosisInput, DiagnosisRecord } from "@/api/consultation/diagnosis";

type DiagnosisApi = Pick<typeof consultationService, "getDiagnosis" | "createDiagnosis" | "updateDiagnosis">;

function matches(record: DiagnosisRecord, dto: DiagnosisInput) {
  return record.system === dto.system && record.label === dto.label &&
    (record.code ?? null) === (dto.code ?? null) && record.isManual === dto.isManual &&
    record.needsPrescription === dto.needsPrescription && record.needsReferral === dto.needsReferral;
}

export async function saveDiagnosis(api: DiagnosisApi, consultationId: string, dto: DiagnosisInput) {
  const current = await api.getDiagnosis(consultationId);
  if (current !== null && (!current?.id || current.consultationId !== consultationId)) {
    throw new Error("Diagnosis tidak sesuai dengan sesi ini.");
  }
  if (current && matches(current, dto)) return current;

  // Core preserves omitted fields on PUT. Explicitly clear a previous standardized code.
  let updated: DiagnosisRecord;
  try {
    updated = current
      ? await api.updateDiagnosis(consultationId, dto.isManual ? { ...dto, code: null } : dto)
      : await api.createDiagnosis(consultationId, dto);
  } catch (error) {
    const status = (error as { statusCode?: number } | null)?.statusCode;
    if (status !== 408 && status !== 0 && !(status && status >= 500) &&
        !(error instanceof TypeError && /network request failed|failed to fetch/i.test(error.message))) throw error;
    // The write may have committed. Verify by reading, never replay the write.
    const confirmed = await api.getDiagnosis(consultationId);
    if (!confirmed) throw error;
    updated = confirmed;
  }
  if (!updated?.id || updated.consultationId !== consultationId ||
      (current && current.id !== updated.id) || !matches(updated, dto)) {
    throw new Error("Diagnosis yang tersimpan belum dapat dipastikan.");
  }
  return updated;
}
