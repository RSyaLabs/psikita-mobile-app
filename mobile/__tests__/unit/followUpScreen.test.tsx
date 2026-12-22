import React from "react";
import { Alert } from "react-native";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import FollowUpsScreen from "../../app/(patient)/patient/follow-ups";
import { mockRouter } from "../../jest.setup";
import { ROUTES } from "@/constants/routes";
import { followUpService } from "@/api";
import { parseSlots, followUpSchema } from "@/features/follow-up/contracts";
import { calendarDays, selectFollowUp } from "@/features/follow-up/scheduling";

jest.mock("@react-navigation/native", () => ({ useIsFocused: () => true }));
const Router = jest.requireMock("expo-router") as typeof import("expo-router");
const mockRefresh = jest.fn();
const mockReschedule = jest.fn();
const mockList = jest.fn();
const mockSlots = jest.fn();
jest.mock("@/hooks/useApiQueries", () => ({
  useMyFollowUps: () => ({ data: mockList(), refetch: mockRefresh }),
  useRescheduleConsultation: () => ({ mutateAsync: mockReschedule }),
  usePractitioner: () => ({ data: { fullName: "Praktisi QA" } }),
  useFollowUpSlots: (id: string, date: string) => mockSlots(id, date),
}));

const now = Date.parse("2026-12-14T17:10:00Z");
const issued = followUpSchema.parse({
  id: "fu", status: "ISSUED", patientId: "p", practitionerId: "doc", originConsultationId: "origin",
  durationMinutes: 30, validFrom: "2026-12-14T17:00:00Z", validUntil: "2026-12-24T01:00:00Z",
  requiresAdminReview: false, reason: "Catatan privat",
});
const confirmed = { ...issued, consultationId: "next", status: "CONFIRMED" as const };
const hold = { consultationId: "next", billingOrderId: "bill", holdExpiresAt: "2026-12-14T17:20:00Z" };
const route = (params: Record<string, string>) => {
  jest.spyOn(Router, "useLocalSearchParams").mockReturnValue(params);
  return render(<FollowUpsScreen />);
};
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Date, "now").mockReturnValue(now);
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
  mockList.mockReturnValue([issued]);
  mockSlots.mockImplementation((id, date) => ({
    data: id ? parseSlots({ date, timezone: "Asia/Makassar", slots: [
      { startTime: "09:30", endTime: "10:00", isAvailable: true },
    ] }, date) : [],
    refetch: jest.fn(),
  }));
});
afterEach(() => jest.restoreAllMocks());

it("schedules the published recommendation without private rationale, using the server timezone and real hold", async () => {
  const book = jest.spyOn(followUpService, "bookFollowUpSlot").mockResolvedValue(hold);
  route({ consultationId: "origin", step: "recommendation" });
  expect(screen.getByText("REKOMENDASI PRAKTISI")).toBeTruthy();
  expect(screen.getByText("Satu sesi lanjutan")).toBeTruthy();
  for (const label of ["Durasi", "30 menit", "Berlaku sampai", "Biaya"]) expect(screen.getByText(label)).toBeTruthy();
  expect(issued).not.toHaveProperty("reason");
  expect(screen.queryByText("Catatan privat")).toBeNull();
  fireEvent.press(screen.getByText("Pilih Jadwal"));
  expect(mockSlots).toHaveBeenLastCalledWith("fu", "2026-12-15");
  fireEvent.press(screen.getByLabelText("Jam 09.30 WITA"));
  const button = screen.getByLabelText("Pesan dan Lanjut Bayar");
  fireEvent.press(button);
  fireEvent.press(button);
  await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith({
    pathname: ROUTES.PATIENT.CHECKOUT,
    params: { consultationId: "next", followUpOrderId: "bill", holdExpiresAt: hold.holdExpiresAt },
  }));
  expect(book).toHaveBeenCalledTimes(1);
  expect(book).toHaveBeenCalledWith("fu", "2026-12-15T01:30:00.000Z");
});

it.each([{ ...hold, consultationId: "origin" }, { ...hold, holdExpiresAt: issued.validFrom }])(
  "does not open checkout for an invalid hold %j", async invalid => {
    jest.spyOn(followUpService, "bookFollowUpSlot").mockResolvedValue(invalid);
    route({ consultationId: "origin" });
    fireEvent.press(screen.getByLabelText("Jam 09.30 WITA"));
    fireEvent.press(screen.getByLabelText("Pesan dan Lanjut Bayar"));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.PATIENT.HISTORY));
    expect(mockRouter.replace).toHaveBeenCalledTimes(1);
  });

it("reschedules only the child session and verifies the time returned by Core", async () => {
  mockList.mockReturnValue([confirmed]);
  mockRefresh.mockResolvedValue({ data: [{ ...confirmed, scheduledAt: "2026-12-15T02:00:00Z" }] });
  route({ consultationId: "next", mode: "reschedule" });
  fireEvent.press(screen.getByLabelText("Jam 09.30 WITA"));
  fireEvent.press(screen.getByLabelText("Ubah jadwal"));
  expect(mockReschedule).toHaveBeenCalledWith(expect.objectContaining({ consultationId: "next" }));
  await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.PATIENT.HISTORY));
});

it("blocks ambiguous or expired recommendations and covers the whole server window", () => {
  expect(calendarDays(issued, now)).toHaveLength(10);
  expect(selectFollowUp([issued, { ...issued, id: "other" }], "origin", false, now)).toBeUndefined();
  expect(selectFollowUp([issued], "origin", false, Date.parse(issued.validUntil))).toBeUndefined();
  expect(selectFollowUp([confirmed], "origin", true, now)).toBeUndefined();
});

it("renders empty follow-up state with back and refresh", () => {
  mockList.mockReturnValue([]);
  route({ consultationId: "origin" });
  expect(screen.getByText("Rekomendasi belum tersedia")).toBeTruthy();
  expect(screen.getByText("Periksa status")).toBeTruthy();
  fireEvent.press(screen.getByLabelText("Kembali"));
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
  fireEvent.press(screen.getByText("Periksa status"));
  expect(mockRefresh).toHaveBeenCalledTimes(1);
});

it("resumes payment for a valid hold and never shows a confirmed schedule", () => {
  mockList.mockReturnValue([{ ...issued, ...hold, status: "BOOKED" }]);
  route({ consultationId: "origin" });
  expect(screen.getByText("Menunggu pembayaran")).toBeTruthy();
  fireEvent.press(screen.getByText("Lanjutkan pembayaran"));
  expect(mockRouter.push).toHaveBeenCalledWith({
    pathname: ROUTES.PATIENT.CHECKOUT,
    params: { consultationId: "next", followUp: "true", holdExpiresAt: hold.holdExpiresAt },
  });
});

it("shows the confirmed schedule instead of the picker for a published booking", () => {
  mockList.mockReturnValue([{ ...confirmed, scheduledAt: "2026-12-15T02:00:00Z" }]);
  route({ consultationId: "origin", step: "picker" });
  expect(screen.queryByLabelText("Pesan dan Lanjut Bayar")).toBeNull();
  expect(screen.getByText(/09[.:]00 WIB/)).toBeTruthy();
  expect(screen.getByText(/jadwal.*terkonfirmasi|berhasil dijadwalkan/i)).toBeTruthy();
});

it("waits for Core to release an expired hold before offering a new slot", () => {
  mockList.mockReturnValue([{ ...issued, ...hold, holdExpiresAt: issued.validFrom, status: "BOOKED" }]);
  const view = route({ consultationId: "origin", step: "picker" });
  expect(screen.getByText("Waktu pembayaran habis")).toBeTruthy();
  expect(screen.queryByText("Lanjutkan pembayaran")).toBeNull();
  expect(screen.queryByLabelText("Jam 09.30 WITA")).toBeNull();
  mockList.mockReturnValue([issued]);
  view.rerender(<FollowUpsScreen />);
  expect(screen.getByLabelText("Jam 09.30 WITA")).toBeTruthy();
  expect(mockRouter.push).not.toHaveBeenCalled();
});

it("does not resume a held slot under admin review", () => {
  mockList.mockReturnValue([{ ...issued, ...hold, status: "BOOKED", requiresAdminReview: true }]);
  route({ consultationId: "origin" });
  expect(screen.getByText("Menunggu peninjauan")).toBeTruthy();
  expect(screen.queryByText("Lanjutkan pembayaran")).toBeNull();
  fireEvent.press(screen.getByText("Periksa status"));
  expect(mockRefresh).toHaveBeenCalledTimes(1);
  expect(mockRouter.push).not.toHaveBeenCalled();
});
