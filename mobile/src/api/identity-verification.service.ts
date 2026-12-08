import { z } from "zod";
import { apiRequest } from "./client";
import { zodAdapter } from "./response";

const identityVerificationSessionSchema = z.object({
  sessionId: z.string().min(1),
  sessionToken: z.string(),
  url: z.string().min(1),
  status: z.string(),
});

export type IdentityVerificationSessionDto = z.infer<
  typeof identityVerificationSessionSchema
>;

const verifiedIdentitySchema = z.object({
  nik: z.string().nullable(),
  fullName: z.string().nullable(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  birthDate: z.string().nullable(),
});

const identityVerificationStatusSchema = z.object({
  status: z.enum(["NOT_STARTED", "PENDING", "VERIFIED"]),
  sessionId: z.string().nullable().optional(),
  reasonCode: z.string().nullable().optional(),
  identity: verifiedIdentitySchema.optional(),
});

export type IdentityVerificationStatusDto = z.infer<
  typeof identityVerificationStatusSchema
>;

const sessionAdapter = zodAdapter(identityVerificationSessionSchema);
const statusAdapter = zodAdapter(identityVerificationStatusSchema);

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
        retryOnTimeout: false,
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
    return apiRequest<IdentityVerificationStatusDto>(
      "/identity/verification/me",
      {
        timeoutMs: 45000,
        signal,
        adapter: statusAdapter,
      },
    );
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
        retryOnTimeout: false,
        signal,
        adapter: sessionAdapter,
      },
    );
  },
};
