import { PractitionerEarningsView } from "@/components/practitioner/payout/PractitionerEarningsView";
import { PractitionerBackground } from "@/components/practitioner/register/PractitionerBackground";
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { CaseSummaryView } from "../../src/components/practitioner/war-room/CaseSummaryView";
import { MyCasesListView } from "../../src/components/practitioner/war-room/MyCasesListView";
import { NewCaseListView } from "../../src/components/practitioner/war-room/NewCaseListView";

it("keeps case navigation available when no offers or assigned cases are visible", () => {
  const showCases = jest.fn();
  const showOffers = jest.fn();
  render(<NewCaseListView onViewCases={showCases} />);
  fireEvent.press(screen.getByText("Lihat kasus saya"));
  expect(showCases).toHaveBeenCalledTimes(1);
  render(<MyCasesListView onGoToNewOffers={showOffers} />);
  fireEvent.press(screen.getByText("Lihat kasus baru"));
  expect(showOffers).toHaveBeenCalledTimes(1);
});

it("announces the intended action and opens the selected case", () => {
  const open = jest.fn();
  render(<MyCasesListView onOpenSession={open} cases={[{
    id: "case", patientName: "Pasien", complaint: "Sesi", statusText: "Menunggu konfirmasi akses",
    actionType: "session", actionText: "Periksa akses",
  }]} />);
  fireEvent.press(screen.getByLabelText("Pasien, Sesi, Menunggu konfirmasi akses, Periksa akses"));
  expect(open).toHaveBeenCalledWith("case");
  fireEvent.press(screen.getByTestId("tab-cases-completed"));
  expect(screen.queryByText("Periksa akses")).toBeNull();
});

it("keeps the offer visible while retrying its detail without assuming service format", () => {
  const retry = jest.fn();
  render(<CaseSummaryView caseData={{
    id: "case", urgency: "Rutin", remainingTime: "01:00", chiefComplaint: "Keluhan awal",
  }} onRetryBrief={retry} />);
  expect(screen.getByText("Keluhan awal")).toBeTruthy();
  expect(screen.queryByText("Chat langsung")).toBeNull();
  fireEvent.press(screen.getByText("Muat ulang detail"));
  expect(retry).toHaveBeenCalledTimes(1);
});

it("offers a return path without a claim or a timer for a missing offer", () => {
  const back = jest.fn();
  render(<CaseSummaryView onBack={back} onAcceptCase={jest.fn()} />);
  expect(screen.queryByText("Terima Kasus")).toBeNull();
  expect(screen.queryByText(/^Sisa /)).toBeNull();
  fireEvent.press(screen.getByText("Kembali ke daftar"));
  expect(back).toHaveBeenCalledTimes(1);
});

it("shows paid income once and retries failed earnings without displaying stale figures", () => {
  const props = {
    transferredAmount: "Rp100", onOpenPayoutHistory: jest.fn(),
    onOpenBankAccount: jest.fn(), onOpenTaxProfile: jest.fn(),
  };
  const retry = jest.fn();
  const view = render(<PractitionerEarningsView {...props} onRetry={retry} />);
  expect(screen.queryByText("Rp100")).toBeNull();
  fireEvent.press(screen.getByText("Coba lagi"));
  expect(retry).toHaveBeenCalledTimes(1);
  view.rerender(<PractitionerEarningsView {...props} />);
  expect(screen.getAllByText("Rp100")).toHaveLength(1);
  fireEvent.press(screen.getByText("Riwayat pencairan"));
  expect(props.onOpenPayoutHistory).toHaveBeenCalledTimes(1);
});

it("keeps optional education collapsed only when all fields are empty", () => {
  const props = {
    almamater: "", degree: "", graduationYear: "",
    onChangeAlmamater: jest.fn(), onChangeDegree: jest.fn(), onChangeGraduationYear: jest.fn(),
  };
  const view = render(<PractitionerBackground {...props} />);
  expect(screen.queryByLabelText("Tahun lulus")).toBeNull();
  fireEvent.press(screen.getByText("Tambah pendidikan"));
  fireEvent.changeText(screen.getByLabelText("Tahun lulus"), "2022");
  expect(props.onChangeGraduationYear).toHaveBeenCalledWith("2022");
  view.rerender(<PractitionerBackground {...props} graduationYear="2022" />);
  expect(screen.queryByText("Lewati pendidikan")).toBeNull();
  expect(screen.getByDisplayValue("2022")).toBeTruthy();
});
