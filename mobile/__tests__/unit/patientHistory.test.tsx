import { renderHook } from "@testing-library/react-native";
import { usePatientHistory } from "@/features/history/usePatientHistory";
import { mockRouter } from "../../jest.setup";

const mockResults = jest.fn();
const mockFocus = jest.fn();
jest.mock("@react-navigation/native", () => ({ useIsFocused: () => mockFocus() }));
jest.mock("@/hooks/useApiQueries", () => ({
  usePatientResults: (options: unknown) => mockResults(options),
  usePatientConsultations: () => ({ data: ["first", "next"].map(id => ({
    id, status: "FINISHED", createdAt: "2026-12-01T12:00:00Z", practitionerName: "Nama sebelumnya",
  })) }),
  useMyFollowUps: () => ({ data: [] }),
  usePractitioner: () => ({}),
  useValidatedServerPaymentContext: () => ({}),
}));
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({ step: "detail", consultationId: "next" }),
}));

it("only marks the published consultation ready and uses the result date and practitioner", () => {
  const sessionDate = "2026-12-15T10:20:30Z";
  mockFocus.mockReturnValue(true);
  mockResults.mockReturnValue({ data: [{ consultationId: "next", practitionerName: "Nama sesi", sessionDate }] });
  const { result, rerender } = renderHook(() => usePatientHistory());
  expect(result.current.completedSessionsList[0].resultAvailable).toBe(false);
  expect(result.current.selectedSession).toMatchObject({
    resultAvailable: true, date: new Date(sessionDate).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }), practitionerName: "Nama sesi",
  });
  expect(mockResults).toHaveBeenLastCalledWith({ enabled: true, waitForId: "next" });
  mockFocus.mockReturnValue(false);
  rerender({});
  expect(mockResults).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: false }));
});
