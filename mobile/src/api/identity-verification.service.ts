import { z } from "zod";
import { apiRequest, ApiError } from "./client";
import { zodAdapter } from "./response";

const identityVerificationSessionSchema = z.object({
  sessionId: z.string().min(1),
  sessionToken: z.string().optional().default(""),
  url: z.string().min(1),
  status: z.string(),
});

export type IdentityVerificationSessionDto = z.infer<
  typeof identityVerificationSessionSchema
>;

const verifiedIdentitySchema = z.object({
  nik: z.string().nullable().optional(),
  fullName: z.string().nullable().optional(),
  firstName: z.string().nullable().optional(),
  lastName: z.string().nullable().optional(),
  birthDate: z.string().nullable().optional(),
});

const identityVerificationStatusSchema = z
  .object({
    status: z.string().optional().default("NOT_STARTED"),
    sessionId: z.string().nullable().optional(),
    reasonCode: z.string().nullable().optional(),
    identity: verifiedIdentitySchema.optional(),
    verifiedAt: z.string().nullable().optional(),
    vendor: z.string().optional(),
  })
  .passthrough();

export type IdentityVerificationStatusDto = z.infer<
  typeof identityVerificationStatusSchema
>;

const sessionAdapter = zodAdapter(identityVerificationSessionSchema);
const statusAdapter = (val: unknown): IdentityVerificationStatusDto => {
  if (typeof val === "object" && val !== null) {
    return val as IdentityVerificationStatusDto;
  }
  return { status: "NOT_STARTED" };
};

export const identityVerificationService = {
  /**
   * Start Didit KYC verification for the signed-in account (Patient / User)
   * POST /identity/verification/didit/session
   */
  startAccountVerification: async (
    signal?: AbortSignal,
  ): Promise<IdentityVerificationSessionDto> => {
    return apiRequest<IdentityVerificationSessionDto>(
      "/identity/verification/didit/session",
      {
        method: "POST",
        timeoutMs: 45000,
        retryOnTimeout: true,
        signal,
        adapter: sessionAdapter,
      },
    );
  },

  /**
   * Get the signed-in account identity verification status
   * GET /identity/verification/me
   */
  getMyVerificationStatus: async (
    signal?: AbortSignal,
  ): Promise<IdentityVerificationStatusDto> => {
    try {
      return await apiRequest<IdentityVerificationStatusDto>(
        "/identity/verification/me",
        {
          timeoutMs: 45000,
          signal,
          adapter: statusAdapter,
        },
      );
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 404) {
        return { status: "NOT_STARTED" };
      }
      throw err;
    }
  },

  /**
   * Start an asynchronous Didit KYC identity verification session for practitioner
   * POST /practitioner/{practitionerId}/verify-identity
   */
  startPractitionerVerification: async (
    practitionerId: string,
    signal?: AbortSignal,
  ): Promise<IdentityVerificationSessionDto> => {
    return apiRequest<IdentityVerificationSessionDto>(
      `/practitioner/${encodeURIComponent(practitionerId)}/verify-identity`,
      {
        method: "POST",
        timeoutMs: 45000,
        retryOnTimeout: true,
        signal,
        adapter: sessionAdapter,
      },
    );
  },
};
