import { z } from "zod";
import { CONSULTATION_STATUSES } from "@/constants/enums";
import { ApiError, apiRequest } from "../client";
import { requireServerId } from "../response";
import { type CreateConsultationDto, type ConsultationResponseDto } from "@/types/api";
import { consultationAdapter } from "./context";

const createConsultationRequestSchema = z.object({
  practitionerId: z.string().trim().min(1),
  patientId: z.string().trim().min(1).optional(),
  matchingRequestId: z.string().trim().min(1).optional(),
  durationMinutes: z.number().int().min(30).max(60).optional(),
});

function parseCreateRequest(dto: CreateConsultationDto) {
  try {
    return createConsultationRequestSchema.parse({
      practitionerId: dto.practitionerId,
      ...(dto.patientId === undefined ? {} : { patientId: dto.patientId }),
      ...(dto.matchingRequestId === undefined
        ? {}
        : { matchingRequestId: dto.matchingRequestId }),
      ...(dto.durationMinutes === undefined
        ? {}
        : { durationMinutes: dto.durationMinutes }),
    });
  } catch {
    throw new ApiError("Invalid consultation request", 400, "INVALID_REQUEST");
  }
}

export const lifecycle = {
  /** Create a consultation and accept only a validated server response. */
  async create(dto: CreateConsultationDto): Promise<ConsultationResponseDto> {
    const validated = parseCreateRequest(dto);
    const wireBody = {
      practitionerId: validated.practitionerId,
      ...(validated.matchingRequestId
        ? { matchingRequestId: validated.matchingRequestId }
        : {}),
      ...(validated.durationMinutes
        ? { durationMinutes: validated.durationMinutes }
        : {}),
    };
    return apiRequest<ConsultationResponseDto>("/consultations", {
      method: "POST",
      body: JSON.stringify(wireBody),
      adapter: consultationAdapter(undefined, validated.practitionerId),
    });
  },

  async createConsultation(
    dto: CreateConsultationDto,
  ): Promise<ConsultationResponseDto> {
    return this.create(dto);
  },

  /** Mark practitioner/patient participant as joined (transitions WAITING -> ACTIVE when ready). */
  async join(consultationId: string): Promise<ConsultationResponseDto> {
    const normalizedId = requireServerId(consultationId, "consultationId");
    return apiRequest<ConsultationResponseDto>(
      `/consultations/${encodeURIComponent(normalizedId)}/join`,
      {
        method: "POST",
        adapter: consultationAdapter(normalizedId),
      },
    );
  },

  /** Send active-room participant heartbeat (returns remaining minutes and peer liveness). */
  async heartbeat(consultationId: string): Promise<{
    consultationId: string;
    serverTimestamp: string;
    status: string;
    isPeerAlive: boolean;
    sessionRemainingMinutes?: number | null;
  }> {
    const normalizedId = requireServerId(consultationId, "consultationId");
    return apiRequest(`/consultations/${encodeURIComponent(normalizedId)}/heartbeat`, {
      method: "POST",
      body: JSON.stringify({ clientTimestamp: new Date().toISOString() }),
      adapter: (value) => {
        return z.object({
          consultationId: z.literal(normalizedId),
          serverTimestamp: z.string().refine(value => Number.isFinite(Date.parse(value))),
          status: z.enum(CONSULTATION_STATUSES),
          isPeerAlive: z.boolean(),
          sessionRemainingMinutes: z.number().finite().nullish(),
        }).parse(value);
      },
    });
  },

  /** Mark participant as having left the active consultation room. */
  async leave(consultationId: string): Promise<ConsultationResponseDto> {
    const normalizedId = requireServerId(consultationId, "consultationId");
    return apiRequest<ConsultationResponseDto>(
      `/consultations/${encodeURIComponent(normalizedId)}/leave`,
      {
        method: "POST",
        adapter: consultationAdapter(normalizedId),
      },
    );
  },

  /** Request or resolve consultation reschedule / proposal / reassignment. */
  async reschedule(
    consultationId: string,
    dto: {
      action:
        | "PROPOSE"
        | "RESCHEDULE"
        | "ACCEPT_PROPOSAL"
        | "DECLINE_PROPOSAL"
        | "REASSIGN_WAR_ROOM"
        | "CANCEL_REFUND";
      newStartTime?: string;
      reason?: string;
    },
  ): Promise<ConsultationResponseDto> {
    const normalizedId = requireServerId(consultationId, "consultationId");
    return apiRequest<ConsultationResponseDto>(
      `/consultations/${encodeURIComponent(normalizedId)}/reschedule`,
      {
        method: "POST",
        body: JSON.stringify(dto),
        adapter: consultationAdapter(normalizedId),
      },
    );
  },

  /** Core API responds 200 with the updated consultation, not 204. */
  async finish(consultationId: string): Promise<ConsultationResponseDto> {
    const normalizedId = requireServerId(consultationId, "consultationId");
    return apiRequest<ConsultationResponseDto>(
      `/consultations/${encodeURIComponent(normalizedId)}/finish`,
      {
        method: "POST",
        adapter: (value) => {
          const response = consultationAdapter(normalizedId)(value);
          if (response.status !== "FINISHED") {
            throw new Error("Consultation finish was not confirmed by the server");
          }
          return response;
        },
      },
    );
  },
};
