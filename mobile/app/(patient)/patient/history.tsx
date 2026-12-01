import React, { useState, useEffect, useMemo } from "react";
import { Alert } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Box } from "@/components/ui";
import {
  SessionListView,
  SessionDetailView,
  UpcomingScheduleView,
  type SessionItem,
} from "@/components/patient/history";
import { PatientTabBar } from "@/components/navigation/PatientTabBar";
import { usePatientConsultations, useMyFollowUps } from "@/hooks/useApiQueries";
import { ROUTES } from "@/constants/routes";
import { haptics } from "@/utils/haptics";

export default function HistoryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    step?: string;
    consultationId?: string;
    id?: string;
    guest?: string;
  }>();

  const isGuest = params.guest === "true";
  const requestedId = params.consultationId || params.id;

  // Navigation view mode: "list" (RW1) | "detail" (RW2) | "upcoming" (RW3)
  const initialView =
    params.step === "detail" ? "detail" : params.step === "upcoming" ? "upcoming" : "list";
  const [currentView, setCurrentView] = useState<"list" | "detail" | "upcoming">(initialView);
  const [activeTab, setActiveTab] = useState<"berlangsung" | "selesai">("berlangsung");
  const [selectedSession, setSelectedSession] = useState<SessionItem | null>(null);

  useEffect(() => {
    setCurrentView(
      params.step === "detail" ? "detail" : params.step === "upcoming" ? "upcoming" : "list",
    );
  }, [params.step]);

  const consultations = usePatientConsultations();
  const followUpsQuery = useMyFollowUps();
  const sessionData = consultations.data ?? [];

  // Map API consultations to SessionItem if available
  const mappedSessions: SessionItem[] = useMemo(
    () =>
      sessionData.map((s) => {
        const parsedDate = s.createdAt ? new Date(s.createdAt) : null;
        const formattedDate =
          parsedDate && !Number.isNaN(parsedDate.getTime())
            ? parsedDate.toLocaleDateString("id-ID")
            : "-";
        return {
          id: s.id,
          practitionerName: s.practitionerName || "Praktisi SeraPhany",
          practitionerSpecialization:
            s.practitionerSpecialization || "Psikolog / Psikiater",
          date: formattedDate,
          status: (s.status as any) || "FINISHED",
          format: "Chat",
          resultAvailable: s.status === "FINISHED",
          followUpAvailable: true,
        };
      }),
    [sessionData],
  );

  useEffect(() => {
    if (requestedId && mappedSessions.length > 0) {
      const found = mappedSessions.find((s) => s.id === requestedId);
      if (found) {
        setSelectedSession((prev) => (prev?.id === found.id ? prev : found));
      }
    }
  }, [requestedId, mappedSessions]);

  const activeSessionItem = mappedSessions.find(
    (s) => s.status === "ACTIVE" || s.status === "WAITING",
  );
  const completedSessionsList = mappedSessions.filter(
    (s) => s.status === "FINISHED",
  );

  const handleSelectSession = (session: SessionItem) => {
    haptics.selection();
    setSelectedSession(session);
    setCurrentView("detail");
  };

  const handleViewStatus = (session?: SessionItem | null) => {
    haptics.medium();
    if (session?.status === "WAITING") {
      router.push(ROUTES.PATIENT.MATCHING as never);
    } else if (session?.id || isGuest) {
      router.push({
        pathname: ROUTES.PATIENT.CHAT_ROOM,
        params: {
          consultationId: session?.id || "active-session",
          ...(isGuest ? { guest: "true" } : {}),
        },
      } as never);
    } else {
      Alert.alert("Sesi Belum Tersedia", "Pilih sesi aktif terlebih dahulu.");
    }
  };

  const handleViewUpcoming = () => {
    haptics.selection();
    setCurrentView("upcoming");
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      {/* View 1: Screen 52 (RW1 · Sesi: daftar) */}
      {currentView === "list" && (
        <Box className="flex-1">
          <SessionListView
            activeTab={activeTab}
            onTabChange={setActiveTab}
            activeSession={activeSessionItem}
            completedSessions={completedSessionsList}
            isGuest={isGuest}
            onSelectSession={handleSelectSession}
            onViewStatus={handleViewStatus}
            onViewUpcomingSchedule={handleViewUpcoming}
          />
          <PatientTabBar activeTab="sesi" />
        </Box>
      )}

      {/* View 2: Screen 53 (RW2 · Detail sesi) */}
      {currentView === "detail" && (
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
                consultationId: selectedSession?.id || requestedId || (isGuest ? "detail-session" : ""),
                ...(selectedSession?.resultAvailable ? { step: "result" } : {}),
                ...(isGuest ? { guest: "true" } : {}),
              },
            } as never);
          }}
          onScheduleFollowUp={() => {
            haptics.medium();
            router.push({
              pathname: ROUTES.PATIENT.FOLLOW_UPS,
              params: { step: "picker" },
            } as never);
          }}
          onRequestRefund={() => {
            haptics.light();
            router.push({
              pathname: ROUTES.PATIENT.REFUNDS,
              params: {
                step: "request",
                consultationId: selectedSession?.id || "detail-session",
              },
            } as never);
          }}
        />
      )}

      {/* View 3: Screen 54 (RW3 · Jadwal mendatang & ubah jadwal) */}
      {currentView === "upcoming" && (
        <UpcomingScheduleView
          upcomingSessions={[
            ...(sessionData
              .filter((c) => c.status === "ACTIVE" || c.status === "WAITING")
              .map((c) => {
                const raw = c.startedAt || c.createdAt;
                const d = raw ? new Date(raw) : null;
                return {
                  id: c.id,
                  practitionerName: c.practitionerName || "Psikolog Sesi",
                  dateLabel:
                    d && !Number.isNaN(d.getTime())
                      ? d.toLocaleString("id-ID", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "Jadwal terkonfirmasi",
                  statusLabel:
                    c.status === "ACTIVE" ? "Sedang berlangsung" : "Terkonfirmasi",
                };
              })),
            ...((followUpsQuery.data ?? [])
              .filter((f) => f.status === "SCHEDULED")
              .map((f) => {
                const d = f.scheduledDate ? new Date(f.scheduledDate) : null;
                return {
                  id: f.consultationId || f.id,
                  practitionerName: f.practitionerName || "Psikolog Pendamping",
                  dateLabel:
                    d && !Number.isNaN(d.getTime())
                      ? d.toLocaleString("id-ID", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "Sesi lanjutan terkonfirmasi",
                  statusLabel: "Terkonfirmasi",
                };
              })),
          ]}
          pendingPayments={(followUpsQuery.data ?? [])
            .filter((f) => f.status === "PENDING")
            .map((f) => ({
              id: f.consultationId || f.id,
              title: f.practitionerName
                ? `Sesi lanjutan · ${f.practitionerName}`
                : "Rekomendasi Sesi Lanjutan",
              subtitle: f.reason || "Menunggu pembayaran · ketuk untuk menjadwalkan",
            }))}
          onBack={() => {
            haptics.light();
            setCurrentView("list");
          }}
          onEnterSession={(sessionId) => {
            haptics.medium();
            router.push({
              pathname: ROUTES.PATIENT.CHAT_ROOM,
              params: {
                consultationId:
                  sessionId || selectedSession?.id || activeSessionItem?.id || requestedId || (isGuest ? "upcoming-confirmed" : ""),
                ...(isGuest ? { guest: "true" } : {}),
              },
            } as never);
          }}
          onReschedule={(sessionId) => {
            haptics.medium();
            router.push({
              pathname: ROUTES.PATIENT.FOLLOW_UPS,
              params: {
                step: "picker",
                mode: "reschedule",
                ...((sessionId || selectedSession?.id) ? { consultationId: sessionId || selectedSession?.id } : {}),
                ...(isGuest ? { guest: "true" } : {}),
              },
            } as never);
          }}
          onPayPendingSession={(itemId) => {
            haptics.medium();
            router.push({
              pathname: ROUTES.PATIENT.FOLLOW_UPS,
              params: {
                step: "picker",
                ...((itemId || selectedSession?.id || activeSessionItem?.id || requestedId)
                  ? {
                      consultationId:
                        itemId || selectedSession?.id || activeSessionItem?.id || requestedId,
                    }
                  : {}),
                ...(isGuest ? { guest: "true" } : {}),
              },
            } as never);
          }}
          onContactSupport={() => {
            haptics.selection();
            router.push(ROUTES.PATIENT.HELP as any);
          }}
        />
      )}
    </SafeAreaView>
  );
}
