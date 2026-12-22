import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { mockRouter } from "../../jest.setup";
import { ROUTES } from "@/constants/routes";
import ChatRoomScreen from "@/features/consultation/patient/ChatRoomScreen";
import CheckoutScreen from "@/features/payment/CheckoutScreen";
import PaymentBpjsScreen from "@/features/payment/bpjs/PaymentBpjsScreen";
import { PaymentExpiredView } from "@/components/patient/payment/PaymentExpiredView";
import OvertimeModalScreen from "../../app/(patient)/patient/overtime-modal";
import PatientRefundsScreen from "../../app/(patient)/patient/refunds";

jest.mock("@/features/video/VideoCall", () => ({ VideoCall: () => { throw new Error("Unexpected video call"); } }));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useIsFocused: () => true,
}));
jest.mock("@/hooks/useApiQueries", () => ({
  useRequestRefundMutation: () => ({}),
  useRefundCaseQuery: () => ({}),
  useActiveConsultation: () => ({}),
  usePractitioner: () => ({}),
}));
jest.mock("@/features/consultation/patient/usePatientChat", () => ({
  usePatientChat: () => ({ router: mockRouter, consultation: {}, join: {} }),
}));
jest.mock("@/features/payment/useCheckout", () => ({
  useCheckout: () => ({ router: mockRouter, paymentUnavailable: true }),
}));
jest.mock("@/features/payment/bpjs/useBpjsPayment", () => ({
  useBpjsPayment: () => ({ router: mockRouter, prerequisitesLoading: true }),
}));

beforeEach(() => jest.clearAllMocks());

it("does not imply an active chat when no room is available", () => {
  render(<ChatRoomScreen />);
  expect(screen.queryByText(/Sesi berlangsung/)).toBeNull();
  expect(screen.queryByPlaceholderText("Tulis pesan...")).toBeNull();
  fireEvent.press(screen.getByText("Buka daftar sesi"));
  expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.PATIENT.HISTORY);
});

it("does not offer a time extension without a session", () => {
  render(<OvertimeModalScreen />);
  expect(screen.getByText("Perpanjangan belum tersedia")).toBeTruthy();
  expect(screen.queryByText("Lanjut ke Pembayaran")).toBeNull();
});

it("does not offer a refund without a transaction or consultation", () => {
  render(<PatientRefundsScreen />);
  expect(screen.getByText("Transaksi tidak ditemukan")).toBeTruthy();
  expect(screen.queryByText("Kirim Pengajuan")).toBeNull();
});

it("omits the checkout controls when no payment is available", () => {
  render(<CheckoutScreen />);
  expect(screen.getByText("Pembayaran belum tersedia")).toBeTruthy();
  expect(screen.queryByText("Bayar")).toBeNull();
  expect(screen.queryByText("Total bayar")).toBeNull();
});

it("keeps the BPJS form hidden while loading", () => {
  render(<PaymentBpjsScreen />);
  expect(screen.getByText("Memuat data kepesertaan BPJS")).toBeTruthy();
  expect(screen.queryByLabelText("Nomor kartu BPJS")).toBeNull();
  expect(screen.queryByText("Buka ruang konsultasi")).toBeNull();
});

it("checks the expired payment without reopening checkout", () => {
  const check = jest.fn();
  const back = jest.fn();
  render(<PaymentExpiredView onCheckStatus={check} onBackToCheckout={back} />);
  fireEvent.press(screen.getByText("Periksa pembayaran"));
  expect(check).toHaveBeenCalledTimes(1);
  expect(back).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText("Kembali ke pembayaran"));
  expect(back).toHaveBeenCalledTimes(1);
});
