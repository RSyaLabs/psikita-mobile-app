import { Linking } from "react-native";
import { SecuritySettingsView } from "@/components/patient/account/SecuritySettingsView";
import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { CrisisHelpView } from "@/components/patient/community/CrisisHelpView";
import { CreatePostView } from "@/components/patient/community/CreatePostView";

it.each(["Kembali", "Kembali ke tulisan"])("labels both crisis exits %s and returns to the caller", backLabel => {
  let exits = 0;
  const view = render(
    <CrisisHelpView backLabel={backLabel} onBack={() => exits++} onConsultDoctor={() => {}} />,
  );
  const buttons = view.getAllByLabelText(backLabel);
  expect(buttons).toHaveLength(2);
  buttons.forEach(button => fireEvent.press(button));
  expect(exits).toBe(2);
});

it("keeps a draft editable after asking for help without publishing it", () => {
  let opened = false;
  const view = render(
    <CreatePostView
      onBack={() => {}}
      onOpenCrisis={() => { opened = true; }}
      onSubmit={() => { throw new Error("Unexpected submission"); }}
    />,
  );
  fireEvent.changeText(view.getByPlaceholderText("Tulis di sini…"), "Draf");
  fireEvent.press(view.getByText("Lihat bantuan segera"));
  expect(opened).toBe(true);
  expect(view.getByDisplayValue("Draf")).toBeTruthy();
});

it("shows patient-facing help and opens the dialer only on demand", () => {
  const call = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  try {
    const view = render(<CrisisHelpView onBack={jest.fn()} onConsultDoctor={jest.fn()} />);
    expect(view.queryByText(/diisi tim|dikarang di sini/)).toBeNull();
    expect(call).not.toHaveBeenCalled();
    fireEvent.press(view.getByText("Darurat medis"));
    expect(call).toHaveBeenCalledWith("tel:119");
  } finally {
    call.mockRestore();
  }
});

it("only offers local logout and blocks repeated taps while busy", () => {
  const logout = jest.fn();
  const view = render(<SecuritySettingsView onLogoutCurrentDevice={logout} activeSessionCount={3} />);
  expect(view.queryByText(/Semua Perangkat|Akun Google|bukan modal/)).toBeNull();
  fireEvent.press(view.getByText("Keluar dari perangkat ini"));
  view.rerender(<SecuritySettingsView onLogoutCurrentDevice={logout} isRevoking />);
  fireEvent.press(view.getByText("Keluar dari perangkat ini"));
  expect(logout).toHaveBeenCalledTimes(1);
});

it("submits the selected education category once with the trimmed post", () => {
  const submit = jest.fn();
  const view = render(<CreatePostView onBack={jest.fn()} onSubmit={submit} onOpenCrisis={jest.fn()} />);
  fireEvent.press(view.getByText("Edukasi"));
  fireEvent.changeText(view.getByPlaceholderText("Tulis di sini…"), "  Contoh tulisan  ");
  fireEvent.press(view.getByText("Kirim Posting"));
  expect(submit).toHaveBeenCalledTimes(1);
  expect(submit).toHaveBeenCalledWith({ type: "EDUCATION", content: "Contoh tulisan" });
});
