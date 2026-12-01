import { z } from "zod";
import { SERVER_ROLES } from "@/constants/enums";
import { apiRequest } from "./client";
import { zodAdapter, noContentAdapter } from "./response";
import {
  PasswordLoginDto,
  PasswordRegisterDto,
  GoogleLoginDto,
  RequestOtpDto,
  VerifyOtpDto,
  TokenResponseDto,
  RegisterResponseDto,
} from "@/types/api";

const tokenUserSchema = z
  .object({
    id: z.string().trim().min(1),
    username: z.string().optional(),
    email: z.string().trim().min(1),
    role: z.enum(SERVER_ROLES),
    isActive: z.boolean().refine((isActive) => isActive, {
      message: "User must be active",
    }),
  })
  .transform((user) => ({ ...user, username: user.username ?? user.email }));

/**
 * staging-openapi.json TokenResponseDto documents exactly two properties,
 * accessToken and refreshToken, both required. It documents no `user`.
 *
 * `user` was previously required here, which meant this schema could never
 * accept a conforming response: every successful login died in parseApiData
 * as a 502 INVALID_RESPONSE. That is why the integration suite reported a
 * credential problem when the real problem was the contract mismatch.
 *
 * The `user` field stays optional because a deployed server may add it, and
 * nothing may depend on it. Its absence costs nothing: the access token is a
 * JWT whose payload carries `role`, captured from staging and documented in
 * utils/jwt.ts.
 *
 * Two corrections, because the wrong version of both has been asserted here
 * before and both were believed downstream:
 *
 * 1. This comment used to point at docs/CONTRACT_GAP_ROLE.md, which does not
 *    exist in this repository.
 * 2. It used to say the contract exposes no endpoint returning the caller's
 *    role. It does, in three places: RegisteredUserDto on registration,
 *    UserListItemDto on the user list, and GET /patient/me and
 *    GET /practitioner/me, the last two of which this client already calls.
 *
 * What the contract genuinely lacks is narrower. There is no role-agnostic "who
 * am I", so the client has to guess which /me to call, and there is no admin
 * equivalent at all, which means an admin's role cannot be discovered from the
 * client by any route. Token claims are what make admin routing work today.
 */
const tokenResponseSchema = z.object({
  accessToken: z.string().refine((token) => token.trim().length > 0),
  refreshToken: z.string().min(1),
  user: tokenUserSchema.optional(),
});

const registeredUserSchema = z.object({
  id: z.string(),
  username: z.string().optional(),
  email: z.string(),
  role: z.string(),
  isActive: z.boolean(),
  createdAt: z.string().optional(),
});

const registerResponseSchema = z
  .union([
    z.object({
      id: z.string(),
      username: z.string(),
      email: z.string(),
      role: z.string(),
      isActive: z.boolean(),
      createdAt: z.string().optional(),
    }),
    z.object({ message: z.string(), user: registeredUserSchema }),
  ])
  .transform((value) => {
    if ("id" in value) return value;
    return {
      id: value.user.id,
      username: value.user.username ?? value.user.email,
      email: value.user.email,
      role: value.user.role,
      isActive: value.user.isActive,
      createdAt: value.user.createdAt,
    };
  });

const otpResponseSchema = z.object({ message: z.string() });
const tokenResponseAdapter = zodAdapter(tokenResponseSchema);
const registerResponseAdapter = zodAdapter(registerResponseSchema);
const otpResponseAdapter = zodAdapter(otpResponseSchema);

const deleteAccountResponseSchema = z.object({
  message: z.string(),
  scheduledDeletionAt: z.string().optional(),
});
const userSessionsResponseSchema = z.object({
  userId: z.string(),
  sessions: z.array(z.string()),
  count: z.number(),
});
const deleteAccountResponseAdapter = zodAdapter(deleteAccountResponseSchema);
const userSessionsResponseAdapter = zodAdapter(userSessionsResponseSchema);

export const authService = {
  /**
   * Login dengan Username/Email dan Password
   */
  async loginWithPassword(dto: PasswordLoginDto): Promise<TokenResponseDto> {
    const payload = {
      username: (dto as any).username || (dto as any).usernameOrEmail,
      password: dto.password,
    };
    const res = await apiRequest<TokenResponseDto>("/auth/password/login", {
      method: "POST",
      body: JSON.stringify(payload),
      skipAuth: true,
      timeoutMs: 45000,
      retryOnTimeout: true,
      adapter: tokenResponseAdapter,
    });
    return res;
  },

  /**
   * Registrasi Pasien Baru dengan Password
   */
  async registerWithPassword(
    dto: PasswordRegisterDto,
  ): Promise<RegisterResponseDto> {
    return apiRequest<RegisterResponseDto>("/auth/password/register", {
      method: "POST",
      body: JSON.stringify(dto),
      skipAuth: true,
      timeoutMs: 45000,
      adapter: registerResponseAdapter,
    });
  },

  /**
   * Request OTP Kode ke Email
   */
  async requestOtp(dto: RequestOtpDto): Promise<{ message: string }> {
    return apiRequest<{ message: string }>("/auth/otp/request", {
      method: "POST",
      body: JSON.stringify(dto),
      skipAuth: true,
      timeoutMs: 45000,
      adapter: otpResponseAdapter,
    });
  },

  /**
   * Verifikasi OTP Kode
   *
   * The contract names the field `otp` and types the 200 response as
   * TokenResponseDto. The old code sent `code` and required `{ message }`,
   * so a correct code produced 422 on the way in and, had it passed, would
   * have produced 502 INVALID_RESPONSE on the way out.
   */
  async verifyOtp(dto: VerifyOtpDto): Promise<TokenResponseDto> {
    const payload = {
      email: dto.email,
      otp: dto.otp,
    };
    return apiRequest<TokenResponseDto>("/auth/otp/verify", {
      method: "POST",
      body: JSON.stringify(payload),
      skipAuth: true,
      timeoutMs: 45000,
      adapter: tokenResponseAdapter,
    });
  },

  /**
   * Login dengan Google ID Token
   */
  async loginWithGoogle(dto: GoogleLoginDto): Promise<TokenResponseDto> {
    const res = await apiRequest<TokenResponseDto>("/auth/google/login", {
      method: "POST",
      body: JSON.stringify(dto),
      skipAuth: true,
      timeoutMs: 45000,
      retryOnTimeout: true,
      adapter: tokenResponseAdapter,
    });
    return res;
  },

  /**
   * Logout session
   */
  async logout(): Promise<void> {
    await apiRequest<{ message: string }>("/auth/logout", {
      method: "POST",
      adapter: otpResponseAdapter,
    });
  },

  /**
   * Hapus akun pengguna aktif (jadwal 30 hari sesuai regulasi privasi)
   */
  async deleteAccount(): Promise<{
    message: string;
    scheduledDeletionAt?: string;
  }> {
    return apiRequest<{ message: string; scheduledDeletionAt?: string }>(
      "/user/me",
      {
        method: "DELETE",
        adapter: (v) => v as { message: string; scheduledDeletionAt?: string },
      },
    );
  },

  /**
   * Dapatkan metode login / identitas yang terhubung
   */
  async getIdentities(): Promise<{
    identities: Array<{
      provider: string;
      identifier?: string;
      linkedAt?: string;
    }>;
  }> {
    return apiRequest<{
      identities: Array<{
        provider: string;
        identifier?: string;
        linkedAt?: string;
      }>;
    }>("/user/identities", {
      adapter: (v) => {
        const rawList = Array.isArray(v)
          ? v
          : v && typeof v === "object" && Array.isArray((v as any).identities)
            ? (v as any).identities
            : [];
        return {
          identities: rawList
            .filter((item: unknown): item is Record<string, unknown> => typeof item === "object" && item !== null)
            .map((item: Record<string, unknown>) => ({
              provider: String(item.provider ?? ""),
              identifier:
                typeof item.identifier === "string"
                  ? item.identifier
                  : typeof item.email === "string"
                    ? item.email
                    : undefined,
              linkedAt:
                typeof item.linkedAt === "string"
                  ? item.linkedAt
                  : typeof item.createdAt === "string"
                    ? item.createdAt
                    : undefined,
            })),
        };
      },
    });
  },

  /**
   * Minta email reset password
   */
  async forgotPassword(email: string): Promise<void> {
    await apiRequest<void>("/auth/password/forgot", {
      method: "POST",
      body: JSON.stringify({ email }),
      skipAuth: true,
      timeoutMs: 45000,
      adapter: noContentAdapter,
    });
  },

  /**
   * Reset password dengan token
   */
  async resetPassword(token: string, newPassword: string): Promise<void> {
    await apiRequest<void>("/auth/password/reset", {
      method: "POST",
      body: JSON.stringify({ token, password: newPassword }),
      skipAuth: true,
      timeoutMs: 45000,
      adapter: noContentAdapter,
    });
  },

  /**
   * Jadwalkan penghapusan akun (30 hari sesuai kebijakan backend)
   */
  async deleteMyAccount(): Promise<{ message: string; scheduledDeletionAt?: string }> {
    return apiRequest<{ message: string; scheduledDeletionAt?: string }>("/user/me", {
      method: "DELETE",
      adapter: deleteAccountResponseAdapter,
    });
  },

  /**
   * Ambil daftar sesi aktif milik pengguna saat ini
   */
  async getMySessions(): Promise<{ userId: string; sessions: string[]; count: number }> {
    return apiRequest<{ userId: string; sessions: string[]; count: number }>("/auth/sessions", {
      method: "GET",
      adapter: userSessionsResponseAdapter,
    });
  },

  /**
   * Akhiri seluruh sesi aktif milik pengguna tertentu.
   * @internal Admin-only endpoint (`DELETE /user/:userId/sessions` di BE); pasien memakai `logout()` (`POST /auth/logout`).
   */
  async revokeAllUserSessions(userId: string): Promise<void> {
    await apiRequest<void>(`/user/${encodeURIComponent(userId)}/sessions`, {
      method: "DELETE",
      adapter: noContentAdapter,
    });
  },

  /**
   * Refresh token
   */
  async refreshToken(refreshToken: string): Promise<TokenResponseDto> {
    return apiRequest<TokenResponseDto>("/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refreshToken }),
      timeoutMs: 45000,
      adapter: tokenResponseAdapter,
    });
  },

  /**
   * Ubah password pengguna login
   */
  async updatePassword(dto: {
    oldPassword?: string;
    newPassword: string;
  }): Promise<void> {
    await apiRequest<void>("/user/password", {
      method: "PUT",
      body: JSON.stringify({
        password: dto.newPassword || (dto as any).password,
      }),
      adapter: noContentAdapter,
    });
  },

  /**
   * Ubah username atau email
   */
  async updateProfile(dto: {
    username?: string;
    email?: string;
  }): Promise<void> {
    await apiRequest<void>("/user/profile", {
      method: "PATCH",
      body: JSON.stringify(dto),
      adapter: noContentAdapter,
    });
  },

  /** Confirm user email activation token. */
  async confirmActivation(token: string): Promise<void> {
    await apiRequest<void>("/auth/confirm-activation", {
      method: "POST",
      skipAuth: true,
      timeoutMs: 45000,
      body: JSON.stringify({ token }),
      adapter: noContentAdapter,
    });
  },

  /** Resend activation email to a newly registered account. */
  async resendActivation(email: string): Promise<void> {
    await apiRequest<void>("/auth/resend-activation", {
      method: "POST",
      skipAuth: true,
      timeoutMs: 45000,
      body: JSON.stringify({ email }),
      adapter: noContentAdapter,
    });
  },
};
