import React from "react";
import { Keyboard } from "react-native";
import { ResultActions } from "../../src/components/practitioner/diagnosis/ResultActions";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { CaseAcceptedView } from "../../src/components/practitioner/war-room/CaseAcceptedView";
import { CompleteSessionResultView } from "../../src/components/practitioner/diagnosis/CompleteSessionResultView";
import { resultProgress } from "../../src/components/practitioner/diagnosis/resultProgress";

const requirements = {
  initialDiagnosis: "Asesmen QA",
  advice: "Saran QA",
  followUp: { required: false, days: "", reason: "" },
  reasonRequired: false,
  alertsReady: true,
  documentReady: true,
};

it("explains unavailable, unknown and ready access without assuming payment", () => {
  const onEnterSession = jest.fn();
  const onViewPatientContext = jest.fn();
  const actions = { onEnterSession, onViewPatientContext };
  const { rerender } = render(<CaseAcceptedView {...actions} />);
  fireEvent.press(screen.getByTestId("btn-enter-session"));
  expect(onEnterSession).not.toHaveBeenCalled();
  expect(screen.queryByTestId("btn-view-patient-context")).toBeNull();
  rerender(<CaseAcceptedView {...actions} canCheckAccess />);
  expect(screen.queryByText(/pembayaran/i)).toBeNull();
  fireEvent.press(screen.getByLabelText("Periksa akses sesi"));
  expect(onEnterSession).toHaveBeenCalledTimes(1);
  rerender(<CaseAcceptedView {...actions} readyToJoin />);
  fireEvent.press(screen.getByLabelText("Masuk Sesi"));
  fireEvent.press(screen.getByTestId("btn-view-patient-context"));
  expect(onViewPatientContext).toHaveBeenCalledTimes(1);
  expect(onEnterSession).toHaveBeenCalledTimes(2);
});

it("opens the missing diagnosis before enabling submission and preserves save action", () => {
  const actions = {
    onOpenClinicalDecision: jest.fn(), onSaveDraftAndExit: jest.fn(), onSubmitResult: jest.fn(),
    onChangeAdvice: jest.fn(), onChangeFollowUp: jest.fn(), onOpenCarePlan: jest.fn(), onBack: jest.fn(),
    documentPanel: null, alertPanel: null,
  };
  const { rerender } = render(
    <CompleteSessionResultView {...actions} {...requirements} initialDiagnosis="" />,
  );
  fireEvent.press(screen.getByText("Kirim Hasil"));
  expect(actions.onSubmitResult).not.toHaveBeenCalled();
  expect(screen.getByText("Wajib sebelum dikirim")).toBeTruthy();
  fireEvent.press(screen.getByText(/Isi diagnosis atau asesmen/));
  expect(actions.onOpenClinicalDecision).toHaveBeenCalledTimes(1);
  fireEvent.press(screen.getByText("Simpan & lanjutkan nanti"));
  expect(actions.onSaveDraftAndExit).toHaveBeenCalledTimes(1);
  rerender(<CompleteSessionResultView {...actions} {...requirements} />);
  expect(screen.queryByText(/Isi diagnosis atau asesmen/)).toBeNull();
  fireEvent.press(screen.getByText("Kirim Hasil"));
  expect(actions.onSubmitResult).toHaveBeenCalledWith({ advice: requirements.advice });
});

it("prioritizes alerts, incomplete notes, documents, advice and valid follow-up decisions", () => {
  const progress = (overrides: Partial<Parameters<typeof resultProgress>[0]>) =>
    resultProgress({ ...requirements, ...overrides }).next;
  expect(progress({ alertsReady: false, advice: "" })?.section).toBe("alerts");
  expect(progress({ clinicalNote: { reported: "QA", observed: "", onReported: jest.fn(), onObserved: jest.fn() } })?.label).toMatch(/observasi/);
  expect(progress({ documentReady: false, prescriptionOption: "referral" })?.label).toMatch(/rujukan/);
  expect(progress({ advice: "abcd" })?.section).toBe("advice");
  expect(progress({ advice: "a".repeat(4001) })?.section).toBe("advice");
  expect(progress({ reasonRequired: true })?.label).toMatch(/alasan/);
  expect(progress({ followUp: { ...requirements.followUp, required: true } })?.label).toMatch(/durasi/);
  expect(progress({ followUp: { ...requirements.followUp, required: true, durationMinutes: 30 } })?.label).toMatch(/masa berlaku/);
  expect(progress({})).toBeNull();
});

it("makes space for the keyboard then restores save and submit without sending anything", () => {
  const listeners = jest.spyOn(Keyboard, "addListener");
  const dismiss = jest.spyOn(Keyboard, "dismiss").mockImplementation(() => {});
  const submit = jest.fn();
  try {
    render(<ResultActions advice="Saran QA" onNext={jest.fn()} onSubmitResult={submit}
      onSaveDraftAndExit={jest.fn()} onBack={jest.fn()} />);
    const show = listeners.mock.calls.find(([name]) => name === "keyboardDidShow")?.[1];
    const hide = listeners.mock.calls.find(([name]) => name === "keyboardDidHide")?.[1];
    if (!show || !hide) throw new Error("Keyboard listeners not registered");
    const keyboardEvent = {
      duration: 0, easing: "keyboard" as const,
      endCoordinates: { screenX: 0, screenY: 450, width: 360, height: 260 },
    };
    act(() => show(keyboardEvent));
    expect(screen.queryByText("Kirim Hasil")).toBeNull();
    fireEvent.press(screen.getByText("Tutup papan ketik"));
    expect(dismiss).toHaveBeenCalled();
    act(() => hide(keyboardEvent));
    expect(screen.getByText("Kirim Hasil")).toBeTruthy();
    expect(screen.getByText("Simpan & lanjutkan nanti")).toBeTruthy();
    expect(submit).not.toHaveBeenCalled();
  } finally {
    listeners.mockRestore();
    dismiss.mockRestore();
  }
});

it("counts only required clinical documents", () => {
  expect(resultProgress({ ...requirements, prescriptionOption: "none" }))
    .toMatchObject({ count: 5, total: 5, next: null });
  expect(resultProgress({ ...requirements, prescriptionOption: "prescription", documentReady: false }))
    .toMatchObject({ count: 5, total: 6, next: { section: "document" } });
  expect(resultProgress({ ...requirements, prescriptionOption: "referral" }))
    .toMatchObject({ count: 6, total: 6, next: null });
});
