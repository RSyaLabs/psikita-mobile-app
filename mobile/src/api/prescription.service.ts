import { apiRequest } from "./client";
import { collectionAdapter, requireServerId, withQueryParams, type PaginatedResult, isRecord } from "./response";
import type { PrescriptionResponseDto, ReferralResponseDto } from "@/types/api";
import {
  prescriptionListAdapter,
  referralAdapter,
} from "./adapters/prescription";

export interface FacilityResponseDto {
  id: string;
  name: string;
  address: string;
  distanceKm: number;
  hasPsychiatry: boolean;
  latitude: number;
  longitude: number;
  city?: string;
  type?: string;
  phone?: string;
  bpjsCovered?: boolean;
}

export interface ReferralLetterResponseDto {
  referralId: string;
  letterNumber?: string;
  pdfUrl?: string;
  downloadUrl?: string;
  issuedAt?: string;
  validUntil?: string;
}

export interface MedicationSuggestionsDto {
  diagnosisCode: string;
  patientId?: string;
  cdssAlerts?: any[];
  suggestions: Array<{
    id?: string;
    name: string;
    genericName?: string;
    dosageForm?: string;
    strength?: string;
    rationale?: string;
  }>;
}

export const prescriptionService = {
  /**
   * Ambil Resep Digital Berdasarkan Konsultasi
   */
  async getPrescriptions(
    params?: {
      page?: number;
      limit?: number;
      patientId?: string;
      practitionerId?: string;
      consultationId?: string;
    },
    signal?: AbortSignal,
  ): Promise<PaginatedResult<PrescriptionResponseDto>> {
    const path = withQueryParams("/prescriptions", {
      page: params?.page,
      limit: params?.limit,
      patientId: params?.patientId,
      practitionerId: params?.practitionerId,
      consultationId: params?.consultationId,
    });
    return apiRequest<PaginatedResult<PrescriptionResponseDto>>(path, {
      adapter: prescriptionListAdapter,
      signal,
    });
  },

  /**
   * Ambil Rujukan Rumah Sakit Satu Sehat
   */
  async getReferralByConsultation(
    consultationId: string,
    signal?: AbortSignal,
    referralId?: string,
  ): Promise<ReferralResponseDto | null> {
    const id = requireServerId(consultationId, "consultationId");
    const targetReferralId = referralId?.trim();
    const referrals = await apiRequest<ReferralResponseDto[]>(
      `/consultation/${encodeURIComponent(id)}/referral`,
      { adapter: collectionAdapter(referralAdapter), signal },
    );
    const matching = referrals.filter(row =>
      row.consultationId === id && Boolean(row.id.trim()) &&
      (referralId === undefined || row.id === targetReferralId) &&
      ["SENT", "ACCEPTED", "COMPLETED"].includes(row.currentStatus ?? ""),
    );
    return matching.length === 1 ? matching[0] : null;
  },

  /**
   * Cari faskes dan RS rujukan jiwa terdekat dari domisili pasien
   */
  async getNearestFacilities(
    params?: { latitude?: number; longitude?: number; limit?: number },
    signal?: AbortSignal,
  ): Promise<FacilityResponseDto[]> {
    const path = params
      ? withQueryParams("/referral/nearest-facilities", params)
      : "/referral/nearest-facilities";
    const res = await apiRequest<unknown>(path, { signal, adapter: (v) => v });
    if (Array.isArray(res)) return res as FacilityResponseDto[];
    if (isRecord(res) && Array.isArray(res.data)) {
      return res.data as FacilityResponseDto[];
    }
    return [];
  },

  /**
   * Unduh informasi surat rujukan digital
   */
  async getReferralLetter(
    referralId: string,
    signal?: AbortSignal,
  ): Promise<ReferralLetterResponseDto> {
    const id = requireServerId(referralId, "referralId");
    return apiRequest<ReferralLetterResponseDto>(
      `/consultation/referral/${encodeURIComponent(id)}/letter`,
      {
        signal,
        adapter: (v) => {
          const rec = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
          const letterUrl = typeof rec.letterUrl === "string" ? rec.letterUrl : undefined;
          return {
            ...(rec as unknown as ReferralLetterResponseDto),
            referralId: typeof rec.referralId === "string" ? rec.referralId : id,
            pdfUrl: typeof rec.pdfUrl === "string" ? rec.pdfUrl : letterUrl,
            downloadUrl: typeof rec.downloadUrl === "string" ? rec.downloadUrl : letterUrl,
          };
        },
      },
    );
  },

  /**
   * Buat / generate surat rujukan digital
   */
  async generateReferralLetter(
    referralId: string,
  ): Promise<ReferralLetterResponseDto> {
    const id = requireServerId(referralId, "referralId");
    return apiRequest<ReferralLetterResponseDto>(
      `/consultation/referral/${encodeURIComponent(id)}/letter`,
      {
        method: "POST",
        adapter: (v) => {
          const rec = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
          const letterUrl = typeof rec.letterUrl === "string" ? rec.letterUrl : undefined;
          return {
            ...(rec as unknown as ReferralLetterResponseDto),
            referralId: typeof rec.referralId === "string" ? rec.referralId : id,
            pdfUrl: typeof rec.pdfUrl === "string" ? rec.pdfUrl : letterUrl,
            downloadUrl: typeof rec.downloadUrl === "string" ? rec.downloadUrl : letterUrl,
          };
        },
      },
    );
  },

  /**
   * Rekomendasi obat berdasarkan diagnosis & CDSS
   */
  async getMedicationSuggestions(
    params: { diagnosisCode: string; patientId?: string },
    signal?: AbortSignal,
  ): Promise<MedicationSuggestionsDto> {
    const path = withQueryParams("/medications/suggestions", params);
    return apiRequest<MedicationSuggestionsDto>(path, {
      signal,
      adapter: (v) => {
        const rec = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
        const rawSuggestions = Array.isArray(rec.suggestions) ? rec.suggestions : [];
        const normalized = rawSuggestions.map((item: unknown) => {
          const s = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
          const med =
            s.medication && typeof s.medication === "object"
              ? (s.medication as Record<string, unknown>)
              : undefined;
          return {
            id: typeof s.id === "string" ? s.id : typeof med?.id === "string" ? med.id : undefined,
            name: String(s.name ?? med?.name ?? med?.genericName ?? "Obat"),
            genericName:
              typeof s.genericName === "string"
                ? s.genericName
                : typeof med?.genericName === "string"
                  ? med.genericName
                  : undefined,
            dosageForm:
              typeof s.dosageForm === "string"
                ? s.dosageForm
                : typeof med?.dosageForm === "string"
                  ? med.dosageForm
                  : undefined,
            strength:
              typeof s.strength === "string"
                ? s.strength
                : typeof med?.strength === "string"
                  ? med.strength
                  : undefined,
            rationale:
              typeof s.rationale === "string"
                ? s.rationale
                : typeof s.therapyLine === "string"
                  ? s.therapyLine
                  : undefined,
          };
        });
        return {
          ...(rec as unknown as MedicationSuggestionsDto),
          diagnosisCode:
            typeof rec.diagnosisCode === "string" ? rec.diagnosisCode : params.diagnosisCode,
          suggestions: normalized,
        };
      },
    });
  },
};
