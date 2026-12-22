import React, { useEffect, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { EmptyState, ErrorState, LoadingState } from "@/components/common";
import { SessionOvertimeSheet } from "@/components/patient/chat";
import { useActiveConsultation, usePractitioner } from "@/hooks/useApiQueries";
import { ROUTES } from "@/constants/routes";
import { safeNavigateBack } from "@/utils/navigation";

export default function OvertimeModalScreen() {
  const router = useRouter();
  const { consultationId: routeId } = useLocalSearchParams<{
    consultationId?: string;
  }>();

  const consultationId = typeof routeId === "string" ? routeId.trim() : "";
  const consultation = useActiveConsultation(consultationId, true);
  const practitioner = usePractitioner(consultation.context?.practitionerId);
  const practitionerName = practitioner.data?.fullName || "Praktisi";

  const [isOpen, setIsOpen] = useState(true);
  const focused = useIsFocused();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const isActive = Boolean(consultationId && consultation.data?.id === consultationId && consultation.data.status === "ACTIVE");

  useEffect(() => {
    if (!focused || !isActive) return;
    setNowMs(Date.now());
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [focused, isActive]);

  const handleClose = () => {
    setIsOpen(false);
    safeNavigateBack(
      router,
      consultationId
        ? ({ pathname: ROUTES.PATIENT.CHAT_ROOM, params: { consultationId } } as any)
        : ROUTES.PATIENT.HISTORY,
    );
  };

  const handleProceedToPayment = (minutes: 15 | 30) => {
    if (!isActive || consultation.isError || consultation.isFetching) {
      handleClose();
      return;
    }
    setIsOpen(false);
    router.replace({
      pathname: ROUTES.PATIENT.CHECKOUT,
      params: {
        consultationId: consultationId || "",
        overtime: String(minutes),
      },
    } as any);
  };

  const handleEndSessionOnTime = () => {
    setIsOpen(false);
    if (consultation.data?.status === "FINISHED") {
      router.replace({
        pathname: ROUTES.PATIENT.SESSION_SUMMARY,
        params: {
          consultationId: consultationId || "",
        },
      } as any);
      return;
    }
    handleClose();
  };

  const remainingLabel = React.useMemo(() => {
    const c = consultation.data;
    if (!c) return "--:--";
    const dur = c.durationMinutes;
    if (!dur || dur < 1 || c.status !== "ACTIVE") return "--:--";
    if (c.startedAt) {
      const startMs = new Date(c.startedAt).getTime();
      if (!Number.isNaN(startMs)) {
        const remSec = Math.max(0, dur * 60 - Math.max(0, Math.floor((nowMs - startMs) / 1000)));
        return `${String(Math.floor(remSec / 60)).padStart(2, "0")}:${String(remSec % 60).padStart(2, "0")}`;
      }
    }
    return "--:--";
  }, [consultation.data, nowMs]);

  if (consultationId && (consultation.isLoading || consultation.isFetching)) {
    return <LoadingState fullScreen onBack={handleClose} label="Memeriksa waktu sesi" />;
  }
  if (consultationId && consultation.isError) {
    return <ErrorState fullScreen onBack={handleClose} label="Waktu sesi belum bisa dimuat"
      onRetry={() => void consultation.refetch()} />;
  }
  if (!isActive) {
    return <EmptyState fullScreen onBack={handleClose} label="Perpanjangan belum tersedia"
      description="Anda hanya bisa menambah waktu saat sesi berlangsung."
      actionLabel="Buka daftar sesi" onAction={() => router.replace(ROUTES.PATIENT.HISTORY)} />;
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <SessionOvertimeSheet
        isOpen={isOpen}
        timeRemaining={remainingLabel}
        practitionerName={practitionerName}
        onClose={handleClose}
        onProceedToPayment={handleProceedToPayment}
        onEndSessionOnTime={handleEndSessionOnTime}
      />
    </SafeAreaView>
  );
}
