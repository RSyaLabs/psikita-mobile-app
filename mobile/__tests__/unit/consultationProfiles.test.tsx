import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { PractitionerProfileButton } from "@/features/consultation/patient/PractitionerProfileButton";
import { PatientContextView } from "@/components/practitioner/session/PatientContextView";
import type { PractitionerResponseDto } from "@/types/practitioners";

const data: PractitionerResponseDto = {
  id: "allocated", userId: "account", type: "PSYCHOLOGIST", availabilityStatus: "AVAILABLE",
  fullName: "Nama contoh", sippNumber: "sensitive", taxIdentificationNumber: "private",
  specialization: "Klinis", experienceYears: 6, totalSessions: 125, rating: 4.7,
  educations: [{ id: "1", institution: "Kampus", degree: "S2", major: "Psikologi", graduationYear: 2010 }],
};
const query = { data, isFetching: false, isError: false, refetch: jest.fn() };

it.each([true, false])("shows only professional details and closes where opened (compact %s)", compact => {
  render(<PractitionerProfileButton compact={compact} practitionerId={data.id} name="Praktisi" query={query} />);
  fireEvent.press(screen.getByLabelText("Lihat profil Nama contoh"));
  expect(screen.getByText("Psikolog · Klinis")).toBeTruthy();
  expect(screen.getByText(/Jumlah sesi · 125/)).toBeTruthy();
  expect(screen.getByText(/Kampus/)).toBeTruthy();
  expect(screen.queryByText(/sensitive|private/)).toBeNull();
  fireEvent.press(screen.getByText(/Kembali ke/));
  expect(screen.queryByText("Profil praktisi")).toBeNull();
});

it("does not leak another practitioner's profile on error and lets patients retry", () => {
  render(<PractitionerProfileButton practitionerId="different" name="Praktisi" query={{ ...query, isError: true }} />);
  fireEvent.press(screen.getByLabelText("Lihat profil Praktisi"));
  expect(screen.queryByText(/Kampus|Nama contoh/)).toBeNull();
  fireEvent.press(screen.getByText("Coba lagi"));
  expect(query.refetch).toHaveBeenCalledTimes(1);
});

it("keeps the alert visible and expands patient history without leaving context", () => {
  const onBack = jest.fn();
  render(<PatientContextView
    onBack={onBack}
    patientName="Pasien contoh"
    triageQuery={{ isLoading: false, isError: false, refetch: jest.fn() }}
    triage={{ hasRedFlags: true, levelLabel: "Merah", score: 0, questionnaireType: "PHQ_9", decisionLabel: "Krisis" }}
    sessionHistory={["A", "B", "C", "D"].map(id => ({ id, dateLabel: id, statusLabel: "Selesai" }))}
  />);
  expect(screen.getByText(/tanda peringatan/)).toBeTruthy();
  expect(screen.getByText("0")).toBeTruthy();
  expect(screen.queryByText("D")).toBeNull();
  fireEvent.press(screen.getByText("Lihat semua sesi"));
  expect(screen.getByText("D")).toBeTruthy();
  fireEvent.press(screen.getByText("Kembali ke Sesi"));
  expect(onBack).toHaveBeenCalledTimes(1);
});

it("retains the warning when refresh fails and distinguishes missing history", () => {
  const retry = jest.fn();
  render(<PatientContextView onBack={() => {}} triageQuery={{ isLoading: false, isError: true, refetch: retry }}
    historyQuery={{ isLoading: false, isError: false, refetch: retry }}
    triage={{ recordedAt: "20 Des 2026", hasRedFlags: true, levelLabel: "Merah", score: 0, questionnaireType: "PHQ_9", decisionLabel: "Krisis" }}
  />);
  expect(screen.getByText(/tanda peringatan/)).toBeTruthy();
  expect(screen.getByText(/Dicatat 20 Des/)).toBeTruthy();
  expect(screen.getByText(/Belum ada sesi lain/)).toBeTruthy();
  fireEvent.press(screen.getByText("Coba lagi"));
  expect(retry).toHaveBeenCalledTimes(1);
});

it("keeps the assigned profile readable and offers retry if refresh fails", () => {
  const refetch = jest.fn();
  render(<PractitionerProfileButton practitionerId={data.id} name="Praktisi"
    query={{ ...query, isError: true, refetch }} />);
  fireEvent.press(screen.getByText(/Lihat profil praktisi/));
  expect(screen.getByText(/data terakhir/)).toBeTruthy();
  expect(screen.getByText(/Kampus/)).toBeTruthy();
  fireEvent.press(screen.getByText("Coba lagi"));
  expect(refetch).toHaveBeenCalledTimes(1);
});
