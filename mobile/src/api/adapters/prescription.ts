import { z } from "zod";
import { paginatedAdapter } from "../response";
import type { PrescriptionResponseDto, ReferralResponseDto } from "@/types/api";

const prescriptionItemSchema = z.object({
  id: z.string(),
  medication: z.object({ id: z.string(), name: z.string() }),
  dosage: z.string(),
  frequency: z.string(),
  duration: z.string(),
  refill: z.number(),
});

const prescriptionSchema = z.object({
  // The contract requires all seven. `items` in particular must not default:
  // an absent items array used to parse as a valid prescription with zero
  // medications, which a patient reads as "I have been prescribed nothing"
  // rather than "the server sent something malformed". The six display
  // fields the 30 September work added are not in the contract at all and
  // were removed; a screen must not show a value the server never sent.
  id: z.string(),
  patientId: z.string(),
  consultationId: z.string(),
  practitionerId: z.string(),
  items: z.array(prescriptionItemSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const prescriptionAdapter = (value: unknown): PrescriptionResponseDto => {
  const prescription = prescriptionSchema.parse(value);
  return {
    id: prescription.id,
    patientId: prescription.patientId,
    consultationId: prescription.consultationId,
    practitionerId: prescription.practitionerId,
    medications: prescription.items.map((item) => ({
      name: item.medication.name,
      dosage: item.dosage,
      frequency: item.frequency,
      refill: item.refill,
      duration: item.duration,
    })),
    createdAt: prescription.createdAt,
    updatedAt: prescription.updatedAt,
  };
};

const referralReasonSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullish().transform((v) => v ?? undefined),
});

const referralHistorySchema = z.object({
  id: z.string(),
  status: z.string(),
  timestamp: z.string(),
  comment: z.string().nullish().transform((v) => v ?? undefined),
});

const referralSchema = z.object({
  id: z.string(),
  consultationId: z.string(),
  // The checked-in contract documents exactly these fields. Fields such as
  // referralNumber, targetHospital, validUntil and qrCodeUrl are not in it, and
  // filling them in here means a screen shows a value the server never sent.
  destinationInstitutionId: z.string(),
  currentStatus: z.string(),
  reason: referralReasonSchema,
  histories: z.array(referralHistorySchema),
  letterDocumentUrl: z.string().nullish(),
  letterUrl: z.string().nullish().transform((v) => v ?? undefined),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const referralAdapter = (value: unknown): ReferralResponseDto => {
  const referral = referralSchema.parse(value);
  return {
    id: referral.id,
    consultationId: referral.consultationId,
    destinationInstitutionId: referral.destinationInstitutionId,
    currentStatus: referral.currentStatus,
    reasonName: referral.reason.name,
    reasonDescription: referral.reason.description,
    letterUrl: referral.letterDocumentUrl === undefined ? referral.letterUrl : referral.letterDocumentUrl ?? undefined,
    createdAt: referral.createdAt,
    updatedAt: referral.updatedAt,
  };
};

export const prescriptionListAdapter = paginatedAdapter(prescriptionAdapter);
