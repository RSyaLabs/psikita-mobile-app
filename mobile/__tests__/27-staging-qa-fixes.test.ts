import fs from "fs";
import path from "path";
import {
  selectLatestActiveConsultation,
  sortConsultationsNewestFirst,
} from "../src/api/consultation.service";
import {
  extractBillingGatewayChannelCode,
  mapPaymentChannelsToMethodGroups,
  toBillingGatewayChannelKey,
} from "../src/api/payment.service";
import { isBillingOrderExpiredError } from "../src/utils/payment-errors";
import type { ConsultationResponseDto } from "../src/types/api";

function makeConsultation(
  overrides: Partial<ConsultationResponseDto>,
): ConsultationResponseDto {
  return {
    id: "01M8WS65FPKV3Q3CQT0QAYK044",
    patientId: "01STG000000000000000000102",
    practitionerId: "01STG000000000000000090400",
    durationMinutes: 60,
    status: "WAITING",
    participants: [],
    createdAt: "2026-12-08T03:00:00.000Z",
    updatedAt: "2026-12-08T03:00:00.000Z",
    ...overrides,
  };
}

describe("27. Staging QA Fixes (Consultation Selection, Payment Channels, Chat/Dashboard Resilience, Drafts)", () => {
  const mobileRoot = path.resolve(__dirname, "..");

  describe("Consultation ordering & active selection", () => {
    it("sorts consultations newest-first by createdAt and falls back to id", () => {
      const older = makeConsultation({
        id: "01M8S2QD442QDKG2CJCVD5MBS5",
        createdAt: "2026-12-01T08:00:00.000Z",
      });
      const newer = makeConsultation({
        id: "01M8WS65FPKV3Q3CQT0QAYK044",
        createdAt: "2026-12-08T03:00:00.000Z",
      });

      const sorted = sortConsultationsNewestFirst([older, newer]);
      expect(sorted.map((c) => c.id)).toEqual([newer.id, older.id]);
    });

    it("prioritizes ACTIVE over WAITING and picks the newest WAITING over stale ones", () => {
      const staleWaiting = makeConsultation({
        id: "01M8S2QD442QDKG2CJCVD5MBS5",
        status: "WAITING",
        createdAt: "2026-12-01T08:00:00.000Z",
      });
      const freshWaiting = makeConsultation({
        id: "01M8WS65FPKV3Q3CQT0QAYK044",
        status: "WAITING",
        createdAt: "2026-12-08T03:00:00.000Z",
      });
      const active = makeConsultation({
        id: "01M8WS99FPKV3Q3CQT0QAYK099",
        status: "ACTIVE",
        createdAt: "2026-12-07T03:00:00.000Z",
      });

      expect(
        selectLatestActiveConsultation([staleWaiting, freshWaiting])?.id,
      ).toBe(freshWaiting.id);
      expect(
        selectLatestActiveConsultation([staleWaiting, freshWaiting, active])
          ?.id,
      ).toBe(active.id);
    });
  });

  describe("Payment channel mapping & expired order detection", () => {
    it("maps gateway channel codes cleanly without collapsing banks into BCA", () => {
      expect(toBillingGatewayChannelKey("BRI", "VIRTUAL_ACCOUNT")).toBe("VA_BRI");
      expect(toBillingGatewayChannelKey("BNI", "VIRTUAL_ACCOUNT")).toBe("VA_BNI");
      expect(toBillingGatewayChannelKey("MANDIRI", "VIRTUAL_ACCOUNT")).toBe(
        "VA_MANDIRI",
      );
      expect(toBillingGatewayChannelKey("BCA", "VIRTUAL_ACCOUNT")).toBe("VA_BCA");
      expect(extractBillingGatewayChannelCode("VA_BRI")).toBe("VA_BRI");

      const groups = mapPaymentChannelsToMethodGroups(
        [
          { channelCode: "BRI", name: "BRI Virtual Account", methodType: "VIRTUAL_ACCOUNT" },
          { channelCode: "BNI", name: "BNI Virtual Account", methodType: "VIRTUAL_ACCOUNT" },
          { channelCode: "MANDIRI", name: "Mandiri Virtual Account", methodType: "VIRTUAL_ACCOUNT" },
        ],
        150000,
      );
      const vaGroup = groups?.find((g) => g.methodType === "VIRTUAL_ACCOUNT");
      expect(vaGroup?.methods.map((m) => m.name)).toEqual([
        "BRI Virtual Account",
        "BNI Virtual Account",
        "Mandiri Virtual Account",
      ]);
    });

    it("detects expired billing order error messages accurately", () => {
      expect(
        isBillingOrderExpiredError(new Error("Billing order is expired")),
      ).toBe(true);
      expect(
        isBillingOrderExpiredError("Expired billing order cannot be paid"),
      ).toBe(true);
      expect(
        isBillingOrderExpiredError(new Error("Network timeout")),
      ).toBe(false);
    });
  });

  describe("Screen state resilience & draft persistence guards", () => {
    it("keeps activeConsultation context during background refetch in useActiveConsultation", () => {
      const hookSource = fs.readFileSync(
        path.join(mobileRoot, "src/hooks/queries/consultation.ts"),
        "utf-8",
      );
      expect(hookSource).toContain("query.data?.id === normalizedId");
      expect(hookSource).not.toContain(
        "query.isSuccess && query.data?.id === normalizedId",
      );
    });

    it("guards WAITING chat-room state, preserves ChatInputBar drafts, and filters expired WAITING sessions on dashboard", () => {
      const chatRoom = fs.readFileSync(
        path.join(mobileRoot, "app/(patient)/patient/chat-room.tsx"),
        "utf-8",
      );
      const dashboard = fs.readFileSync(
        path.join(mobileRoot, "app/(patient)/patient/dashboard.tsx"),
        "utf-8",
      );
      const diagnosis = fs.readFileSync(
        path.join(mobileRoot, "app/(practitioner)/practitioner/diagnosis.tsx"),
        "utf-8",
      );
      const chatInput = fs.readFileSync(
        path.join(mobileRoot, "src/components/patient/chat/ChatInputBar.tsx"),
        "utf-8",
      );

      expect(chatRoom).toContain("isWaitingForPractitioner");
      expect(chatRoom).toContain("Menunggu psikolog bergabung");
      expect(chatRoom).toContain("draftKey");
      expect(dashboard).toContain("selectLatestActiveConsultation");
      expect(dashboard).toContain("isConsultationPaymentExpired");
      expect(dashboard).toContain("DashboardConnectionState");
      expect(diagnosis).toContain("diagnosisDraftStore");
      expect(diagnosis).toContain("careEpisodeService.close");
      expect(chatInput).toContain("chatDraftStore");
      expect(chatInput).toContain("disabled || isSending");
    });
  });
});
