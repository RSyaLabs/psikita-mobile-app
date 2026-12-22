jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useIsFocused: () => true,
}));

import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { ErrorState, LoadingState } from "../../src/components/common/AsyncState";
import { formatCommunityDate } from "../../src/components/patient/community/formatCommunityDate";
import CheckoutScreen from "../../src/features/payment/CheckoutScreen";
import { JoiningRoom } from "../../src/features/consultation/JoiningRoom";
import { SessionAssessmentAnswers } from "../../src/features/consultation/practitioner/SessionAssessmentAnswers";
import { ModalCloseButton } from "../../src/components/ui/modal";
import { CaseAcceptedView } from "../../src/components/practitioner/war-room/CaseAcceptedView";
import { PractitionerAccountHubView } from "../../src/components/practitioner/profile/PractitionerAccountHubView";
import { ConsultationResultView } from "../../src/components/patient/chat/ConsultationResultView";

const mockUseCheckout = jest.fn();
jest.mock("../../src/features/payment/useCheckout", () => ({
  useCheckout: () => mockUseCheckout(),
}));

describe("Visual & UX fixes regression checks", () => {
  it("renders LoadingState and ErrorState in fullScreen mode with a Back button", () => {
    const onBack = jest.fn();
    render(
      <LoadingState
        fullScreen
        onBack={onBack}
        label="Memuat daftar tes"
      />,
    );
    expect(screen.getByText("Memuat daftar tes")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("Kembali"));
    expect(onBack).toHaveBeenCalledTimes(1);

    const onRetry = jest.fn();
    render(
      <ErrorState
        fullScreen
        onBack={onBack}
        label="Jadwal belum tersedia untuk sesi ini"
        retryLabel="Lihat riwayat"
        onRetry={onRetry}
      />,
    );
    expect(screen.getByText("Jadwal belum tersedia untuk sesi ini")).toBeTruthy();
    fireEvent.press(screen.getByText("Lihat riwayat"));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("formats ISO timestamps in community posts cleanly while preserving fallback strings", () => {
    expect(formatCommunityDate("2026-11-28T11:38:39.027Z")).toBe("28 Nov 2026");
    expect(formatCommunityDate("Baru saja")).toBe("Baru saja");
    expect(formatCommunityDate("")).toBe("Waktu belum tersedia");
  });

  it("shows loading indicator instead of stale context error while retrying checkout context", () => {
    mockUseCheckout.mockReturnValue({
      router: { back: jest.fn(), replace: jest.fn(), canGoBack: () => false },
      isFollowUp: false,
      holdDeadline: NaN,
      isContextLoading: false,
      isContextFetching: true,
      isContextError: true,
      refetchContext: jest.fn(),
      appliedPromo: undefined,
      setSelectedMethod: jest.fn(),
      isCreatingOrder: false,
      orderError: null,
      lockedActiveChannel: undefined,
      baseQuote: { isError: false, refetch: jest.fn() },
      basePrice: undefined,
      paymentMethodsQuery: { isLoading: false, isError: false, isSuccess: false, refetch: jest.fn() },
      resolvedMethodGroups: [],
      doctorName: "Dr. Arif Wijaya",
      doctorRole: "Psikolog Klinis",
      doctorAvatar: "",
      paymentEnabled: false,
      paymentUnavailable: false,
      resolvedMethodItem: undefined,
      channelQuote: { isError: false, refetch: jest.fn() },
      quote: undefined,
      effectiveDiscount: 0,
      adminFee: undefined,
      totalAmount: undefined,
      priceReady: false,
      priceFailed: false,
      handleApplyPromo: jest.fn(),
      handleRemovePromo: jest.fn(),
      handlePay: jest.fn(),
    });

    render(<CheckoutScreen />);
    expect(screen.getByText("Menyiapkan rincian pembayaran")).toBeTruthy();
    expect(screen.queryByText("Pembayaran belum dapat dimuat")).toBeNull();
  });

  it("renders JoiningRoom with fullScreen back button instead of an unstyled fallback button", () => {
    const onBack = jest.fn();
    const onRetry = jest.fn();
    render(<JoiningRoom failed retry={onRetry} back={onBack} />);
    expect(
      screen.getByText("Belum bisa masuk sesi. Periksa koneksi dan status pembayaran."),
    ).toBeTruthy();
    fireEvent.press(screen.getByLabelText("Kembali"));
    expect(onBack).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByText("Coba lagi"));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("shows server-returned dimensionScores in SessionAssessmentAnswers and clear copy when omitted", () => {
    render(
      <SessionAssessmentAnswers
        setActiveView={jest.fn()}
        handleNotesDraftChange={jest.fn()}
        notesDraft=""
        canTransferScore={false}
        currentPatientName="Sari Dewi"
        latestAssessment={{
          id: "assess-1",
          consultationId: "cons-1",
          typeCode: "GAD7",
          typeVersion: 1,
          status: "COMPLETED",
          totalScore: 7,
          dimensionScores: { anxiety: 7 },
          severity: { anxiety: "MILD" },
          completedAt: "2026-12-16T01:35:42.493Z",
        }}
      />,
    );
    expect(screen.getByText("1. Dimensi anxiety")).toBeTruthy();
    expect(screen.getByText("Skor 7 (MILD)")).toBeTruthy();
    expect(screen.queryByText("Masukkan ke Catatan")).toBeNull();
    const changeDraft = jest.fn();

    render(
      <SessionAssessmentAnswers
        setActiveView={jest.fn()}
        handleNotesDraftChange={changeDraft}
        notesDraft="Observasi"
        canTransferScore
        currentPatientName="Sari Dewi"
        latestAssessment={{
          id: "assess-2",
          consultationId: "cons-1",
          typeCode: "GAD7",
          typeVersion: 1,
          status: "COMPLETED",
          totalScore: 7,
          completedAt: "2026-12-16T01:35:42.493Z",
        }}
      />,
    );
    fireEvent.press(screen.getByText("Masukkan ke Catatan"));
    expect(changeDraft).toHaveBeenCalledWith("Observasi\n[Asesmen GAD7] Skor: 7");
    expect(
      screen.getByText(
        "Ringkasan skor dan interpretasi telah diterima. Rincian per butir tidak disertakan server.",
      ),
    ).toBeTruthy();
    expect(
      screen.queryByText("Belum ada jawaban asesmen yang dikirimkan pasien untuk sesi ini."),
    ).toBeNull();
  });

  it("renders a default accessible close button in ModalCloseButton when children are omitted", () => {
    const onPress = jest.fn();
    render(<ModalCloseButton onPress={onPress} />);
    const closeBtn = screen.getByLabelText("Tutup");
    fireEvent.press(closeBtn);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("enables and contrasts CaseAcceptedView CTA when canCheckAccess is true", () => {
    const onEnterSession = jest.fn();
    render(
      <CaseAcceptedView
        patientName="Sari Dewi"
        canCheckAccess
        onEnterSession={onEnterSession}
      />,
    );
    const enterBtn = screen.getByTestId("btn-enter-session");
    expect(enterBtn.props.accessibilityState).toEqual({ disabled: false });
    expect(enterBtn.props.className).toContain("bg-primary");
    fireEvent.press(enterBtn);
    expect(onEnterSession).toHaveBeenCalledTimes(1);
  });

  it("does not spoof VERIFIED partner status in PractitionerAccountHubView when verificationStatus is undefined", () => {
    const noop = jest.fn();
    render(
      <PractitionerAccountHubView
        onOpenProfessionalProfile={noop}
        onOpenAvailability={noop}
        onOpenBankAccount={noop}
        onOpenPayoutHistory={noop}
        onSwitchToPatientView={noop}
        onOpenSettings={noop}
        onOpenHelp={noop}
        onSignOut={noop}
      />,
    );
    expect(screen.getByText("Belum diverifikasi")).toBeTruthy();
    expect(screen.queryByText("Disetujui")).toBeNull();

    render(
      <PractitionerAccountHubView
        verificationStatus="VERIFIED"
        bankStatus="Terverifikasi"
        onOpenProfessionalProfile={noop}
        onOpenAvailability={noop}
        onOpenBankAccount={noop}
        onOpenPayoutHistory={noop}
        onSwitchToPatientView={noop}
        onOpenSettings={noop}
        onOpenHelp={noop}
        onSignOut={noop}
      />,
    );
    expect(screen.getByText("Disetujui")).toBeTruthy();
    expect(screen.getByText("Terverifikasi")).toBeTruthy();
  });

  it("renders ConsultationResultView crisis link and triggers callbacks without exposing care plans", () => {
    const onBack = jest.fn();
    const onOpenCrisisHelp = jest.fn();
    render(
      <ConsultationResultView
        dateLabel="16 Desember 2026"
        practitionerName="Laras Utami"
        doctorNotes="Istirahat cukup dan lanjutkan teknik napas dalam."
        showFollowUpSection={false}
        onBack={onBack}
        onOpenCrisisHelp={onOpenCrisisHelp}
      />,
    );
    fireEvent.press(screen.getByLabelText("Kembali"));
    expect(onBack).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByText("Merasa memburuk? Lihat bantuan segera"));
    expect(onOpenCrisisHelp).toHaveBeenCalledTimes(1);
  });
});
