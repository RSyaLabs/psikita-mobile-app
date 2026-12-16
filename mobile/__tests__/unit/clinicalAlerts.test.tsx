import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { cdssService, type CdssAlertDto } from "@/api/cdss.service";
import { ClinicalAlerts } from "@/features/session-results/ClinicalAlerts";
import { reviewSessionAlerts } from "@/features/session-results/alertReview";
import { followUpPayload } from "@/features/session-results/followUpDecision";

const mockRequest = jest.fn();
jest.mock("@/api/client", () => ({
  apiRequest: (url: string, options: {adapter: (value: unknown) => unknown}) =>
    mockRequest(url, options).then(options.adapter),
}));
const alert: CdssAlertDto = {
  id: "alert", patientId: "patient", consultationId: "session", severity: "CRITICAL",
  status: "OPEN", message: "Tinjau temuan sesi", createdAt: "2026-12-15T12:00:00Z",
};
const reason = "Tinjauan praktisi QA";
const saved = { ...alert, status: "ACKNOWLEDGED", acknowledgementReason: reason };
beforeEach(() => { mockRequest.mockReset(); });

it.each([
  { status: "UNVERIFIED" }, { id: " " }, { patientId: "another" }, { createdAt: "bad" },
  { message: " " }, { severity: undefined }, { consultationId: undefined },
])("rejects a malformed or foreign alert %j", async patch => {
  mockRequest.mockResolvedValue([{ ...alert, ...patch }]);
  await expect(cdssService.getPatientAlerts(alert.patientId)).rejects.toThrow();
});
it("refuses duplicate alerts but accepts an explicitly empty list", async () => {
  mockRequest.mockResolvedValueOnce([alert, alert]).mockResolvedValueOnce([]);
  await expect(cdssService.getPatientAlerts("patient")).rejects.toThrow();
  await expect(cdssService.getPatientAlerts("patient")).resolves.toEqual([]);
});
it("checks the patient, the exact session, severity and open status", () => {
  const check = (data?: CdssAlertDto[]) => reviewSessionAlerts(data, "patient", "session");
  expect(check().valid).toBe(false);
  expect(check([{ ...alert, patientId: "another" }]).valid).toBe(false);
  expect(check([{ ...alert, consultationId: "other" }, { ...alert, consultationId: null }]).alerts).toEqual([]);
  expect(check([{ ...alert, severity: "HIGH" }]).blocked).toBe(false);
  expect(check([alert]).blocked).toBe(true);
  expect(check([{ ...alert, status: "ACKNOWLEDGED" }])).toMatchObject({ blocked: false, requiresReason: true });
});
it.each([{ consultationId: "wrong" }, { id: "other" }, { patientId: "other" },
  { status: "OPEN" }, { severity: "LOW" }, { acknowledgementReason: "other" }])(
  "requires confirmation for the reviewed alert and reason %j", async patch => {
    mockRequest.mockResolvedValue({ ...saved, ...patch });
    await expect(cdssService.acknowledgeAlert(alert, reason)).rejects.toThrow();
  });
it("never supplies an automatic reason or acknowledges a closed alert", async () => {
  for (const text of [" ", "x".repeat(2001)]) {
    await expect(cdssService.acknowledgeAlert(alert, text)).rejects.toThrow();
  }
  await expect(cdssService.acknowledgeAlert({ ...alert, status: "RESOLVED" }, reason)).rejects.toThrow();
  expect(mockRequest).not.toHaveBeenCalled();
});
it("sends one reviewed reason and refreshes the list after confirmation", async () => {
  mockRequest.mockResolvedValue(saved);
  const refresh = jest.fn().mockResolvedValue({});
  render(<ClinicalAlerts alerts={[alert]} refresh={refresh} disabled={false} loading={false} failed={false} />);
  const press = () => fireEvent.press(screen.getByText("Saya sudah meninjau peringatan"));
  press();
  expect(mockRequest).not.toHaveBeenCalled();
  fireEvent.changeText(screen.getByLabelText("Alasan konfirmasi peringatan"), "  " + reason + "  ");
  act(() => { press(); press(); });
  await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  expect(mockRequest).toHaveBeenCalledTimes(1);
  expect(mockRequest).toHaveBeenCalledWith("/cdss/alerts/alert/acknowledge", expect.objectContaining({
    method: "POST", body: JSON.stringify({ resolutionNote: reason }),
  }));
});
it("restores the review action and retains input after a failed refresh", async () => {
  mockRequest.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(saved);
  const refresh = jest.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue({});
  render(<ClinicalAlerts alerts={[alert]} refresh={refresh} disabled={false} loading={false} failed={false} />);
  fireEvent.changeText(screen.getByLabelText("Alasan konfirmasi peringatan"), reason);
  fireEvent.press(screen.getByText("Saya sudah meninjau peringatan"));
  await screen.findByText(/Konfirmasi belum tersimpan/);
  expect(screen.getByDisplayValue(reason)).toBeTruthy();
  fireEvent.press(await screen.findByText("Saya sudah meninjau peringatan"));
  await waitFor(() => expect(refresh).toHaveBeenCalledTimes(2));
  expect(mockRequest).toHaveBeenCalledTimes(2);
});
it("checks the decision and reason separately from acknowledgement", () => {
  const draft = { required: false, days: "", reason: "123456789" };
  expect(followUpPayload(draft, true)).toBeNull();
  expect(followUpPayload({ ...draft, reason: " 1234567890 " }, true)).toEqual({ required: false, reason: "1234567890" });
  expect(followUpPayload({ ...draft, required: true, durationMinutes: 30, days: "61" }, false)).toBeNull();
  expect(followUpPayload({ ...draft, required: true, durationMinutes: 60, days: "60" }, false))
    .toEqual({ required: true, durationMinutes: 60, windowDays: 60 });
});

it("enforces the staging limit on a reason to decline follow-up, including restored drafts", () => {
  const draft = { required: false, days: "", reason: "a".repeat(500) };
  expect(followUpPayload(draft, true)).toEqual({ required: false, reason: draft.reason });
  expect(followUpPayload({ ...draft, reason: draft.reason + "a" }, true)).toBeNull();
});
