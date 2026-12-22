import { Alert, Linking } from "react-native";
import { HelpCenterView } from "@/components/patient/notifications/HelpCenterView";
import { deletionNotice } from "@/features/profile/deletionNotice";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import { DeleteAccountView } from "@/components/patient/account/DeleteAccountView";
import { SessionDisconnectedView } from "@/components/practitioner/session/SessionDisconnectedView";

it("requires explicit confirmation and consent without collecting a password", () => {
  const submit = jest.fn();
  render(<DeleteAccountView onConfirmDelete={submit} />);
  const input = screen.getByLabelText("Ketik HAPUS untuk mengonfirmasi");
  const confirm = screen.getByTestId("btn-confirm-delete-account");
  fireEvent.changeText(input, "contoh");
  fireEvent.press(confirm);
  expect(submit).not.toHaveBeenCalled();
  fireEvent.changeText(input, "hapus");
  fireEvent.press(confirm);
  expect(submit).not.toHaveBeenCalled();
  fireEvent.press(screen.getByTestId("checkbox-delete-confirm"));
  fireEvent.press(confirm);
  expect(submit.mock.calls).toEqual([[]]);
});

it("prevents resubmission during deletion", () => {
  const submit = jest.fn();
  const { rerender } = render(<DeleteAccountView onConfirmDelete={submit} />);
  fireEvent.changeText(screen.getByPlaceholderText("HAPUS"), "HAPUS");
  fireEvent.press(screen.getByTestId("checkbox-delete-confirm"));
  rerender(<DeleteAccountView isLoading onConfirmDelete={submit} />);
  fireEvent.press(screen.getByTestId("btn-confirm-delete-account"));
  expect(submit).not.toHaveBeenCalled();
});

it("never displays invented patient messages during reconnection", () => {
  const reconnect = jest.fn();
  render(<SessionDisconnectedView patientName="Pasien QA" onReconnect={reconnect} onBack={jest.fn()} />);
  expect(screen.queryByText(/susah tidur|mengganggumu/)).toBeNull();
  expect(screen.getByText("Pasien QA")).toBeTruthy();
  fireEvent.press(screen.getByText("Sambungkan kembali"));
  expect(reconnect).toHaveBeenCalledTimes(1);
});


it("only displays a deletion date when returned and usable", () => {
  expect(deletionNotice("2027-01-12T12:00:00Z")).toContain("2027");
  expect(deletionNotice("invalid")).toBe(deletionNotice());
  expect(deletionNotice()).not.toMatch(/30 hari|Invalid Date/);
});

it("explains the external contact channel and offers email if it fails", async () => {
  const open = jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("unavailable"));
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  try {
    render(<HelpCenterView supportEmail="support@example.test" />);
    expect(screen.getByText("Buka WhatsApp")).toBeTruthy();
    fireEvent.press(screen.getByTestId("btn-contact-support"));
    await Promise.resolve();
    expect(open).toHaveBeenCalledWith(expect.stringMatching(/^https:\/\/wa\.me\//));
    expect(alert).toHaveBeenCalledWith("WhatsApp tidak dapat dibuka", expect.stringContaining("support@example.test"));
  } finally {
    open.mockRestore();
    alert.mockRestore();
  }
});
