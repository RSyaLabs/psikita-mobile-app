import React from "react";
import { Alert, Clipboard, Share } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { PaymentInstructionVA } from "@/components/patient/payment/PaymentInstructionVA";
import { PaymentFailedView } from "@/components/patient/payment/PaymentFailedView";

afterEach(() => jest.restoreAllMocks());

function showInstructions(vaNumber: string) {
  const check = jest.fn();
  render(
    <PaymentInstructionVA
      amount={150000}
      vaNumber={vaNumber}
      isReady
      onChangeMethod={jest.fn()}
      onPaid={check}
    />,
  );
  return check;
}

it("copies raw VA digits with leading zeros and unformatted rupiah separately", () => {
  const copy = jest.spyOn(Clipboard, "setString").mockImplementation(() => {});
  const share = jest.spyOn(Share, "share").mockResolvedValue({ action: Share.sharedAction });
  const check = showInstructions("0012 3456-7890");
  fireEvent.press(screen.getByLabelText("Salin nomor virtual account"));
  expect(copy).toHaveBeenCalledWith("001234567890");
  expect(screen.getByText("Tersalin")).toBeTruthy();
  fireEvent.press(screen.getByLabelText("Salin jumlah pembayaran"));
  expect(copy).toHaveBeenLastCalledWith("150000");
  expect(share).not.toHaveBeenCalled();
  expect(check).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText("Periksa pembayaran"));
  expect(check).toHaveBeenCalledTimes(1);
});

it("never offers to copy or share a placeholder VA", () => {
  showInstructions("Memuat nomor Virtual Account...");
  expect(screen.queryByLabelText("Salin nomor virtual account")).toBeNull();
  expect(screen.queryByLabelText("Bagikan nomor virtual account")).toBeNull();
});

it("offers a manual fallback if clipboard writing fails", () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  jest.spyOn(Clipboard, "setString").mockImplementation(() => { throw new Error("denied"); });
  showInstructions("123456789");
  fireEvent.press(screen.getByLabelText("Salin nomor virtual account"));
  expect(screen.queryByText("Tersalin")).toBeNull();
  expect(alert).toHaveBeenCalledWith("Belum bisa menyalin", expect.any(String));
});

it("checks an unsuccessful payment without suggesting a guaranteed reversal", () => {
  const check = jest.fn();
  const change = jest.fn();
  const help = jest.fn();
  render(<PaymentFailedView onCheckStatus={check} onSelectOtherMethod={change} onOpenHelp={help} />);
  expect(screen.queryByText(/ID pembayaran/)).toBeNull();
  fireEvent.press(screen.getByText("Bantuan jika saldo terpotong"));
  expect(help).toHaveBeenCalledTimes(1);
  expect(check).not.toHaveBeenCalled();
  expect(screen.queryByText(/belum dikenai biaya/)).toBeNull();
  fireEvent.press(screen.getByText("Periksa pembayaran"));
  expect(check).toHaveBeenCalledTimes(1);
  expect(change).not.toHaveBeenCalled();
});

it("shows the payment reference and preserves the follow-up schedule action", () => {
  const schedule = jest.fn();
  const change = jest.fn();
  render(
    <PaymentFailedView
      paymentId="pay-123"
      onCheckStatus={jest.fn()}
      onSelectOtherMethod={change}
      onOpenHelp={jest.fn()}
      onViewSchedule={schedule}
    />,
  );
  expect(screen.getByText("ID pembayaran: pay-123").props.selectable).toBe(true);
  expect(screen.queryByText("Pilih metode lain")).toBeNull();
  fireEvent.press(screen.getByText("Lihat jadwal"));
  expect(schedule).toHaveBeenCalledTimes(1);
  expect(change).not.toHaveBeenCalled();
});
