import { z } from "zod";
import { PRACTITIONER_TYPES, type PractitionerType } from "@/constants/enums";
import { apiRequest } from "./client";
import {
  noContentAdapter,
  paginatedAdapter,
  requireServerId,
  withQueryParams,
  zodAdapter,
  type PaginatedResult,
} from "./response";
import {
  PractitionerResponseDto,
  CreatePractitionerDto,
  UpdateAvailabilityDto,
  RejectPractitionerDto,
} from "@/types/api";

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

const practitionerAdapter = (value: unknown): PractitionerResponseDto => {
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
    .optional()
    .default("VERIFIED"),
  averageRating: z.number().optional().default(0),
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
    userId: practitioner.userId || practitioner.id,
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

const practitionerListAdapter = paginatedAdapter(practitionerListItemAdapter);

const scheduleItemResponseSchema = z
  .object({
    id: z.string(),
    dayOfWeek: z.number(),
    startTime: z.string(),
    endTime: z.string(),
    timezone: z.string(),
    isActive: z.boolean().optional().default(true),
    type: z.string(),
  })
  .passthrough();

const scheduleSlotSchema = z
  .object({
    startTime: z.string(),
    endTime: z.string(),
    isAvailable: z.boolean().optional().default(true),
    reason: z.string().optional(),
  })
  .passthrough();

const schedulesOverviewAdapter = zodAdapter(
  z.union([
    z
      .object({
        schedules: z.array(scheduleItemResponseSchema),
        exceptions: z
          .array(z.record(z.string(), z.unknown()))
          .optional()
          .default([]),
      })
      .passthrough(),
    z
      .object({
        practitionerId: z.string().optional(),
        date: z.string().optional(),
        timezone: z.string().optional().default("Asia/Jakarta"),
        slots: z.array(scheduleSlotSchema),
      })
      .passthrough()
      .transform((data) => ({
        schedules: data.slots.map((slot, idx) => ({
          id: `${data.practitionerId ?? "prac"}-${idx}-${slot.startTime}`,
          dayOfWeek: (() => {
            if (!data.date) return 1;
            const parsed = new Date(`${data.date}T00:00:00Z`);
            if (Number.isNaN(parsed.getTime())) return 1;
            const day = parsed.getUTCDay();
            return day === 0 ? 7 : day;
          })(),
          startTime: slot.startTime,
          endTime: slot.endTime,
          timezone: data.timezone || "Asia/Jakarta",
          isActive: slot.isAvailable,
          type: "WAR_ROOM_DUTY",
        })),
        exceptions: [],
      })),
  ]),
);

const replaceSchedulesAdapter = zodAdapter(
  z.union([
    z.array(scheduleItemResponseSchema),
    z
      .object({
        schedules: z.array(scheduleItemResponseSchema),
      })
      .passthrough(),
  ]),
);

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
  async hasPractitionerProfileForToken(accessToken: string): Promise<boolean> {
    const normalized = accessToken.trim();
    if (!normalized) return false;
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
      practitionerRoleProbeCache.token = normalized;
      practitionerRoleProbeCache.isPractitioner = found;
      practitionerRoleProbeCache.expiresAt = Date.now() + 30000;
      return found;
    } catch {
      return false;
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
    const payload: Record<string, unknown> = { ...dto };
    if ((!payload.firstName || !payload.lastName) && (payload as any).fullName) {
      const parts = ((payload as any).fullName as string).trim().split(/\s+/);
      payload.firstName = payload.firstName || parts[0] || "Praktisi";
      payload.lastName = payload.lastName || parts.slice(1).join(" ") || parts[0] || "Baru";
    }
    if (!payload.fullNameWithTitle && (payload as any).fullName) {
      payload.fullNameWithTitle = (payload as any).fullName;
    }
    if (!payload.sipNumber && dto.type === "PSYCHIATRIST" && dto.sippNumber) {
      payload.sipNumber = dto.sippNumber;
    }

    return apiRequest<PractitionerResponseDto>("/practitioner", {
      method: "POST",
      body: JSON.stringify(payload),
      adapter: practitionerAdapter,
    });
  },

  /**
   * Perbarui profil praktisi yang terdaftar
   */
  async updateProfile(
    practitionerId: string,
    dto: Partial<CreatePractitionerDto>,
  ): Promise<PractitionerResponseDto> {
    const id = requireServerId(practitionerId, "practitionerId");
    return apiRequest<PractitionerResponseDto>(`/practitioner/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(dto),
      adapter: practitionerAdapter,
    });
  },

  /**
   * Ambil jadwal mingguan / ketersediaan praktisi saat ini.
   * Jika practitionerId diberikan, gunakan endpoint `/practitioner/:id/schedules`
   * karena route `/practitioner/me/schedules` GET di BE staging tertangkap route `:id/schedules`.
   */
  async getMySchedules(
    practitionerIdOrSignal?: string | AbortSignal,
    maybeSignal?: AbortSignal,
  ): Promise<{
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
    const practitionerId =
      typeof practitionerIdOrSignal === "string" && practitionerIdOrSignal.trim()
        ? practitionerIdOrSignal.trim()
        : undefined;
    const signal =
      typeof practitionerIdOrSignal === "string"
        ? maybeSignal
        : practitionerIdOrSignal;
    const path = practitionerId
      ? `/practitioner/${encodeURIComponent(practitionerId)}/schedules`
      : "/practitioner/me/schedules";

    return apiRequest(path, {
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
   * Dapatkan profil kompetensi klinis praktisi
   */
  async getCompetencyProfile(
    practitionerId: string,
    signal?: AbortSignal,
  ): Promise<any> {
    const id = requireServerId(practitionerId, "practitionerId");
    return apiRequest(
      `/practitioners/${encodeURIComponent(id)}/competency-profile`,
      {
        signal,
        adapter: (v) => v,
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
