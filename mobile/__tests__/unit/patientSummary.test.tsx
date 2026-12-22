import { ROUTES } from "@/constants/routes";
import { mockRouter } from "../../jest.setup";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { patientService } from "@/api/patient.service";
import { queryKeys } from "@/hooks/useQueryKeys";
import SessionSummaryScreen from "../../app/(patient)/patient/session-summary";

const Router = jest.requireMock("expo-router") as typeof import("expo-router");
jest.mock("@react-navigation/native", () => ({ useIsFocused: () => true }));
jest.mock("@/hooks/useApiQueries", () => ({
  usePatientResults: jest.requireActual("@/hooks/queries/patient").usePatientResults,
  usePatientConsultations: () => ({ data: [{ id: "new", practitionerName: "Nama lama", note: "Rahasia" }] }),
  useMyFollowUps: () => ({ data: [] }),
}));

const published = {
  consultationId: "new", practitionerName: "Praktisi QA", sessionDate: "2026-12-15T12:00:00Z",
  patientFacingAdvice: "Saran sesi baru", clinicalNotes: "Rahasia",
  referral: { referralId: "ref", status: "SENT", internalNote: "Rahasia" },
};

function open(id: string | string[] = "new") {
  jest.spyOn(Router, "useLocalSearchParams").mockReturnValue({ consultationId: id, step: "result" });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  render(<QueryClientProvider client={client}><SessionSummaryScreen /></QueryClientProvider>);
  return client;
}

function respond(items: unknown[]) {
  (global.fetch as jest.Mock).mockResolvedValueOnce({
    ok: true, status: 200, headers: new Headers({ "content-type": "application/json" }),
    json: async () => items,
  });
}

afterEach(() => jest.restoreAllMocks());

it("renders only the requested published session and strips private fields before caching", async () => {
  respond([{ ...published, consultationId: "old", patientFacingAdvice: "Saran lama" }, published]);
  const client = open();
  expect(await screen.findByText("Saran sesi baru")).toBeTruthy();
  expect(screen.queryByText("Saran lama")).toBeNull();
  expect(screen.queryByText("Rahasia")).toBeNull();
  const data = client.getQueryData(queryKeys.patient.results());
  expect(JSON.stringify(data)).not.toContain("Rahasia");
});

it("keeps other sessions hidden while the requested result is pending", async () => {
  respond([{ ...published, consultationId: "old" }]);
  const client = open();
  await waitFor(() => expect(client.getQueryState(queryKeys.patient.results())?.status).toBe("success"));
  expect(screen.queryByText("Hasil siap dibaca")).toBeNull();
  expect(screen.getByText("Lihat hasilnya nanti di menu Sesi.")).toBeTruthy();
  fireEvent.press(screen.getByText("Buka daftar sesi"));
  expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.PATIENT.HISTORY);
  expect(screen.getByText("Hasil sedang disusun")).toBeTruthy();
  expect(screen.queryByText("Saran sesi baru")).toBeNull();
});

it("displays an empty advice state for the Core placeholder, preserving documents", async () => {
  respond([{ ...published, patientFacingAdvice: "Konsultasi telah selesai. Terapkan saran yang telah didiskusikan selama sesi." }]);
  open();
  expect(await screen.findByText("Belum ada saran dari praktisi.")).toBeTruthy();
  expect(screen.getByText("Surat rujukan")).toBeTruthy();
});

it("retries a failed results query without showing private notes", async () => {
  jest.spyOn(patientService, "getMyResults").mockRejectedValueOnce(new Error("HTTP 500")).mockResolvedValueOnce([published]);
  open();
  fireEvent.press(await screen.findByText("Coba lagi"));
  expect(await screen.findByText("Saran sesi baru")).toBeTruthy();
});

it("does not choose between multiple route ids", () => {
  const request = jest.spyOn(patientService, "getMyResults");
  open(["new", "old"]);
  expect(screen.getByText("Sesi tidak ditemukan")).toBeTruthy();
  expect(screen.queryByText("Sesi selesai")).toBeNull();
  expect(request).not.toHaveBeenCalled();
  expect(screen.queryByText("Saran sesi baru")).toBeNull();
});

it("polls past earlier results and stops once this session is published", async () => {
  jest.useFakeTimers();
  try {
    const load = jest.spyOn(patientService, "getMyResults")
      .mockResolvedValueOnce([{ ...published, consultationId: "old" }])
      .mockResolvedValue([published]);
    const client = open();
    await waitFor(() => expect(client.getQueryState(queryKeys.patient.results())?.status).toBe("success"));
    expect(screen.getByText("Hasil sedang disusun")).toBeTruthy();
    await act(async () => { await jest.advanceTimersByTimeAsync(5100); });
    expect(await screen.findByText("Saran sesi baru")).toBeTruthy();
    await act(async () => { await jest.advanceTimersByTimeAsync(30000); });
    expect(load).toHaveBeenCalledTimes(2);
  } finally {
    jest.useRealTimers();
  }
});

it.each(["PENDING_INSTITUTION_APPROVAL", "PENDING_PSYCHIATRIST_VALIDATION", "REJECTED", "CANCELLED"])(
  "does not expose letters outside the patient visibility contract (%s)", async status => {
    respond([{ ...published, referral: {
      referralId: "ref", status, letterUrl: "https://example.org/letter.pdf",
    } }]);
    open();
    expect(await screen.findByText("Saran sesi baru")).toBeTruthy();
    expect(screen.queryByText("Buka surat rujukan")).toBeNull();
    expect(screen.queryByText("Surat rujukan")).toBeNull();
  });

it.each(["SENT", "ACCEPTED", "COMPLETED"])("shows one copy of each published referral (%s)", async status => {
  const referral = { referralId: "ref", status, letterUrl: "https://example.org/letter.pdf" };
  respond([{ ...published, referral, referrals: [referral] }]);
  open();
  expect(await screen.findByText("Buka surat rujukan")).toBeTruthy();
  expect(screen.getAllByText("Surat rujukan")).toHaveLength(1);
});
