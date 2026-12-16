import type { PendingSchedulePaymentItem } from "@/components/patient/history/UpcomingScheduleView";
import { useCallback, useEffect, useState } from "react";
import { BackHandler } from "react-native";
import { useFocusEffect } from "expo-router";
import { useReleaseHold } from "@/features/follow-up/useReleaseHold";
import { followUpLabel, canPayFollowUp, selectFollowUp } from "@/features/follow-up/scheduling";
import { SafeAreaView } from "react-native-safe-area-context";
import { Box } from "@/components/ui";
import { LoadingState, ErrorState } from "@/components/common/AsyncState";
import { SessionListView, SessionDetailView, UpcomingScheduleView } from "@/components/patient/history";
import { PatientTabBar } from "@/components/navigation/PatientTabBar";
import { ROUTES } from "@/constants/routes";
import { haptics } from "@/utils/haptics";
import { usePatientHistory } from "./usePatientHistory";

export default function HistoryScreen() {
  const { releasing, confirmRelease } = useReleaseHold();
  const {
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
  } = usePatientHistory();

  const [scheduleTime, setScheduleTime] = useState(Date.now);
  const nextExpiry = Math.min(...followUps
    .filter(item => item.status === "BOOKED")
    .map(item => Date.parse(item.holdExpiresAt ?? ""))
    .filter(time => time > scheduleTime));
  useEffect(() => {
    if (currentView !== "upcoming" || !Number.isFinite(nextExpiry)) return;
    const timer = setTimeout(() => {
      setScheduleTime(Date.now());
      void followUpsQuery.refetch();
    }, Math.min(Math.max(0, nextExpiry - Date.now()), 2_147_483_647));
    return () => clearTimeout(timer);
  }, [currentView, nextExpiry, followUpsQuery.refetch]);

  useFocusEffect(
    useCallback(() => {
      if (currentView === "list") return;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        haptics.light();
        setCurrentView("list");
        return true;
      });
      return () => sub.remove();
    }, [currentView]),
  );

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      {/* View 1: Screen 52 (RW1 · Sesi: daftar) */}
      {currentView === "list" && (
        <Box className="flex-1">
          {consultations.isLoading ? (
            <LoadingState label="Memuat riwayat sesi" />
          ) : consultations.isError && !consultations.data ? (
            <ErrorState label="Riwayat sesi belum bisa dimuat" onRetry={() => void consultations.refetch()} />
          ) : (
            <SessionListView
              activeTab={activeTab}
              onTabChange={setActiveTab}
              activeSession={activeSessionItem}
              completedSessions={completedSessionsList}
              onSelectSession={handleSelectSession}
              onViewStatus={handleViewStatus}
              onViewUpcomingSchedule={handleViewUpcoming}
            />
          )}
          <PatientTabBar activeTab="sesi" />
        </Box>
      )}

      {/* View 2: Screen 53 (RW2 · Detail sesi) */}
      {currentView === "detail" && !selectedSession && (
        consultations.isLoading ? <LoadingState label="Memuat sesi" /> :
          <ErrorState label="Sesi belum tersedia" retryLabel="Kembali ke daftar" onRetry={() => setCurrentView("list")} />
      )}
      {currentView === "detail" && selectedSession && (
        <SessionDetailView
          session={selectedSession}
          onBack={() => {
            haptics.light();
            setCurrentView("list");
          }}
          onViewResults={() => {
            haptics.medium();
            router.push({
              pathname: ROUTES.PATIENT.SESSION_SUMMARY,
              params: {
                consultationId: selectedSession.id,
                step: "result",
              },
            });
          }}
          onScheduleFollowUp={() => {
            haptics.medium();
            router.push({
              pathname: ROUTES.PATIENT.FOLLOW_UPS,
              params: {
                step: "picker",
                consultationId: selectedSession.id,
              },
            });
          }}
          onRequestRefund={() => {
            haptics.light();
            router.push({
              pathname: ROUTES.PATIENT.REFUNDS,
              params: {
                step: "request",
                consultationId: selectedSession.id,
              },
            });
          }}
        />
      )}

      {/* View 3: Screen 54 (RW3 · Jadwal mendatang & ubah jadwal) */}
      {currentView === "upcoming" && (
        consultations.isLoading || followUpsQuery.isLoading ? (
          <LoadingState label="Memuat jadwal" />
        ) : consultations.isError || followUpsQuery.isError ? (
          <ErrorState label="Jadwal belum bisa dimuat" onRetry={() => {
            void consultations.refetch();
            void followUpsQuery.refetch();
          }} />
        ) :
        <UpcomingScheduleView
          upcomingSessions={[
            ...(sessionData
              .filter(
                (c) =>
                  c.status === "ACTIVE" ||
                  (c.status === "WAITING" &&
                    !followUps.some(f => f.consultationId === c.id) &&
                    c.id === activeRawConsultation?.id &&
                    isActiveConsultationPaid),
              )
              .map((c) => {
                const raw = c.startedAt || c.createdAt;
                const d = raw ? new Date(raw) : null;
                return {
                  id: c.id,
                  practitionerName:
                    c.practitionerName ||
                    (c.id === activeRawConsultation?.id
                      ? activePractitionerQuery.data?.fullName
                      : undefined) ||
                    "Praktisi",
                  dateLabel:
                    d && !Number.isNaN(d.getTime())
                      ? d.toLocaleString("id-ID", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "Waktu belum tersedia",
                  statusLabel:
                    c.status === "ACTIVE" ? "Sedang berlangsung" : "Terkonfirmasi",
                };
              })),
            ...(followUps
              .filter((f) => f.status === "CONFIRMED" && f.consultationId && f.consultationId !== f.originConsultationId &&
                !sessionData.some(c => c.id === f.consultationId && c.status !== "WAITING"))
              .map((f) => {
                const d = f.scheduledAt ? new Date(f.scheduledAt) : null;
                return {
                  id: f.consultationId!,
                  canReschedule: !f.requiresAdminReview && Date.parse(f.validUntil) > Date.now(),
                  practitionerName: f.practitionerName || "Praktisi",
                  dateLabel:
                    d && !Number.isNaN(d.getTime())
                      ? d.toLocaleString("id-ID", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "Waktu belum tersedia",
                  statusLabel: "Terkonfirmasi",
                };
              })),
          ]}
          pendingPayments={[
            ...sessionData
              .filter(
                (c) =>
                  c.status === "WAITING" &&
                  !followUps.some(f => f.consultationId === c.id) &&
                  c.id === activeRawConsultation?.id && (isActivePaymentPending || isActiveConsultationExpired),
              )
              .map((c) => ({
                id: c.id,
                title:
                  c.practitionerName ||
                  (c.id === activeRawConsultation?.id
                    ? activePractitionerQuery.data?.fullName
                    : undefined) ||
                  "Konsultasi Menunggu Pembayaran",
                subtitle:
                  c.id === activeRawConsultation?.id && isActiveConsultationExpired
                    ? "Pembayaran kedaluwarsa · ketuk untuk bayar ulang"
                    : "Menunggu pembayaran · ketuk untuk bayar",
              })),
            ...followUps.flatMap<PendingSchedulePaymentItem>(f => {
              const id = f.consultationId;
              if (f.status !== "BOOKED" || !id || id === f.originConsultationId) return [];
              if (!canPayFollowUp(f, scheduleTime)) return [{
                id, title: followUpLabel(f, scheduleTime),
                subtitle: "Periksa status jadwal sebelum melanjutkan.",
                checkStatus: true,
              }];
              return [{
                id, title: f.scheduledAt ? new Date(f.scheduledAt).toLocaleString("id-ID") : "Sesi lanjutan",
                subtitle: "Slot ditahan · lanjutkan pembayaran",
                isReleasing: releasing,
                release: !f.requiresAdminReview ? () => confirmRelease(f.id, id) : undefined,
              }];
            }),
            ...followUps.filter(f => f.status === "ISSUED" && f.requiresAdminReview)
              .map(f => ({ id: f.id, title: "Tindak lanjut", subtitle: "", review: true })),
            ...(followUps
              .filter(f => selectFollowUp(followUps, f.originConsultationId, false)?.id === f.id)
              .map((f) => ({
                id: f.originConsultationId,
                needsSchedule: true,
                title: f.practitionerName
                  ? `Sesi lanjutan · ${f.practitionerName}`
                  : "Rekomendasi Sesi Lanjutan",
                subtitle: "Pilih jadwal tindak lanjut",
              }))),
          ]}
          onBack={() => {
            haptics.light();
            setCurrentView("list");
          }}
          onEnterSession={(sessionId) => {
            if (!sessionId) return;
            haptics.medium();
            router.push({
              pathname: ROUTES.PATIENT.CHAT_ROOM,
              params: {
                consultationId: sessionId,
              },
            });
          }}
          onReschedule={(sessionId) => {
            if (!sessionId) return;
            haptics.medium();
            router.push({
              pathname: ROUTES.PATIENT.FOLLOW_UPS,
              params: {
                step: "picker",
                mode: "reschedule",
                consultationId: sessionId,
              },
            });
          }}
          onPayPendingSession={(itemId) => {
            if (!itemId) return;
            haptics.medium();
            const held = followUps.find(f => f.status === "BOOKED" && f.consultationId === itemId);
            if (held?.consultationId && !canPayFollowUp(held)) {
              router.push({
                pathname: ROUTES.PATIENT.FOLLOW_UPS,
                params: { step: "picker", consultationId: held.originConsultationId },
              });
              return;
            }
            if (held?.consultationId) {
              router.push({
                pathname: ROUTES.PATIENT.CHECKOUT,
                params: {
                  consultationId: held.consultationId,
                  followUp: "true",
                  holdExpiresAt: held.holdExpiresAt ?? undefined,
                },
              });
              return;
            }
            const waitingConsultation = sessionData.find(
              (c) => c.id === itemId && c.status === "WAITING",
            );
            if (waitingConsultation) {
              const docName =
                waitingConsultation.practitionerName ||
                (waitingConsultation.id === activeRawConsultation?.id
                  ? activePractitionerQuery.data?.fullName
                  : undefined);
              router.push({
                pathname: ROUTES.PATIENT.CHECKOUT,
                params: {
                  consultationId: waitingConsultation.id,
                  ...(waitingConsultation.practitionerId
                    ? { doctorId: waitingConsultation.practitionerId }
                    : {}),
                  ...(docName ? { doctorName: docName } : {}),
                },
              });
              return;
            }
            router.push({
              pathname: ROUTES.PATIENT.FOLLOW_UPS,
              params: {
                step: "picker",
                consultationId: itemId,
              },
            });
          }}
          onContactSupport={() => {
            haptics.selection();
            router.push(ROUTES.PATIENT.HELP);
          }}
        />
      )}
    </SafeAreaView>
  );
}
