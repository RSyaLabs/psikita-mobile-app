import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { UpcomingScheduleView } from "@/components/patient/history/UpcomingScheduleView";
import { followUpService } from "@/api/followup.service";
import { releaseHold } from "@/features/follow-up/useReleaseHold";
import type { FollowUpDto } from "@/features/follow-up/contracts";

const held: FollowUpDto = {
  id: "fu", patientId: "p", practitionerId: "doc", originConsultationId: "origin",
  consultationId: "next", status: "BOOKED", durationMinutes: 60, requiresAdminReview: false,
  validFrom: "2026-12-13T17:00:00Z", validUntil: "2026-12-24T01:00:00Z",
  holdExpiresAt: "2026-12-14T17:20:00Z",
};
beforeEach(() => { jest.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-14T17:00:00Z")); });
afterEach(() => jest.restoreAllMocks());

it.each([{ status: "CONFIRMED" as const }, { consultationId: "replacement" }, { holdExpiresAt: held.validFrom },
  { requiresAdminReview: true }])("never releases an ineligible reservation %j", async change => {
  jest.spyOn(followUpService, "getMyFollowUps").mockResolvedValue([{ ...held, ...change }]);
  const release = jest.spyOn(followUpService, "releaseFollowUpSlot");
  expect(await releaseHold("fu", "next")).toBe("changed");
  expect(release).not.toHaveBeenCalled();
});

it.each([true, false])("reconciles a lost release response with admin review %s", async requiresAdminReview => {
  jest.spyOn(followUpService, "getMyFollowUps").mockResolvedValueOnce([held]).mockResolvedValueOnce([
    { ...held, consultationId: null, status: "ISSUED", requiresAdminReview, holdExpiresAt: null },
  ]);
  const release = jest.spyOn(followUpService, "releaseFollowUpSlot").mockRejectedValue(new Error("timeout"));
  expect(await releaseHold("fu", "next")).toBe(requiresAdminReview ? "review" : "released");
  expect(release).toHaveBeenCalledTimes(1);
  expect(release).toHaveBeenCalledWith("fu", "next");
});

it("renders all reservations independently and restricts the release action to the held item", () => {
  const pay = jest.fn();
  const enter = jest.fn();
  const release = jest.fn();
  render(<UpcomingScheduleView onBack={jest.fn()} onEnterSession={enter} onContactSupport={jest.fn()}
    onPayPendingSession={pay} onReschedule={jest.fn()}
    upcomingSessions={["one", "two"].map(id => ({ id, practitionerName: id, dateLabel: id, statusLabel: "Terkonfirmasi" }))}
    pendingPayments={[
      { id: "other", title: "Sesi pertama", subtitle: "Menunggu" },
      { id: "next", title: "Sesi kedua", subtitle: "Menunggu", release },
      { id: "review", title: "", subtitle: "", review: true },
    ]} />);
  fireEvent.press(screen.getAllByText("Masuk Sesi")[1]);
  expect(enter).toHaveBeenCalledWith("two");
  fireEvent.press(screen.getByText("Sesi kedua"));
  expect(pay).toHaveBeenCalledWith("next");
  fireEvent.press(screen.getByText("Lepas jadwal sementara"));
  expect(release).toHaveBeenCalledTimes(1);
  expect(screen.getByText("Rekomendasi sedang ditinjau admin.")).toBeTruthy();
});
