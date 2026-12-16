import React from "react";
import { render } from "@testing-library/react-native";
import { followUpForSession, selectFollowUp } from "@/features/follow-up/scheduling";
import type { FollowUpDto } from "@/features/follow-up/contracts";

const mockRouterPush = jest.fn();
const mockRouterReplace = jest.fn();
const mockRouterBack = jest.fn();
const mockDismissTo = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: mockRouterPush,
    replace: mockRouterReplace,
    back: mockRouterBack,
    dismissTo: mockDismissTo,
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => ({ consultationId: "cons-B", step: "result" }),
  useFocusEffect: (cb: () => void | (() => void)) => {
    const React = require("react");
    React.useEffect(() => cb(), [cb]);
  },
}));

jest.mock("@react-navigation/native", () => ({
  useIsFocused: () => true,
}));

const mockResultsQuery = {
  data: [
    {
      consultationId: "cons-B",
      practitionerName: "Laras Utami",
      sessionDate: "2026-12-16T08:00:00Z",
      patientFacingAdvice: "Lanjutkan latihan pernapasan.",
    },
  ],
  isLoading: false,
  isError: false,
  isFetching: false,
  refetch: jest.fn(),
};

let mockFollowUpsData: FollowUpDto[] = [];

jest.mock("@/hooks/useApiQueries", () => ({
  usePatientResults: () => mockResultsQuery,
  usePatientResultDetail: () => ({ data: mockResultsQuery.data[0] }),
  usePatientConsultations: () => ({ data: [] }),
  useMyFollowUps: () => ({
    data: mockFollowUpsData,
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: jest.fn(),
  }),
}));

import SessionSummaryScreen from "../../app/(patient)/patient/session-summary";

const now = Date.parse("2026-12-16T09:00:00Z");

const followUpAB: FollowUpDto = {
  id: "fu-A-B",
  originConsultationId: "cons-A",
  consultationId: "cons-B",
  patientId: "patient-1",
  practitionerId: "prac-1",
  practitionerName: "Laras Utami",
  durationMinutes: 60,
  validFrom: "2026-12-01T00:00:00Z",
  validUntil: "2026-12-30T00:00:00Z",
  status: "CONFIRMED",
  scheduledAt: "2026-12-16T08:00:00Z",
  requiresAdminReview: false,
};

const followUpBCBooked: FollowUpDto = {
  id: "fu-B-C",
  originConsultationId: "cons-B",
  consultationId: "cons-C",
  patientId: "patient-1",
  practitionerId: "prac-1",
  practitionerName: "Laras Utami",
  durationMinutes: 60,
  validFrom: "2026-12-16T00:00:00Z",
  validUntil: "2026-12-31T00:00:00Z",
  status: "BOOKED",
  holdExpiresAt: "2026-12-16T10:00:00Z",
  requiresAdminReview: false,
};

beforeEach(() => {
  mockFollowUpsData = [];
  jest.clearAllMocks();
});

describe("Item 4 (P0): Chained Follow-Up Lookup (A -> B -> C)", () => {
  it("finds B -> C (BOOKED) when opening session B even though A -> B (CONFIRMED) exists", () => {
    expect(followUpForSession([followUpAB, followUpBCBooked], "cons-B")?.id).toBe("fu-B-C");
    // Order-independent
    expect(followUpForSession([followUpBCBooked, followUpAB], "cons-B")?.id).toBe("fu-B-C");
  });

  it("does not mistake incoming A -> B appointment as B's outgoing post-session follow-up", () => {
    expect(followUpForSession([followUpAB], "cons-B")).toBeUndefined();
  });

  it("finds A -> B when rescheduling child session B", () => {
    expect(followUpForSession([followUpAB, followUpBCBooked], "cons-B", true)?.id).toBe("fu-A-B");
    expect(selectFollowUp([followUpAB, followUpBCBooked], "cons-B", true, now)?.id).toBe("fu-A-B");
  });

  it("returns undefined when there are two ambiguous outgoing recommendations from B", () => {
    const secondOutgoing: FollowUpDto = { ...followUpBCBooked, id: "fu-B-C2", consultationId: "cons-C2" };
    expect(followUpForSession([followUpAB, followUpBCBooked, secondOutgoing], "cons-B")).toBeUndefined();
  });

  it("exposes expired or requiresAdminReview follow-up via followUpForSession while blocking selectFollowUp", () => {
    const adminReview: FollowUpDto = { ...followUpBCBooked, status: "ISSUED", consultationId: null, requiresAdminReview: true };
    const expired: FollowUpDto = { ...followUpBCBooked, status: "EXPIRED", consultationId: null };

    expect(followUpForSession([followUpAB, adminReview], "cons-B")?.id).toBe("fu-B-C");
    expect(selectFollowUp([followUpAB, adminReview], "cons-B", false, now)).toBeUndefined();

    expect(followUpForSession([followUpAB, expired], "cons-B")?.id).toBe("fu-B-C");
    expect(selectFollowUp([followUpAB, expired], "cons-B", false, now)).toBeUndefined();
  });

  it("renders 'Menunggu pembayaran' and 'Lihat status jadwal' on session B summary when A->B + B->C (BOOKED) exist", () => {
    jest.spyOn(Date, "now").mockReturnValue(now);
    mockFollowUpsData = [followUpAB, followUpBCBooked];
    const view = render(<SessionSummaryScreen />);
    expect(view.getByText("Menunggu pembayaran")).toBeTruthy();
    expect(view.getByText("Lihat status jadwal")).toBeTruthy();
  });
});

describe("post-session status independent of booking eligibility", () => {
  it.each([
    [{ status: "BOOKED", holdExpiresAt: null }, "Batas pembayaran belum tersedia"],
    [{ status: "BOOKED", requiresAdminReview: true }, "Menunggu peninjauan"],
    [{ status: "BOOKED", holdExpiresAt: new Date(now - 1).toISOString() }, "Waktu pembayaran habis"],
    [{ status: "EXPIRED" }, "Rekomendasi kedaluwarsa"],
    [{ status: "REVOKED" }, "Rekomendasi dibatalkan"],
    [{ status: "COMPLETED" }, "Sesi lanjutan selesai"],
    [{ status: "NO_SHOW" }, "Sesi lanjutan terlewat"],
  ] as const)("shows the real state for %j", (state, label) => {
    jest.spyOn(Date, "now").mockReturnValue(now);
    mockFollowUpsData = [{ ...followUpBCBooked, ...state }];
    const view = render(<SessionSummaryScreen />);
    expect(view.getByText(label)).toBeTruthy();
    expect(view.queryByText("Menunggu pembayaran")).toBeNull();
    if ("requiresAdminReview" in state) expect(view.queryByText("Lihat status jadwal")).toBeNull();
  });
});

it("does not offer a new slot while another recommendation for this session is booked", () => {
  const issued: FollowUpDto = { ...followUpBCBooked, id: "other", status: "ISSUED", consultationId: null };
  const time = Date.parse("2026-12-16T08:00:00Z");
  expect(selectFollowUp([issued], "cons-B", false, time)).toBe(issued);
  expect(selectFollowUp([issued, followUpBCBooked], "cons-B", false, time)).toBeUndefined();
});
