import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
const Router = jest.requireMock("expo-router") as typeof import("expo-router");
import { mockRouter } from "../../jest.setup";
import { patientService } from "@/api/patient.service";
import { PatientDocuments } from "@/features/session-results/PatientDocuments";
import { redemptionCode } from "@/features/session-results/prescription";
import { referralAdapter } from "@/api/adapters/prescription";
import { prescriptionService } from "@/api/prescription.service";
import { ROUTES } from "@/constants/routes";
import PrescriptionScreen from "../../app/(patient)/patient/prescription";

jest.mock("@react-navigation/native", () => ({ useIsFocused: () => true }));
jest.mock("@/hooks/useApiQueries", () => jest.requireActual("@/hooks/queries/patient"));

const result = {
  consultationId: "session-one",
  practitionerName: "Praktisi QA",
  sessionDate: "2026-01-01T00:00:00Z",
  patientFacingAdvice: "Saran sesi ini",
  prescriptionStatus: "ACTIVE" as const,
  prescriptionCode: null,
};

afterEach(() => jest.restoreAllMocks());

it("opens the matching result detail and retrieves a code omitted from the list", async () => {
  const list = jest.spyOn(patientService, "getMyResults").mockResolvedValue([result]);
  const detail = jest.spyOn(patientService, "getResultDetail")
    .mockResolvedValue({ ...result, prescriptionCode: "token-qa" });
  const params = jest.spyOn(Router, "useLocalSearchParams").mockReturnValue({});
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const documents = render(<PatientDocuments result={result} />);
  fireEvent.press(screen.getByText("Lihat resep sesi ini"));
  expect(mockRouter.push).toHaveBeenCalledWith(expect.objectContaining({
    params: { consultationId: result.consultationId },
  }));
  documents.unmount();
  const tree = () => <QueryClientProvider client={client}><PrescriptionScreen /></QueryClientProvider>;
  const screenView = render(tree());
  fireEvent.press(await screen.findByText("Lihat kode tebus"));
  expect(detail).not.toHaveBeenCalled();
  params.mockReturnValue({ consultationId: result.consultationId });
  screenView.rerender(tree());
  await waitFor(() => expect(screen.getByText(/Kode tebus apotek: token-qa/)).toBeTruthy());
  expect(detail).toHaveBeenCalledWith(result.consultationId, expect.anything());
  expect(list).toHaveBeenCalledTimes(1);
  screenView.unmount();
  client.clear();
});

it("never displays another consultation's code or an inactive or expired code", () => {
  const issued = { ...result, prescriptionCode: "code" };
  expect(redemptionCode(issued, "other")).toBeUndefined();
  for (const prescriptionStatus of ["CLAIMED", "EXPIRED", "USED", "REVOKED"] as const) {
    expect(redemptionCode({ ...issued, prescriptionStatus }, result.consultationId)).toBeUndefined();
  }
  for (const prescriptionExpiresAt of ["invalid", "2025-01-01"]) {
    expect(redemptionCode({ ...issued, prescriptionExpiresAt }, result.consultationId,
      Date.UTC(2026, 0, 1))).toBeUndefined();
  }
});

it("does not request a code from a direct link to an unpublished session", async () => {
  jest.spyOn(patientService, "getMyResults").mockResolvedValue([result]);
  const detail = jest.spyOn(patientService, "getResultDetail").mockResolvedValue(result);
  jest.spyOn(Router, "useLocalSearchParams").mockReturnValue({ consultationId: "unpublished" });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const view = render(<QueryClientProvider client={client}><PrescriptionScreen /></QueryClientProvider>);
  expect(await screen.findByText("Belum Ada Resep Digital Aktif")).toBeTruthy();
  expect(detail).not.toHaveBeenCalled();
  view.unmount();
  client.clear();
});

it("links sent referrals without a PDF URL to the patient referral screen and filters unpublished statuses", async () => {
  const doc = render(
    <PatientDocuments
      result={{
        ...result,
        prescriptionStatus: undefined,
        referral: {
          referralId: "ref-1",
          status: "SENT",
          destinationFacilityName: "RS Jiwa QA",
          letterUrl: null,
        },
      }}
    />,
  );
  fireEvent.press(screen.getByText("Lihat detail rujukan"));
  expect(mockRouter.push).toHaveBeenCalledWith({
    pathname: ROUTES.PATIENT.REFERRAL,
    params: { consultationId: result.consultationId, referralId: "ref-1" },
  });
  doc.unmount();

  const multiDoc = render(
    <PatientDocuments
      result={{
        ...result,
        prescriptionStatus: undefined,
        referral: {
          referralId: "ref-1",
          status: "SENT",
          destinationFacilityName: "RS Jiwa Satu",
          letterUrl: null,
        },
        referrals: [
          {
            referralId: "ref-2",
            status: "SENT",
            destinationFacilityName: "RS Jiwa Dua",
            letterUrl: null,
          },
        ],
      }}
    />,
  );
  const referralButtons = screen.getAllByText("Lihat detail rujukan");
  expect(referralButtons).toHaveLength(2);
  fireEvent.press(referralButtons[1]);
  expect(mockRouter.push).toHaveBeenLastCalledWith({
    pathname: ROUTES.PATIENT.REFERRAL,
    params: { consultationId: result.consultationId, referralId: "ref-2" },
  });
  multiDoc.unmount();

  const mapped = referralAdapter({
    id: "ref-1",
    consultationId: result.consultationId,
    destinationInstitutionId: "inst-1",
    currentStatus: "SENT",
    reason: { id: "reason-uuid", name: "Evaluasi psikiatri lanjutan", description: "Butuh evaluasi medis" },
    histories: [],
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  });
  expect(mapped.reasonName).toBe("Evaluasi psikiatri lanjutan");
  expect(mapped.icd10Code).toBeUndefined();

  const originalFetch = global.fetch;
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    headers: { get: (k: string) => (k === "content-type" ? "application/json" : null) },
    json: async () => [
      {
        id: "ref-pending",
        consultationId: result.consultationId,
        destinationInstitutionId: "inst-1",
        currentStatus: "PENDING_PSYCHIATRIST_VALIDATION",
        reason: { id: "r1", name: "Pending" },
        histories: [],
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
    ],
  });
  try {
    const res = await prescriptionService.getReferralByConsultation(result.consultationId);
    expect(res).toBeNull();
  } finally {
    global.fetch = originalFetch;
  }

  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    headers: { get: (k: string) => (k === "content-type" ? "application/json" : null) },
    json: async () => [
      {
        id: "ref-1",
        consultationId: result.consultationId,
        destinationInstitutionId: "inst-1",
        currentStatus: "SENT",
        reason: { id: "r1", name: "Rujukan Pertama" },
        histories: [],
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
      {
        id: "ref-2",
        consultationId: result.consultationId,
        destinationInstitutionId: "inst-2",
        currentStatus: "ACCEPTED",
        reason: { id: "r2", name: "Rujukan Kedua" },
        histories: [],
        createdAt: "2026-01-02T00:00:00Z",
        updatedAt: "2026-01-02T00:00:00Z",
      },
    ],
  });
  try {
    expect(await prescriptionService.getReferralByConsultation("other", undefined, "ref-2")).toBeNull();
    expect(await prescriptionService.getReferralByConsultation(result.consultationId)).toBeNull();
    const second = await prescriptionService.getReferralByConsultation(
      result.consultationId,
      undefined,
      "ref-2",
    );
    expect(second?.id).toBe("ref-2");
    expect(second?.reasonName).toBe("Rujukan Kedua");

    const unknown = await prescriptionService.getReferralByConsultation(
      result.consultationId,
      undefined,
      "ref-missing",
    );
    expect(unknown).toBeNull();
  } finally {
    global.fetch = originalFetch;
  }
});
