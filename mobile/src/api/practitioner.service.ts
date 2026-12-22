import { credentialAdapter, competencyAdapter } from "./adapters/credentials";
import { apiRequest, ApiError } from "./client";
import type { PractitionerType } from "@/constants/enums";
import { noContentAdapter, requireServerId, withQueryParams, type PaginatedResult } from "./response";
import type { PractitionerResponseDto, CreatePractitionerDto, UpdateAvailabilityDto, RejectPractitionerDto } from "@/types/api";
import {
  practitionerAdapter,
  practitionerListAdapter,
  schedulesOverviewAdapter,
  replaceSchedulesAdapter,
} from "./adapters/practitioner";

const practitionerRoleProbeCache: {
  token: string | null;
  isPractitioner: boolean;
  expiresAt: number;
} = {
  token: null,
  isPractitioner: false,
  expiresAt: 0,
};

export const practitionerService = {
  /**
   * Checks whether an explicit Bearer access token owns a practitioner profile
   * (`GET /practitioner/me` returns 200 with a valid `id`). Used when a newly
   * registered / pending practitioner still carries `role: "USER"` in JWT claims.
   */
  async hasPractitionerProfileForToken(accessToken: string): Promise<boolean | null> {
    const normalized = accessToken.trim();
    if (!normalized) return null;
    if (
      practitionerRoleProbeCache.token === normalized &&
      Date.now() < practitionerRoleProbeCache.expiresAt
    ) {
      return practitionerRoleProbeCache.isPractitioner;
    }

    try {
      const profile = await apiRequest<{ id?: string }>("/practitioner/me", {
        method: "GET",
        skipAuth: true,
        timeoutMs: 15000,
        headers: { Authorization: `Bearer ${normalized}` },
        adapter: (v) =>
          typeof v === "object" && v !== null && !Array.isArray(v)
            ? (v as { id?: string })
            : {},
      });
      const found = typeof profile.id === "string" && profile.id.trim().length > 0;
      if (!found) return null;
      practitionerRoleProbeCache.token = normalized;
      practitionerRoleProbeCache.isPractitioner = found;
      practitionerRoleProbeCache.expiresAt = Date.now() + 30000;
      return found;
    } catch (err) {
      return err instanceof ApiError && err.statusCode === 404 &&
        (err.error === "PRACTITIONER_NOT_FOUND" || err.message === "PRACTITIONER_NOT_FOUND")
        ? false : null;
    }
  },

  /**
   * Profil Praktisi saat ini (me)
   */
  async getMyProfile(signal?: AbortSignal): Promise<PractitionerResponseDto> {
    return apiRequest<PractitionerResponseDto>("/practitioner/me", {
      adapter: practitionerAdapter,
      signal,
    });
  },

  /**
   * Pendaftaran / Registrasi profil praktisi baru
   */
  async createProfile(
    dto: CreatePractitionerDto,
  ): Promise<PractitionerResponseDto> {
    if (!dto.firstName.trim() || !dto.lastName.trim() ||
        (dto.type === "PSYCHIATRIST" ? !dto.strNumber?.trim() || !dto.sipNumber?.trim() : !dto.sippNumber?.trim())) {
      throw new Error("Lengkapi identitas dan izin praktik.");
    }
    return apiRequest<PractitionerResponseDto>("/practitioner", {
      method: "POST",
      body: JSON.stringify(dto),
      adapter: practitionerAdapter,
    });
  },

  /**
   * Perbarui profil praktisi yang terdaftar
   */
  async updateProfile(
    practitionerId: string,
    dto: { fullNameWithTitle: string },
  ): Promise<PractitionerResponseDto> {
    const id = requireServerId(practitionerId, "practitionerId");
    return apiRequest<PractitionerResponseDto>(`/practitioner/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify({ fullNameWithTitle: dto.fullNameWithTitle.trim() }),
      adapter: value => {
        const saved = practitionerAdapter(value);
        if (saved.id !== id || saved.title?.trim() !== dto.fullNameWithTitle.trim()) {
          throw new Error("Perubahan nama belum terkonfirmasi.");
        }
        return saved;
      },
    });
  },

  async getMySchedules(signal?: AbortSignal): Promise<{
    schedules: Array<{
      id: string;
      dayOfWeek: number;
      startTime: string;
      endTime: string;
      timezone: string;
      isActive: boolean;
      type: string;
    }>;
    exceptions: Array<Record<string, unknown>>;
  }> {
    return apiRequest("/practitioner/me/schedules", {
      method: "GET",
      signal,
      adapter: schedulesOverviewAdapter,
    });
  },

  /**
   * Perbarui jadwal ketersediaan mingguan praktisi saat ini
   */
  async replaceMyWeeklySchedules(
    schedules: Array<{
      type: "WAR_ROOM_DUTY" | "BOOKABLE_SLOT";
      dayOfWeek: number;
      startTime: string;
      endTime: string;
      timezone: string;
      isActive?: boolean;
    }>,
  ): Promise<unknown> {
    return apiRequest("/practitioner/me/schedules", {
      method: "PUT",
      body: JSON.stringify({ schedules }),
      adapter: replaceSchedulesAdapter,
    });
  },

  /**
   * Ambil daftar praktisi (bisa difilter status, tipe, dsb.)
   */
  async getPractitioners(
    params?: {
      type?: PractitionerType;
      availabilityStatus?: "AVAILABLE" | "ON_LEAVE" | "SUSPENDED" | "INACTIVE";
      verificationStatus?: "PENDING" | "VERIFIED" | "REJECTED";
      page?: number;
      limit?: number;
    },
    signal?: AbortSignal,
  ): Promise<PaginatedResult<PractitionerResponseDto>> {
    const path = withQueryParams("/practitioner", {
      type: params?.type,
      availabilityStatus: params?.availabilityStatus,
      verificationStatus: params?.verificationStatus,
      page: params?.page,
      limit: params?.limit,
    });
    return apiRequest<PaginatedResult<PractitionerResponseDto>>(path, {
      adapter: practitionerListAdapter,
      signal,
    });
  },

  /**
   * Detail praktisi berdasarkan ID
   */
  async getById(
    practitionerId: string,
    signal?: AbortSignal,
  ): Promise<PractitionerResponseDto> {
    const id = requireServerId(practitionerId, "practitionerId");
    return apiRequest<PractitionerResponseDto>(
      `/practitioner/${encodeURIComponent(id)}`,
      {
        adapter: practitionerAdapter,
        signal,
      },
    );
  },

  /**
   * Ubah status ketersediaan (Online/Offline/Cuti)
   */
  async changeAvailability(
    practitionerId: string,
    status: "AVAILABLE" | "ON_LEAVE" | "SUSPENDED" | "INACTIVE",
  ): Promise<void> {
    const id = requireServerId(practitionerId, "practitionerId");
    const dto: UpdateAvailabilityDto = { status };
    return apiRequest<void>(`/practitioner/${encodeURIComponent(id)}/availability`, {
      method: "PATCH",
      body: JSON.stringify(dto),
      adapter: noContentAdapter,
    });
  },

  /**
   * Admin: Menyetujui praktisi
   */
  async approveProfile(practitionerId: string): Promise<void> {
    const id = requireServerId(practitionerId, "practitionerId");
    return apiRequest<void>(`/practitioner/${encodeURIComponent(id)}/approve`, {
      method: "PUT",
      adapter: noContentAdapter,
    });
  },

  /**
   * Admin: Menolak pengajuan praktisi dengan catatan
   */
  async rejectProfile(practitionerId: string, reason: string): Promise<void> {
    const id = requireServerId(practitionerId, "practitionerId");
    const dto: RejectPractitionerDto = { reason };
    return apiRequest<void>(`/practitioner/${encodeURIComponent(id)}/reject`, {
      method: "PUT",
      body: JSON.stringify(dto),
      adapter: noContentAdapter,
    });
  },

  /**
   * Dapatkan status izin praktik milik praktisi
   */
  async getMyCredentials(practitionerId: string, signal?: AbortSignal) {
    const id = requireServerId(practitionerId, "practitionerId");
    return apiRequest<ReturnType<typeof credentialAdapter>>(
      `/practitioner/${encodeURIComponent(id)}/verification/my-credentials`,
      { signal, adapter: credentialAdapter },
    );
  },

  async getCompetencyProfile(
    practitionerId: string,
    signal?: AbortSignal,
  ) {
    const id = requireServerId(practitionerId, "practitionerId");
    return apiRequest<ReturnType<ReturnType<typeof competencyAdapter>>>(
      `/practitioners/${encodeURIComponent(id)}/competency-profile`,
      {
        signal,
        adapter: competencyAdapter(id),
      },
    );
  },

  /**
   * Perbarui profil kompetensi klinis praktisi
   */
  async updateCompetencyProfile(
    practitionerId: string,
    dto: Record<string, unknown>,
  ): Promise<any> {
    const id = requireServerId(practitionerId, "practitionerId");
    return apiRequest(
      `/practitioners/${encodeURIComponent(id)}/competency-profile`,
      {
        method: "PUT",
        body: JSON.stringify(dto),
        adapter: (v) => v,
      },
    );
  },

  /** Add a schedule exception (OFF or EXTRA duty) for current practitioner. */
  async createScheduleException(dto: {
    date: string;
    kind: "OFF" | "EXTRA";
    timezone: string;
    noteCode: string;
    startTime?: string;
    endTime?: string;
  }): Promise<Record<string, unknown>> {
    return apiRequest<Record<string, unknown>>(
      "/practitioner/me/schedules/exceptions",
      {
        method: "POST",
        body: JSON.stringify(dto),
        adapter: (v): Record<string, unknown> =>
          typeof v === "object" && v !== null && !Array.isArray(v)
            ? (v as Record<string, unknown>)
            : {},
      },
    );
  },

  /** Delete a schedule exception for current practitioner. */
  async deleteScheduleException(exceptionId: string): Promise<void> {
    const id = requireServerId(exceptionId, "exceptionId");
    await apiRequest<void>(
      `/practitioner/me/schedules/exceptions/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        adapter: noContentAdapter,
      },
    );
  },
};
