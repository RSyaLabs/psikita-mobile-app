import { scheduleLabel as formatSchedule } from "@/components/patient/follow-ups/availableSlotTimes";
import { useIsFocused } from "@react-navigation/native";
import { useExpiryRefresh } from "@/shared/hooks/useExpiryRefresh";
import { calendarDays, canPayFollowUp, fitsWindow, followUpLabel, followUpForSession, sessionRecommendations, selectFollowUp, validHold } from "@/features/follow-up/scheduling";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/AsyncState";
import { actionErrorMessage } from "@/utils/action-error-message";
import React, { useState, useEffect } from "react";
import { Alert, Share } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  FollowUpSchedulePickerView,
  FollowUpConfirmedView,
  FollowUpRecommendationView,
} from "@/components/patient/follow-ups";
import { ROUTES } from "@/constants/routes";
import {
  usePractitioner,
  useMyFollowUps,
  useFollowUpSlots,
  useRescheduleConsultation,
} from "@/hooks/useApiQueries";
import { followUpService } from "@/api";

import { haptics } from "@/utils/haptics";
import { safeNavigateBack } from "@/utils/navigation";

type FollowUpStep = "picker" | "confirmed" | "recommendation";

function resolveFollowUpStep(view?: string, step?: string): FollowUpStep {
  const target = view || step;
  if (
    target === "confirmed" ||
    target === "recommendation" ||
    target === "picker"
  ) {
    return target;
  }
  return "picker";
}

export default function FollowUpsScreen() {
  const router = useRouter();
  const {
    consultationId: routeConsultationId,
    step: initialStep,
    view: routeView,
    mode: routeMode,
  } = useLocalSearchParams<{
    consultationId?: string;
    step?: string;
    view?: string;
    mode?: string;
  }>();

  const isRescheduleMode = routeMode === "reschedule";
  const consultationId = typeof routeConsultationId === "string" ? routeConsultationId.trim() : "";
  const focused = useIsFocused();
  const followUps = useMyFollowUps({ enabled: focused, watchBookings: true });
  const { refetch: refetchFollowUps } = followUps;
  const rescheduleMutation = useRescheduleConsultation();
  const activeFollowUp = selectFollowUp(followUps.data, consultationId, isRescheduleMode);
  const sessionFollowUp = followUpForSession(followUps.data, consultationId, isRescheduleMode);
  useExpiryRefresh(sessionFollowUp?.status === "BOOKED" ? sessionFollowUp.holdExpiresAt : undefined);
  const displayedFollowUp = activeFollowUp ?? sessionFollowUp;
  const dates = calendarDays(activeFollowUp);
  const [chosenDate, setSelectedSlotDateIso] = useState("");
  const selectedSlotDateIso = dates.includes(chosenDate) ? chosenDate : dates[0] ?? "";
  const [currentStep, setCurrentStep] = useState<FollowUpStep>(() =>
    resolveFollowUpStep(routeView, initialStep),
  );
  const followUpSlotsQuery = useFollowUpSlots(
    focused && currentStep === "picker" && selectedSlotDateIso ? activeFollowUp?.id : undefined,
    selectedSlotDateIso,
    isRescheduleMode ? activeFollowUp?.practitionerId : undefined,
  );
  const practitioner = usePractitioner(displayedFollowUp?.practitionerId);
  const practitionerName =
    practitioner.data?.fullName ||
    displayedFollowUp?.practitionerName ||
    "Praktisi";

  useEffect(() => {
    setCurrentStep(resolveFollowUpStep(routeView, initialStep));
    setSelectedSlotDateIso("");
  }, [routeView, initialStep, consultationId, isRescheduleMode]);

  const scheduledDate = displayedFollowUp?.status === "CONFIRMED" && displayedFollowUp.scheduledAt &&
    displayedFollowUp.consultationId && displayedFollowUp.consultationId !== displayedFollowUp.originConsultationId
    ? new Date(displayedFollowUp.scheduledAt)
    : undefined;
  const scheduledLabel = scheduledDate && !Number.isNaN(scheduledDate.getTime())
    ? formatSchedule(scheduledDate, displayedFollowUp?.timezone)
    : undefined;
  const confirmedScheduleLabel = scheduledLabel;
  const visibleStep = confirmedScheduleLabel && (!isRescheduleMode || currentStep === "confirmed")
    ? "confirmed"
    : currentStep === "confirmed" ? "recommendation" : currentStep;
  const durationLabel = activeFollowUp?.durationMinutes
    ? `${activeFollowUp.durationMinutes} menit`
    : "—";

  const bookingLock = React.useRef(false);
  const [isBooking, setIsBooking] = useState(false);

  const handleBackToResults = () => {
    haptics.light();
    if (router.canGoBack()) {
      router.back();
      return;
    }
    if (isRescheduleMode) {
      router.replace({
        pathname: ROUTES.PATIENT.HISTORY,
        params: { step: "upcoming" },
      } as any);
      return;
    }
    router.replace({
      pathname: ROUTES.PATIENT.SESSION_SUMMARY,
      params: {
        consultationId: activeFollowUp?.originConsultationId || consultationId,
        step: "result",
      },
    } as any);
  };

  const handleProceedToCheckout = async (
    _selectedDate: string,
    _selectedTime: string,
    isoDate?: string,
  ) => {
    if (!focused || bookingLock.current || followUpSlotsQuery.isError || followUps.isError) return;
    haptics.selection();
    if (!activeFollowUp || selectFollowUp(followUps.data, consultationId, isRescheduleMode)?.id !== activeFollowUp.id) {
      Alert.alert(
        "Rekomendasi Belum Tersedia",
        "Belum ada sesi tindak lanjut yang disiapkan oleh praktisi untuk dijadwalkan.",
      );
      return;
    }

    bookingLock.current = true;
    setIsBooking(true);
    try {
      const selectedSlot = followUpSlotsQuery.data?.find(
        slot => slot.isAvailable && slot.startTime === isoDate && slot.date === selectedSlotDateIso,
      );
      if (!selectedSlot || !fitsWindow(selectedSlot, activeFollowUp, selectedSlotDateIso)) {
        void followUpSlotsQuery.refetch();
        Alert.alert("Pilih ulang jadwal", "Waktu yang dipilih sudah tidak tersedia.");
        return;
      }
      const slotIso = selectedSlot.startTime;
      if (isRescheduleMode && activeFollowUp.consultationId) {
        await rescheduleMutation.mutateAsync({
          consultationId: activeFollowUp.consultationId,
          dto: {
            action: "RESCHEDULE",
            newStartTime: new Date(slotIso).toISOString(),
            reason: "Perubahan jadwal sesi oleh pasien",
          },
        });
      } else if (activeFollowUp?.id) {
        const booking = await followUpService.bookFollowUpSlot(activeFollowUp.id, slotIso);
        void refetchFollowUps();
        if (!validHold(booking, activeFollowUp)) {
          Alert.alert("Pesanan belum tersedia", "Periksa status sesi lanjutan di riwayat sebelum membayar.");
          router.replace(ROUTES.PATIENT.HISTORY);
          return;
        }
        router.replace({
          pathname: ROUTES.PATIENT.CHECKOUT,
          params: {
            consultationId: booking.consultationId,
            ...(booking.billingOrderId ? { followUpOrderId: booking.billingOrderId } : { followUp: "true" }),
            holdExpiresAt: booking.holdExpiresAt,
          },
        });
        return;
      }
      const refreshed = await refetchFollowUps();
      const confirmed = refreshed.data?.find(item => item.id === activeFollowUp.id);
      if (refreshed.isError || confirmed?.consultationId !== activeFollowUp.consultationId || confirmed?.status !== "CONFIRMED" ||
          !confirmed.scheduledAt || Date.parse(confirmed.scheduledAt) !== Date.parse(slotIso)) {
        Alert.alert("Jadwal belum terkonfirmasi", "Periksa kembali jadwal melalui riwayat.");
        router.replace(ROUTES.PATIENT.HISTORY);
        return;
      }
      haptics.success();
      setCurrentStep("confirmed");
    } catch (err: unknown) {
      // A timeout can happen after Core commits the booking. Resolve it before offering another slot.
      const latest = await refetchFollowUps();
      const saved = latest.data?.find(item => item.id === activeFollowUp.id &&
        item.originConsultationId === activeFollowUp.originConsultationId);
      if (latest.isError || !saved) {
        Alert.alert("Status jadwal belum pasti", "Periksa Jadwal Mendatang sebelum memesan lagi.");
        router.replace({ pathname: ROUTES.PATIENT.HISTORY, params: { step: "upcoming" } });
        return;
      }
      if (saved.status === "BOOKED" || saved.status === "CONFIRMED") {
        if (isRescheduleMode && saved.status === "CONFIRMED" &&
            (!saved.scheduledAt || !isoDate || Date.parse(saved.scheduledAt) !== Date.parse(isoDate))) {
          Alert.alert("Perubahan belum terkonfirmasi", "Periksa waktu sesi di Jadwal Mendatang.");
        }
        router.replace({ pathname: ROUTES.PATIENT.HISTORY, params: { step: "upcoming" } });
        return;
      }
      if (saved.status === "ISSUED") void followUpSlotsQuery.refetch();
      haptics.error();
      Alert.alert(
        "Jadwal belum dipesan",
        actionErrorMessage(err, "Periksa ketersediaan waktu sebelum mencoba kembali."),
      );
    } finally {
      bookingLock.current = false;
      setIsBooking(false);
    }
  };

  const handleBackToHistory = () => safeNavigateBack(router, ROUTES.PATIENT.HISTORY);
  if (followUps.isLoading) {
    return <LoadingState label="Memuat rekomendasi" fullScreen onBack={handleBackToHistory} />;
  }
  if (followUps.isError) {
    return (
      <ErrorState
        label="Rekomendasi belum bisa dimuat"
        onRetry={() => void refetchFollowUps()}
        fullScreen
        onBack={handleBackToHistory}
      />
    );
  }
  if (sessionRecommendations(followUps.data, consultationId, isRescheduleMode).length > 1) {
    return <ErrorState fullScreen onBack={handleBackToResults}
      label="Ada beberapa rekomendasi untuk sesi ini. Periksa kembali."
      onRetry={() => void refetchFollowUps()} />;
  }
  if (sessionFollowUp?.requiresAdminReview) {
    return <EmptyState fullScreen onBack={handleBackToResults}
      label={followUpLabel(sessionFollowUp)}
      description="Jadwal belum dapat diubah atau dibayar selama peninjauan."
      actionLabel="Periksa status" onAction={() => void refetchFollowUps()} />;
  }
  if (!isRescheduleMode && sessionFollowUp?.status === "BOOKED") {
    const canPay = canPayFollowUp(sessionFollowUp);
    return (
      <EmptyState
        fullScreen
        onBack={handleBackToResults}
        label={followUpLabel(sessionFollowUp)}
        description={canPay
          ? "Slot ditahan sementara. Jadwal dikonfirmasi setelah pembayaran berhasil."
          : "Jika slot sudah dilepas, pilihan jadwal baru akan muncul di sini."}
        actionLabel={canPay ? "Lanjutkan pembayaran" : "Periksa status"}
        onAction={() => {
          if (canPayFollowUp(sessionFollowUp) && sessionFollowUp.consultationId) {
            router.push({
              pathname: ROUTES.PATIENT.CHECKOUT,
              params: {
                consultationId: sessionFollowUp.consultationId,
                followUp: "true",
                holdExpiresAt: sessionFollowUp.holdExpiresAt ?? undefined,
              },
            });
          } else {
            void refetchFollowUps();
          }
        }}
      />
    );
  }
  if ((!activeFollowUp || !dates.length) && visibleStep !== "confirmed") {
    return (
      <EmptyState
        label={isRescheduleMode ? "Jadwal belum bisa diubah" : followUpLabel(sessionFollowUp)}
        description="Belum ada rekomendasi yang bisa dijadwalkan untuk sesi ini."
        actionLabel="Periksa status"
        onAction={() => void refetchFollowUps()}
        fullScreen
        onBack={handleBackToHistory}
      />
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <SafeAreaView
        edges={[]}
        className="flex-1 max-w-[640px] md:max-w-[720px] self-center w-full"
      >
        {/* Screen 49: Pilih Jadwal Lanjutan */}
        {visibleStep === "picker" && activeFollowUp && (
          <FollowUpSchedulePickerView
            practitionerName={practitionerName}
            sessionDuration={durationLabel}
            key={activeFollowUp.id}
            dates={dates}
            selectedDate={selectedSlotDateIso}
            rescheduling={isRescheduleMode}
            onRetrySlots={followUpSlotsQuery.isError ? () => void followUpSlotsQuery.refetch() : undefined}
            availableSlots={followUpSlotsQuery.data?.filter(slot => fitsWindow(slot, activeFollowUp, selectedSlotDateIso)) ?? []}
            isLoadingSlots={followUpSlotsQuery.isLoading}
            isBooking={isBooking}
            onDateChange={setSelectedSlotDateIso}
            onProceedToCheckout={handleProceedToCheckout}
            onDismiss={handleBackToResults}
          />
        )}

        {/* Screen 50: Jadwal Lanjutan Terkonfirmasi */}
        {visibleStep === "confirmed" && (
          <FollowUpConfirmedView
            practitionerName={practitionerName}
            scheduledTime={confirmedScheduleLabel}
            onAddToCalendar={() => {
              haptics.success();
              const scheduleLabel = confirmedScheduleLabel;
              Alert.alert(
                "Pengingat Jadwal",
                `Bagikan jadwal konsultasi dengan ${practitionerName} (${scheduleLabel}).`,
                [
                  {
                    text: "Bagikan / Simpan",
                    onPress: () => {
                      void Share.share({
                        title: "Jadwal Konsultasi Seraphany",
                        message: `Konsultasi Lanjutan Seraphany\nPraktisi: ${practitionerName}\nJadwal: ${scheduleLabel}`,
                      }).catch(() => Alert.alert("Jadwal belum dapat dibagikan."));
                    },
                  },
                  { text: "Tutup", style: "cancel" },
                ],
              );
            }}
            onViewMySchedule={() => {
              haptics.selection();
              router.dismissTo({ pathname: ROUTES.PATIENT.HISTORY, params: { step: "upcoming" } });
            }}
            onBackToHome={() => {
              haptics.selection();
              router.dismissTo(ROUTES.PATIENT.DASHBOARD);
            }}
          />
        )}

        {/* Screen 51: Detail Rekomendasi Sesi Lanjutan */}
        {visibleStep === "recommendation" && (
          <FollowUpRecommendationView
            practitionerName={practitionerName}
            durationLabel={durationLabel}
            validUntil={
              activeFollowUp?.validUntil
                ? new Date(activeFollowUp.validUntil).toLocaleDateString("id-ID")
                : "-"
            }
            estimatedFee="Dihitung saat checkout"
            onProceedToSchedule={() => setCurrentStep("picker")}
            onDismiss={handleBackToResults}
          />
        )}

      </SafeAreaView>
    </SafeAreaView>
  );
}
