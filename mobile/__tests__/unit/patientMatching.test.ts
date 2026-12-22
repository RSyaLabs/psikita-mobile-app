import { createElement } from "react";
import { WaitingPanel } from "@/features/matching/WaitingPanel";
import { act, fireEvent, render, renderHook, waitFor } from "@testing-library/react-native";
import { useMatching } from "@/features/matching/useMatching";
import { ROUTES } from "@/constants/routes";
import { ApiError } from "@/api/client";
import { mockRouter } from "../../jest.setup";

const mockGetSession = jest.fn();
const mockGetOrder = jest.fn();
const mockCancel = jest.fn();
const mockToast = jest.fn();
const ticket = { id: "ticket", status: "CLAIMED", triageId: "triage", patientId: "patient", assignedPractitionerId: "doc" };
const session = { id: "session", status: "WAITING", warRoomMatchingRequestId: "ticket", practitionerId: "doc", patientId: "patient" };
const paid = { consultationId: "session", orderType: "INITIAL", paymentStatus: "PAID" };
function query<T>(data: T) {
  return { data, refetch: jest.fn(async () => ({ data, isSuccess: true })) };
}
const mockRoom = query({ matchingRequestId: "ticket", status: "CLAIMED" });
let mockDetail = query(ticket);
let mockSessions = query([session]);
jest.mock("@react-navigation/native", () => ({ useIsFocused: () => true }));
jest.mock("@/components/ui", () => ({ ...jest.requireActual("@/components/ui"), useToast: () => ({ show: mockToast }) }));
jest.mock("@/api", () => ({
  consultationService: { getById: (...args: unknown[]) => mockGetSession(...args) },
  paymentService: { getCurrentBillingOrder: (...args: unknown[]) => mockGetOrder(...args) },
  matchingService: { cancelMatchingRequest: (...args: unknown[]) => mockCancel(...args) },
}));
jest.mock("@/hooks/useApiQueries", () => ({
  useWaitingRoomStatus: () => mockRoom, useMatchingRequest: () => mockDetail,
  usePatientConsultations: () => mockSessions, usePractitioner: () => ({}),
  useWarRoomRealtimeSync: jest.fn(), useStartDiditVerification: () => ({}),
}));
beforeEach(() => {
  jest.clearAllMocks();
  mockDetail = query(ticket);
  mockSessions = query([session]);
  mockGetOrder.mockResolvedValue(paid);
});
it.each([
  ["PAID", ROUTES.PATIENT.CHAT_ROOM],
  ["PENDING", ROUTES.PATIENT.CHECKOUT],
  ["404", ROUTES.PATIENT.CHECKOUT],
  ["ACTIVE", ROUTES.PATIENT.CHAT_ROOM],
])("routes the allocated session for %s", async (status, pathname) => {
  if (status === "ACTIVE") mockSessions = query([{ ...session, status }]);
  if (status === "404") mockGetOrder.mockRejectedValue(new ApiError("Missing", 404));
  else mockGetOrder.mockResolvedValue({ ...paid, paymentStatus: status });
  const { result } = renderHook(useMatching);
  await act(async () => { await result.current.handleContinue(); });
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname, params: { consultationId: "session" } });
  if (status === "ACTIVE") expect(mockGetOrder).not.toHaveBeenCalled();
});
it.each(["500", "extension", "other", "ambiguous", "changed"])("blocks %s", async reason => {
  if (reason === "500") mockGetOrder.mockRejectedValue(new ApiError("Failure", 500));
  if (reason === "extension") mockGetOrder.mockResolvedValue({ ...paid, orderType: "EXTENSION" });
  if (reason === "other") mockGetOrder.mockResolvedValue({ ...paid, consultationId: "old" });
  if (reason === "ambiguous") mockSessions = query([session, { ...session, id: "other" }]);
  const { result } = renderHook(useMatching);
  if (reason === "changed") mockDetail.refetch.mockResolvedValue({ data: { ...ticket, patientId: "other" }, isSuccess: true });
  await act(async () => { await result.current.handleContinue(); });
  expect(mockRouter.push).not.toHaveBeenCalled();
  expect(mockToast).toHaveBeenCalled();
});
it.each(["close", "unmount"])("discards late billing after %s and prevents concurrent actions", async reason => {
  let finish!: (order: typeof paid) => void;
  mockGetOrder.mockReturnValue(new Promise(resolve => { finish = resolve; }));
  const { result, rerender, unmount } = renderHook(useMatching);
  let pending!: Promise<void>;
  act(() => {
    pending = result.current.handleContinue();
    void result.current.handleContinue();
    void result.current.handleCancelMatching();
  });
  await waitFor(() => expect(mockGetOrder).toHaveBeenCalledTimes(1));
  expect(mockCancel).not.toHaveBeenCalled();
  if (reason === "close") {
    mockDetail = query({ ...ticket, status: "CANCELLED" });
    rerender({});
  } else unmount();
  await act(async () => { finish(paid); await pending; });
  expect(mockRouter.push).not.toHaveBeenCalled();
});

it("opens checkout after verifying a staging summary with missing identifiers", async () => {
  const createdAt = "2026-12-16T04:31:20Z";
  mockDetail = query({ ...ticket, createdAt: "2026-12-16T04:30:59Z" });
  mockSessions = query([{ ...session, createdAt, patientId: "", warRoomMatchingRequestId: "" }]);
  mockGetSession.mockResolvedValue({ ...session, createdAt, warRoomMatchingRequestId: null });
  mockGetOrder.mockResolvedValue({ ...paid, paymentStatus: "PENDING" });
  const { result } = renderHook(useMatching);
  await act(async () => { await result.current.handleContinue(); });
  expect(mockGetSession).toHaveBeenCalledTimes(1);
  expect(mockRouter.push).toHaveBeenCalledWith({
    pathname: ROUTES.PATIENT.CHECKOUT, params: { consultationId: session.id },
  });
});

it("opens BPJS eligibility for an unpaid BPJS order", async () => {
  mockGetOrder.mockResolvedValue({ ...paid, paymentStatus: "PENDING", payerType: "BPJS" });
  const { result } = renderHook(useMatching);
  await act(async () => { await result.current.handleContinue(); });
  expect(mockRouter.push).toHaveBeenCalledWith({
    pathname: ROUTES.PATIENT.PAYMENT_BPJS, params: { consultationId: session.id },
  });
});

it("returns home without cancelling the search", () => {
  const { result } = renderHook(useMatching);
  const view = render(createElement(WaitingPanel, result.current));
  expect(view.getByText(/Status diperbarui otomatis/)).toBeTruthy();
  fireEvent.press(view.getByText("Kembali ke Beranda"));
  expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.PATIENT.DASHBOARD);
  expect(mockCancel).not.toHaveBeenCalled();
});
