import { apiRequest } from "./client";
import { noContentAdapter, isRecord } from "./response";
import type { PasswordLoginDto, PasswordRegisterDto, GoogleLoginDto, RequestOtpDto, VerifyOtpDto, TokenResponseDto, RegisterResponseDto } from "@/types/api";
import {
  tokenResponseAdapter,
  registerResponseAdapter,
  otpResponseAdapter,
  deleteAccountResponseAdapter,
  userSessionsResponseAdapter,
} from "./adapters/auth";

export const authService = {
  /**
   * Login dengan Username/Email dan Password
   */
  async loginWithPassword(dto: PasswordLoginDto): Promise<TokenResponseDto> {
    const payload = {
      username: dto.username || dto.usernameOrEmail,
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
          : isRecord(v) && Array.isArray(v.identities)
            ? v.identities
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
  }, resetAccessToken?: string): Promise<void> {
    await apiRequest<void>("/user/password", {
      method: "PUT",
      ...(resetAccessToken ? {
        skipAuth: true,
        headers: { Authorization: `Bearer ${resetAccessToken}` },
      } : {}),
      body: JSON.stringify({
        password: dto.newPassword,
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
