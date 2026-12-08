import { z } from "zod";
import {
  API_BASE_URL,
  apiRequest,
  setAuthToken,
  setAuthTokens,
  getAuthToken,
  getRefreshToken,
  rotateAuthToken,
  onSessionExpired,
  checkBackendHealth,
  ApiError,
  noContentAdapter,
  zodAdapter,
} from "../src/api/client";
import { identityVerificationService } from "../src/api/identity-verification.service";
import { patientService } from "../src/api/patient.service";
import { triageService } from "../src/api/triage.service";
import { communityService } from "../src/api/community.service";
import { followUpService } from "../src/api/followup.service";
import { secureStorage } from "../src/utils/storage";

describe("01. SeraPhany API Contracts & Network Engine Suite", () => {
  const originalFetch = global.fetch;

  beforeEach(async () => {
    jest.clearAllMocks();
    jest.spyOn(secureStorage, "setItem").mockResolvedValue(undefined);
    jest.spyOn(secureStorage, "removeItem").mockResolvedValue(undefined);
    jest.spyOn(secureStorage, "getItem").mockResolvedValue(null);
    await setAuthTokens(null);
  });

  afterEach(async () => {
    global.fetch = originalFetch;
    onSessionExpired(null);
    await setAuthTokens(null);
  });

  describe("API Base URL & Staging Environment", () => {
    it("should point to the official SeraPhany live staging Core API gateway", () => {
      expect(API_BASE_URL).toBe("https://api.staging.seraphany.id/core");
    });
  });

  describe("Dual Token Storage (JWT Access Token + ULID Refresh Token)", () => {
    it("should store and retrieve single access token", async () => {
      const sampleToken = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.token1";
      await setAuthToken(sampleToken);
      expect(await getAuthToken()).toBe(sampleToken);
    });

    it("should store and retrieve dual tokens simultaneously", async () => {
      const sampleAccessToken = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.jwt_access";
      const sampleRefreshToken = "01JBMW0XYZ9876543210ABCDEF"; // ULID format

      await setAuthTokens({
        accessToken: sampleAccessToken,
        refreshToken: sampleRefreshToken,
      });

      expect(await getAuthToken()).toBe(sampleAccessToken);
      expect(await getRefreshToken()).toBe(sampleRefreshToken);
    });

    it("should purge both tokens on session logout (setAuthTokens(null))", async () => {
      await setAuthTokens({
        accessToken: "sample_token",
        refreshToken: "01JBMW0XYZ9876543210ABCDEF",
      });
      await setAuthTokens(null);

      expect(await getAuthToken()).toBeNull();
      expect(await getRefreshToken()).toBeNull();
    });
  });

  describe("Refresh Token Recovery", () => {
    it("should preserve the session after a temporary server failure and allow a later retry", async () => {
      const currentTokens = {
        accessToken: "expired_access_token",
        refreshToken: "01JBMW0XYZ9876543210ABCDEF",
      };
      const expiredHandler = jest.fn();
      await setAuthTokens(currentTokens);
      onSessionExpired(expiredHandler);
      global.fetch = jest
        .fn()
        .mockResolvedValueOnce({ ok: false, status: 500 })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: { get: () => "application/json" },
          json: async () => ({
            accessToken: "renewed_access_token",
            refreshToken: "01JBMW0XYZ9876543210ABCDEG",
          }),
        });

      await expect(rotateAuthToken()).rejects.toMatchObject({ statusCode: 500 });

      expect(await getAuthToken()).toBe(currentTokens.accessToken);
      expect(await getRefreshToken()).toBe(currentTokens.refreshToken);
      expect(expiredHandler).not.toHaveBeenCalled();
      await expect(rotateAuthToken()).resolves.toBe("renewed_access_token");
      expect(global.fetch).toHaveBeenCalledTimes(2);
    });

    it("should clear tokens only when the OpenAPI-documented refresh response is 401", async () => {
      const expiredHandler = jest.fn();
      await setAuthTokens({
        accessToken: "expired_access_token",
        refreshToken: "01JBMW0XYZ9876543210ABCDEF",
      });
      onSessionExpired(expiredHandler);
      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: false,
        status: 401,
      });

      await expect(rotateAuthToken()).resolves.toBeNull();

      expect(await getAuthToken()).toBeNull();
      expect(await getRefreshToken()).toBeNull();
      expect(expiredHandler).toHaveBeenCalledTimes(1);
    });
  });

  describe("HTTP Request Execution & Response Adapters", () => {
    it("should reject requests that omit a response adapter", async () => {
      await expect(apiRequest("/test-endpoint")).rejects.toThrow("INVALID_RESPONSE");
    });

    it("should automatically attach Authorization Bearer header when token exists", async () => {
      const mockPayload = { id: "item-123", name: "SeraPhany Service" };
      const schema = z.object({ id: z.string(), name: z.string() });

      await setAuthToken("bearer-jwt-token-xyz");

      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: {
          get: (header: string) =>
            header === "content-type" ? "application/json" : "50",
        },
        json: async () => mockPayload,
      });

      const response = await apiRequest("/service-item", {
        adapter: zodAdapter(schema),
      });

      expect(response).toEqual(mockPayload);
      expect(global.fetch).toHaveBeenCalledWith(
        "https://api.staging.seraphany.id/core/service-item",
        expect.objectContaining({
          headers: expect.objectContaining({
            "Content-Type": "application/json",
            Accept: "application/json",
            Authorization: "Bearer bearer-jwt-token-xyz",
          }),
        }),
      );
    });

    it("should handle 204 No Content using noContentAdapter", async () => {
      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        status: 204,
        headers: { get: () => null },
        text: async () => "",
      });

      const result = await apiRequest<void>("/no-content-test", {
        skipAuth: true,
        adapter: noContentAdapter,
      });

      expect(result).toBeUndefined();
    });

    it("should parse NestJS error responses and throw strongly-typed ApiError", async () => {
      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: false,
        status: 403,
        headers: {
          get: (name: string) => (name === "content-type" ? "application/json" : null),
        },
        json: async () => ({
          statusCode: 403,
          message: "Akses ditolak: Akun belum terverifikasi Didit KYC",
          error: "FORBIDDEN",
        }),
      });

      await expect(
        apiRequest("/triage", {
          skipAuth: true,
          adapter: (val) => val,
        }),
      ).rejects.toThrow("Akses ditolak: Akun belum terverifikasi Didit KYC");
    });
  });

  describe("Backend Live Health Probe", () => {
    it("should return true when health check endpoint responds with 200 OK and JSON { status: 'ok' }", async () => {
      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: {
          get: (header: string) =>
            header.toLowerCase() === "content-type"
              ? "application/json"
              : "15",
        },
        json: async () => ({ status: "ok" }),
      });

      expect(await checkBackendHealth()).toBe(true);
    });

    it("should return true when health check endpoint responds with 204 No Content", async () => {
      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        status: 204,
        headers: { get: () => "0" },
        text: async () => "",
      });

      expect(await checkBackendHealth()).toBe(true);
    });

    it("should return false when server returns an HTML gateway error page with HTTP 200", async () => {
      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: {
          get: (header: string) =>
            header.toLowerCase() === "content-type" ? "text/html" : "120",
        },
        text: async () => "<html><body>502 Bad Gateway Cloudflare</body></html>",
      });

      expect(await checkBackendHealth()).toBe(false);
    });

    it("should return false on malformed JSON payload", async () => {
      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: {
          get: (header: string) =>
            header.toLowerCase() === "content-type"
              ? "application/json"
              : "15",
        },
        json: async () => {
          throw new SyntaxError("Unexpected token in JSON");
        },
      });

      expect(await checkBackendHealth()).toBe(false);
    });

    it("should return false when payload contains invalid status value (e.g. status !== 'ok')", async () => {
      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: {
          get: (header: string) =>
            header.toLowerCase() === "content-type"
              ? "application/json"
              : "25",
        },
        json: async () => ({ status: "degraded", error: "DB down" }),
      });

      expect(await checkBackendHealth()).toBe(false);
    });

    it("should return false when payload is unexpected shape (e.g. array, number, empty object)", async () => {
      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: {
          get: (header: string) =>
            header.toLowerCase() === "content-type"
              ? "application/json"
              : "10",
        },
        json: async () => ({}),
      });

      expect(await checkBackendHealth()).toBe(false);
    });

    it("should return false when server responds with HTTP 503 Service Unavailable", async () => {
      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: false,
        status: 503,
        headers: {
          get: (header: string) =>
            header.toLowerCase() === "content-type"
              ? "application/json"
              : "30",
        },
        json: async () => ({ message: "Service Unavailable" }),
      });

      expect(await checkBackendHealth()).toBe(false);
    });

    it("should return false on request timeout", async () => {
      const abortError = new Error("The operation was aborted");
      abortError.name = "AbortError";
      global.fetch = jest.fn().mockRejectedValueOnce(abortError);

      expect(await checkBackendHealth()).toBe(false);
    });

    it("should return false when server connection fails (ECONNREFUSED)", async () => {
      global.fetch = jest.fn().mockRejectedValueOnce(new Error("ECONNREFUSED"));
      expect(await checkBackendHealth()).toBe(false);
    });
  });

  describe("Didit Identity Verification Service (KYC)", () => {
    it("should initiate Didit verification session via POST /identity/verification/didit/session", async () => {
      const mockSession = {
        sessionId: "session_01j7xyz_didit",
        sessionToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.didit_token",
        url: "https://verification.didit.me/v1/session/session_01j7xyz_didit",
        status: "Not Started",
      };

      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        status: 201,
        headers: {
          get: (header: string) =>
            header === "content-type" ? "application/json" : "150",
        },
        json: async () => mockSession,
      });

      const session = await identityVerificationService.startAccountVerification();
      expect(session.sessionId).toBe("session_01j7xyz_didit");
      expect(session.sessionToken).toBe("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.didit_token");
      expect(session.url).toBe("https://verification.didit.me/v1/session/session_01j7xyz_didit");
      expect(session.status).toBe("Not Started");

      expect(global.fetch).toHaveBeenCalledWith(
        "https://api.staging.seraphany.id/core/identity/verification/didit/session",
        expect.objectContaining({ method: "POST" }),
      );
    });

    it("should not retry session creation after a timeout because the OpenAPI operation has no idempotency key", async () => {
      jest.useFakeTimers();
      global.fetch = jest.fn(
        (_url: RequestInfo | URL, options?: RequestInit) =>
          new Promise((_resolve, reject) => {
            options?.signal?.addEventListener("abort", () => {
              const timeoutError = new Error("The operation was aborted");
              timeoutError.name = "AbortError";
              reject(timeoutError);
            });
          }),
      );

      try {
        const request = identityVerificationService.startAccountVerification();
        const rejection = expect(request).rejects.toMatchObject({ statusCode: 408 });
        await jest.advanceTimersByTimeAsync(90000);
        await rejection;
        expect(global.fetch).toHaveBeenCalledTimes(1);
      } finally {
        jest.useRealTimers();
      }
    });

    it("should retrieve verified identity data via GET /identity/verification/me", async () => {
      const mockKycStatus = {
        status: "VERIFIED",
        sessionId: "session_01j7xyz_didit",
        vendor: "DIDIT",
        identity: {
          nik: "3171012345678901",
          fullName: "Ahmad Dahlan",
          firstName: "Ahmad",
          lastName: "Dahlan",
          birthDate: "1995-08-17",
        },
      };

      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: {
          get: (header: string) =>
            header === "content-type" ? "application/json" : "200",
        },
        json: async () => mockKycStatus,
      });

      const res = await identityVerificationService.getMyVerificationStatus();
      expect(res.status).toBe("VERIFIED");
      expect(res.identity?.nik).toBe("3171012345678901");
      expect(res.identity?.fullName).toBe("Ahmad Dahlan");
      expect(res.identity?.birthDate).toBe("1995-08-17");
    });

    it("should preserve a 404 response because it is not documented as an identity status", async () => {
      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: false,
        status: 404,
        headers: {
          get: (name: string) =>
            name === "content-type" ? "application/json" : null,
        },
        json: async () => ({
          statusCode: 404,
          message: "Verification record not found",
          error: "NOT_FOUND",
        }),
      });

      await expect(
        identityVerificationService.getMyVerificationStatus(),
      ).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe("Patient Profile Creation (POST /patient)", () => {
    it("should submit validated patient profile with verified Didit identity", async () => {
      const mockPatient = {
        patientId: "pat_core_001",
        status: "ACTIVE",
        fullName: "Ahmad Dahlan",
        birthDate: "1995-08-17",
        gender: "MALE",
        phoneNumber: "081234567890",
        address: "Jl. Sudirman No. 10, Jakarta",
        medicalRecordNumber: "MRN-2026-0001",
        nik: "3171012345678901",
        bpjsNumber: "0001234567890",
        createdAt: "2026-11-05T00:00:00.000Z",
        updatedAt: "2026-11-05T00:00:00.000Z",
      };

      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        status: 201,
        headers: {
          get: (header: string) =>
            header === "content-type" ? "application/json" : "200",
        },
        json: async () => mockPatient,
      });

      const created = await patientService.createProfile({
        gender: "MALE",
        phoneNumber: "081234567890",
        address: "Jl. Sudirman No. 10, Jakarta",
        bpjsNumber: "0001234567890",
      });

      expect(created.patientId).toBe("pat_core_001");
      expect(created.fullName).toBe("Ahmad Dahlan");
      expect(created.medicalRecordNumber).toBe("MRN-2026-0001");
      expect(created.status).toBe("ACTIVE");
      expect(global.fetch).toHaveBeenCalledWith(
        "https://api.staging.seraphany.id/core/patient",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            gender: "MALE",
            phoneNumber: "081234567890",
            address: "Jl. Sudirman No. 10, Jakarta",
            bpjsNumber: "0001234567890",
          }),
        }),
      );
    });

    it("should update patient profile via PUT /patient/:id and derive firstName/lastName from fullName", async () => {
      const mockPatient = {
        patientId: "pat_core_001",
        status: "ACTIVE",
        fullName: "Siti Rahma",
        birthDate: "1995-08-17",
        gender: "FEMALE",
        phoneNumber: "081234567890",
        address: "Jl. Thamrin No. 5, Jakarta",
        medicalRecordNumber: "MRN-2026-0001",
        createdAt: "2026-11-05T00:00:00.000Z",
        updatedAt: "2026-11-05T00:00:00.000Z",
      };

      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: {
          get: (header: string) =>
            header === "content-type" ? "application/json" : "200",
        },
        json: async () => mockPatient,
      });

      const updated = await patientService.updateProfile("pat_core_001", {
        fullName: "Siti Rahma",
        phoneNumber: "081234567890",
      });

      expect(updated.patientId).toBe("pat_core_001");
      expect(global.fetch).toHaveBeenCalledWith(
        "https://api.staging.seraphany.id/core/patient/pat_core_001",
        expect.objectContaining({
          method: "PUT",
          body: JSON.stringify({
            fullName: "Siti Rahma",
            phoneNumber: "081234567890",
            firstName: "Siti",
            lastName: "Rahma",
          }),
        }),
      );
    });
  });

  describe("Triage Assessment Service (POST /triage & GET /triage/queue)", () => {
    it("should submit patient triage assessment via POST /triage", async () => {
      const mockTriageResponse = {
        id: "trg_001",
        patientId: "pat_core_001",
        assessedBy: "usr_001",
        score: 3,
        hasRedFlags: true,
        level: "RED",
        disposition: "PENDING",
        assessmentType: "SELF_ASSESSMENT",
        answers: { question_1: "Hampir setiap hari" },
        createdAt: "2026-11-05T01:00:00Z",
        updatedAt: "2026-11-05T01:00:00Z",
      };

      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        status: 201,
        headers: {
          get: (header: string) =>
            header === "content-type" ? "application/json" : "200",
        },
        json: async () => mockTriageResponse,
      });

      const result = await triageService.submitTriage({
        score: 3,
        hasRedFlags: true,
        assessmentType: "SELF_ASSESSMENT",
        answers: { question_1: "Hampir setiap hari" },
      });

      expect(result.id).toBe("trg_001");
      expect(result.score).toBe(3);
      expect(result.hasRedFlags).toBe(true);
      expect(result.level).toBe("RED");
    });

    it("should retrieve triage queue for practitioners via GET /triage/queue", async () => {
      const mockQueue = [
        {
          id: "trg_001",
          patientId: "pat_core_001",
          assessedBy: "usr_001",
          score: 3,
          hasRedFlags: true,
          level: "RED",
          disposition: "PENDING",
          assessmentType: "SELF_ASSESSMENT",
          answers: {},
          createdAt: "2026-11-05T01:00:00Z",
          updatedAt: "2026-11-05T01:00:00Z",
        },
      ];

      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: {
          get: (header: string) =>
            header === "content-type" ? "application/json" : "200",
        },
        json: async () => mockQueue,
      });

      const queue = await triageService.getTriageQueue();
      expect(queue).toHaveLength(1);
      expect(queue[0].id).toBe("trg_001");
      expect(queue[0].level).toBe("RED");
    });

    it("should handle 200 OK responses with body gracefully in noContentAdapter", async () => {
      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: {
          get: (header: string) =>
            header === "content-type" ? "application/json" : null,
        },
        json: async () => ({ message: "Success" }),
      });

      const res = await apiRequest<void>("/some-action", {
        skipAuth: true,
        adapter: noContentAdapter,
      });
      expect(res).toBeUndefined();
    });

    it("should route community post creation to POST /posts with valid CreatePostDto format", async () => {
      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        status: 201,
        headers: {
          get: (header: string) =>
            header === "content-type" ? "application/json" : "201",
        },
        json: async () => ({ message: "Post berhasil dibuat" }),
      });

      const res = await communityService.createPost({
        title: "Kecemasan Ujian",
        content: "Bagaimana cara mengatasi cemas?",
        category: "Cerita Harian",
      });

      expect(res.message).toBe("Post berhasil dibuat");
      expect(global.fetch).toHaveBeenCalledWith(
        "https://api.staging.seraphany.id/core/posts",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            content: "Kecemasan Ujian\n\nBagaimana cara mengatasi cemas?",
            type: "EXPERIENCE",
          }),
        }),
      );
    });

    it("should route community reply creation to POST /posts with replyToId and EXPERIENCE type", async () => {
      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        status: 201,
        headers: {
          get: (header: string) =>
            header === "content-type" ? "application/json" : "201",
        },
        json: async () => ({ message: "Post berhasil dibuat" }),
      });

      const res = await communityService.createReply("post-uuid-123", {
        content: "Tetap semangat ya!",
      });

      expect(res.message).toBe("Post berhasil dibuat");
      expect(global.fetch).toHaveBeenCalledWith(
        "https://api.staging.seraphany.id/core/posts",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            content: "Tetap semangat ya!",
            type: "EXPERIENCE",
            replyToId: "post-uuid-123",
          }),
        }),
      );
    });

    it("should route follow-up booking with slotStart and Idempotency-Key header", async () => {
      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: {
          get: (header: string) =>
            header === "content-type" ? "application/json" : "200",
        },
        json: async () => ({ success: true }),
      });

      const res = await followUpService.bookFollowUpSlot(
        "fu-123",
        "2026-11-20T10:00:00.000Z",
      );

      expect(res.success).toBe(true);
      expect(global.fetch).toHaveBeenCalledWith(
        "https://api.staging.seraphany.id/core/follow-ups/fu-123/book",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            "Idempotency-Key": expect.stringContaining("book-fu-123-"),
          }),
          body: JSON.stringify({
            slotStart: "2026-11-20T10:00:00.000Z",
          }),
        }),
      );
    });
  });
});
