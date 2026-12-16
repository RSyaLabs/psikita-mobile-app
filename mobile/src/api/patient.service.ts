import { patientRegistration, patientContactUpdate, samePhone } from "@/features/profile/patient/contact";
import { z } from "zod";
import { apiRequest } from "./client";
import {
  paginatedAdapter,
  withQueryParams,
  type PaginatedResult,
} from "./response";
import { ApiError, requireServerId } from "./response";
import {
  PatientResponseDto,
  CreatePatientDto,
  UpdatePatientDto,
} from "@/types/api";

const patientApiSchema = z.object({
  patientId: z.string().trim().min(1),
  status: z.enum(["PENDING_MANUAL_REVIEW", "ACTIVE", "REJECTED", "SUSPENDED"]),
  fullName: z.string(),
  birthDate: z.string(),
  gender: z.enum(["MALE", "FEMALE"]),
  phoneNumber: z.string(),
  address: z.string(),
  medicalRecordNumber: z.string().nullish().transform(value => value ?? undefined),
  nik: z.string().optional(),
  bpjsNumber: z.string().optional(),
  faskes1: z.string().optional(),
  updatedAt: z.string().optional(),
  createdAt: z.string().optional(),
});

const patientDtoAdapter = (value: unknown): PatientResponseDto => {
  const patient = patientApiSchema.parse(value);
  return {
    id: patient.patientId,
    patientId: patient.patientId,
    fullName: patient.fullName,
    birthDate: patient.birthDate,
    gender: patient.gender,
    phoneNumber: patient.phoneNumber,
    medicalRecordNumber: patient.medicalRecordNumber,
    address: patient.address,
    status: patient.status,
    createdAt: patient.createdAt,
    nik: patient.nik,
    bpjsNumber: patient.bpjsNumber,
    faskes1: patient.faskes1,
  };
};
const patientListAdapter = paginatedAdapter(patientDtoAdapter);

export interface PatientConsultationResultDto {
  consultationId: string;
  sessionDate: string;
  practitionerName: string;
  patientFacingAdvice: string;
  referral?: Record<string, unknown> | null;
  referrals?: Array<Record<string, unknown>>;
  prescriptionCode?: string | null;
  prescriptionStatus?:
    | "ACTIVE"
    | "CLAIMED"
    | "USED"
    | "EXPIRED"
    | "REVOKED"
    | null;
  prescriptionExpiresAt?: string | null;
}

// Core 4.2 supplies this generic message for records without patient advice.
const missingAdvice = "Konsultasi telah selesai. Terapkan saran yang telah didiskusikan selama sesi.";

const patientReferralSummarySchema = z
  .object({
    referralId: z.string().optional(),
    status: z.string().optional(),
    destinationFacilityName: z.string().nullish(),
    letterUrl: z.string().nullish(),
    letterDocumentUrl: z.string().nullish(),
  }).transform(({ letterDocumentUrl, ...summary }) => ({
    ...summary,
    letterUrl: letterDocumentUrl === undefined ? summary.letterUrl : letterDocumentUrl,
  }));

const patientConsultationResultSchema = z
  .object({
    consultationId: z.string().trim().min(1),
    sessionDate: z.string(),
    practitionerName: z.string().trim().transform(name => name === "Psikolog / Psikiater PsiKita" ? "" : name),
    patientFacingAdvice: z.string().trim().min(1).transform(value => value === missingAdvice ? "" : value),
    referral: patientReferralSummarySchema.nullish(),
    referrals: z.array(patientReferralSummarySchema).optional(),
    prescriptionCode: z.string().nullish(),
    prescriptionStatus: z
      .enum(["ACTIVE", "CLAIMED", "USED", "EXPIRED", "REVOKED"])
      .nullish(),
    prescriptionExpiresAt: z.string().nullish(),
  });

const patientConsultationResultAdapter = (
  value: unknown,
): PatientConsultationResultDto => patientConsultationResultSchema.parse(value);

const patientConsultationResultListAdapter = (
  value: unknown,
): PatientConsultationResultDto[] => {
  const items = Array.isArray(value)
    ? value
    : z.object({ data: z.array(z.unknown()) }).parse(value).data;
  const results: PatientConsultationResultDto[] = [];
  for (const item of items) {
    const parsed = patientConsultationResultSchema.safeParse(item);
    if (parsed.success) results.push(parsed.data);
  }
  if (items.length && !results.length) throw new Error("Hasil konsultasi belum dapat dibaca.");
  return results;
};

export const patientService = {
  /**
   * Profil Pasien saat ini (me)
   */
  async getMyProfile(signal?: AbortSignal): Promise<PatientResponseDto | null> {
    try {
      return await apiRequest<PatientResponseDto>("/patient/me", {
        adapter: patientDtoAdapter,
        signal,
      });
    } catch (error) {
      // A newly activated account has no clinical profile until onboarding.
      if (error instanceof ApiError && error.statusCode === 404 && error.error === "PATIENT_NOT_FOUND") {
        return null;
      }
      throw error;
    }
  },

  /**
   * Buat Profil Pasien Baru
   */
  async createProfile(dto: CreatePatientDto): Promise<PatientResponseDto> {
    const payload = patientRegistration.parse(dto);
    return apiRequest<PatientResponseDto>("/patient", {
      method: "POST",
      body: JSON.stringify(payload),
      adapter: value => {
        const patient = patientDtoAdapter(value);
        if ((payload.medicalRecordNumber && patient.medicalRecordNumber !== payload.medicalRecordNumber) ||
            !samePhone(patient.phoneNumber, payload.phoneNumber)) {
          throw new Error("Data pendaftaran belum terkonfirmasi.");
        }
        return patient;
      },
    });
  },

  /**
   * Update Profil Pasien
   */
  async updateProfile(
    patientId: string,
    dto: UpdatePatientDto,
  ): Promise<PatientResponseDto> {
    const id = requireServerId(patientId, "patientId");
    const payload = patientContactUpdate.parse(dto);
    return apiRequest<PatientResponseDto>(`/patient/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(payload),
      adapter: value => {
        const patient = patientDtoAdapter(value);
        if (patient.id !== id ||
            (payload.phoneNumber && !samePhone(patient.phoneNumber, payload.phoneNumber)) ||
            (payload.address && patient.address !== payload.address)) {
          throw new Error("Perubahan profil belum terkonfirmasi.");
        }
        return patient;
      },
    });
  },

  /**
   * Profil Pasien berdasarkan ID (accessible for practitioner / admin per BE CASL)
   */
  async getById(
    patientId: string,
    signal?: AbortSignal,
  ): Promise<PatientResponseDto> {
    const id = requireServerId(patientId, "patientId");
    return apiRequest<PatientResponseDto>(
      `/patient/${encodeURIComponent(id)}`,
      {
        adapter: patientDtoAdapter,
        signal,
      },
    );
  },

  /**
   * Ambil daftar pasien terdaftar (admin)
   */
  async getPatients(
    params?: { page?: number; limit?: number; fullName?: string },
    signal?: AbortSignal,
  ): Promise<PaginatedResult<PatientResponseDto>> {
    const path = withQueryParams("/patient", {
      page: params?.page,
      limit: params?.limit,
      fullName: params?.fullName,
    });
    return apiRequest<PaginatedResult<PatientResponseDto>>(path, {
      adapter: patientListAdapter,
      signal,
    });
  },

  /**
   * Hasil akhir konsultasi pasien (Results Tab / Patient Prescription Code)
   */
  async getMyResults(
    signal?: AbortSignal,
  ): Promise<PatientConsultationResultDto[]> {
    return apiRequest<PatientConsultationResultDto[]>("/patient/me/results", {
      signal,
      adapter: patientConsultationResultListAdapter,
    });
  },

  /**
   * Detail hasil akhir konsultasi spesifik
   */
  async getResultDetail(
    consultationId: string,
    signal?: AbortSignal,
  ): Promise<PatientConsultationResultDto> {
    const id = requireServerId(consultationId, "consultationId");
    return apiRequest<PatientConsultationResultDto>(
      `/patient/me/results/${encodeURIComponent(id)}`,
      {
        signal,
        adapter: value => {
          const result = patientConsultationResultAdapter(value);
          if (result.consultationId !== id) throw new Error("Hasil tidak sesuai dengan sesi.");
          return result;
        },
      },
    );
  },

  /** Get optional clinical context profile for authenticated patient. */
  async getMyContextProfile(signal?: AbortSignal): Promise<Record<string, unknown>> {
    return apiRequest<Record<string, unknown>>("/patient/me/context-profile", {
      signal,
      adapter: (v) => (typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {}),
    });
  },

  /** Update optional clinical context profile for authenticated patient. */
  async updateMyContextProfile(
    dto: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    return apiRequest<Record<string, unknown>>("/patient/me/context-profile", {
      method: "PUT",
      body: JSON.stringify(dto),
      adapter: (v) => (typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {}),
    });
  },
};
