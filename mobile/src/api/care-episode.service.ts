import { z } from "zod";
import { apiRequest, zodAdapter } from "./client";

const careEpisodeConsultationSchema = z.object({
  id: z.string(),
  status: z.string(),
  resultStatus: z.string().nullable().optional(),
  practitionerId: z.string().nullable().optional(),
  origin: z.string().nullable().optional(),
  createdAt: z.string().optional(),
});

const careEpisodeSummarySchema = z.object({
  id: z.string(),
  originTriageId: z.string().nullable().optional(),
  patientId: z.string().optional(),
  status: z.string(),
  createdAt: z.string().optional(),
  closedAt: z.string().nullable().optional(),
});

const careEpisodeDetailSchema = careEpisodeSummarySchema.extend({
  updatedAt: z.string().optional(),
  closedBy: z.string().nullable().optional(),
  closureReason: z.string().nullable().optional(),
  consultations: z.array(careEpisodeConsultationSchema).optional(),
});

const careEpisodeListResponseSchema = z.object({
  data: z.array(careEpisodeSummarySchema),
  meta: z
    .object({
      itemCount: z.number().optional(),
      nextCursor: z.string().nullable().optional(),
      hasMore: z.boolean().optional(),
    })
    .optional(),
});

export type CareEpisodeSummaryDto = z.infer<typeof careEpisodeSummarySchema>;
export type CareEpisodeDetailDto = z.infer<typeof careEpisodeDetailSchema>;

const listAdapter = zodAdapter(careEpisodeListResponseSchema);
const detailAdapter = zodAdapter(careEpisodeDetailSchema);

export const careEpisodeService = {
  async listMine(signal?: AbortSignal): Promise<CareEpisodeSummaryDto[]> {
    const res = await apiRequest<z.infer<typeof careEpisodeListResponseSchema>>(
      "/care-episodes/me",
      {
        method: "GET",
        signal,
        adapter: listAdapter,
      },
    );
    return res.data;
  },

  async listPractitionerMine(
    signal?: AbortSignal,
  ): Promise<CareEpisodeSummaryDto[]> {
    const res = await apiRequest<z.infer<typeof careEpisodeListResponseSchema>>(
      "/care-episodes/practitioner/me",
      {
        method: "GET",
        signal,
        adapter: listAdapter,
      },
    );
    return res.data;
  },

  async getById(
    episodeId: string,
    signal?: AbortSignal,
  ): Promise<CareEpisodeDetailDto> {
    return apiRequest<CareEpisodeDetailDto>(
      `/care-episodes/${encodeURIComponent(episodeId)}`,
      {
        method: "GET",
        signal,
        adapter: detailAdapter,
      },
    );
  },

  async close(
    episodeId: string,
    reason: string,
  ): Promise<CareEpisodeDetailDto> {
    return apiRequest<CareEpisodeDetailDto>(
      `/care-episodes/${encodeURIComponent(episodeId)}/close`,
      {
        method: "POST",
        body: JSON.stringify({ reason }),
        adapter: detailAdapter,
      },
    );
  },
};
