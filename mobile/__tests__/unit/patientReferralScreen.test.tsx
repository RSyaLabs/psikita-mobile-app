import React from "react";
import { Share, Linking } from "react-native";
import { fireEvent, render, waitFor } from "@testing-library/react-native";

const mockBack = jest.fn();
let mockParams: { consultationId?: string; referralId?: string } = {
  consultationId: "cons-1",
  referralId: "ref-2",
};
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: mockBack, canGoBack: () => true }),
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (cb: () => void | (() => void)) => {
    const React = require("react");
    React.useEffect(() => cb(), [cb]);
  },
}));

const mockRefetch = jest.fn();
let mockReferralQuery: {
  data: any;
  isLoading: boolean;
  isError: boolean;
  refetch: jest.Mock;
} = {
  data: null,
  isLoading: false,
  isError: false,
  refetch: mockRefetch,
};
let mockFacilitiesData: any[] | undefined = undefined;
const mockUseReferral = jest.fn((_consultationId?: string, _referralId?: string) => mockReferralQuery);

jest.mock("@/hooks/useApiQueries", () => ({
  useReferral: (consultationId?: string, referralId?: string) => mockUseReferral(consultationId, referralId),
  useNearestFacilities: () => ({ data: mockFacilitiesData }),
}));

import ReferralScreen from "../../app/(patient)/patient/referral";
import { ReferralSatuSehatCard } from "../../src/components/patient/referral/ReferralSatuSehatCard";

beforeEach(() => {
  mockParams = { consultationId: "cons-1", referralId: "ref-2" };
  mockReferralQuery = { data: null, isLoading: false, isError: false, refetch: mockRefetch };
  mockFacilitiesData = undefined;
  jest.clearAllMocks();
});

describe("Items 2 & 3 (P0): Patient Referral Screen Truthfulness & Routing", () => {
  it("passes referralId to useReferral and shows loading state without flashing false alert banner", () => {
    mockReferralQuery = { data: null, isLoading: true, isError: false, refetch: mockRefetch };
    const view = render(<ReferralScreen />);

    expect(mockUseReferral).toHaveBeenCalledWith("cons-1", "ref-2");
    expect(view.getByText("Memuat detail rujukan")).toBeTruthy();
    expect(view.queryByText("Perlu pemeriksaan lanjutan")).toBeNull();
  });

  it("shows empty state cleanly without false banner when no referral exists", () => {
    mockParams = { consultationId: "cons-1", referralId: "ref-missing" };
    mockReferralQuery = { data: null, isLoading: false, isError: false, refetch: mockRefetch };
    const view = render(<ReferralScreen />);

    expect(view.getByText("Surat rujukan belum tersedia")).toBeTruthy();
    expect(view.queryByText("Perlu pemeriksaan lanjutan")).toBeNull();
  });

  it("shows error and retry action on access/network failure without fallback", () => {
    mockReferralQuery = { data: null, isLoading: false, isError: true, refetch: mockRefetch };
    const view = render(<ReferralScreen />);

    expect(view.getByText("Detail rujukan gagal dimuat")).toBeTruthy();
    expect(view.queryByText("Perlu pemeriksaan lanjutan")).toBeNull();
    fireEvent.press(view.getByText("Coba lagi"));
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it("never conflates referral reason with ICD-10 diagnosis, never fakes SATUSEHAT/BPJS link, and never shares plain text as official letter when letterUrl is absent", () => {
    const shareSpy = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" });
    mockReferralQuery = {
      data: {
        id: "ref-2",
        consultationId: "cons-1",
        destinationInstitutionId: "inst-rsj",
        currentStatus: "SENT",
        reasonName: "Evaluasi psikiatri lanjutan",
        reasonDescription: "Memerlukan asesmen lanjutan di RS rujukan",
        createdAt: "2026-12-16T00:00:00Z",
      },
      isLoading: false,
      isError: false,
      refetch: mockRefetch,
    };

    const view = render(<ReferralScreen />);
    expect(mockUseReferral).toHaveBeenCalledWith("cons-1", "ref-2");
    expect(view.getByText("Perlu pemeriksaan lanjutan")).toBeTruthy();
    expect(view.getByText(/Evaluasi psikiatri lanjutan/)).toBeTruthy();

    // Must never show reason text as Diagnosis ICD-10
    expect(view.queryByText("Diagnosa Indikasi Rujukan")).toBeNull();
    expect(view.queryByText(/Diagnosis ICD-10: Evaluasi/)).toBeNull();

    // Must never claim P-Care / V-Claim connected without server confirmation
    expect(view.queryByText(/Tersambung P-Care \/ V-Claim/i)).toBeNull();

    // Must never offer official PDF download / share plain text as "SURAT RUJUKAN MEDIS SERAPHANY" without letterUrl
    expect(view.queryByText("Simpan / Bagikan Surat Rujukan")).toBeNull();
    expect(view.getByText(/Surat rujukan PDF resmi belum diterbitkan/i)).toBeTruthy();
    expect(shareSpy).not.toHaveBeenCalled();
    shareSpy.mockRestore();
  });

  it("separates reason and ICD-10 when server provides both and opens verified https letterUrl", async () => {
    const openSpy = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    mockReferralQuery = {
      data: {
        id: "ref-2",
        consultationId: "cons-1",
        destinationInstitutionId: "inst-rsj",
        targetHospital: "RSJ Dr. Soeharto Heerdjan",
        targetDepartment: "Poli Psikiatri",
        currentStatus: "SENT",
        reasonName: "Evaluasi psikiatri lanjutan",
        reasonDescription: "Butuh evaluasi medis",
        icd10Code: "F32.1",
        icd10Description: "Moderate depressive episode",
        letterUrl: "https://cdn.example.test/referrals/ref-2.pdf",
        bpjsCovered: true,
        qrCodeUrl: "https://cdn.example.test/qr/ref-2",
        createdAt: "2026-12-16T00:00:00Z",
      },
      isLoading: false,
      isError: false,
      refetch: mockRefetch,
    };

    const view = render(<ReferralScreen />);
    expect(view.getByText("RSJ Dr. Soeharto Heerdjan")).toBeTruthy();
    expect(view.getByText("Alasan Rujukan")).toBeTruthy();
    expect(view.getByText(/Evaluasi psikiatri lanjutan — Butuh evaluasi medis/)).toBeTruthy();
    expect(view.getByText("Diagnosis ICD-10")).toBeTruthy();
    expect(view.getByText("F32.1 (Moderate depressive episode)")).toBeTruthy();

    fireEvent.press(view.getByText("Buka surat rujukan resmi"));
    await waitFor(() => {
      expect(openSpy).toHaveBeenCalledWith("https://cdn.example.test/referrals/ref-2.pdf");
    });
    openSpy.mockRestore();
  });

  it("ReferralSatuSehatCard defaults to unconfirmed status rather than connected", () => {
    const card = render(<ReferralSatuSehatCard />);
    expect(card.queryByText(/Tersambung/i)).toBeNull();
    expect(card.getByText(/Belum terkonfirmasi dari server/i)).toBeTruthy();
  });
});

it.each([
  { consultationId: "other" },
  { id: "other" },
  { currentStatus: undefined },
])("hides an unverified referral %#", overrides => {
  mockReferralQuery.data = {
    id: "ref-2", consultationId: "cons-1", currentStatus: "SENT",
    reasonName: "Isi privat", letterUrl: "https://example.test/ref.pdf", ...overrides,
  };
  const view = render(<ReferralScreen />);
  expect(view.queryByText("Isi privat")).toBeNull();
  expect(view.queryByText("Buka surat rujukan resmi")).toBeNull();
});

it("does not present internal referral IDs or unlocated facilities to patients", () => {
  mockReferralQuery.data = {
    id: "ref-2", consultationId: "cons-1", currentStatus: "SENT",
    destinationInstitutionId: "fac-internal", reasonName: "Alasan QA",
  };
  mockFacilitiesData = [{ name: "Fasilitas jauh", id: "other", distanceKm: 1 }];
  const view = render(<ReferralScreen />);
  expect(view.queryByText(/fac-internal|ref-2|Fasilitas jauh/)).toBeNull();
  expect(view.getByText("Terkirim")).toBeTruthy();
});
