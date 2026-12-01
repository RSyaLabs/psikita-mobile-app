import { z } from "zod";
import { apiRequest } from "./client";
import {
  paginatedAdapter,
  withQueryParams,
  type PaginatedResult,
} from "./response";
import { requireServerId } from "./response";
import {
  PatientResponseDto,
  CreatePatientDto,
  UpdatePatientDto,
} from "@/types/api";

const patientApiSchema = z.object({
  patientId: z.string(),
  status: z.enum(["PENDING_MANUAL_REVIEW", "ACTIVE", "REJECTED", "SUSPENDED"]),
  fullName: z.string(),
  birthDate: z.string(),
  gender: z.enum(["MALE", "FEMALE"]),
  phoneNumber: z.string(),
  address: z.string(),
  medicalRecordNumber: z.string(),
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

const patientReferralSummarySchema = z
  .object({
    referralId: z.string().optional(),
    status: z.string().optional(),
    destinationFacilityName: z.string().nullish(),
    letterUrl: z.string().nullish(),
  })
  .passthrough();

const patientConsultationResultSchema = z
  .object({
    consultationId: z.string(),
    sessionDate: z.string(),
    practitionerName: z.string(),
    patientFacingAdvice: z.string().default(""),
    referral: patientReferralSummarySchema.nullish(),
    referrals: z.array(patientReferralSummarySchema).optional(),
    prescriptionCode: z.string().nullish(),
    prescriptionStatus: z
      .enum(["ACTIVE", "CLAIMED", "USED", "EXPIRED", "REVOKED"])
      .nullish(),
    prescriptionExpiresAt: z.string().nullish(),
  })
  .passthrough();

const patientConsultationResultAdapter = (
  value: unknown,
): PatientConsultationResultDto => patientConsultationResultSchema.parse(value);

const patientConsultationResultListAdapter = (
  value: unknown,
): PatientConsultationResultDto[] => {
  const items = Array.isArray(value)
    ? value
    : value && Array.isArray((value as { data?: unknown }).data)
      ? (value as { data: unknown[] }).data
      : [];
  return items.map(patientConsultationResultAdapter);
};

export const patientService = {
  /**
   * Profil Pasien saat ini (me)
   */
  async getMyProfile(signal?: AbortSignal): Promise<PatientResponseDto> {
    return apiRequest<PatientResponseDto>("/patient/me", {
      adapter: patientDtoAdapter,
      signal,
    });
  },

  /**
   * Buat Profil Pasien Baru
   */
  async createProfile(dto: CreatePatientDto): Promise<PatientResponseDto> {
    const payload = { ...dto };
    if ((!payload.firstName || !payload.lastName) && payload.fullName) {
      const parts = payload.fullName.trim().split(/\s+/);
      payload.firstName = payload.firstName || parts[0] || "Pasien";
      payload.lastName = payload.lastName || parts.slice(1).join(" ") || parts[0] || "Baru";
    }

    return apiRequest<PatientResponseDto>("/patient", {
      method: "POST",
      body: JSON.stringify(payload),
      adapter: patientDtoAdapter,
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
    const payload: UpdatePatientDto = { ...dto };
    if (dto.fullName && (!payload.firstName || !payload.lastName)) {
      const parts = dto.fullName.trim().split(/\s+/);
      payload.firstName = parts[0] || "Pasien";
      payload.lastName = parts.slice(1).join(" ") || parts[0] || "SeraPhany";
    }
    return apiRequest<PatientResponseDto>(`/patient/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(payload),
      adapter: patientDtoAdapter,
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
        adapter: patientConsultationResultAdapter,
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
