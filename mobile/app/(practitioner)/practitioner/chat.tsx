import React, { useState, useEffect, useCallback } from "react";
import { Alert, BackHandler } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Box } from "@/components/ui";
import { PractitionerTabBar } from "@/components/navigation/PractitionerTabBar";
import {
  PractitionerSessionLobbyView,
  PractitionerLiveRoomView,
  PatientContextView,
  RequestAssessmentView,
  AssessmentAnswersView,
  SessionNotesView,
  SessionDisconnectedView,
  EndSessionConfirmView,
  type LobbySessionItem,
} from "@/components/practitioner/session";
import {
  useConsultations,
  useActiveConsultation,
  useAssignConsultationAssessment,
  useConsultationAssessments,
  useConsultationLifecycle,
  useConsultationNotes,
  useConsultationTriageHistory,
  useCreateSoapNote,
  useRoomMessages,
  useRoomRealtimeSync,
  useSendRoomMessage,
  usePatient,
  usePatientsMap,
  usePsychometricInstruments,
} from "@/hooks/useApiQueries";
import { normalizePsychometricCode } from "@/api/psychometrics.service";
import { ApiError } from "@/api/client";
import { ROUTES } from "@/constants/routes";
import { haptics, safeNavigateBack } from "@/utils";
import {
  buildPractitionerLobbySessions,
  computePractitionerSessionTiming,
  isConsultationPendingResult,
  isConsultationResultSubmitted,
  type LobbySessionFilter,
} from "@/utils/practitioner-session";

type SessionView =
  | "lobby"
  | "room"
  | "context"
  | "request-assessment"
  | "assessment-answers"
  | "notes"
  | "disconnected"
  | "end-session";

export default function PractitionerChatScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    view?: SessionView;
    consultationId?: string;
    id?: string;
    returnTo?: string;
    guest?: string;
  }>();

  const isGuest = params.guest === "true";
  const isReturningToDiagnosis = params.returnTo === "diagnosis";
  const paramId = params.consultationId || params.id;
  const initialView: SessionView =
    params.view || (paramId ? "room" : "lobby");
  const [activeView, setActiveView] = useState<SessionView>(initialView);
  const [lobbyFilter, setLobbyFilter] = useState<LobbySessionFilter>("today");
  const [consultationId, setConsultationId] = useState<string>(
    paramId || (isGuest ? "active-consultation-siti" : ""),
  );

  useEffect(() => {
    if (params.view) {
      setActiveView(params.view);
    } else if (paramId) {
      setActiveView("room");
    } else {
      setActiveView("lobby");
      if (!isGuest) {
        setConsultationId("");
      }
    }
  }, [isGuest, params.view, paramId]);

  useEffect(() => {
    if (paramId) {
      setConsultationId(paramId);
    }
  }, [paramId]);

  const consultationsQuery = useConsultations({ enabled: !isGuest });
  const { getPatientName } = usePatientsMap(
    (consultationsQuery.data ?? []).map((c) => c.patientId),
  );
  const activeConsultationId =
    consultationId ||
    (activeView !== "lobby"
      ? consultationsQuery.data?.find(
          (c) => c.status === "ACTIVE" || c.status === "WAITING",
        )?.id
      : undefined) ||
    "";
  const activeConsultation = useActiveConsultation(activeConsultationId || undefined);
  const activeContext = activeConsultation.context;
  const isInSessionScreen =
    !isGuest &&
    activeView !== "lobby" &&
    activeView !== "disconnected" &&
    Boolean(activeContext?.consultationId);
  useConsultationLifecycle(
    activeContext?.consultationId,
    activeContext?.status,
    isInSessionScreen,
  );
  const activePatientId = activeConsultation.data?.patientId ?? activeContext?.patientId;
  const { data: currentPatient } = usePatient(activePatientId);
  const psychometricInstruments = usePsychometricInstruments();
  const isRoomActive = activeView !== "lobby";
  const messagesQuery = useRoomMessages(
    isRoomActive ? activeContext?.roomId : undefined,
    activeContext?.status,
  );
  useRoomRealtimeSync(
    isRoomActive ? activeContext?.roomId : undefined,
    activeContext?.status,
  );
  const sendMessageMutation = useSendRoomMessage();
  const notesQuery = useConsultationNotes(activeConsultationId);
  const assessmentsQuery = useConsultationAssessments(activeConsultationId, {
    enabled: !isGuest && Boolean(activeConsultationId),
  });
  const triageHistoryQuery = useConsultationTriageHistory(activeConsultationId, {
    enabled: !isGuest && Boolean(activeConsultationId),
  });
  const latestTriage = triageHistoryQuery.data?.[0];
  const soapMutation = useCreateSoapNote();
  const assignAssessmentMutation = useAssignConsultationAssessment();
  const [assessmentSent, setAssessmentSent] = useState(false);
  const [notesDraft, setNotesDraft] = useState<string>("");
  const [roomDraftByConsultation, setRoomDraftByConsultation] = useState<
    Record<string, string>
  >({});
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [guestMessages, setGuestMessages] = useState<
    Array<{ id: string; sender: "practitioner" | "patient"; text: string }>
  >([]);

  const activeListItem = consultationsQuery.data?.find(
    (c) => c.id === activeConsultationId,
  );
  const effectiveStatus = activeContext?.status || activeConsultation.data?.status || activeListItem?.status;
  const isRoomReadOnly =
    !isGuest && (effectiveStatus === "FINISHED" || effectiveStatus === "CANCELLED");
  const isResultSubmitted =
    !isGuest &&
    isConsultationResultSubmitted(activeConsultation.data ?? activeListItem);
  const currentRoomDraftKey = activeConsultationId || "default";
  const currentRoomInputText = roomDraftByConsultation[currentRoomDraftKey] ?? "";
  const latestAssessment =
    assessmentsQuery.data?.find((a) => a.status === "COMPLETED") ??
    assessmentsQuery.data?.[0];
  const latestNote = notesQuery.data?.[notesQuery.data.length - 1];

  useEffect(() => {
    setAssessmentSent(false);
  }, [activeConsultationId]);

  useEffect(() => {
    setNotesDraft(latestNote?.soap?.subjective || "");
  }, [activeConsultationId, latestNote?.id, latestNote?.soap?.subjective]);

  useEffect(() => {
    if (
      isGuest ||
      effectiveStatus !== "ACTIVE" ||
      (activeView !== "room" && activeView !== "end-session")
    ) {
      return;
    }
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [activeView, effectiveStatus, isGuest]);

  const currentPatientName =
    currentPatient?.fullName ||
    getPatientName(activePatientId, activeListItem?.patientName) ||
    "Pasien Sesi";

  const patientBioText = React.useMemo(() => {
    if (!currentPatient) return undefined;
    const parts: string[] = [];
    if (currentPatient.birthDate) {
      const dob = new Date(currentPatient.birthDate);
      if (!Number.isNaN(dob.getTime())) {
        const ageDiff = Date.now() - dob.getTime();
        const ageYears = Math.max(0, Math.floor(ageDiff / (365.25 * 24 * 60 * 60 * 1000)));
        if (ageYears > 0 && ageYears < 120) parts.push(`${ageYears} tahun`);
      }
    }
    if (currentPatient.gender === "FEMALE") parts.push("Perempuan");
    else if (currentPatient.gender === "MALE") parts.push("Laki-laki");
    if (currentPatient.medicalRecordNumber) {
      parts.push(`RM ${currentPatient.medicalRecordNumber}`);
    }
    return parts.length > 0 ? parts.join(" · ") : undefined;
  }, [currentPatient]);

  const sessionTiming = React.useMemo(
    () =>
      computePractitionerSessionTiming(
        activeConsultation.data ?? activeListItem,
        nowMs,
      ),
    [activeConsultation.data, activeListItem, nowMs],
  );

  const pendingResultSummary = React.useMemo(() => {
    const item = (consultationsQuery.data ?? []).find(isConsultationPendingResult);
    if (!item) return null;
    const rawTime = item.finishedAt || item.updatedAt || item.createdAt;
    const d = rawTime ? new Date(rawTime) : null;
    return {
      id: item.id,
      patientName: getPatientName(item.patientId, item.patientName),
      finishedTime:
        d && !Number.isNaN(d.getTime())
          ? d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
          : "Baru saja",
    };
  }, [consultationsQuery.data, getPatientName]);

  const lobbySessions: LobbySessionItem[] = React.useMemo(
    () =>
      buildPractitionerLobbySessions(
        consultationsQuery.data ?? [],
        getPatientName,
      ),
    [consultationsQuery.data, getPatientName],
  );

  const exitNotesView = useCallback(() => {
    if (isReturningToDiagnosis || params.view === "notes") {
      safeNavigateBack(router, ROUTES.PRACTITIONER.DIAGNOSIS);
      return;
    }
    setActiveView("room");
  }, [isReturningToDiagnosis, params.view, router]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (activeView === "notes") {
        exitNotesView();
        return true;
      }
      if (
        activeView === "context" ||
        activeView === "request-assessment" ||
        activeView === "assessment-answers" ||
        activeView === "end-session"
      ) {
        setActiveView("room");
        return true;
      }
      if (activeView === "room" && !paramId) {
        setActiveView("lobby");
        if (!isGuest) setConsultationId("");
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [activeView, exitNotesView, isGuest, paramId]);

  const handleEnterSession = (id: string) => {
    haptics.light();
    setConsultationId(id);
    setActiveView("room");
  };

  const handleCompleteResult = (id: string) => {
    haptics.light();
    router.push({
      pathname: ROUTES.PRACTITIONER.DIAGNOSIS,
      params: { consultationId: id || activeConsultationId },
    } as never);
  };

  const handleSaveNotes = async (notesText: string) => {
    setNotesDraft(notesText);
    if (isGuest || isRoomReadOnly) {
      haptics.light();
      exitNotesView();
      return;
    }

    const trimmed = notesText.trim();
    if (!trimmed) {
      exitNotesView();
      return;
    }

    const context = activeConsultation.context;
    if (!context) {
      haptics.error();
      Alert.alert("Sesi Belum Aktif", "Pilih sesi aktif sebelum menyimpan catatan klinis.");
      return;
    }

    try {
      await soapMutation.mutateAsync({
        context,
        dto: {
          subjective: trimmed,
          objective: "Observasi klinis dalam sesi",
          assessment: "Dalam evaluasi",
          plan: "Tindak lanjut sesuai rencana sesi",
        },
      });
      haptics.success();
      exitNotesView();
    } catch (err: unknown) {
      haptics.error();
      Alert.alert(
        "Gagal Menyimpan Catatan",
        err instanceof ApiError
          ? err.message
          : "Catatan klinis gagal disimpan. Silakan coba lagi.",
      );
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <Box className="flex-1">
        {activeView === "lobby" && (
          <PractitionerSessionLobbyView
            pendingResult={pendingResultSummary}
            sessions={lobbySessions}
            filter={lobbyFilter}
            onChangeFilter={setLobbyFilter}
            onEnterSession={handleEnterSession}
            onCompleteResult={handleCompleteResult}
            onViewPendingPayment={handleEnterSession}
          />
        )}

        {activeView === "room" && (
          <PractitionerLiveRoomView
            patientName={currentPatientName}
            sessionStatusLabel={sessionTiming.statusLabel}
            hasAssessmentSent={assessmentSent || Boolean(assessmentsQuery.data?.length)}
            isReadOnly={isRoomReadOnly}
            isResultSubmitted={isResultSubmitted}
            inputText={currentRoomInputText}
            onChangeInputText={(text) =>
              setRoomDraftByConsultation((prev) => ({
                ...prev,
                [currentRoomDraftKey]: text,
              }))
            }
            messages={
              isGuest
                ? guestMessages
                : (messagesQuery.data ?? []).map((m) => ({
                    id: m.id,
                    sender:
                      m.senderRole === "PATIENT" ||
                      (m.senderRole === "UNKNOWN" &&
                        Boolean(activePatientId) &&
                        m.senderId === activePatientId)
                        ? "patient"
                        : "practitioner",
                    text: m.content,
                  }))
            }
            onSendMessage={async (text) => {
              if (isRoomReadOnly) return false;
              if (isGuest) {
                setGuestMessages((prev) => [
                  ...prev,
                  { id: `msg-${Date.now()}`, sender: "practitioner", text },
                ]);
                return true;
              }
              if (!activeContext?.roomId) {
                haptics.error();
                Alert.alert(
                  "Ruang Sesi Belum Aktif",
                  "Masuk melalui jadwal atau konsultasi aktif untuk mengirim pesan ke pasien.",
                );
                return false;
              }
              try {
                await sendMessageMutation.mutateAsync({
                  roomId: activeContext.roomId,
                  dto: { content: text, senderRole: "PRACTITIONER" },
                });
                haptics.light();
                return true;
              } catch (err: unknown) {
                haptics.error();
                Alert.alert(
                  "Gagal Mengirim Pesan",
                  err instanceof ApiError
                    ? err.message
                    : "Pesan gagal dikirim. Silakan coba lagi.",
                );
                return false;
              }
            }}
            onBack={() => {
              setActiveView("lobby");
              if (!isGuest) setConsultationId("");
            }}
            onOpenContext={() => setActiveView("context")}
            onOpenRequestAssessment={() => setActiveView("request-assessment")}
            onOpenNotes={() => setActiveView("notes")}
            onViewAssessmentAnswers={() => setActiveView("assessment-answers")}
            onEndSession={() => setActiveView("end-session")}
            onOpenResult={() => handleCompleteResult(activeConsultationId)}
            onStartVideoCall={() => {
              haptics.light();
              Alert.alert(
                "Panggilan Video",
                "Sesi konsultasi berlangsung melalui ruang chat real-time. Fitur panggilan video akan otomatis aktif bila kanal video tersedia.",
              );
            }}
          />
        )}

        {activeView === "context" && (
          <PatientContextView
            patientName={currentPatientName}
            patientBio={patientBioText}
            chiefComplaint={
              latestTriage
                ? `Skrining pra-sesi ${latestTriage.questionnaireType} (skor ${latestTriage.score}, tingkat ${latestTriage.level})`
                : latestNote?.soap?.subjective
            }
            functionalImpact={
              latestTriage
                ? `Disposisi: ${latestTriage.disposition}${latestTriage.hasRedFlags ? " · Terdeteksi tanda perhatian" : " · Tanpa tanda bahaya"}`
                : undefined
            }
            urgencyLevel={
              latestTriage
                ? `${latestTriage.level}${latestTriage.hasRedFlags ? " (RED FLAG)" : ""}`
                : activeListItem?.status === "ACTIVE"
                  ? "Sesi sedang berlangsung"
                  : activeListItem?.status === "FINISHED"
                    ? "Sesi selesai"
                    : undefined
            }
            sessionHistory={(consultationsQuery.data ?? [])
              .filter(
                (c) =>
                  Boolean(activePatientId) &&
                  c.patientId === activePatientId &&
                  c.id !== activeConsultationId,
              )
              .map((c) => {
                const raw = c.finishedAt || c.startedAt || c.createdAt;
                const d = raw ? new Date(raw) : null;
                return {
                  id: c.id,
                  dateLabel:
                    d && !Number.isNaN(d.getTime())
                      ? d.toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                      : "Konsultasi Sebelumnya",
                  statusLabel:
                    c.status === "FINISHED"
                      ? "Selesai"
                      : c.status === "CANCELLED"
                        ? "Dibatalkan"
                        : c.status === "ACTIVE"
                          ? "Berlangsung"
                          : "Terjadwal",
                };
              })}
            onBack={() => setActiveView("room")}
          />
        )}

        {activeView === "request-assessment" && (
          <RequestAssessmentView
            instruments={
              !isGuest && psychometricInstruments.data?.length
                ? psychometricInstruments.data.map((ins) => ({
                    id: ins.code,
                    name: ins.title,
                    duration: ins.estimatedMinutes ? `${ins.estimatedMinutes} menit` : "Fleksibel",
                  }))
                : undefined
            }
            onSendAssessment={async (instrumentId) => {
              if (!isGuest && !activeConsultation.context) {
                haptics.error();
                Alert.alert("Sesi Belum Aktif", "Pilih konsultasi aktif untuk mengirim asesmen.");
                return;
              }
              if (!isGuest && activeContext?.consultationId) {
                const chosen = psychometricInstruments.data?.find(
                  (i) => i.code === instrumentId || normalizePsychometricCode(i.code) === normalizePsychometricCode(instrumentId),
                );
                const typeCode = normalizePsychometricCode(chosen?.code || instrumentId);
                try {
                  await assignAssessmentMutation.mutateAsync({
                    consultationId: activeContext.consultationId,
                    dto: {
                      typeCode,
                      version: chosen?.version ?? 1,
                    },
                  });
                } catch (err: unknown) {
                  haptics.error();
                  Alert.alert(
                    "Gagal Mengirim Asesmen",
                    err instanceof ApiError
                      ? err.message
                      : "Instrumen asesmen belum dapat ditugaskan ke sesi ini.",
                  );
                  return;
                }
                if (activeContext.roomId) {
                  await sendMessageMutation
                    .mutateAsync({
                      roomId: activeContext.roomId,
                      dto: {
                        content: `[Permintaan Asesmen] Silakan lengkapi instrumen ${chosen?.title || typeCode} pada kartu asesmen sesi.`,
                        senderRole: "PRACTITIONER",
                      },
                    })
                    .catch(() => {});
                }
              }
              setAssessmentSent(true);
              haptics.success();
              setActiveView("room");
            }}
            onCancel={() => setActiveView("room")}
          />
        )}

        {activeView === "assessment-answers" && (
          <AssessmentAnswersView
            patientName={currentPatientName}
            instrumentName={
              latestAssessment
                ? `${latestAssessment.typeCode} (v${latestAssessment.typeVersion})`
                : undefined
            }
            completionTime={
              latestAssessment?.completedAt
                ? new Date(latestAssessment.completedAt).toLocaleString("id-ID", {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : latestAssessment
                  ? "Menunggu pasien mengisi"
                  : "-"
            }
            totalScore={
              typeof latestAssessment?.totalScore === "number"
                ? String(latestAssessment.totalScore)
                : "-"
            }
            interpretation={
              latestAssessment
                ? latestAssessment.status === "COMPLETED"
                  ? latestAssessment.hasRedFlags
                    ? "Terdeteksi tanda perlu perhatian khusus"
                    : "Asesmen telah diselesaikan pasien"
                  : "Menunggu jawaban pasien"
                : "Belum tersedia"
            }
            onTransferToNotes={() => {
              if (latestAssessment) {
                const summaryLine = `[Asesmen ${latestAssessment.typeCode}] Skor: ${
                  typeof latestAssessment.totalScore === "number"
                    ? latestAssessment.totalScore
                    : "-"
                }${latestAssessment.hasRedFlags ? " (Perlu perhatian)" : ""}`;
                setNotesDraft((prev) =>
                  prev.includes(summaryLine)
                    ? prev
                    : prev
                      ? `${prev}\n${summaryLine}`
                      : summaryLine,
                );
              }
              setActiveView("notes");
            }}
            onBack={() => setActiveView("room")}
          />
        )}

        {activeView === "notes" && (
          <SessionNotesView
            initialNotes={notesDraft || latestNote?.soap?.subjective || ""}
            isReadOnly={isRoomReadOnly}
            onBack={exitNotesView}
            onSaveAndClose={(notesText) => {
              void handleSaveNotes(notesText);
            }}
          />
        )}

        {activeView === "disconnected" && (
          <SessionDisconnectedView
            onReconnect={() => setActiveView("room")}
            onBack={() => setActiveView("lobby")}
          />
        )}

        {activeView === "end-session" && (
          <EndSessionConfirmView
            patientName={currentPatientName}
            elapsedDuration={sessionTiming.elapsed}
            remainingDuration={sessionTiming.remaining}
            onConfirmEndAndFillResults={() => {
              haptics.success();
              setActiveView("room");
              router.push({
                pathname: ROUTES.PRACTITIONER.DIAGNOSIS,
                params: {
                  consultationId: activeConsultationId,
                  ...(isGuest ? { guest: "true" } : {}),
                },
              } as never);
            }}
            onResumeSession={() => setActiveView("room")}
          />
        )}
      </Box>

      {activeView === "lobby" && (
        <PractitionerTabBar activeTab="sesi" />
      )}
    </SafeAreaView>
  );
}
