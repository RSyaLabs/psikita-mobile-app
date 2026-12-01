import { z } from "zod";
import { ApiError, apiRequest } from "./client";
import { asRecordOrThrow, collectionAdapter, requireServerId } from "./response";
import {
  validateAssessmentResult,
} from "@/clinical/assessment";
import { SubmitTriageDto, TriageResponseDto } from "@/types/api";

const triageRequestSchema = z.object({
  questionnaireType: z.literal("PHQ_9").optional(),
  assessmentType: z.enum(["SELF_ASSESSMENT", "PRACTITIONER_ASSESSMENT"]).optional(),
  answers: z.record(z.string(), z.unknown()),
  notes: z.string().optional(),
  complaintContextTags: z
    .array(
      z.enum([
        "WORK",
        "STUDY",
        "FAMILY",
        "RELATIONSHIP",
        "HEALTH",
        "FINANCIAL",
        "OTHER",
      ]),
    )
    .optional(),
  functionalImpact: z.enum(["NONE", "MILD", "MODERATE", "SEVERE"]).optional(),
  symptomDurationBand: z
    .enum(["LT_2_WEEKS", "W2_TO_3_MONTHS", "GT_3_MONTHS"])
    .optional(),
  urgencySelfRating: z.number().int().min(0).max(10).optional(),
});

function parseRequest(value: SubmitTriageDto) {
  try {
    return triageRequestSchema.parse({
      questionnaireType: value.questionnaireType ?? "PHQ_9",
      ...(value.assessmentType === undefined
        ? {}
        : { assessmentType: value.assessmentType }),
      answers: value.answers,
      ...(value.notes === undefined ? {} : { notes: value.notes }),
      ...(value.complaintContextTags === undefined
        ? {}
        : { complaintContextTags: value.complaintContextTags }),
      ...(value.functionalImpact === undefined
        ? {}
        : { functionalImpact: value.functionalImpact }),
      ...(value.symptomDurationBand === undefined
        ? {}
        : { symptomDurationBand: value.symptomDurationBand }),
      ...(value.urgencySelfRating === undefined
        ? {}
        : { urgencySelfRating: value.urgencySelfRating }),
    });
  } catch {
    throw new ApiError(
      "Invalid triage assessment request",
      400,
      "INVALID_REQUEST",
    );
  }
}

const triageAdapter = (expectedId?: string) => {
  const normalizedExpectedId = expectedId?.trim();

  return (value: unknown): TriageResponseDto => {
    const result = validateAssessmentResult(value);
    if (
      normalizedExpectedId !== undefined &&
      result.id.trim() !== normalizedExpectedId
    ) {
      throw new Error(
        "Triage response does not belong to the requested record",
      );
    }
    return result;
  };
};

export const triageService = {
  /** Submit a complete, explicitly supplied assessment with caller-stabilized Idempotency-Key. */
  async submitTriage(
    dto: SubmitTriageDto,
    idempotencyKey?: string,
  ): Promise<TriageResponseDto> {
    const payload = parseRequest(dto);
    const resolvedKey =
      idempotencyKey?.trim() ||
      `triage-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

    return apiRequest<TriageResponseDto>("/triage", {
      method: "POST",
      headers: {
        "Idempotency-Key": resolvedKey,
      },
      body: JSON.stringify(payload),
      adapter: triageAdapter(),
    });
  },

  /** Read the authenticated patient's most recent triage record. */
  async getMyLatest(signal?: AbortSignal): Promise<TriageResponseDto> {
    return apiRequest<TriageResponseDto>("/triage/me/latest", {
      adapter: triageAdapter(),
      signal,
    });
  },

  /** List the authenticated patient's triage history records. */
  async getMyHistory(signal?: AbortSignal): Promise<TriageResponseDto[]> {
    return apiRequest<TriageResponseDto[]>("/triage/me/history", {
      adapter: collectionAdapter(triageAdapter()),
      signal,
    });
  },

  /** Read a server-confirmed assessment by its server-issued ID. */
  async getById(id: string, signal?: AbortSignal): Promise<TriageResponseDto> {
    const normalizedId = requireServerId(id, "triageId");
    return apiRequest<TriageResponseDto>(
      `/triage/${encodeURIComponent(normalizedId)}`,
      {
        adapter: triageAdapter(normalizedId),
        signal,
      },
    );
  },

  /** List the server-confirmed triage queue. */
  async getTriageQueue(signal?: AbortSignal): Promise<TriageResponseDto[]> {
    return apiRequest<TriageResponseDto[]>("/triage/queue", {
      adapter: collectionAdapter(triageAdapter()),
      signal,
    });
  },

  /** Read triage history summaries for a consultation (practitioner-safe, no raw answers). */
  async getConsultationTriageHistory(
    consultationId: string,
    signal?: AbortSignal,
  ): Promise<
    Array<{
      id: string;
      patientId: string;
      questionnaireType: string;
      score: number;
      level: string;
      disposition: string;
      hasRedFlags: boolean;
      createdAt: string;
      updatedAt: string;
    }>
  > {
    const normalizedId = requireServerId(consultationId, "consultationId");
    return apiRequest(
      `/consultations/${encodeURIComponent(normalizedId)}/triage-history`,
      {
        signal,
        adapter: collectionAdapter((value) => {
          const item = asRecordOrThrow(value);
          return {
            id: String(item.id ?? ""),
            patientId: String(item.patientId ?? ""),
            questionnaireType: String(item.questionnaireType ?? ""),
            score: typeof item.score === "number" ? item.score : Number(item.score ?? 0),
            level: String(item.level ?? ""),
            disposition: String(item.disposition ?? ""),
            hasRedFlags: Boolean(item.hasRedFlags),
            createdAt: String(item.createdAt ?? ""),
            updatedAt: String(item.updatedAt ?? ""),
          };
        }),
      },
    );
  },
};
