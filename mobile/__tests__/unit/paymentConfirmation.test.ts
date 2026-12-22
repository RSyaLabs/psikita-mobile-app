import { act, renderHook } from "@testing-library/react-native";
import { usePaymentStatus } from "@/features/payment/usePaymentStatus";
import { paymentService } from "@/api/payment.service";

const order = {
  id: "order", consultationId: "session", orderType: "INITIAL", payerType: "SELF_PAY",
  paymentStatus: "PENDING", paymentId: "payment", totalAmount: 78200,
};
const settled = {
  id: "payment", billingOrderId: "order", grossAmount: 78200, paymentType: "QRIS",
  status: "SUCCESS", transactionStatus: "SETTLEMENT",
} as const;
let mockOrder = order;
const mockRefetch = jest.fn();
const mockCreate = jest.fn();
const mockInvalidate = jest.fn();
jest.mock("@react-navigation/native", () => ({ useIsFocused: () => true }));
jest.mock("@tanstack/react-query", () => ({
  useQuery: ({ enabled }: { enabled: boolean }) => {
    if (enabled) throw new Error("Unexpected follow-up lookup for initial payment");
    return { fetchStatus: "idle" };
  },
  useQueryClient: () => ({ invalidateQueries: mockInvalidate }),
}));
jest.mock("@/features/payment/hooks/usePaymentPolling", () => ({ usePaymentPolling: jest.fn() }));
jest.mock("@/hooks/useApiQueries", () => ({
  usePractitioner: () => ({}),
  useCreatePayment: () => ({ mutateAsync: mockCreate }),
  usePaymentInvoice: () => ({}),
  useValidatedServerPaymentContext: () => ({
    context: { billingOrderId: mockOrder.id, consultationId: mockOrder.consultationId },
    billingOrder: mockOrder, refetch: mockRefetch,
  }),
}));

function payment(mode = "checking") {
  return renderHook(() => usePaymentStatus({
    params: { billingOrderId: "order", channelCode: "QRIS_NOBU", mode },
    consultationId: "session",
  }));
}
beforeEach(() => {
  jest.clearAllMocks();
  mockOrder = order;
  mockRefetch.mockImplementation(async () => ({ isSuccess: true, data: mockOrder }));
  jest.spyOn(paymentService, "syncPaymentStatus").mockResolvedValue(settled);
});
afterEach(() => jest.restoreAllMocks());

it("waits for Core after settlement without repeating gateway sync", async () => {
  const { result, rerender } = payment();
  const check = () => act(async () => { await result.current.handleCheckStatus({ silent: true }); });
  await check();
  expect(result.current.activeMode).toBe("checking");
  expect(result.current.canShowInvoice).toBe(false);
  await check();
  expect(paymentService.syncPaymentStatus).toHaveBeenCalledTimes(1);
  mockOrder = { ...order, paymentStatus: "PAID" };
  rerender({});
  await check();
  expect(result.current.activeMode).toBe("invoice");
  expect(result.current.canShowInvoice).toBe(true);
  expect(mockInvalidate).toHaveBeenCalledWith({ queryKey: ["consultations"] });
  expect(mockInvalidate).toHaveBeenCalledWith({ queryKey: ["followUps"] });
});

it.each([
  { id: "old" }, { paymentId: "another" }, { consultationId: "another" },
  { totalAmount: 100 }, { orderType: "EXTENSION" },
])("rejects an inconsistent paid order %j", async change => {
  const { result } = payment();
  mockRefetch.mockResolvedValueOnce({ isSuccess: true, data: { ...order, ...change, paymentStatus: "PAID" } });
  await act(async () => { await result.current.handleCheckStatus({ silent: true }); });
  expect(result.current.activeMode).toBe("failed");
  expect(paymentService.syncPaymentStatus).not.toHaveBeenCalled();
  expect(mockInvalidate).not.toHaveBeenCalled();
});

it("shares one in-flight check and ignores late responses after leaving", async () => {
  let resolve!: (value: unknown) => void;
  mockRefetch.mockReturnValueOnce(new Promise(done => { resolve = done; }));
  const { result, unmount } = payment();
  const check = result.current.handleCheckStatus;
  const first = check({ silent: true });
  await check({ silent: true });
  expect(mockRefetch).toHaveBeenCalledTimes(1);
  unmount();
  resolve({ isSuccess: true, data: { ...order, paymentStatus: "PAID" } });
  await first;
  expect(mockInvalidate).not.toHaveBeenCalled();
});

it("does not create a self-pay transaction for BPJS", () => {
  mockOrder = { ...order, paymentId: "", payerType: "BPJS", paymentStatus: "NOT_REQUIRED" };
  const { result } = payment("qris");
  expect(result.current.activeMode).toBe("failed");
  expect(mockCreate).not.toHaveBeenCalled();
});

it("observes the order while instructions are visible and stops once confirmed", async () => {
  const { usePaymentPolling } = jest.requireMock("@/features/payment/hooks/usePaymentPolling");
  jest.spyOn(paymentService, "getPaymentStatus").mockResolvedValue({
    ...settled, status: "PENDING", transactionStatus: "PENDING",
  });
  const view = payment("qris");
  await act(async () => {});
  expect(usePaymentPolling).toHaveBeenLastCalledWith("order", expect.any(Function));
  await act(async () => { await view.result.current.handleCheckStatus({ silent: true }); });
  expect(paymentService.syncPaymentStatus).not.toHaveBeenCalled();
  mockOrder = { ...order, paymentStatus: "PAID" };
  view.rerender({});
  await act(async () => { await view.result.current.handleCheckStatus({ silent: true }); });
  expect(view.result.current.activeMode).toBe("invoice");
  expect(usePaymentPolling).toHaveBeenLastCalledWith(undefined, expect.any(Function));
});

it("continues checking an expired instruction until the pending order is paid", async () => {
  const { usePaymentPolling } = jest.requireMock("@/features/payment/hooks/usePaymentPolling");
  mockOrder = Object.assign({}, order, { expiresAt: new Date(Date.now() - 5000).toISOString() });
  const { result, rerender } = payment("qris");
  expect(result.current.activeMode).toBe("expired");
  expect(usePaymentPolling).toHaveBeenLastCalledWith("order", expect.any(Function));
  await act(async () => { await result.current.handleCheckStatus({ silent: true }); });
  expect(paymentService.syncPaymentStatus).toHaveBeenCalledTimes(1);
  mockOrder = { ...order, paymentStatus: "PAID" };
  rerender({});
  await act(async () => { await result.current.handleCheckStatus({ silent: true }); });
  expect(result.current.canShowInvoice).toBe(true);
  expect(result.current.activeMode).toBe("invoice");
});
