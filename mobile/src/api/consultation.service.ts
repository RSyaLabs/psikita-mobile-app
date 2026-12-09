import { z } from "zod";
import { CONSULTATION_STATUSES } from "@/constants/enums";
import { ApiError, apiRequest, getAuthToken } from "./client";
import { decodeAccessToken } from "@/utils/jwt";
import {
  paginatedAdapter,
  requireServerId,
  withQueryParams,
  type PaginatedResult,
} from "./response";
import { chatSocketClient } from "@/services/chat-socket";
import {
  ActiveConsultationContext,
  CreateConsultationDto,
  ConsultationResponseDto,
  MessageResponseDto,
} from "@/types/api";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const consultationParticipantSchema = z.object({
  id: z.string().trim().min(1),
  userId: z.string().trim().min(1),
  role: z.enum(["PATIENT", "PRACTITIONER"]),
  joinedAt: z.string().nullable().optional(),
  leftAt: z.string().nullable().optional(),
});

const consultationSchema = z.object({
  id: z.string().trim().min(1),
  patientId: z.string().trim().min(1),
  practitionerId: z.string().trim().min(1),
  durationMinutes: z.number().int().min(30).max(60),
  status: z.enum(CONSULTATION_STATUSES),
  participants: z.array(consultationParticipantSchema),
  roomId: z.string().trim().min(1).optional(),
  room: z.object({ id: z.string().trim().min(1) }).optional(),
  startedAt: z.string().nullable().optional(),
  finishedAt: z.string().nullable().optional(),
  cancelledAt: z.string().nullable().optional(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  billingOrderId: z.string().trim().min(1).optional(),
  warRoomMatchingRequestId: z.string().trim().min(1).nullish().transform((v) => v ?? undefined),
  fee: z.number().optional(),
  practitionerName: z.string().optional(),
  practitionerTitle: z.string().optional(),
  practitionerSpecialization: z.string().optional(),
  practitionerAvatar: z.string().optional(),
  patientName: z.string().optional(),
  patientAvatar: z.string().optional(),
  icdCode: z.string().nullish().transform((v) => v ?? undefined),
  note: z.string().nullish().transform((v) => v ?? undefined),
  resultStatus: z.string().trim().min(1).nullish().transform((v) => v ?? undefined),
  patientFacingAdvice: z.string().nullish().transform((v) => v ?? undefined),
});

let trustedConsultationContexts = new WeakSet<object>();

function registerActiveConsultationContext(
  context: ActiveConsultationContext,
): void {
  trustedConsultationContexts.add(context);
}

export function clearTrustedConsultationContexts(): void {
  trustedConsultationContexts = new WeakSet<object>();
}

export function isTrustedConsultationContext(value: unknown): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    trustedConsultationContexts.has(value)
  );
}

function mintActiveConsultationContext(
  consultation: z.infer<typeof consultationSchema>,
): ActiveConsultationContext | undefined {
  // Backend derives conversation roomId from consultationId when not explicitly serialized.
  const roomId = consultation.roomId ?? consultation.room?.id ?? consultation.id;
  if (!roomId) {
    return undefined;
  }

  const context: ActiveConsultationContext = Object.freeze({
    consultationId: consultation.id,
    roomId,
    patientId: consultation.patientId,
    practitionerId: consultation.practitionerId,
    status: consultation.status,
  });
  registerActiveConsultationContext(context);
  return context;
}

const consultationAdapter =
  (
    expectedConsultationId?: string,
    expectedPractitionerId?: string,
    attachContext = true,
  ) =>
  (value: unknown): ConsultationResponseDto => {
    const consultation = consultationSchema.parse(value);
    if (
      expectedConsultationId !== undefined &&
      consultation.id !== expectedConsultationId.trim()
    ) {
      throw new Error(
        "Consultation response does not belong to the requested consultation",
      );
    }
    if (
      expectedPractitionerId !== undefined &&
      consultation.practitionerId !== expectedPractitionerId.trim()
    ) {
      throw new Error(
        "Consultation response does not belong to the submitted practitioner",
      );
    }

    const result: ConsultationResponseDto = {
      id: consultation.id,
      patientId: consultation.patientId,
      practitionerId: consultation.practitionerId,
      durationMinutes: consultation.durationMinutes,
      status: consultation.status,
      participants: consultation.participants,
      roomId: consultation.roomId ?? consultation.room?.id,
      warRoomMatchingRequestId: consultation.warRoomMatchingRequestId,
      startedAt: consultation.startedAt ?? undefined,
      finishedAt: consultation.finishedAt ?? undefined,
      cancelledAt: consultation.cancelledAt ?? undefined,
      createdAt: consultation.createdAt,
      updatedAt: consultation.updatedAt,
      fee: consultation.fee,
      practitionerName: consultation.practitionerName,
      practitionerTitle: consultation.practitionerTitle,
      practitionerSpecialization: consultation.practitionerSpecialization,
      practitionerAvatar: consultation.practitionerAvatar,
      patientName: consultation.patientName,
      patientAvatar: consultation.patientAvatar,
      icdCode: consultation.icdCode,
      note: consultation.note,
      resultStatus: consultation.resultStatus,
      patientFacingAdvice: consultation.patientFacingAdvice,
    };

    // No server payment context is minted from a consultation response. The
    // contract does not document a billingOrderId on the consultation schema,
    // and the private minter is deliberately unreachable from here: a payment
    // context has to come from a documented billing-order response validated
    // against the consultation, which is adaptValidatedBillingOrderContext.

    if (attachContext) {
      const context = mintActiveConsultationContext(consultation);
      if (context) {
        result.activeConsultation = context;
      }
    }
    return result;
  };

const messageSchema = z.object({
  id: z.string().trim().min(1),
  roomId: z.string().trim().min(1),
  senderId: z.string().trim().min(1),
  clientMessageId: z.string().trim().min(1),
  ciphertext: z.string().min(1),
  senderRole: z.enum(["PATIENT", "PRACTITIONER", "SYSTEM"]).optional(),
  contentType: z.enum(["TEXT", "IMAGE", "DOCUMENT", "AUDIO"]).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  deliveryStatus: z.enum(["PENDING", "DELIVERED", "FAILED"]),
  readStatus: z.enum(["UNREAD", "READ"]),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

function resolveMessageSenderRole(
  message: z.infer<typeof messageSchema>,
): MessageResponseDto["senderRole"] {
  if (message.senderRole) return message.senderRole;
  const metaRole = message.metadata?.senderRole;
  if (metaRole === "PATIENT" || metaRole === "PRACTITIONER" || metaRole === "SYSTEM") {
    return metaRole;
  }
  return "UNKNOWN";
}

function resolveMessageContentType(
  message: z.infer<typeof messageSchema>,
): MessageResponseDto["contentType"] {
  if (message.contentType) return message.contentType;
  const metaType = message.metadata?.contentType;
  if (
    metaType === "TEXT" ||
    metaType === "IMAGE" ||
    metaType === "DOCUMENT" ||
    metaType === "AUDIO"
  ) {
    return metaType;
  }
  return "UNKNOWN";
}

function messageAdapter(expectedRoomId: string) {
  return (value: unknown): MessageResponseDto => {
    const message = messageSchema.parse(value);
    if (message.roomId !== expectedRoomId) {
      throw new Error("Message room does not match the requested room");
    }
    return {
      id: message.id,
      roomId: message.roomId,
      senderId: message.senderId,
      senderRole: resolveMessageSenderRole(message),
      content: message.ciphertext,
      contentType: resolveMessageContentType(message),
      createdAt: message.createdAt,
    };
  };
}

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

const patientConsultationItemSchema = z
  .object({
    id: z.string().trim().min(1),
    practitionerId: z.string().trim().min(1),
    practitionerName: z.string().optional(),
    practitionerType: z.string().optional(),
    status: z.enum(CONSULTATION_STATUSES),
    durationMinutes: z.number().int().min(15).max(180).optional().default(60),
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

export const consultationService = {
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
    sessionRemainingMinutes: number;
  }> {
    const normalizedId = requireServerId(consultationId, "consultationId");
    return apiRequest(`/consultations/${encodeURIComponent(normalizedId)}/heartbeat`, {
      method: "POST",
      body: JSON.stringify({ clientTimestamp: new Date().toISOString() }),
      adapter: (value) => {
        const record = isRecord(value) ? value : {};
        return {
          consultationId:
            typeof record.consultationId === "string"
              ? record.consultationId
              : normalizedId,
          serverTimestamp:
            typeof record.serverTimestamp === "string"
              ? record.serverTimestamp
              : new Date().toISOString(),
          status: typeof record.status === "string" ? record.status : "ACTIVE",
          isPeerAlive: Boolean(record.isPeerAlive),
          sessionRemainingMinutes:
            typeof record.sessionRemainingMinutes === "number"
              ? record.sessionRemainingMinutes
              : 0,
        };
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

  /** List psychometric instruments eligible for an in-session assessment. */
  async getAssessmentInstruments(
    consultationId: string,
    preference?: string,
    signal?: AbortSignal,
  ): Promise<Array<{ code: string; version: number; name?: string; title?: string }>> {
    const normalizedId = requireServerId(consultationId, "consultationId");
    const path = withQueryParams(
      `/consultations/${encodeURIComponent(normalizedId)}/assessments/instruments`,
      preference ? { preference } : {},
    );
    return apiRequest(path, {
      signal,
      adapter: (v) =>
        Array.isArray(v)
          ? v
          : isRecord(v) && Array.isArray((v as any).data)
            ? ((v as any).data as any[])
            : [],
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
        adapter: (v) =>
          Array.isArray(v)
            ? v
            : isRecord(v) && Array.isArray((v as any).data)
              ? ((v as any).data as any[])
              : [],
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
        adapter: (v) => v as any,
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
        adapter: (v) => (isRecord(v) ? v : {}),
      },
    );
  },

  /** Patient declines an assigned in-session consultation assessment. */
  async declineAssessment(
    consultationId: string,
    assessmentId: string,
  ): Promise<Record<string, unknown>> {
    const cId = requireServerId(consultationId, "consultationId");
    const aId = requireServerId(assessmentId, "assessmentId");
    return apiRequest(
      `/consultations/${encodeURIComponent(cId)}/assessments/${encodeURIComponent(aId)}/decline`,
      {
        method: "POST",
        adapter: (v) => (isRecord(v) ? v : {}),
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

  /** Retrieve formal clinical diagnosis for consultation (returns null if not recorded yet). */
  async getDiagnosis(
    consultationId: string,
    signal?: AbortSignal,
  ): Promise<{
    id?: string;
    consultationId: string;
    code?: string | null;
    system: string;
    label: string;
    isManual: boolean;
    clinicalNotes?: string | null;
    needsPrescription: boolean;
    needsReferral: boolean;
  } | null> {
    const normalizedId = requireServerId(consultationId, "consultationId");
    try {
      return await apiRequest(
        `/consultations/${encodeURIComponent(normalizedId)}/diagnosis`,
        {
          signal,
          adapter: (v) => {
            if (!isRecord(v)) return null;
            return {
              id: typeof v.id === "string" ? v.id : undefined,
              consultationId:
                typeof v.consultationId === "string"
                  ? v.consultationId
                  : normalizedId,
              code: typeof v.code === "string" ? v.code : null,
              system: typeof v.system === "string" ? v.system : "MANUAL",
              label: typeof v.label === "string" ? v.label : "",
              isManual: Boolean(v.isManual),
              clinicalNotes:
                typeof v.clinicalNotes === "string" ? v.clinicalNotes : null,
              needsPrescription: Boolean(v.needsPrescription),
              needsReferral: Boolean(v.needsReferral),
            };
          },
        },
      );
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 404) {
        return null;
      }
      throw err;
    }
  },

  /** Record formal diagnosis (ICD10/DSM5/MANUAL) for consultation. */
  async createDiagnosis(
    consultationId: string,
    dto: {
      code?: string;
      system: "ICD10" | "DSM5" | "MANUAL";
      label: string;
      isManual: boolean;
      clinicalNotes?: string;
      needsPrescription: boolean;
      needsReferral: boolean;
    },
  ): Promise<Record<string, unknown>> {
    const normalizedId = requireServerId(consultationId, "consultationId");
    return apiRequest<Record<string, unknown>>(
      `/consultations/${encodeURIComponent(normalizedId)}/diagnosis`,
      {
        method: "POST",
        body: JSON.stringify(dto),
        adapter: (v) => (isRecord(v) ? v : {}),
      },
    );
  },

  /** Update existing formal clinical diagnosis for consultation. */
  async updateDiagnosis(
    consultationId: string,
    dto: {
      code?: string;
      system: "ICD10" | "DSM5" | "MANUAL";
      label: string;
      isManual: boolean;
      clinicalNotes?: string;
      needsPrescription: boolean;
      needsReferral: boolean;
    },
  ): Promise<Record<string, unknown>> {
    const normalizedId = requireServerId(consultationId, "consultationId");
    return apiRequest<Record<string, unknown>>(
      `/consultations/${encodeURIComponent(normalizedId)}/diagnosis`,
      {
        method: "PUT",
        body: JSON.stringify(dto),
        adapter: (v) => (isRecord(v) ? v : {}),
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

  async getRoomMessages(
    roomId: string,
    params?: {
      page?: number;
      limit?: number;
      before?: string;
      after?: string;
    },
    signal?: AbortSignal,
  ): Promise<PaginatedResult<MessageResponseDto>> {
    const normalizedRoomId = requireServerId(roomId, "roomId");
    const path = withQueryParams(
      `/rooms/${encodeURIComponent(normalizedRoomId)}/messages`,
      {
        page: params?.page,
        limit: params?.limit,
        before: params?.before,
        after: params?.after,
      },
    );
    const pageResult = await apiRequest<PaginatedResult<MessageResponseDto>>(path, {
      adapter: paginatedAdapter(messageAdapter(normalizedRoomId)),
      signal,
    });
    return {
      ...pageResult,
      data: [...pageResult.data].sort((a, b) => {
        const ta = Date.parse(a.createdAt);
        const tb = Date.parse(b.createdAt);
        if (Number.isFinite(ta) && Number.isFinite(tb)) return ta - tb;
        return a.createdAt.localeCompare(b.createdAt);
      }),
    };
  },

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
    if (isRecord(response) && Array.isArray((response as any).data)) {
      return sortConsultationsNewestFirst(
        (response as any).data.map((item: unknown) =>
          consultationAdapter(undefined, undefined, false)(item),
        ),
      );
    }
    return [];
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
      : isRecord(response) && Array.isArray((response as any).items)
        ? (response as any).items
        : isRecord(response) && Array.isArray((response as any).data)
          ? (response as any).data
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

  async getIceServers(
    roomId: string,
    signal?: AbortSignal,
  ): Promise<{
    iceServers: Array<{
      urls: string | string[];
      username?: string;
      credential?: string;
    }>;
    iceCandidatePoolSize?: number;
  }> {
    const normalizedRoomId = requireServerId(roomId, "roomId");
    return apiRequest(
      `/rooms/${encodeURIComponent(normalizedRoomId)}/ice-servers`,
      {
        signal,
        adapter: (v) => v as any,
      },
    );
  },

  /**
   * Send a consultation message via the authorized Socket.IO `/messaging` gateway.
   */
  async sendMessage(
    roomId: string,
    dto: {
      content: string;
      contentType?: "TEXT" | "IMAGE" | "DOCUMENT" | "AUDIO";
      senderRole?: "PATIENT" | "PRACTITIONER";
      clientMessageId?: string;
    },
  ): Promise<MessageResponseDto> {
    const normalizedRoomId = requireServerId(roomId, "roomId");
    const trimmedContent = dto.content.trim();
    if (!trimmedContent) {
      throw new ApiError("Isi pesan tidak boleh kosong.", 400, "INVALID_MESSAGE");
    }

    const clientMessageId =
      dto.clientMessageId?.trim() ||
      `mob_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

    const raw = await chatSocketClient.sendMessage({
      roomId: normalizedRoomId,
      clientMessageId,
      ciphertext: trimmedContent,
      metadata: {
        contentType: dto.contentType ?? "TEXT",
        senderRole: dto.senderRole ?? "PATIENT",
        clientGeneratedAt: new Date().toISOString(),
      },
    });

    return messageAdapter(normalizedRoomId)(raw);
  },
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

export type { CreateConsultationDto };
