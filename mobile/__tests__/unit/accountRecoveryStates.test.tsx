import { act, fireEvent, render, renderHook } from "@testing-library/react-native";
import { mockRouter } from "../../jest.setup";
import { ApiError } from "@/api/response";
import { authService } from "@/api/auth.service";
import { OtpDigitInput } from "@/components/auth/OtpDigitInput";
import { usePasswordReset } from "@/features/auth/reset/usePasswordReset";
import { registrationError, verificationState } from "@/features/onboarding/verificationState";
import { NotificationListView } from "@/components/patient/notifications/NotificationListView";
import { readPersistedSession } from "@/providers/persistedSession";

const mockAccept = jest.fn();
jest.mock("@/hooks/useAuth", () => ({
  ...jest.requireActual("@/hooks/useAuth"),
  useAuth: () => ({ acceptSession: mockAccept, beginAuthAttempt: () => ({ id: 1, epoch: 0 }) }),
}));
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useFocusEffect: (callback: () => void) => require("react").useEffect(callback, [callback]),
  useLocalSearchParams: () => ({ email: "otp@example.org", mode: "otp" }),
}));

it("ignores duplicate OTP submits and discards the response after Back", async () => {
  let finish!: () => void;
  const verify = jest.spyOn(authService, "verifyOtp").mockImplementationOnce(() =>
    new Promise(resolve => { finish = () => resolve({ accessToken: "test", refreshToken: "test" }); }));
  const { result } = renderHook(usePasswordReset);
  act(() => result.current.setOtp("123456"));
  await act(async () => {
    const first = result.current.handleVerifyOtp();
    await result.current.handleVerifyOtp();
    result.current.handleBack();
    finish();
    await first;
  });
  expect(verify).toHaveBeenCalledTimes(1);
  expect(mockAccept).not.toHaveBeenCalled();
  expect(mockRouter.replace).not.toHaveBeenCalled();
  verify.mockRestore();
});

it("supports editing and pasting in one labeled OTP field", () => {
  const change = jest.fn();
  const view = render(<OtpDigitInput value="123456" onChange={change} />);
  fireEvent.changeText(view.getByLabelText("Kode 6 digit"), "129456");
  expect(change).toHaveBeenCalledWith("129456");
});

it("keeps patient selection separate from practitioner ownership", () => {
  const user = { id: "1", email: "a@example.org", role: "patient", serverRole: "patient", hasPractitionerProfile: true, isActive: true };
  const session = { version: 1, manualRoleOverride: true, user };
  expect(readPersistedSession(JSON.stringify(session))).toEqual({ user, manualRoleOverride: true });
});

it("does not restart verification when status is uncertain or approved with no data", () => {
  const result = { isPending: false, isFetching: false, isError: false, data: { status: "NOT_STARTED" } };
  expect(verificationState(result)).toBe("new");
  expect(verificationState({ ...result, isError: true })).toBe("unknown");
  expect(verificationState({ ...result, isPending: true })).toBe("loading");
  expect(verificationState({ ...result, data: { status: "PENDING" } })).toBe("pending");
  expect(verificationState({ ...result, data: { status: "APPROVED" } })).toBe("verified");
});

it("limits 422 advice to the rejected field", () => {
  expect(registrationError(new ApiError("Invalid", 422, "", { field: "phoneNumber" }))).toMatch(/telepon/);
  expect(registrationError(new ApiError("Invalid", 422, "INVALID_HEALTH_INSURANCE_ID"))).toMatch(/BPJS/);
  expect(registrationError(new ApiError("Invalid", 422))).not.toMatch(/BPJS|rekam medis/);
});

it("keeps existing notifications visible and retries only the failed page", () => {
  const next = jest.fn();
  const view = render(<NotificationListView nextPageError isUnavailable onMore={next}
    items={[{ id: "1", title: "Pesan", subtitle: "Baru", category: "BARU" }]} />);
  expect(view.getByText("Pesan")).toBeTruthy();
  fireEvent.press(view.getByText("Coba lagi memuat halaman berikutnya"));
  expect(next).toHaveBeenCalledTimes(1);
});
