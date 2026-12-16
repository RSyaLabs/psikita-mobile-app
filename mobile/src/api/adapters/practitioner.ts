import { z } from "zod";
import { PRACTITIONER_TYPES } from "@/constants/enums";
import { zodAdapter, paginatedAdapter } from "../response";
import type { PractitionerResponseDto } from "@/types/api";

const educationSchema = z
  .object({
    id: z.string(),
    institution: z.string(),
    degree: z.string(),
    // Required by the contract. These used to be optional and then invented:
    // `?? ""` rendered an empty major and `?? 2020` rendered the year 2020 on
    // a practitioner's credentials. An absent field is now absent, and the
    // screen shows a placeholder instead.
    major: z.string(),
    graduationYear: z.number(),
  })
  .transform((e) => ({
    id: e.id,
    institution: e.institution,
    degree: e.degree,
    major: e.major,
    graduationYear: e.graduationYear,
  }));

const experienceSchema = z
  .object({
    id: z.string(),
    facilityName: z.string(),
    position: z.string(),
    startDate: z.string(),
    endDate: z.string().nullish().transform((v) => v ?? undefined),
  })
  .transform((e) => ({
    id: e.id,
    facilityName: e.facilityName,
    position: e.position,
    startDate: e.startDate,
    endDate: e.endDate,
  }));

// The contract declares `type` as a plain string with `"psychologist"` as its
// documented example, while the request-side enums are uppercase. Validating
// the response against the uppercase enum therefore 502s the entire
// practitioner directory the moment the server follows its own document.
// Uppercasing before the check honours the contract without loosening it: an
// unknown value is still rejected. The casing the server actually returns is
// recorded in docs/CONTRACT-AUDIT-2026-09-30.md as an open question for the
// backend team.
const uppercased = (value: unknown) =>
  typeof value === "string" ? value.toUpperCase() : value;

const practitionerApiSchema = z.object({
  id: z.string(),
  userId: z.string(),
  type: z.preprocess(uppercased, z.enum(PRACTITIONER_TYPES)),
  fullName: z.string().optional(),
  fullNameWithTitle: z.string().optional(),
  title: z.string().optional(),
  specialization: z.string().optional(),
  avatar: z.string().optional(),
  consultationFee: z.number().optional(),
  totalSessions: z.number().optional(),
  experienceYears: z.number().optional(),
  supportsBpjs: z.boolean().optional(),
  nik: z.string(),
  nikVerificationStatus: z.enum([
    "VERIFIED",
    "NOT_VERIFIED",
    "RETRYABLE",
    "MANUAL_REVIEW",
  ]),
  taxIdentificationNumber: z.string(),
  availabilityStatus: z.preprocess(
    uppercased,
    z.enum(["AVAILABLE", "ON_LEAVE", "SUSPENDED", "INACTIVE"]),
  ),
  verificationStatus: z.enum(["PENDING", "VERIFIED", "REJECTED"]),
  averageRating: z.number(),
  educations: z.array(educationSchema),
  experiences: z.array(experienceSchema),
  psychologistProfile: z
    .object({
      level: z.string(),
      totalPracticeHours: z.number(),
      sippNumber: z.string(),
    })
    .optional(),
  psychiatristProfile: z
    .object({
      strNumber: z.string(),
      sipNumber: z.string(),
      canPrescribe: z.boolean(),
    })
    .optional(),
});

export const practitionerAdapter = (value: unknown): PractitionerResponseDto => {
  const practitioner = practitionerApiSchema.parse(value);
  const isPsychiatrist = practitioner.type === "PSYCHIATRIST";
  const psychiatristProfile = practitioner.psychiatristProfile;
  const psychologistProfile = practitioner.psychologistProfile;
  const sippNumber =
    (isPsychiatrist
      ? psychiatristProfile?.sipNumber
      : psychologistProfile?.sippNumber) ?? "";

  return {
    id: practitioner.id,
    userId: practitioner.userId,
    fullName: practitioner.fullName || practitioner.fullNameWithTitle,
    title: practitioner.title || practitioner.fullNameWithTitle,
    specialization: practitioner.specialization,
    avatar: practitioner.avatar,
    consultationFee: practitioner.consultationFee,
    totalSessions: practitioner.totalSessions,
    experienceYears: practitioner.experienceYears,
    supportsBpjs: practitioner.supportsBpjs,
    taxIdentificationNumber: practitioner.taxIdentificationNumber,
    strNumber: isPsychiatrist ? psychiatristProfile?.strNumber : undefined,
    sippNumber,
    type: practitioner.type,
    availabilityStatus: practitioner.availabilityStatus,
    verificationStatus: practitioner.verificationStatus,
    rating: practitioner.averageRating,
    educations: practitioner.educations,
    experiences: practitioner.experiences,
  };
};

const practitionerListItemSchema = z.object({
  id: z.string(),
  userId: z.string().optional().default(""),
  type: z.preprocess(uppercased, z.enum(PRACTITIONER_TYPES)),
  fullName: z.string().optional(),
  fullNameWithTitle: z.string().optional(),
  title: z.string().optional(),
  specialization: z.string().optional(),
  avatar: z.string().optional(),
  consultationFee: z.number().optional(),
  totalSessions: z.number().optional(),
  experienceYears: z.number().optional(),
  supportsBpjs: z.boolean().optional(),
  availabilityStatus: z.preprocess(
    uppercased,
    z.enum(["AVAILABLE", "ON_LEAVE", "SUSPENDED", "INACTIVE"]),
  ),
  verificationStatus: z
    .enum(["PENDING", "VERIFIED", "REJECTED"])
    .optional(),
  averageRating: z.number().optional(),
  educations: z.array(educationSchema).optional().default([]),
  experiences: z.array(experienceSchema).optional().default([]),
  psychologistProfile: z
    .object({
      level: z.string(),
      totalPracticeHours: z.number(),
      sippNumber: z.string(),
    })
    .optional(),
  psychiatristProfile: z
    .object({
      strNumber: z.string(),
      sipNumber: z.string(),
      canPrescribe: z.boolean(),
    })
    .optional(),
});

const practitionerListItemAdapter = (value: unknown): PractitionerResponseDto => {
  const practitioner = practitionerListItemSchema.parse(value);
  const isPsychiatrist = practitioner.type === "PSYCHIATRIST";
  const psychiatristProfile = practitioner.psychiatristProfile;
  const psychologistProfile = practitioner.psychologistProfile;
  const sippNumber =
    (isPsychiatrist
      ? psychiatristProfile?.sipNumber
      : psychologistProfile?.sippNumber) ?? "";

  return {
    id: practitioner.id,
    userId: practitioner.userId,
    fullName: practitioner.fullName || practitioner.fullNameWithTitle,
    title: practitioner.title || practitioner.fullNameWithTitle,
    specialization: practitioner.specialization,
    avatar: practitioner.avatar,
    consultationFee: practitioner.consultationFee,
    totalSessions: practitioner.totalSessions,
    experienceYears: practitioner.experienceYears,
    supportsBpjs: practitioner.supportsBpjs,
    strNumber: isPsychiatrist ? psychiatristProfile?.strNumber : undefined,
    sippNumber,
    type: practitioner.type,
    availabilityStatus: practitioner.availabilityStatus,
    verificationStatus: practitioner.verificationStatus,
    rating: practitioner.averageRating,
    educations: practitioner.educations,
    experiences: practitioner.experiences,
  };
};

export const practitionerListAdapter = paginatedAdapter(practitionerListItemAdapter);

const scheduleItemResponseSchema = z
  .object({
    id: z.string(),
    dayOfWeek: z.number(),
    startTime: z.string(),
    endTime: z.string(),
    timezone: z.string(),
    isActive: z.boolean(),
    type: z.string(),
  })
  .passthrough();

export const schedulesOverviewAdapter = zodAdapter(z.object({
  schedules: z.array(scheduleItemResponseSchema),
  exceptions: z.array(z.record(z.string(), z.unknown())).default([]),
}));

export const replaceSchedulesAdapter = zodAdapter(
  z.union([
    z.array(scheduleItemResponseSchema),
    z
      .object({
        schedules: z.array(scheduleItemResponseSchema),
      })
      .passthrough(),
  ]),
);
