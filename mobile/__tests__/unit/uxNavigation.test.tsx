import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { PractitionerDashboardView } from "@/components/practitioner/dashboard/PractitionerDashboardView";
import { patientDestination } from "@/features/notifications/patientDestination";
import { ROUTES } from "@/constants/routes";

it("does not demand action when there is no session or result to finish", () => {
  render(<PractitionerDashboardView hasTask={false} isAvailable offerCount={0} />);
  expect(screen.queryByText("PERLU TINDAKAN")).toBeNull();
  expect(screen.getByText("Belum ada penawaran baru saat ini")).toBeTruthy();
});

it("keeps one action for an active session", () => {
  const open = jest.fn();
  render(<PractitionerDashboardView hasTask showSessionShortcut={false}
    onCompleteResults={open} pendingResultTitle="Sesi sedang berlangsung" pendingResultCta="Buka sesi" />);
  expect(screen.queryByTestId("btn-next-schedule")).toBeNull();
  fireEvent.press(screen.getByText("Buka sesi"));
  expect(open).toHaveBeenCalledTimes(1);
});

it.each(["OPEN_PAYMENT", "OPEN_CHAT"])("does not open a session using an unrelated ID from %s", action => {
  expect(patientDestination({ data: { action }, entityId: "other" })?.href).toBe(ROUTES.PATIENT.HISTORY);
});

it("uses patient history to resolve a specific consultation", () => {
  expect(patientDestination({ entityType: "CONSULTATION", entityId: "abc",
    data: { action: "OPEN_CONSULTATION" } })?.href).toEqual({
    pathname: ROUTES.PATIENT.HISTORY, params: { step: "detail", consultationId: "abc" },
  });
  expect(patientDestination({ data: { action: "unknown" } })).toBeUndefined();
  expect(patientDestination({ data: { action: "OPEN_CHAT", consultationId: "../abc" } })?.href)
    .toBe(ROUTES.PATIENT.HISTORY);
});

it("keeps the switch locked while availability is being updated", () => {
  render(<PractitionerDashboardView isAvailable availabilityBusy />);
  expect(screen.getByTestId("switch-availability").props.disabled).toBe(true);
});
