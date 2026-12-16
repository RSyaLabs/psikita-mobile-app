import { z } from "zod";
import { ApiError, apiRequest } from "../client";
import { requireServerId } from "../response";
import { type ConsultationResponseDto } from "@/types/api";
import { consultationAdapter } from "./context";

const diagnosisRecord = z.object({
  id: z.string().trim().min(1),
  consultationId: z.string().trim().min(1),
  code: z.string().trim().min(1).nullish(),
  system: z.enum(["ICD10", "DSM5", "MANUAL"]),
  label: z.string().trim().min(1),
  isManual: z.boolean(),
  clinicalNotes: z.string().nullish(),
  needsPrescription: z.boolean(),
  needsReferral: z.boolean(),
});
export type DiagnosisRecord = z.infer<typeof diagnosisRecord>;
export type DiagnosisInput = Omit<DiagnosisRecord, "id" | "consultationId" | "clinicalNotes">;

function diagnosisAdapter(consultationId: string) {
  return (raw: unknown) => {
    const record = diagnosisRecord.parse(raw);
    if (record.consultationId !== consultationId || record.isManual !== (record.system === "MANUAL") ||
        (!record.isManual && !record.code)) throw new Error("Diagnosis belum terkonfirmasi.");
    return record;
  };
}

export const diagnosis = {
  /** Retrieve formal clinical diagnosis for consultation (returns null if not recorded yet). */
  async getDiagnosis(
    consultationId: string,
    signal?: AbortSignal,
  ): Promise<DiagnosisRecord | null> {
    const normalizedId = requireServerId(consultationId, "consultationId");
    try {
      return await apiRequest(
        `/consultations/${encodeURIComponent(normalizedId)}/diagnosis`,
        {
          signal,
          adapter: diagnosisAdapter(normalizedId),
        },
      );
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 404 &&
          /^Diagnosis not found for consultation /i.test(err.message)) {
        return null;
      }
      throw err;
    }
  },

  /** Record formal diagnosis (ICD10/DSM5/MANUAL) for consultation. */
  async createDiagnosis(
    consultationId: string,
    dto: DiagnosisInput,
  ): Promise<DiagnosisRecord> {
    const normalizedId = requireServerId(consultationId, "consultationId");
    return apiRequest<DiagnosisRecord>(
      `/consultations/${encodeURIComponent(normalizedId)}/diagnosis`,
      {
        method: "POST",
        body: JSON.stringify(dto),
        adapter: diagnosisAdapter(normalizedId),
      },
    );
  },

  /** Update existing formal clinical diagnosis for consultation. */
  async updateDiagnosis(
    consultationId: string,
    dto: DiagnosisInput,
  ): Promise<DiagnosisRecord> {
    const normalizedId = requireServerId(consultationId, "consultationId");
    return apiRequest<DiagnosisRecord>(
      `/consultations/${encodeURIComponent(normalizedId)}/diagnosis`,
      {
        method: "PUT",
        body: JSON.stringify(dto),
        adapter: diagnosisAdapter(normalizedId),
      },
    );
  },

  /** Submit finalized post-session clinical result so resultStatus becomes RESULT_SUBMITTED. */
  async submitResult(
    consultationId: string,
    dto: {
      followUp: {
        required: boolean;
        windowDays?: number;
        durationMinutes?: 30 | 60;
        reason?: string;
      };
      patientFacingAdvice: string;
    },
  ): Promise<ConsultationResponseDto> {
    const normalizedId = requireServerId(consultationId, "consultationId");
    return apiRequest<ConsultationResponseDto>(
      `/consultations/${encodeURIComponent(normalizedId)}/result/submit`,
      {
        method: "POST",
        body: JSON.stringify(dto),
        adapter: consultationAdapter(normalizedId),
      },
    );
  },
};
