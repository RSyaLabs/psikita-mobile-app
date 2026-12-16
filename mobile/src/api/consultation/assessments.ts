import { z } from "zod";
import { apiRequest } from "../client";
import { isRecord, requireServerId, withQueryParams } from "../response";

const recordFor = (consultationId: string) => z.object({
  id: z.string().trim().min(1),
  consultationId: z.literal(consultationId),
  typeCode: z.string().trim().min(1),
  typeVersion: z.number().int().positive(),
  status: z.enum(["ASSIGNED", "COMPLETED", "CANCELLED", "DECLINED"]),
  totalScore: z.number().nullish(),
  dimensionScores: z.record(z.string(), z.number()).nullish().transform(value => value ?? undefined),
  severity: z.record(z.string(), z.string()).nullish().transform(value => value ?? undefined),
  hasRedFlags: z.boolean().nullish().transform(value => value ?? undefined),
  createdAt: z.string().optional(),
  completedAt: z.string().nullish(),
});

export const assessments = {
  /** List psychometric instruments eligible for an in-session assessment. */
  async getAssessmentInstruments(
    consultationId: string,
    preference?: string,
    signal?: AbortSignal,
  ): Promise<Array<{ code: string; version: number; name: string; estimatedMinutes?: number }>> {
    const normalizedId = requireServerId(consultationId, "consultationId");
    const path = withQueryParams(
      `/consultations/${encodeURIComponent(normalizedId)}/assessments/instruments`,
      preference ? { preference } : {},
    );
    return apiRequest(path, {
      signal,
      adapter: value => z.array(z.object({
        code: z.string().trim().min(1),
        version: z.number().int().positive(),
        name: z.string().trim().min(1),
        estimatedMinutes: z.number().positive().optional(),
      })).parse(isRecord(value) && Array.isArray(value.data) ? value.data : value),
    });
  },

  /** List in-session clinical assessments assigned within a consultation. */
  async getAssessments(
    consultationId: string,
    signal?: AbortSignal,
  ): Promise<
    Array<{
      id: string;
      consultationId: string;
      typeCode: string;
      typeVersion: number;
      status: string;
      totalScore?: number | null;
      dimensionScores?: Record<string, number>;
      severity?: Record<string, string>;
      hasRedFlags?: boolean;
      createdAt?: string;
      completedAt?: string | null;
    }>
  > {
    const normalizedId = requireServerId(consultationId, "consultationId");
    return apiRequest(
      `/consultations/${encodeURIComponent(normalizedId)}/assessments`,
      {
        signal,
        adapter: value => recordFor(normalizedId).array().parse(
          isRecord(value) && Array.isArray(value.data) ? value.data : value,
        ),
      },
    );
  },

  /** Assign a psychometric assessment to a patient during a live consultation. */
  async assignAssessment(
    consultationId: string,
    dto: { typeCode: string; version: number },
  ): Promise<{ id: string; consultationId: string; typeCode: string; typeVersion: number; status: string }> {
    const normalizedId = requireServerId(consultationId, "consultationId");
    return apiRequest(
      `/consultations/${encodeURIComponent(normalizedId)}/assessments`,
      {
        method: "POST",
        body: JSON.stringify(dto),
        adapter: value => recordFor(normalizedId).extend({
          typeCode: z.literal(dto.typeCode), typeVersion: z.literal(dto.version),
          status: z.literal("ASSIGNED"),
        }).parse(value),
      },
    );
  },

  /** Submit patient answers to an assigned in-session consultation assessment. */
  async answerAssessment(
    consultationId: string,
    assessmentId: string,
    answers: Record<string, number>,
  ): Promise<Record<string, unknown>> {
    const cId = requireServerId(consultationId, "consultationId");
    const aId = requireServerId(assessmentId, "assessmentId");
    return apiRequest(
      `/consultations/${encodeURIComponent(cId)}/assessments/${encodeURIComponent(aId)}/answers`,
      {
        method: "POST",
        body: JSON.stringify({ answers }),
        adapter: value => recordFor(cId).extend({
          id: z.literal(aId), status: z.literal("COMPLETED"),
        }).parse(value),
      },
    );
  },

  /** Patient declines an assigned in-session consultation assessment. */
  async declineAssessment(
    consultationId: string,
    assessmentId: string,
    reason: string,
  ): Promise<Record<string, unknown>> {
    const cId = requireServerId(consultationId, "consultationId");
    const aId = requireServerId(assessmentId, "assessmentId");
    return apiRequest(
      `/consultations/${encodeURIComponent(cId)}/assessments/${encodeURIComponent(aId)}/decline`,
      {
        method: "POST",
        body: JSON.stringify({ reason: z.string().trim().min(5).max(500).parse(reason) }),
        adapter: value => recordFor(cId).extend({
          id: z.literal(aId), status: z.literal("DECLINED"),
        }).parse(value),
      },
    );
  },
};
