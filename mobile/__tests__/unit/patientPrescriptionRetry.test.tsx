import { renderHook } from "@testing-library/react-native";
import { usePatientPrescriptions } from "@/features/prescription/usePatientPrescriptions";

const mockListRetry = jest.fn();
const mockDetailRetry = jest.fn();
const mockPublished = { consultationId: "current", prescriptionStatus: "ACTIVE" };

jest.mock("@react-navigation/native", () => ({ useIsFocused: () => true }));
jest.mock("@/hooks/useApiQueries", () => ({
  usePatientResults: () => ({
    data: [mockPublished], isSuccess: true, isFetching: false, refetch: mockListRetry,
  }),
  usePatientResultDetail: () => ({ isError: true, refetch: mockDetailRetry }),
}));

it("retries the failed detail for a published prescription", () => {
  const { result } = renderHook(() => usePatientPrescriptions("current"));
  expect(result.current.isError).toBe(true);
  result.current.retry();
  expect(mockDetailRetry).toHaveBeenCalledTimes(1);
  expect(mockListRetry).not.toHaveBeenCalled();
});
