import { renderHook } from "@testing-library/react-native";
import { useConsultationEntry } from "@/features/dashboard/useConsultationEntry";
import { patientEntry, patientIntent } from "@/features/auth/loginRoute";
import { ROUTES } from "@/constants/routes";
import { mockRouter } from "../../jest.setup";

jest.mock("@react-navigation/native", () => ({ useIsFocused: () => true }));
const router = jest.requireMock("expo-router");

beforeEach(() => {
  jest.clearAllMocks();
  const route = patientEntry("consultation");
  expect(route).toEqual({ pathname: ROUTES.PATIENT.DASHBOARD, params: { startConsultation: "1" } });
  jest.spyOn(router, "useLocalSearchParams").mockReturnValue(typeof route === "string" ? {} : route.params);
});
afterEach(() => jest.restoreAllMocks());

it("waits for dashboard checks and opens intake only once", () => {
  const { rerender } = renderHook(useConsultationEntry, { initialProps: { loading: true, eligible: false } });
  expect(mockRouter.push).not.toHaveBeenCalled();
  rerender({ loading: false, eligible: true });
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: ROUTES.PATIENT.TRIAGE, params: { mode: "consultation" } });
  rerender({ loading: false, eligible: true });
  expect(mockRouter.push).toHaveBeenCalledTimes(1);
});

it("consumes blocked requests without opening intake on a later refresh", () => {
  const { rerender } = renderHook(useConsultationEntry, { initialProps: { loading: false, eligible: false } });
  expect(mockRouter.setParams).toHaveBeenCalledWith({ startConsultation: undefined });
  rerender({ loading: false, eligible: true });
  expect(mockRouter.push).not.toHaveBeenCalled();
  expect(patientIntent("/unexpected")).toBeUndefined();
});
