import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { mockRouter } from "../../jest.setup";
import PatientRefundsScreen from "../../app/(patient)/patient/refunds";

const mockSubmit = jest.fn();
const mockOrder = jest.fn();
const mockCases = jest.fn();
jest.mock("@/api/payment.service", () => ({
  paymentService: { getCurrentBillingOrder: () => mockOrder() },
}));
jest.mock("@/api/refund.service", () => ({
  refundService: { getRefundCases: () => mockCases() },
}));
jest.mock("@/hooks/useApiQueries", () => ({
  useRequestRefundMutation: () => ({ mutateAsync: mockSubmit }),
  useRefundCaseQuery: () => ({}),
}));
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({ consultationId: "session" }),
}));

const order = {
  id: "first", consultationId: "session", paymentId: "01ARZ3NDEKTSV4RRFFQ69G5FAV",
  orderType: "INITIAL", paymentStatus: "PAID", payerType: "SELF_PAY", totalAmount: 150000,
};
function showRefunds() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })}>
    <PatientRefundsScreen />
  </QueryClientProvider>);
}

it("blocks a submission if a different transaction becomes current", async () => {
  mockOrder.mockResolvedValueOnce(order).mockResolvedValue({
    ...order, id: "extension", orderType: "EXTENSION", paymentId: "01ARZ3NDEKTSV4RRFFQ69G5FAW",
  });
  mockCases.mockResolvedValue({ items: [] });
  showRefunds();
  fireEvent.press(await screen.findByText("Pilih transaksi ini"));
  expect(screen.getByText(/Konsultasi awal/)).toBeTruthy();
  fireEvent.press(screen.getByTestId("btn-kirim-pengajuan"));
  await waitFor(() => expect(screen.getByText(/Perpanjangan/)).toBeTruthy());
  expect(mockSubmit).not.toHaveBeenCalled();
});

it("opens a previous request by case ID without a second submission", async () => {
  mockOrder.mockResolvedValue(order);
  mockCases.mockResolvedValue({ items: [{ id: "case", paymentId: order.paymentId, status: "REQUESTED" }] });
  showRefunds();
  fireEvent.press(await screen.findByText("Lihat status pengajuan"));
  expect(mockRouter.push).toHaveBeenCalledWith(expect.objectContaining({
    params: { step: "status", caseId: "case", paymentId: order.paymentId },
  }));
  expect(mockSubmit).not.toHaveBeenCalled();
});
