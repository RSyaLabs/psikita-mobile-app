import { z } from "zod";
import { CONSULTATION_STATUSES } from "@/constants/enums";
import { type ActiveConsultationContext, type ConsultationResponseDto } from "@/types/api";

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
  hasSessionEntitlement: z.boolean().optional(),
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

export const consultationAdapter =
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
      hasSessionEntitlement: consultation.hasSessionEntitlement,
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

    if (attachContext) {
      const context = mintActiveConsultationContext(consultation);
      if (context) {
        result.activeConsultation = context;
      }
    }
    return result;
  };
