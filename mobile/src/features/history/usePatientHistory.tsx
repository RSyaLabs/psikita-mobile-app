import { useIsFocused } from "@react-navigation/native";
import { isConsultationPaidByOrder } from "@/features/payment/consultationPayment";
import { selectFollowUp } from "@/features/follow-up/scheduling";
import { useState, useEffect, useMemo } from "react";
import { Alert } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { type SessionItem } from "@/components/patient/history";
import {
  usePatientConsultations,
  usePatientResults,
  useMyFollowUps,
  usePractitioner,
  useValidatedServerPaymentContext,
} from "@/hooks/useApiQueries";
import { selectLatestActiveConsultation } from "@/api/consultation.service";
import { ROUTES } from "@/constants/routes";
import { haptics } from "@/utils/haptics";

function elapsedSeconds(start?: string, finish?: string) {
  if (!start || !finish) return;
  const ms = Date.parse(finish) - Date.parse(start);
  return Number.isFinite(ms) && ms > 0 ? Math.ceil(ms / 1000) : undefined;
}

export function usePatientHistory() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    step?: string;
    consultationId?: string;
    id?: string;
  }>();

  const rawId = params.consultationId ?? params.id;
  const requestedId = typeof rawId === "string" ? rawId.trim() : undefined;

  // Navigation view mode: "list" (RW1) | "detail" (RW2) | "upcoming" (RW3)
  const initialView =
    params.step === "detail" ? "detail" : params.step === "upcoming" ? "upcoming" : "list";
  const [currentView, setCurrentView] = useState<"list" | "detail" | "upcoming">(initialView);
  const [activeTab, setActiveTab] = useState<"berlangsung" | "selesai">("berlangsung");
  const [selectedId, setSelectedId] = useState(requestedId);

  useEffect(() => {
    setCurrentView(
      params.step === "detail" ? "detail" : params.step === "upcoming" ? "upcoming" : "list",
    );
    setSelectedId(requestedId);
  }, [params.step, requestedId]);

  const focused = useIsFocused();
  const consultations = usePatientConsultations({ enabled: focused });
  const watchedId = useMemo(() => {
    if (!focused || currentView === "upcoming") return;
    const finished = consultations.data?.filter(s => s.status === "FINISHED") ?? [];
    if (currentView === "detail") return finished.find(s => s.id === selectedId)?.id;
    // Only monitor the latest session in the list, never poll for each historical row.
    let latestTime = -1;
    let latestId: string | undefined;
    for (const session of finished) {
      const time = Date.parse(session.finishedAt || session.createdAt || "");
      if (time > latestTime) {
        latestTime = time;
        latestId = session.id;
      }
    }
    return latestId;
  }, [consultations.data, currentView, focused, selectedId]);
  const { data: publishedResults } = usePatientResults({
    enabled: focused,
    waitForId: watchedId,
  });
  const followUpsQuery = useMyFollowUps({ enabled: focused, watchBookings: currentView === "upcoming" });
  const sessionData = consultations.data ?? [];
  const followUps = followUpsQuery.data ?? [];

  const activeRawConsultation = useMemo(
    () => selectLatestActiveConsultation(sessionData),
    [sessionData],
  );
  const activePractitionerQuery = usePractitioner(
    activeRawConsultation?.practitionerId ?? undefined,
  );
  const activePaymentContext = useValidatedServerPaymentContext(
    activeRawConsultation?.id,
  );
  const isActiveConsultationPaid = isConsultationPaidByOrder(
    activeRawConsultation?.id, activePaymentContext.billingOrder,
  );
  const isActivePaymentPending = activePaymentContext.billingOrder?.paymentStatus === "PENDING" &&
    activePaymentContext.billingOrder.orderType === "INITIAL";
  const isActiveConsultationExpired = Boolean(
    activeRawConsultation &&
      !isActiveConsultationPaid &&
      activePaymentContext?.billingOrder &&
      (activePaymentContext.billingOrder.paymentStatus === "EXPIRED" ||
        activePaymentContext.billingOrder.paymentStatus === "FAILED" ||
        activePaymentContext.billingOrder.paymentStatus === "CANCELLED" ||
        (activePaymentContext.billingOrder.paymentStatus === "PENDING" &&
          activePaymentContext.billingOrder.expiresAt &&
          Number.isFinite(Date.parse(activePaymentContext.billingOrder.expiresAt)) &&
          Date.parse(activePaymentContext.billingOrder.expiresAt) < Date.now())),
  );

  const resultsBySession = useMemo(
    () => new Map(publishedResults?.map(result => [result.consultationId, result])),
    [publishedResults],
  );
  const mappedSessions: SessionItem[] = useMemo(
    () =>
      sessionData.map((s) => {
        const result = s.status === "FINISHED" ? resultsBySession.get(s.id) : undefined;
        const date = result?.sessionDate || s.finishedAt || s.startedAt || s.createdAt;
        const parsedDate = date ? new Date(date) : null;
        const formattedDate =
          parsedDate && !Number.isNaN(parsedDate.getTime())
            ? parsedDate.toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
            : "-";
        const isCurrentActive = s.id === activeRawConsultation?.id;
        const hasFollowUp = Boolean(selectFollowUp(followUps, s.id, false));
        return {
          id: s.id,
          practitionerName:
            result?.practitionerName || s.practitionerName ||
            (isCurrentActive ? activePractitionerQuery.data?.fullName : undefined) ||
            (s.status === "WAITING" ? "Konsultasi baru" : "Praktisi"),
          practitionerSpecialization:
            s.practitionerSpecialization ||
            (isCurrentActive
              ? activePractitionerQuery.data?.specialization ||
                activePractitionerQuery.data?.title
              : undefined),
          date: formattedDate,
          status: s.status,
          durationMinutes: s.durationMinutes,
          elapsedSeconds: s.status === "FINISHED" ? elapsedSeconds(s.startedAt, s.finishedAt) : undefined,
          ...(isCurrentActive
            ? {
                isPaid: isActiveConsultationPaid,
                isPaymentPending: isActivePaymentPending,
                isExpired: isActiveConsultationExpired,
              }
            : {}),
          resultAvailable: Boolean(result),
          followUpAvailable: hasFollowUp,
        };
      }),
    [
      activePractitionerQuery.data?.fullName,
      activePractitionerQuery.data?.specialization,
      activePractitionerQuery.data?.title,
      activeRawConsultation?.id,
      followUps,
      isActiveConsultationExpired,
      isActivePaymentPending,
      isActiveConsultationPaid,
      resultsBySession,
      sessionData,
    ],
  );
  const selectedSession = mappedSessions.find(session => session.id === selectedId);

  const activeSessionItem =
    mappedSessions.find(s => s.id === activeRawConsultation?.id && (s.status === "ACTIVE" || !s.isExpired));
  const completedSessionsList = mappedSessions.filter(
    (s) => s.status === "FINISHED",
  );

  const handleSelectSession = (session: SessionItem) => {
    haptics.selection();
    setSelectedId(session.id);
    setCurrentView("detail");
  };

  const handleViewStatus = (session?: Pick<SessionItem, "id" | "status"> | null) => {
    haptics.medium();
    const targetSession = session ?? activeSessionItem;
    if (targetSession?.status === "WAITING" &&
        (followUpsQuery.isLoading || followUpsQuery.isError ||
          followUps.some(row => row.consultationId === targetSession.id))) {
      setCurrentView("upcoming");
      return;
    }
    if (
      targetSession?.status === "ACTIVE" ||
      (targetSession?.status === "WAITING" &&
        targetSession.id === activeRawConsultation?.id &&
        isActiveConsultationPaid)
    ) {
      router.push({
        pathname: ROUTES.PATIENT.CHAT_ROOM,
        params: {
          consultationId: targetSession.id,
        },
      });
    } else if (targetSession?.status === "WAITING" && targetSession.id) {
      router.push({
        pathname: activePaymentContext.billingOrder?.consultationId === targetSession.id &&
          activePaymentContext.billingOrder.payerType === "BPJS"
          ? ROUTES.PATIENT.PAYMENT_BPJS : ROUTES.PATIENT.CHECKOUT,
        params: {
          consultationId: targetSession.id,
        },
      });
    } else if (targetSession?.status === "FINISHED" && targetSession.id) {
      router.push({
        pathname: ROUTES.PATIENT.SESSION_SUMMARY,
        params: {
          consultationId: targetSession.id,
          step: "result",
        },
      });
    } else if (targetSession?.status === "CANCELLED") {
      setSelectedId(targetSession.id);
      setCurrentView("detail");
    } else {
      Alert.alert("Sesi Belum Tersedia", "Pilih sesi aktif terlebih dahulu.");
    }
  };

  const handleViewUpcoming = () => {
    haptics.selection();
    setCurrentView("upcoming");
  };

  return {
    router,
    currentView,
    setCurrentView,
    activeTab,
    setActiveTab,
    consultations,
    sessionData,
    followUps,
    followUpsQuery,
    activeRawConsultation,
    activePractitionerQuery,
    isActiveConsultationPaid,
    isActiveConsultationExpired,
    isActivePaymentPending,
    selectedSession,
    activeSessionItem,
    completedSessionsList,
    handleSelectSession,
    handleViewStatus,
    handleViewUpcoming,
  };
}
