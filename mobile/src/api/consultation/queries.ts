import { z } from "zod";
import { CONSULTATION_STATUSES } from "@/constants/enums";
import { apiRequest, getAuthToken } from "../client";
import { isRecord, requireServerId, withQueryParams } from "../response";
import { decodeAccessToken } from "@/utils/jwt";
import { type ConsultationResponseDto } from "@/types/api";
import { consultationAdapter } from "./context";

const patientConsultationItemSchema = z
  .object({
    id: z.string().trim().min(1),
    practitionerId: z.string().trim().min(1),
    practitionerName: z.string().optional(),
    practitionerType: z.string().optional(),
    status: z.enum(CONSULTATION_STATUSES),
    resultStatus: z.string().nullish(),
    durationMinutes: z.number().int().min(15).max(180).optional(),
    startedAt: z.unknown().nullable().optional(),
    finishedAt: z.unknown().nullable().optional(),
    cancelledAt: z.unknown().nullable().optional(),
    createdAt: z.string().min(1),
    updatedAt: z.string().min(1),
    warRoomMatchingRequestId: z.string().trim().min(1).nullish().transform((v) => v ?? undefined),
    patientFacingAdvice: z.unknown().nullable().optional(),
  })
  .passthrough();

const patientConsultationItemAdapter = (value: unknown): ConsultationResponseDto => {
  const item = patientConsultationItemSchema.parse(value);
  const normalizeIso = (v: unknown): string | undefined =>
    typeof v === "string" && v.trim() ? v : undefined;
  return {
    id: item.id,
    patientId: "",
    practitionerId: item.practitionerId,
    durationMinutes: item.durationMinutes,
    status: item.status,
    resultStatus: item.resultStatus ?? undefined,
    participants: [],
    warRoomMatchingRequestId: item.warRoomMatchingRequestId,
    startedAt: normalizeIso(item.startedAt),
    finishedAt: normalizeIso(item.finishedAt),
    cancelledAt: normalizeIso(item.cancelledAt),
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    practitionerName: item.practitionerName,
    practitionerSpecialization:
      item.practitionerType === "PSYCHIATRIST"
        ? "Psikiater (Sp.KJ)"
        : item.practitionerType === "PSYCHOLOGIST"
          ? "Psikolog Klinis"
          : undefined,
    note: typeof item.patientFacingAdvice === "string" ? item.patientFacingAdvice : undefined,
  };
};

function compareConsultationsNewestFirst(
  a: ConsultationResponseDto,
  b: ConsultationResponseDto,
): number {
  const ta = a.createdAt ? Date.parse(a.createdAt) : Number.NaN;
  const tb = b.createdAt ? Date.parse(b.createdAt) : Number.NaN;
  if (Number.isFinite(ta) && Number.isFinite(tb) && ta !== tb) {
    return tb - ta;
  }
  return b.id.localeCompare(a.id);
}

export function sortConsultationsNewestFirst(
  list: readonly ConsultationResponseDto[],
): ConsultationResponseDto[] {
  return [...list].sort(compareConsultationsNewestFirst);
}

export function selectLatestActiveConsultation(
  list: readonly ConsultationResponseDto[],
): ConsultationResponseDto | undefined {
  const sorted = sortConsultationsNewestFirst(list);
  return (
    sorted.find((c) => c.status === "ACTIVE") ??
    sorted.find((c) => c.status === "WAITING")
  );
}

export const queries = {
  async getConsultations(
    params?: {
      status?: "WAITING" | "ACTIVE" | "FINISHED" | "CANCELLED";
      patientId?: string;
      practitionerId?: string;
      page?: number;
      limit?: number;
    },
    signal?: AbortSignal,
  ): Promise<ConsultationResponseDto[]> {
    const queryParams: Record<string, string | number | undefined> = {
      ...(params ?? {}),
    };
    if (!queryParams.patientId && !queryParams.practitionerId) {
      const token = await getAuthToken();
      const claims = token ? decodeAccessToken(token) : null;
      if (claims?.sub) {
        if (claims.role === "USER") {
          queryParams.patientId = claims.sub;
        } else if (
          claims.role === "PSYCHOLOGIST" ||
          claims.role === "PSYCHIATRIST"
        ) {
          queryParams.practitionerId = claims.sub;
        }
      }
    }
    const query =
      Object.keys(queryParams).length > 0
        ? withQueryParams("/consultations", queryParams)
        : "/consultations";
    const response = await apiRequest<unknown>(query, { signal, adapter: (v) => v });
    if (Array.isArray(response)) {
      return sortConsultationsNewestFirst(
        response.map((item) => consultationAdapter(undefined, undefined, false)(item)),
      );
    }
    if (isRecord(response) && Array.isArray(response.data)) {
      return sortConsultationsNewestFirst(
        response.data.map((item: unknown) =>
          consultationAdapter(undefined, undefined, false)(item),
        ),
      );
    }
    throw new Error("Daftar sesi belum bisa dimuat.");
  },

  async getPatientConsultations(
    params?: {
      status?: "UPCOMING" | "ACTIVE" | "COMPLETED" | "CANCELLED" | "WAITING" | "FINISHED";
      page?: number;
      limit?: number;
    },
    signal?: AbortSignal,
  ): Promise<ConsultationResponseDto[]> {
    const query = params ? withQueryParams("/patient/me/consultations", params) : "/patient/me/consultations";
    const response = await apiRequest<unknown>(query, { signal, adapter: (v) => v });
    const rawList = Array.isArray(response)
      ? response
      : isRecord(response) && Array.isArray(response.items)
        ? response.items
        : isRecord(response) && Array.isArray(response.data)
          ? response.data
          : [];
    return sortConsultationsNewestFirst(
      rawList.map((item: unknown) => {
        if (isRecord(item) && Array.isArray(item.participants)) {
          return consultationAdapter(undefined, undefined, false)(item);
        }
        return patientConsultationItemAdapter(item);
      }),
    );
  },

  async getById(
    id: string,
    signal?: AbortSignal,
  ): Promise<ConsultationResponseDto> {
    const normalizedId = requireServerId(id, "consultationId");
    return apiRequest<ConsultationResponseDto>(
      `/consultations/${encodeURIComponent(normalizedId)}`,
      {
        adapter: consultationAdapter(normalizedId),
        signal,
      },
    );
  },
};
