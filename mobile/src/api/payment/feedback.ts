import { z } from "zod";
import { ApiError, apiRequest } from "../client";
import {
  type ConsultationFeedbackDto,
  type ConsultationFeedbackResponseDto,
} from "@/types/api";
import { requireContextValue } from "./context";

function parseRequest<T>(schema: z.ZodType<T>, value: unknown): T {
  try {
    return schema.parse(value);
  } catch {
    throw new ApiError("Invalid request", 400, "INVALID_REQUEST");
  }
}

const feedbackRequestSchema = z
  .object({
    star: z.number().finite().min(1).max(5),
    comment: z.string(),
  })
  .strict();

const feedbackSchema = z
  .object({
    id: z.string().trim().min(1),
    consultationId: z.string().trim().min(1),
    patientId: z.string().trim().min(1),
    star: z.number().finite().min(1).max(5),
    comment: z.string(),
    createdAt: z.string().min(1),
    updatedAt: z.string().min(1),
  })
  .strict();

function feedbackAdapter(expectedConsultationId: string) {
  const normalizedConsultationId = expectedConsultationId.trim();
  return (value: unknown): ConsultationFeedbackResponseDto => {
    const feedback = feedbackSchema.parse(value);
    if (feedback.consultationId !== normalizedConsultationId) {
      throw new Error("Feedback does not belong to the requested consultation");
    }
    return feedback;
  };
}

export const feedback = {
  /**
   * Kirim Ulasan dan Penilaian Konsultasi
   */
  async submitFeedback(
    consultationId: string,
    dto: ConsultationFeedbackDto,
  ): Promise<ConsultationFeedbackResponseDto> {
    const normalizedConsultationId = requireContextValue(
      consultationId,
      "consultationId",
    );
    const payload = parseRequest(feedbackRequestSchema, {
      star: dto.star,
      comment: dto.comment,
    });

    return apiRequest<ConsultationFeedbackResponseDto>(
      `/consultations/${encodeURIComponent(normalizedConsultationId)}/feedback`,
      {
        method: "POST",
        body: JSON.stringify(payload),
        adapter: feedbackAdapter(normalizedConsultationId),
      },
    );
  },
};
