import fs from "fs";
import path from "path";
import { consultationService } from "../src/api/consultation.service";
import { authService } from "../src/api/auth.service";
import { payoutService } from "../src/api/payout.service";
import { practitionerService } from "../src/api/practitioner.service";
import { matchingService } from "../src/api/matching.service";
import {
  paymentService,
  mintServerPaymentContext,
  mapPaymentChannelsToMethodGroups,
  toBillingGatewayChannelKey,
} from "../src/api/payment.service";
import { refundService } from "../src/api/refund.service";
import { avatarService } from "../src/api/avatar.service";
import { carePlanService } from "../src/api/careplan.service";
import { cdssService } from "../src/api/cdss.service";
import { followUpService } from "../src/api/followup.service";
import { prescriptionService } from "../src/api/prescription.service";
import { patientService } from "../src/api/patient.service";
import { identityVerificationService } from "../src/api/identity-verification.service";
import { resolveEffectiveAppRole } from "../src/hooks/queries/auth";
import { formatRupiah } from "../src/utils/format";
import { validateStrongPassword } from "../src/utils/validation";
import { buildQrCodeMatrixPath, isQrImageUri } from "../src/utils/qr-code";
import {
  normalizePsychometricCode,
  psychometricsService,
} from "../src/api/psychometrics.service";
import { triageService } from "../src/api/triage.service";
import { savePendingDisplayName, getPendingDisplayName } from "../src/utils/profile-name";
import { chatSocketClient } from "../src/services/chat-socket";
import * as clientModule from "../src/api/client";

describe("RLN Linear Backlog Fixes: Closeout Boundary, Realtime Chat, Care Plan Access & Notification Persistence", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("RLN-36: Consultation finish DTO parsing & patient authority boundary", () => {
    it("should parse 200 ConsultationResponseDto on finish and reject non-FINISHED states", async () => {
      const mockConsultation = {
        id: "cons-123",
        patientId: "pat-1",
        practitionerId: "prac-1",
        durationMinutes: 60,
        status: "FINISHED",
        participants: [
          { id: "p1", userId: "pat-1", role: "PATIENT" },
          { id: "p2", userId: "prac-1", role: "PRACTITIONER" },
        ],
        createdAt: "2026-11-28T00:00:00.000Z",
        updatedAt: "2026-11-28T01:00:00.000Z",
      };

      const fetchSpy = jest
        .spyOn(global, "fetch")
        .mockResolvedValue({
          ok: true,
          status: 200,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => mockConsultation,
        } as unknown as Response);

      jest.spyOn(clientModule, "getAuthToken").mockResolvedValue("token-123");

      const result = await consultationService.finish("cons-123");
      expect(result.id).toBe("cons-123");
      expect(result.status).toBe("FINISHED");
      expect(fetchSpy).toHaveBeenCalledTimes(1);

      jest
        .spyOn(global, "fetch")
        .mockResolvedValue({
          ok: true,
          status: 200,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({ ...mockConsultation, status: "ACTIVE" }),
        } as unknown as Response);

      await expect(consultationService.finish("cons-123")).rejects.toThrow(
        "INVALID_RESPONSE",
      );
    });

    it("should prevent patient chat-room from calling clinical finish mutation", () => {
      const chatRoom = fs.readFileSync(
        path.resolve(__dirname, "../app/(patient)/patient/chat-room.tsx"),
        "utf8",
      );
      expect(chatRoom).not.toContain("useFinishConsultation");
      expect(chatRoom).not.toContain("Akhiri sesi konsultasi");
      expect(chatRoom).toContain("Keluar dari ruang chat");
    });
  });

  describe("RLN-32: Realtime Socket.IO messaging transport", () => {
    it("should send room messages through chatSocketClient and validate MessageResponseDto", async () => {
      const socketSpy = jest
        .spyOn(chatSocketClient, "sendMessage")
        .mockResolvedValue({
          id: "msg-01",
          roomId: "room-abc",
          senderId: "user-1",
          clientMessageId: "mob_1",
          ciphertext: "Halo dokter",
          senderRole: "PATIENT",
          contentType: "TEXT",
          deliveryStatus: "DELIVERED",
          readStatus: "UNREAD",
          createdAt: "2026-11-28T01:00:00.000Z",
          updatedAt: "2026-11-28T01:00:00.000Z",
        });

      const res = await consultationService.sendMessage("room-abc", {
        content: "Halo dokter",
        senderRole: "PATIENT",
        clientMessageId: "mob_1",
      });

      expect(socketSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          roomId: "room-abc",
          clientMessageId: "mob_1",
          ciphertext: "Halo dokter",
        }),
      );
      expect(res.id).toBe("msg-01");
      expect(res.content).toBe("Halo dokter");
      expect(res.senderRole).toBe("PATIENT");
    });
  });

  describe("RLN-33 & RLN-34: Care-plan role boundary & persistent notification settings", () => {
    it("should disable clinician-only care-plan/notes calls on patient summary and follow-up screens", () => {
      const summary = fs.readFileSync(
        path.resolve(__dirname, "../app/(patient)/patient/session-summary.tsx"),
        "utf8",
      );
      const followUps = fs.readFileSync(
        path.resolve(__dirname, "../app/(patient)/patient/follow-ups.tsx"),
        "utf8",
      );
      expect(summary).toContain("useConsultationNotes(targetConsultationId, { enabled: false })");
      expect(summary).toContain("useCarePlan(targetConsultationId, { enabled: false })");
      expect(followUps).toContain("enabled: false");
    });

    it("should persist NotificationSettingsView preferences using secureStorage", () => {
      const notifView = fs.readFileSync(
        path.resolve(__dirname, "../src/components/patient/notifications/NotificationSettingsView.tsx"),
        "utf8",
      );
      expect(notifView).toContain("secureStorage");
      expect(notifView).toContain(".getItem(");
      expect(notifView).toContain("secureStorage.setItem");
    });
  });

  describe("API response adapters & contract completeness", () => {
    it("should provide explicit response adapters for every apiRequest call across src/api/", () => {
      const apiDir = path.resolve(__dirname, "../src/api");
      const files = fs
        .readdirSync(apiDir)
        .filter((f) => f.endsWith(".service.ts"));

      for (const file of files) {
        const content = fs.readFileSync(path.join(apiDir, file), "utf8");
        const matches = [...content.matchAll(/\bapiRequest(?:<[^>]*>)?\(/g)];
        for (const m of matches) {
          const start = m.index ?? 0;
          let depth = 0;
          let end = start + m[0].length - 1;
          while (end < content.length) {
            if (content[end] === "(") depth += 1;
            else if (content[end] === ")") {
              depth -= 1;
              if (depth === 0) break;
            }
            end += 1;
          }
          const callBody = content.slice(start, end + 1);
          expect(callBody).toContain("adapter");
        }
      }
    });

    it("should parse auth, payout tax/agreement, and practitioner schedule responses without MISSING_RESPONSE_ADAPTER", async () => {
      jest.spyOn(clientModule, "getAuthToken").mockResolvedValue("token-123");

      const mockJson = (payload: unknown) =>
        ({
          ok: true,
          status: 200,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => payload,
        }) as unknown as Response;

      const fetchSpy = jest
        .spyOn(global, "fetch")
        .mockResolvedValueOnce(
          mockJson({ userId: "u-1", sessions: ["s-1"], count: 1 }),
        )
        .mockResolvedValueOnce(
          mockJson({
            message: "Account deletion has been scheduled in 30 days",
            scheduledDeletionAt: "2026-12-28T00:00:00.000Z",
          }),
        )
        .mockResolvedValueOnce(
          mockJson({
            practitionerId: "01J7ABC0000000000000000001",
            npwp: "************7000",
            npwpVerified: false,
          }),
        )
        .mockResolvedValueOnce(
          mockJson({
            practitionerId: "01J7ABC0000000000000000001",
            agreementVersion: "payout-v2",
            status: "ACCEPTED",
          }),
        )
        .mockResolvedValueOnce(
          mockJson({
            schedules: [
              {
                id: "sch-1",
                dayOfWeek: 1,
                startTime: "09:00",
                endTime: "17:00",
                timezone: "Asia/Jakarta",
                isActive: true,
                type: "WAR_ROOM_DUTY",
              },
            ],
            exceptions: [],
          }),
        )
        .mockResolvedValueOnce(
          mockJson([
            {
              id: "sch-1",
              dayOfWeek: 1,
              startTime: "09:00",
              endTime: "17:00",
              timezone: "Asia/Jakarta",
              isActive: true,
              type: "WAR_ROOM_DUTY",
            },
          ]),
        );

      const sessions = await authService.getMySessions();
      expect(sessions).toEqual({ userId: "u-1", sessions: ["s-1"], count: 1 });

      const del = await authService.deleteMyAccount();
      expect(del.message).toContain("30 days");

      await payoutService.submitTaxProfile({ npwp: "092542943407000" });
      const taxCall = fetchSpy.mock.calls.find(([url]) =>
        String(url).includes("/payout/tax-profile/me"),
      );
      expect(taxCall?.[1]?.body).toBe(
        JSON.stringify({ npwp: "0092542943407000" }),
      );

      await payoutService.acceptPayoutAgreement();

      const sch = await practitionerService.getMySchedules();
      expect(sch.schedules).toHaveLength(1);

      await practitionerService.replaceMyWeeklySchedules([
        {
          type: "WAR_ROOM_DUTY",
          dayOfWeek: 1,
          startTime: "09:00",
          endTime: "17:00",
          timezone: "Asia/Jakarta",
          isActive: true,
        },
      ]);

      await expect(
        payoutService.submitTaxProfile({ npwp: "12345" }),
      ).rejects.toThrow("15 atau 16 digit");
    });

    it("should parse OpenAPI matching strings, patient consultation items, payment DTOs, refund DTOs, avatar url, and safe formatRupiah", async () => {
      const mockJson = (payload: unknown) =>
        ({
          ok: true,
          status: 200,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => payload,
        }) as unknown as Response;

      const fetchSpy = jest
        .spyOn(global, "fetch")
        .mockResolvedValueOnce(
          mockJson({
            id: "mr-1",
            patientId: "pat-1",
            triageId: "trg-1",
            requiredLevel: "level_1",
            status: "CLAIMED",
            candidatePractitionerIds: ["prac-1"],
            assignedPractitionerId: "prac-1",
            deadlineAt: null,
            createdAt: "2026-11-28T00:00:00Z",
            updatedAt: "2026-11-28T00:01:00Z",
            consultationId: "cons-99",
          }),
        )
        .mockResolvedValueOnce(
          mockJson({
            items: [
              {
                id: "cons-10",
                practitionerId: "prac-1",
                practitionerName: "dr. Siti",
                practitionerType: "PSYCHIATRIST",
                status: "ACTIVE",
                durationMinutes: 60,
                createdAt: "2026-11-28T00:00:00Z",
                updatedAt: "2026-11-28T00:00:00Z",
              },
            ],
            meta: { total: 1, page: 1, limit: 20 },
          }),
        )
        .mockResolvedValueOnce(
          mockJson({
            schemaVersion: 1,
            currency: "IDR",
            baseAmount: { amount: 150000, currency: "IDR" },
            generatedAt: "2026-11-28T00:00:00Z",
            estimate: true,
            groups: [
              {
                methodType: "VIRTUAL_ACCOUNT",
                label: "Virtual Account",
                methods: [
                  {
                    key: "VA_BCA",
                    label: "BCA Virtual Account",
                    iconUrl: null,
                    available: true,
                    providerVerified: true,
                    fee: { amount: 4000, currency: "IDR" },
                    feeLabel: "Biaya layanan",
                    feeBearer: "INCLUDED",
                    totalPayable: { amount: 150000, currency: "IDR" },
                    disabledReason: null,
                  },
                ],
              },
            ],
          }),
        )
        .mockResolvedValueOnce(
          mockJson({
            id: "pay-1",
            patientId: "pat-1",
            status: "PENDING",
            amount: 150000,
            methodType: "VIRTUAL_ACCOUNT",
            createdAt: "2026-11-28T00:00:00Z",
            updatedAt: "2026-11-28T00:00:00Z",
            instruction: {
              methodType: "VIRTUAL_ACCOUNT",
              bankCode: "BCA",
              accountNumber: "8277001122",
            },
          }),
        )
        .mockResolvedValueOnce(
          mockJson({
            schemaVersion: 1,
            items: [
              {
                key: "BCA",
                kind: "BANK",
                label: "Bank Central Asia",
                maximum: { amount: 5000000, currency: "IDR" },
              },
            ],
          }),
        )
        .mockResolvedValueOnce(
          mockJson({
            schemaVersion: 1,
            id: "ref-1",
            paymentId: "01J7XYZPAYMENT000000000001",
            status: "REQUESTED",
            beneficiaryVerified: false,
            earningHold: false,
            transferAvailable: false,
            disabledReason: null,
            quote: null,
            createdAt: "2026-11-28T00:00:00Z",
            updatedAt: "2026-11-28T00:00:00Z",
          }),
        )
        .mockResolvedValueOnce(
          mockJson({ url: "https://cdn.seraphany.id/avatar/u1.jpg" }),
        );

      const claimed = await matchingService.claimMatchingRequest("mr-1");
      expect(claimed.status).toBe("CLAIMED");
      expect(claimed.consultationId).toBe("cons-99");

      const patientCons = await consultationService.getPatientConsultations();
      expect(patientCons).toHaveLength(1);
      expect(patientCons[0].practitionerName).toBe("dr. Siti");

      const methods = await paymentService.getPaymentMethods(150000);
      expect(methods.groups[0].groupName).toBe("Virtual Account");
      expect(methods.groups[0].methods[0].name).toBe("BCA Virtual Account");
      expect(methods.groups[0].methods[0].channelCode).toBe("VA_BCA");

      const ctx = mintServerPaymentContext({
        consultationId: "cons-10",
        billingOrderId: "order-10",
      });
      const payment = await paymentService.createPayment({
        context: ctx,
        methodType: "VIRTUAL_ACCOUNT",
        channelCode: "VA_BCA",
      });
      expect(payment.vaNumber).toBe("8277001122");
      const paymentCall = fetchSpy.mock.calls.find(([u]) =>
        String(u).endsWith("/payments"),
      );
      expect(JSON.parse(String(paymentCall?.[1]?.body)).channelCode).toBe("BCA");

      const dests = await refundService.getDestinations();
      expect(dests.items[0]).toEqual({
        type: "BANK",
        code: "BCA",
        name: "Bank Central Asia",
      });

      const refundCase = await refundService.requestRefund({
        paymentId: "01J7XYZPAYMENT000000000001",
        idempotencyKey: "refund-key-1",
      });
      expect(refundCase.quote.netRefund).toBe(0);

      const avatar = await avatarService.getMyAvatar();
      expect(avatar.avatarUrl).toBe("https://cdn.seraphany.id/avatar/u1.jpg");

      expect(formatRupiah(undefined)).toBe("Rp 0");
      expect(formatRupiah(NaN)).toBe("Rp 0");
    });

    it("should align care-plan, cdss, follow-up, referral letter, and identity adapters with OpenAPI shapes", async () => {
      const mockJson = (payload: unknown) =>
        ({
          ok: true,
          status: 200,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => payload,
        }) as unknown as Response;

      const fetchSpy = jest
        .spyOn(global, "fetch")
        .mockResolvedValueOnce(
          mockJson({
            id: "cp-1",
            consultationId: "cons-1",
            homework: [{ description: "Latihan napas (1x/hari)" }],
            exercises: [{ name: "Latihan napas", instructions: "Tarik napas 4 detik" }],
            goals: [{ description: "Tidur nyenyak", dueDate: "2026-12-28T00:00:00.000Z" }],
          }),
        )
        .mockResolvedValueOnce(mockJson({ evaluationRunId: "run-1", alerts: [] }))
        .mockResolvedValueOnce(
          mockJson([
            {
              id: "fu-1",
              originConsultationId: "cons-1",
              patientId: "pat-1",
              practitionerId: "prac-1",
              status: "ISSUED",
              scheduledAt: "2026-12-01T10:00:00Z",
              validFrom: "2026-11-28T00:00:00Z",
            },
          ]),
        )
        .mockResolvedValueOnce(
          mockJson({
            referralId: "ref-1",
            letterUrl: "https://cdn.seraphany.id/letters/ref-1.pdf",
          }),
        )
        .mockResolvedValueOnce(
          mockJson([
            {
              provider: "GOOGLE",
              email: "pasien@seraphany.id",
              createdAt: "2026-11-01T00:00:00Z",
            },
          ]),
        );

      const cp = await carePlanService.createCarePlan("cons-1", {
        goals: ["Tidur nyenyak"],
        interventions: [{ title: "Latihan napas", description: "1x/hari" }],
      });
      const cpCall = fetchSpy.mock.calls.find(([url]) =>
        String(url).includes("/care-plan"),
      );
      const cpBody = JSON.parse(String(cpCall?.[1]?.body));
      expect(cpBody.homework[0].description).toContain("Latihan napas");
      expect(cpBody.exercises[0].name).toBe("Latihan napas");
      expect(cpBody.goals[0].description).toBe("Tidur nyenyak");
      expect(cp.goals).toEqual(["Tidur nyenyak"]);
      expect(cp.interventions.length).toBeGreaterThanOrEqual(1);

      await cdssService.evaluatePatientContext({
        patientId: "pat-1",
        consultationId: "cons-1",
        phqScore: 14,
        gadScore: 10,
      });
      const cdssCall = fetchSpy.mock.calls.find(([url]) =>
        String(url).includes("/cdss/evaluate"),
      );
      const cdssBody = JSON.parse(String(cdssCall?.[1]?.body));
      expect(cdssBody.metrics).toEqual({ phq9_score: 14, gad7_score: 10 });
      expect(cdssBody.subjectRef).toEqual({ type: "patient", id: "pat-1" });
      expect(cdssBody.contextRef).toEqual({ type: "consultation", id: "cons-1" });

      const fus = await followUpService.getMyFollowUps();
      expect(fus[0].status).toBe("PENDING");
      expect(fus[0].consultationId).toBe("cons-1");

      const letter = await prescriptionService.getReferralLetter("ref-1");
      expect(letter.pdfUrl).toBe("https://cdn.seraphany.id/letters/ref-1.pdf");

      const idRes = await authService.getIdentities();
      expect(idRes.identities[0].identifier).toBe("pasien@seraphany.id");
    });

    it("enforces backend password complexity rules and extracts field messages from 422 Validation Failed responses", () => {
      expect(validateStrongPassword("1234567")).toContain("minimal 8 karakter");
      expect(validateStrongPassword("abcdefgh")).toContain("huruf besar");
      expect(validateStrongPassword("ABCDEFGH")).toContain("huruf kecil");
      expect(validateStrongPassword("Abcdefgh")).toContain("angka");
      expect(validateStrongPassword("Abcdefg1")).toContain("simbol");
      expect(validateStrongPassword("Seraphany1!")).toBeNull();

      const err = clientModule.toSafeHttpError(422, {
        success: false,
        statusCode: 422,
        error: "Validation Failed",
        messages: {
          password: {
            message:
              "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character",
          },
        },
      });
      expect(err.statusCode).toBe(422);
      expect(err.error).toBe("Validation Failed");
      expect(err.message).toContain("at least one uppercase letter");
      expect(err.message).not.toBe("Validation Failed");

      const fallbackErr = clientModule.toSafeHttpError(422, {
        error: "Validation Failed",
      });
      expect(fallbackErr.message).toBe("Validation Failed");
    });

    it("normalizes psychometric codes, persists pending display names, uses forgotPassword for reset mode, and distinguishes missing patient profile on 403 triage", async () => {
      expect(normalizePsychometricCode("DASS-21")).toBe("DASS21");
      expect(normalizePsychometricCode("PHQ-9")).toBe("PHQ9");
      expect(normalizePsychometricCode("GAD-7")).toBe("GAD7");

      await savePendingDisplayName("Marsal.Test@Gmail.com ", "Marsal");
      expect(await getPendingDisplayName("marsal.test@gmail.com")).toBe("Marsal");

      const forgotSrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(auth)/forgot-password.tsx"),
        "utf-8",
      );
      expect(forgotSrc).toContain("useForgotPassword");
      expect(forgotSrc).toContain("Cek Emailmu");

      const triageSrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(patient)/patient/triage.tsx"),
        "utf-8",
      );
      expect(triageSrc).toContain('usePsychometricForm(\n    isGuest ? undefined : "PHQ9"');
      expect(triageSrc).toContain("setOnboardingModalOpen(true)");
      expect(triageSrc).toContain("already been completed");
    });

    it("aligns patient prescription screen, session logout, and billing order cache with BE/Web rules", async () => {
      const fetchSpy = global.fetch as jest.Mock;
      fetchSpy.mockImplementationOnce(async () => ({
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => [
          {
            consultationId: "cons-res-1",
            sessionDate: "2026-11-30T08:00:00.000Z",
            practitionerName: "Dr. Sarah, Sp.KJ",
            patientFacingAdvice: "Minum sesuai anjuran apoteker.",
            prescriptionCode: "psikita_rx_abc123",
            prescriptionStatus: "ACTIVE",
            prescriptionExpiresAt: "2026-12-30T08:00:00.000Z",
          },
        ],
      }));

      const results = await patientService.getMyResults();
      expect(results).toHaveLength(1);
      expect(results[0].prescriptionCode).toBe("psikita_rx_abc123");
      expect(results[0].prescriptionStatus).toBe("ACTIVE");

      fetchSpy.mockImplementationOnce(async () => ({
        ok: true,
        status: 201,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({
          id: "order-cached-1",
          consultationId: "cons-cache-1",
          patientId: "patient-cache-1",
          orderType: "INITIAL",
          payerType: "SELF_PAY",
          durationMinutes: 60,
          grossAmount: 150000,
          discountAmount: 0,
          totalAmount: 150000,
          currency: "IDR",
          paymentStatus: "PENDING",
          createdAt: "2026-11-30T08:00:00.000Z",
          updatedAt: "2026-11-30T08:00:00.000Z",
        }),
      }));

      await paymentService.createBillingOrder("cons-cache-1", {
        orderType: "INITIAL",
        durationMinutes: 60,
        payerType: "SELF_PAY",
        idempotencyKey: "order-cache-key-1",
      });
      const callCountAfterCreate = fetchSpy.mock.calls.length;
      const cachedOrder = await paymentService.getCurrentBillingOrder("cons-cache-1");
      expect(cachedOrder?.id).toBe("order-cached-1");
      expect(fetchSpy.mock.calls.length).toBe(callCountAfterCreate);

      const prescriptionSrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(patient)/patient/prescription.tsx"),
        "utf-8",
      );
      expect(prescriptionSrc).toContain("usePatientResults");
      expect(prescriptionSrc).not.toContain("usePrescriptions");

      const securitySrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(patient)/patient/security.tsx"),
        "utf-8",
      );
      expect(securitySrc).toContain("await signOut()");
      expect(securitySrc).not.toContain("revokeAllUserSessions");
    });

    it("handles AUTO_ALLOCATED/CLAIMED matching room states, simultaneous Didit+form onboarding, and practitioner data wiring", async () => {
      const fetchSpy = global.fetch as jest.Mock;
      fetchSpy.mockImplementationOnce(async () => ({
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({
          id: "01STG000000000000000001606",
          patientId: "01STG000000000000000000101",
          triageId: "01STG000000000000000000700",
          requiredLevel: "level_2",
          status: "AUTO_ALLOCATED",
          candidatePractitionerIds: ["01STG000000000000000000201"],
          assignedPractitionerId: "01STG000000000000000000201",
          deadlineAt: "2026-11-30T08:30:00.000Z",
          createdAt: "2026-11-30T08:00:00.000Z",
          updatedAt: "2026-11-30T08:05:00.000Z",
        }),
      }));

      const detail = await matchingService.getMatchingRequest("01STG000000000000000001606");
      expect(detail.status).toBe("AUTO_ALLOCATED");
      expect(detail.assignedPractitionerId).toBe("01STG000000000000000000201");

      const matchingSrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(patient)/patient/matching.tsx"),
        "utf-8",
      );
      expect(matchingSrc).toContain("AUTO_ALLOCATED");
      expect(matchingSrc).toContain("CLAIMED");
      expect(matchingSrc).toContain("useMatchingRequest");

      const onboardingSrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(patient)/patient/onboarding.tsx"),
        "utf-8",
      );
      expect(onboardingSrc).toContain("Verifikasi Identitas & Input Data Pasien");
      expect(onboardingSrc).not.toContain("{isVerified && (\n          <VStack");

      const practitionerRegSrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(practitioner)/practitioner/register.tsx"),
        "utf-8",
      );
      expect(practitionerRegSrc).toContain("useStartDiditVerification");
      expect(practitionerRegSrc).toContain("launchDiditVerification");

      const warRoomSrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(practitioner)/practitioner/war-room.tsx"),
        "utf-8",
      );
      expect(warRoomSrc).toContain("useConsultations");
      expect(warRoomSrc).toContain("cases={mappedCases}");

      const practChatSrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(practitioner)/practitioner/chat.tsx"),
        "utf-8",
      );
      expect(practChatSrc).toContain("sessions={lobbySessions}");
      expect(practChatSrc).toContain("pendingResult={pendingResultSummary}");

      const practProfileSrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(practitioner)/practitioner/profile.tsx"),
        "utf-8",
      );
      expect(practProfileSrc).toContain("launchDiditVerification");
      expect(practProfileSrc).toContain("appointments={scheduleAppointments}");
    });

    it("handles empty 200 /billing-orders/current as null and integrates triage history, patient assessments, and practitioner earnings", async () => {
      const fetchSpy = global.fetch as jest.Mock;

      // 1. Empty 200 on /billing-orders/current returns null cleanly without throwing 502
      fetchSpy.mockImplementationOnce(async () => ({
        ok: true,
        status: 200,
        headers: new Headers({ "content-length": "0" }),
        text: async () => "",
      }));
      const emptyOrder = await paymentService.getCurrentBillingOrder("cons-empty-1");
      expect(emptyOrder).toBeNull();

      // 2. Consultation triage history parses summary cleanly
      fetchSpy.mockImplementationOnce(async () => ({
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({
          data: [
            {
              id: "tri-1",
              patientId: "pat-1",
              questionnaireType: "PHQ9",
              score: 12,
              level: "MODERATE",
              disposition: "REGULAR_PSYCHOLOGIST",
              hasRedFlags: false,
              createdAt: "2026-11-30T08:00:00.000Z",
              updatedAt: "2026-11-30T08:00:00.000Z",
            },
          ],
          meta: { itemCount: 1, totalItems: 1, itemsPerPage: 10, totalPages: 1, currentPage: 1 },
        }),
      }));
      const triageHistory = await triageService.getConsultationTriageHistory("cons-123");
      expect(triageHistory).toHaveLength(1);
      expect(triageHistory[0].score).toBe(12);
      expect(triageHistory[0].disposition).toBe("REGULAR_PSYCHOLOGIST");

      // 3. Patient assessment start + answer translates severity labels without dry-run 403
      fetchSpy
        .mockImplementationOnce(async () => ({
          ok: true,
          status: 201,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({
            id: "assm-1",
            patientId: "pat-1",
            typeCode: "GAD7",
            typeVersion: 1,
            status: "DRAFT",
            createdAt: "2026-11-30T08:00:00.000Z",
          }),
        }))
        .mockImplementationOnce(async () => ({
          ok: true,
          status: 201,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({
            id: "assm-1",
            patientId: "pat-1",
            typeCode: "GAD7",
            typeVersion: 1,
            status: "COMPLETED",
            result: {
              typeCode: "GAD7",
              typeVersion: 1,
              engineVersion: 1,
              totalScore: 7,
              dimensionScores: { anxiety: 7 },
              severity: { anxiety: "MILD" },
              hasRedFlags: false,
              redFlagItems: [],
              normalizedAnswers: { q1: 1 },
            },
            createdAt: "2026-11-30T08:00:00.000Z",
            completedAt: "2026-11-30T08:01:00.000Z",
          }),
        }));
      const submittedAssessment = await psychometricsService.submitPatientAssessment(
        "GAD7",
        1,
        { q1: 1 },
      );
      expect(submittedAssessment.status).toBe("COMPLETED");
      expect(submittedAssessment.result?.severity?.label).toBe("Ringan");

      // 4. Practitioner earnings / tax / statements endpoints parse real DTOs
      fetchSpy
        .mockImplementationOnce(async () => ({
          ok: true,
          status: 200,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({
            practitionerId: "01J7ABC0000000000000000001",
            currency: "IDR",
            summary: {
              pending: 0,
              available: 90000,
              locked: 0,
              paidOut: 180000,
            },
            items: [
              {
                id: "pi-1",
                kind: "SESSION",
                status: "PAID_OUT",
                amount: 180000,
                currency: "IDR",
                releaseAt: "2026-11-30T08:00:00.000Z",
                createdAt: "2026-11-30T08:00:00.000Z",
              },
            ],
          }),
        }))
        .mockImplementationOnce(async () => ({
          ok: true,
          status: 200,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({
            practitionerId: "01J7ABC0000000000000000001",
            configured: true,
            npwpVerified: true,
          }),
        }))
        .mockImplementationOnce(async () => ({
          ok: true,
          status: 200,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => [
            {
              id: "01J7DEF0000000000000000001",
              practitionerId: "01J7ABC0000000000000000001",
              period: "2026-11",
              documentType: "PRACTITIONER_MONTHLY_STATEMENT",
              policyApprovalStatus: "APPROVED",
              policyVersion: "STAGING-V1",
              status: "FINAL",
              checksum: "sha256:abc123",
              supersedesId: null,
              createdAt: "2026-11-30T08:00:00.000Z",
              templateVersion: "v1",
            },
          ],
        }));
      const earnings = await payoutService.getMyEarnings();
      expect(earnings.summary.paidOut).toBe(180000);
      const taxProfile = await payoutService.getMyTaxProfile();
      expect(taxProfile.npwpVerified).toBe(true);
      const statements = await payoutService.getMyStatements();
      expect(statements[0].status).toBe("FINAL");

      const selfScreeningSrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(patient)/patient/self-screening.tsx"),
        "utf-8",
      );
      expect(selfScreeningSrc).toContain("useMyAssessments");
      expect(selfScreeningSrc).toContain("useSubmitPatientAssessment");
      expect(selfScreeningSrc).not.toContain("useScorePsychometricDryRun");

      const practHistorySrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(practitioner)/practitioner/history.tsx"),
        "utf-8",
      );
      expect(practHistorySrc).toContain("useMyEarningsQuery");
      expect(practHistorySrc).toContain("items={payoutItems}");
    });

    it("parses public sanitized GET /practitioner directory payload without requiring private NIK/userId fields", async () => {
      const { practitionerService } = require("../src/api/practitioner.service");
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({
          data: [
            {
              id: "01STG000000000000000000201",
              fullName: "Dr. Maya Sari",
              type: "PSYCHOLOGIST",
              availabilityStatus: "AVAILABLE",
              averageRating: 4.8,
            },
          ],
          meta: {
            itemCount: 1,
            totalItems: 1,
            itemsPerPage: 100,
            totalPages: 1,
            currentPage: 1,
          },
        }),
      });

      const list = await practitionerService.getPractitioners({ limit: 100 });
      expect(list.data).toHaveLength(1);
      expect(list.data[0].fullName).toBe("Dr. Maya Sari");
      expect(list.data[0].rating).toBe(4.8);
    });

    it("supports Issue #10 contracts: stable triage Idempotency-Key, /triage/me/latest, /matching-requests/:id/brief, /heartbeat & /leave, and /war-room socket target", async () => {
      const fs = require("node:fs");
      const path = require("node:path");
      const { triageService } = require("../src/api/triage.service");
      const { matchingService } = require("../src/api/matching.service");
      const { consultationService } = require("../src/api/consultation.service");
      const { resolveSocketTarget } = require("../src/services/socket-url");

      const fetchMock = global.fetch as jest.Mock;
      const sampleTriage = {
        id: "trg-stable-1",
        patientId: "pat-1",
        assessedBy: "pat-1",
        questionnaireType: "PHQ9",
        score: 8,
        hasRedFlags: false,
        level: "YELLOW",
        disposition: "COUNSELING",
        assessmentType: "SELF_ASSESSMENT",
        answers: { q1: 2 },
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
      };

      fetchMock.mockResolvedValueOnce({
        ok: true,
        status: 201,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => sampleTriage,
      });
      const submitted = await triageService.submitTriage(
        {
          score: 8,
          hasRedFlags: false,
          assessmentType: "SELF_ASSESSMENT",
          answers: { q1: 2 },
        },
        "stable-triage-key-123",
      );
      expect(submitted.id).toBe("trg-stable-1");
      const triageInit = fetchMock.mock.calls[fetchMock.mock.calls.length - 1]?.[1];
      expect(
        triageInit?.headers?.["Idempotency-Key"] ??
          triageInit?.headers?.get?.("Idempotency-Key"),
      ).toBe("stable-triage-key-123");

      fetchMock.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => sampleTriage,
      });
      const latest = await triageService.getMyLatest();
      expect(latest.id).toBe("trg-stable-1");

      fetchMock.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({
          tier: "ANONYMIZED",
          brief: {
            acuity: "moderate",
            chiefComplaint: "Kecemasan kerja berkelanjutan",
          },
        }),
      });
      const briefRes = await matchingService.getMatchingRequestBrief("mr-1");
      expect(briefRes.brief.chiefComplaint).toBe("Kecemasan kerja berkelanjutan");

      fetchMock.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({
          consultationId: "cons-1",
          clientTimestamp: "2026-12-01T00:00:00.000Z",
          serverTimestamp: "2026-12-01T00:00:01.000Z",
          status: "ACTIVE",
          isPeerAlive: true,
          sessionRemainingMinutes: 42,
        }),
      });
      const hb = await consultationService.heartbeat("cons-1");
      expect(hb.sessionRemainingMinutes).toBe(42);
      expect(hb.isPeerAlive).toBe(true);

      fetchMock.mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({
          id: "cons-1",
          patientId: "pat-1",
          practitionerId: "prac-1",
          status: "ACTIVE",
          durationMinutes: 60,
          participants: [],
          warRoomMatchingRequestId: "mr-1",
          createdAt: "2026-12-01T00:00:00.000Z",
          updatedAt: "2026-12-01T00:00:01.000Z",
        }),
      });
      const left = await consultationService.leave("cons-1");
      expect(left.warRoomMatchingRequestId).toBe("mr-1");

      const warRoomTarget = resolveSocketTarget("war-room");
      expect(warRoomTarget.namespaceUrl).toMatch(/\/war-room$/);
      expect(warRoomTarget.path).toMatch(/\/socket\.io$/);

      const matchingSrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(patient)/patient/matching.tsx"),
        "utf-8",
      );
      expect(matchingSrc).toContain("useWarRoomRealtimeSync");
      expect(matchingSrc).toContain("warRoomMatchingRequestId");
      expect(matchingSrc).toContain("patientConsultations.refetch()");

      const warRoomSrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(practitioner)/practitioner/war-room.tsx"),
        "utf-8",
      );
      expect(warRoomSrc).toContain("useWarRoomRealtimeSync");
      expect(warRoomSrc).toContain("useMatchingRequestBrief");
      expect(warRoomSrc).toContain("warRoomMatchingRequestId === selectedOffer.id");

      const chatRoomSrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(patient)/patient/chat-room.tsx"),
        "utf-8",
      );
      expect(chatRoomSrc).toContain("useConsultationLifecycle");

      const practChatSrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(practitioner)/practitioner/chat.tsx"),
        "utf-8",
      );
      expect(practChatSrc).toContain("useConsultationLifecycle");
      expect(practChatSrc).not.toContain("consultationsQuery.data?.[0]?.id");
    });

    it("wires launch-readiness OpenAPI contracts: reschedule, in-session assessments, invoice, public pricing, strict SubmitTriage/CreateConsultation bodies, and practitioner delete account", async () => {
      const fs = require("node:fs");
      const path = require("node:path");
      const { consultationService } = require("../src/api/consultation.service");
      const { paymentService } = require("../src/api/payment.service");
      const { triageService } = require("../src/api/triage.service");
      const { practitionerService } = require("../src/api/practitioner.service");
      const { patientService } = require("../src/api/patient.service");
      const { authService } = require("../src/api/auth.service");

      const fetchMock = global.fetch as jest.Mock;
      fetchMock.mockClear();

      // Verify SubmitTriageDto wire payload omits stripped score/hasRedFlags
      fetchMock.mockResolvedValueOnce({
        ok: true,
        status: 201,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({
          id: "trg-wire-1",
          patientId: "pat-1",
          assessedBy: "pat-1",
          questionnaireType: "PHQ_9",
          score: 7,
          hasRedFlags: false,
          level: "YELLOW",
          disposition: "COUNSELING",
          assessmentType: "SELF_ASSESSMENT",
          answers: { q1: 1 },
          createdAt: "2026-12-01T00:00:00.000Z",
          updatedAt: "2026-12-01T00:00:00.000Z",
        }),
      });
      await triageService.submitTriage(
        {
          score: 7,
          hasRedFlags: false,
          assessmentType: "SELF_ASSESSMENT",
          answers: { q1: 1 },
          functionalImpact: "MILD",
        },
        "wire-key-1",
      );
      const triageSentBody = JSON.parse(fetchMock.mock.calls[0][1].body);
      expect(triageSentBody.score).toBeUndefined();
      expect(triageSentBody.hasRedFlags).toBeUndefined();
      expect(triageSentBody.questionnaireType).toBe("PHQ_9");
      expect(triageSentBody.functionalImpact).toBe("MILD");

      // Verify CreateConsultationDto wire payload omits extra patientId
      fetchMock.mockResolvedValueOnce({
        ok: true,
        status: 201,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({
          id: "cons-wire-1",
          patientId: "pat-1",
          practitionerId: "prac-1",
          status: "WAITING",
          durationMinutes: 60,
          participants: [],
          createdAt: "2026-12-01T00:00:00.000Z",
          updatedAt: "2026-12-01T00:00:00.000Z",
        }),
      });
      await consultationService.create({
        practitionerId: "prac-1",
        patientId: "pat-1",
        matchingRequestId: "mr-1",
      });
      const consSentBody = JSON.parse(fetchMock.mock.calls[1][1].body);
      expect(consSentBody.patientId).toBeUndefined();
      expect(consSentBody.practitionerId).toBe("prac-1");
      expect(consSentBody.matchingRequestId).toBe("mr-1");

      // Verify reschedule + assessment + invoice + public pricing + context profile + exception + activation helpers exist
      expect(typeof consultationService.reschedule).toBe("function");
      expect(typeof consultationService.assignAssessment).toBe("function");
      expect(typeof consultationService.answerAssessment).toBe("function");
      expect(typeof paymentService.getPaymentInvoice).toBe("function");
      expect(typeof paymentService.getPublicPricing).toBe("function");
      expect(typeof paymentService.getPaymentChannels).toBe("function");
      expect(typeof paymentService.cancelPayment).toBe("function");
      expect(typeof practitionerService.createScheduleException).toBe("function");
      expect(typeof patientService.getMyContextProfile).toBe("function");
      expect(typeof authService.confirmActivation).toBe("function");

      const followUpsSrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(patient)/patient/follow-ups.tsx"),
        "utf-8",
      );
      expect(followUpsSrc).toContain("useRescheduleConsultation");

      const paymentRegularSrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(patient)/patient/payment-regular.tsx"),
        "utf-8",
      );
      expect(paymentRegularSrc).toContain("usePaymentInvoice");

      const practProfileSrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(practitioner)/practitioner/profile.tsx"),
        "utf-8",
      );
      expect(practProfileSrc).toContain("deleteMyAccount");

      const practChatSrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(practitioner)/practitioner/chat.tsx"),
        "utf-8",
      );
      expect(practChatSrc).toContain("useAssignConsultationAssessment");

      const patientChatSrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(patient)/patient/chat-room.tsx"),
        "utf-8",
      );
      expect(patientChatSrc).toContain("useAnswerConsultationAssessment");
    });

    it("aligns yesterday's QA items: concurrent Didit + input-data CTA, matching allocation state, practitioner clarity, and WebRTC signaling", () => {
      const patientDashSrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(patient)/patient/dashboard.tsx"),
        "utf-8",
      );
      expect(patientDashSrc).toContain("useWarRoomRealtimeSync");
      expect(patientDashSrc).toContain("Lengkapi Data & Verifikasi Bersama");
      expect(patientDashSrc).toContain("Lengkapi Data Pasien Sekarang");
      expect(patientDashSrc).toContain("isWaitingRoomDeadlinePassed");
      expect(patientDashSrc).toContain("Tiket Kedaluwarsa");

      const matchingSrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(patient)/patient/matching.tsx"),
        "utf-8",
      );
      expect(matchingSrc).toContain('normalizedStatus === "ALLOCATED"');

      const practDashSrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(practitioner)/practitioner/dashboard.tsx"),
        "utf-8",
      );
      expect(practDashSrc).toContain("verificationBanner");
      expect(practDashSrc).toContain("Lengkapi Data & Verifikasi Didit");

      const practWarRoomSrc = fs.readFileSync(
        path.resolve(__dirname, "../app/(practitioner)/practitioner/war-room.tsx"),
        "utf-8",
      );
      expect(practWarRoomSrc).toContain("usePractitionerProfile");

      const chatSocketSrc = fs.readFileSync(
        path.resolve(__dirname, "../src/services/chat-socket.ts"),
        "utf-8",
      );
      expect(chatSocketSrc).toContain("webrtc_offer");
      expect(chatSocketSrc).toContain("webrtc_answer");
      expect(chatSocketSrc).toContain("webrtc_ice_candidate");
      expect(typeof chatSocketClient.sendWebRtcOffer).toBe("function");
      expect(typeof chatSocketClient.sendWebRtcAnswer).toBe("function");
      expect(typeof chatSocketClient.sendWebRtcIceCandidate).toBe("function");
      expect(typeof chatSocketClient.subscribeWebRtcSignals).toBe("function");
    });

    it("routes pending practitioners with JWT role USER to practitioner dashboard via /practitioner/me probe", async () => {
      const encodeJwt = (payload: Record<string, unknown>) => {
        const header = Buffer.from(
          JSON.stringify({ alg: "HS256", typ: "JWT" }),
        ).toString("base64url");
        const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
        return `${header}.${body}.sig`;
      };

      const pendingPractitionerToken = encodeJwt({
        sub: "user-prac-pending",
        email: "maya.psychologist@seraphany.id",
        role: "USER",
        isActive: true,
        exp: Math.floor(Date.now() / 1000) + 3600,
      });
      const regularPatientToken = encodeJwt({
        sub: "user-patient-regular",
        email: "nadia.patient@seraphany.id",
        role: "USER",
        isActive: true,
        exp: Math.floor(Date.now() / 1000) + 3600,
      });
      const verifiedPractitionerToken = encodeJwt({
        sub: "user-prac-verified",
        email: "arif.psychologist@seraphany.id",
        role: "PSYCHOLOGIST",
        isActive: true,
        exp: Math.floor(Date.now() / 1000) + 3600,
      });

      const fetchSpy = jest
        .spyOn(global, "fetch")
        .mockImplementation(async (input) => {
          const url = typeof input === "string" ? input : (input as Request).url;
          if (url.endsWith("/practitioner/me")) {
            return {
              ok: true,
              status: 200,
              headers: new Headers({ "content-type": "application/json" }),
              json: async () => ({
                id: "01STG000000000000000000201",
                verificationStatus: "PENDING",
              }),
            } as unknown as Response;
          }
          return {
            ok: false,
            status: 404,
            headers: new Headers({ "content-type": "application/json" }),
            json: async () => ({ message: "Not found" }),
          } as unknown as Response;
        });

      const pendingRole = await resolveEffectiveAppRole({
        accessToken: pendingPractitionerToken,
        refreshToken: "ref-1",
      });
      expect(pendingRole).toBe("practitioner");

      fetchSpy.mockResolvedValueOnce({
        ok: false,
        status: 404,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ message: "PRACTITIONER_NOT_FOUND" }),
      } as unknown as Response);

      const patientRole = await resolveEffectiveAppRole({
        accessToken: regularPatientToken,
        refreshToken: "ref-2",
      });
      expect(patientRole).toBe("patient");

      fetchSpy.mockClear();
      const verifiedRole = await resolveEffectiveAppRole({
        accessToken: verifiedPractitionerToken,
        refreshToken: "ref-3",
      });
      expect(verifiedRole).toBe("practitioner");
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("retries transient timeouts cleanly and enforces >= 45s budgets on login and Didit verification", async () => {
      const apiRequestSpy = jest.spyOn(clientModule, "apiRequest");

      apiRequestSpy
        .mockResolvedValueOnce({
          accessToken: "a.b.c",
          refreshToken: "ref-login",
        })
        .mockResolvedValueOnce({
          sessionId: "sess-1",
          sessionToken: "tok-1",
          url: "https://verify.didit.me/session/tok-1",
          status: "Not Started",
        });

      await authService.loginWithPassword({
        username: "maya",
        password: "secret",
      });
      expect(apiRequestSpy).toHaveBeenLastCalledWith(
        "/auth/password/login",
        expect.objectContaining({
          timeoutMs: 45000,
          retryOnTimeout: true,
        }),
      );

      jest.spyOn(clientModule, "getAuthToken").mockResolvedValue("token-123");
      await identityVerificationService.startAccountVerification();
      expect(apiRequestSpy).toHaveBeenLastCalledWith(
        "/identity/verification/didit/session",
        expect.objectContaining({
          timeoutMs: 45000,
          retryOnTimeout: false,
        }),
      );

      apiRequestSpy.mockRestore();
      jest.spyOn(clientModule, "getAuthToken").mockResolvedValue("token-123");

      let attempt = 0;
      const fetchSpy = jest.spyOn(global, "fetch").mockImplementation(async () => {
        attempt += 1;
        if (attempt === 1) {
          throw new clientModule.ApiError(
            "Request timeout. Server backend tidak merespons.",
            408,
            "TIMEOUT",
          );
        }
        return {
          ok: true,
          status: 200,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({ status: "NOT_STARTED" }),
        } as unknown as Response;
      });

      const status = await identityVerificationService.getMyVerificationStatus();
      expect(status.status).toBe("NOT_STARTED");
      expect(fetchSpy).toHaveBeenCalledTimes(2);
    });

    it("maps raw /payments/channels items into prefixed PaymentChannelKey keys for billing orders", () => {
      expect(toBillingGatewayChannelKey("BCA", "VIRTUAL_ACCOUNT")).toBe("VA_BCA");
      expect(toBillingGatewayChannelKey("SHOPEEPAY", "E_WALLET")).toBe("EWALLET_SHOPEEPAY");
      expect(toBillingGatewayChannelKey("QRIS_NOBU", "QRIS")).toBe("QRIS_NOBU");
      expect(toBillingGatewayChannelKey("QRIS", "QRIS")).toBe("QRIS_NOBU");
      expect(toBillingGatewayChannelKey("VA_MANDIRI", "VIRTUAL_ACCOUNT")).toBe("VA_MANDIRI");

      const groups = mapPaymentChannelsToMethodGroups(
        [
          { channelCode: "BCA", methodType: "VIRTUAL_ACCOUNT", name: "BCA Virtual Account" },
          { channelCode: "SHOPEEPAY", methodType: "E_WALLET", name: "ShopeePay" },
          { channelCode: "QRIS_NOBU", methodType: "QRIS", name: "QRIS Nobu" },
        ],
        150000,
      );

      expect(groups).toBeDefined();
      const va = groups?.find((g) => g.methodType === "VIRTUAL_ACCOUNT")?.methods[0];
      const ewallet = groups?.find((g) => g.methodType === "E_WALLET")?.methods[0];
      const qris = groups?.find((g) => g.methodType === "QRIS")?.methods[0];

      expect(va).toMatchObject({
        key: "VA_BCA",
        channelCode: "BCA",
        fee: { amount: 4000, currency: "IDR" },
        totalPayable: { amount: 154000, currency: "IDR" },
      });
      expect(ewallet).toMatchObject({
        key: "EWALLET_SHOPEEPAY",
        channelCode: "SHOPEEPAY",
        fee: { amount: 1500, currency: "IDR" },
        totalPayable: { amount: 151500, currency: "IDR" },
      });
      expect(qris).toMatchObject({
        key: "QRIS_NOBU",
        channelCode: "QRIS_NOBU",
        fee: { amount: 1050, currency: "IDR" },
        totalPayable: { amount: 151050, currency: "IDR" },
      });
    });

    it("encodes raw Duitku qrString payloads into an SVG QR matrix and extracts qrString from payment adapters", async () => {
      const sampleQrString =
        "00020101021226610014ID.CO.QRIS.WWW01189360052300000000010210SERAPHANY52048099530336054061500005802ID5909SERAPHANY6007JAKARTA6304ABCD";

      expect(isQrImageUri(sampleQrString)).toBe(false);
      expect(isQrImageUri("https://cdn.example.com/qr.png")).toBe(true);
      expect(isQrImageUri("data:image/png;base64,AAA")).toBe(true);

      const matrix = buildQrCodeMatrixPath(sampleQrString);
      expect(matrix).not.toBeNull();
      expect(matrix!.moduleCount).toBeGreaterThanOrEqual(21);
      expect(matrix!.viewBoxSize).toBe(matrix!.moduleCount + 4);
      expect(matrix!.pathData).toMatch(/^M\d+ \d+h\d+v1h-\d+z/);
      expect(buildQrCodeMatrixPath("https://cdn.example.com/qr.png")).toBeNull();

      jest.spyOn(clientModule, "getAuthToken").mockResolvedValue("token-123");
      const fetchSpy = jest
        .spyOn(global, "fetch")
        .mockClear()
        .mockResolvedValueOnce({
          ok: true,
          status: 201,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({
            id: "pay-qr-1",
            status: "PENDING",
            amount: 150000,
            contextType: "BILLING_ORDER",
            contextId: "order-qr-1",
            instruction: {
              methodType: "QRIS",
              qrString: sampleQrString,
            },
          }),
        } as unknown as Response)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({
            id: "pay-qr-1",
            status: "PENDING",
            amount: 150000,
            contextType: "BILLING_ORDER",
            contextId: "order-qr-1",
            instruction: {
              methodType: "QRIS",
              qrString: sampleQrString,
            },
          }),
        } as unknown as Response);

      const created = await paymentService.createPayment({
        methodType: "QRIS",
        channelCode: "QRIS_NOBU",
        context: mintServerPaymentContext({
          consultationId: "cons-qr-1",
          billingOrderId: "order-qr-1",
        }),
      });
      expect(created.qrCodeUrl).toBe(sampleQrString);

      const fetched = await paymentService.getPaymentStatus("pay-qr-1", "order-qr-1");
      expect(fetched.qrCodeUrl).toBe(sampleQrString);
      expect(fetchSpy).toHaveBeenCalledTimes(2);
    });

    it("builds valid scannable EMVCo QRIS and E-Money simulation payloads without live Duitku", () => {
      const {
        buildSandboxQrisEmvString,
        buildSimulationPaymentMethodGroups,
        buildSimulationPaymentResult,
      } = require("../src/utils/payment-simulation");
      const { buildQrCodeMatrixPath } = require("../src/utils/qr-code");

      const qrPayload = buildSandboxQrisEmvString(151050, "ORD-TEST-01");
      expect(qrPayload.startsWith("000201010212")).toBe(true);
      expect(qrPayload).toContain("5406151050");
      expect(qrPayload).toMatch(/6304[0-9A-F]{4}$/);

      const matrix = buildQrCodeMatrixPath(qrPayload);
      expect(matrix).not.toBeNull();
      expect(matrix?.pathData.length).toBeGreaterThan(20);

      const groups = buildSimulationPaymentMethodGroups(150000);
      expect(groups.some((g: { methodType: string }) => g.methodType === "QRIS")).toBe(true);
      expect(groups.some((g: { methodType: string }) => g.methodType === "E_WALLET")).toBe(true);

      const qrisSim = buildSimulationPaymentResult({
        billingOrderId: "ORD-TEST-01",
        methodType: "QRIS",
        channelCode: "QRIS_SHOPEEPAY",
        amount: 151050,
      });
      expect(qrisSim.qrCodeUrl).toMatch(/^000201/);
      expect(qrisSim.status).toBe("PENDING");

      const ewalletSim = buildSimulationPaymentResult({
        billingOrderId: "ORD-TEST-02",
        methodType: "E_WALLET",
        channelCode: "SHOPEEPAY",
        amount: 151500,
      });
      expect(ewalletSim.paymentUrl).toContain("sandbox.duitku.com");
      expect(ewalletSim.status).toBe("PENDING");
    });
  });
});
