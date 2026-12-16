import { ErrorState, LoadingState } from "@/components/common";
import { isConsultationPendingResult } from "@/utils/practitioner-session";
import { deliveryLabel, messageRole } from "../chatMessages";
import { JoiningRoom } from "@/features/consultation/JoiningRoom";
import { actionErrorMessage } from "@/utils/action-error-message";
import { Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Box } from "@/components/ui";
import { PractitionerTabBar } from "@/components/navigation/PractitionerTabBar";
import {
  PractitionerSessionLobbyView,
  PractitionerLiveRoomView,
  PatientContextView,
  SessionNotesView,
  SessionDisconnectedView,
  EndSessionConfirmView,
} from "@/components/practitioner/session";
import { ROUTES } from "@/constants/routes";
import { haptics, safeNavigateBack } from "@/utils";
import { SessionAssessmentRequest } from "./SessionAssessmentRequest";
import { SessionAssessmentAnswers } from "./SessionAssessmentAnswers";
import { usePractitionerChat } from "./usePractitionerChat";

export default function PractitionerChatScreen() {
  const model = usePractitionerChat();
  const {
    router,
    finish,
    ending,
    activeView,
    routeView,
    setActiveView,
    lobbyFilter,
    setLobbyFilter,
    setConsultationId,
    consultationsQuery,
    activeConsultationId,
    activeConsultation,
    activeContext,
    join,
    activePatientId,
    canInteract,
    messagesQuery,
    sendMessageMutation,
    assessmentsQuery,
    latestTriage,
    assessmentSent,
    notesDraft,
    handleNotesDraftChange,
    isSavingNotes,
    setRoomDraftByConsultation,
    activeListItem,
    effectiveStatus,
    isRoomReadOnly,
    isResultSubmitted,
    currentRoomDraftKey,
    currentRoomInputText,
    latestNote,
    currentPatientName,
    patientBioText,
    sessionTiming,
    pendingResultSummary,
    lobbySessions,
    exitNotesView,
    handleEnterSession,
    handleCompleteResult,
    handleSaveNotes,
  } = model;

  if (join.pending) {
    return <JoiningRoom failed={join.failed} retry={join.retry} back={() => setActiveView("lobby")} />;
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <Box className="flex-1">
        {activeView === "lobby" && (
          consultationsQuery.isPending || (consultationsQuery.isError && consultationsQuery.isFetching)
            ? <LoadingState fullScreen label="Memuat sesi konsultasi" />
            : consultationsQuery.isError
            ? <ErrorState fullScreen label="Daftar sesi belum bisa dimuat" description="Coba lagi untuk melihat jadwal dan hasil yang tertunda." onRetry={() => void consultationsQuery.refetch()} />
            : <PractitionerSessionLobbyView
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
            key={currentRoomDraftKey}
            patientName={currentPatientName}
            sessionStatusLabel={sessionTiming.statusLabel}
            hasAssessmentSent={assessmentSent || Boolean(assessmentsQuery.data?.length)}
            isReadOnly={isRoomReadOnly}
            canInteract={canInteract}
            isResultSubmitted={isResultSubmitted}
            isResultPending={isConsultationPendingResult(activeConsultation.data ?? activeListItem)}
            inputText={currentRoomInputText}
            onChangeInputText={(text) =>
              setRoomDraftByConsultation((prev) => ({
                ...prev,
                [currentRoomDraftKey]: text,
              }))
            }
            messages={
              (messagesQuery.data ?? []).map(m => {
                const role = messageRole(m, activeConsultation.data);
                return {
                  id: m.id,
                  sender: role === "PATIENT" ? "patient" : role === "PRACTITIONER" ? "practitioner" : "other",
                  text: m.content,
                  status: role === "PRACTITIONER" ? deliveryLabel(m) : undefined,
                };
              })
            }
            onSendMessage={async (text) => {
              if (!canInteract || isRoomReadOnly || sendMessageMutation.isPending) return false;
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
                  actionErrorMessage(err, "Pesan gagal dikirim. Silakan coba lagi."),
                );
                return false;
              }
            }}
            onBack={() => {
              setActiveView("lobby");
              setConsultationId("");
            }}
            onOpenContext={() => setActiveView("context")}
            onOpenRequestAssessment={() => setActiveView("request-assessment")}
            onOpenNotes={() => setActiveView("notes")}
            onViewAssessmentAnswers={() => setActiveView("assessment-answers")}
            onEndSession={() => setActiveView("end-session")}
            onOpenResult={effectiveStatus === "FINISHED" ? () => handleCompleteResult(activeConsultationId) : undefined}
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
            onBack={() =>
              routeView === "context"
                ? safeNavigateBack(router, ROUTES.PRACTITIONER.WAR_ROOM)
                : setActiveView("room")
            }
          />
        )}

        {activeView === "request-assessment" && (
          <SessionAssessmentRequest {...model} />
        )}

        {activeView === "assessment-answers" && (
          <SessionAssessmentAnswers {...model} />
        )}

        {activeView === "notes" && (
          <SessionNotesView
            initialNotes={notesDraft || latestNote?.text || latestNote?.soap?.subjective || ""}
            isReadOnly={isRoomReadOnly}
            isSaving={isSavingNotes}
            onChangeNotes={handleNotesDraftChange}
            onBack={exitNotesView}
            onSaveAndClose={(notesText) => {
              void handleSaveNotes(notesText);
            }}
          />
        )}

        {activeView === "disconnected" && (
          <SessionDisconnectedView
            patientName={currentPatientName}
            remainingTime={sessionTiming.remaining}
            onReconnect={() => setActiveView("room")}
            onBack={() => setActiveView("lobby")}
          />
        )}

        {activeView === "end-session" && (
          <EndSessionConfirmView
            patientName={currentPatientName}
            elapsedDuration={sessionTiming.elapsed}
            remainingDuration={sessionTiming.remaining}
            isFinishing={finish.isPending}
            onConfirmEndAndFillResults={async () => {
              if (ending.current) return;
                if (!activeContext || activeContext.status !== "ACTIVE") {
                  Alert.alert("Sesi belum aktif", "Tunggu hingga kedua peserta bergabung.");
                  return;
                }
                ending.current = true;
                try {
                  const completed = await finish.mutateAsync(activeContext);
                  if (completed?.id !== activeConsultationId || completed.status !== "FINISHED") {
                    throw new Error("Sesi belum selesai");
                  }
                } catch {
                  const current = await activeConsultation.refetch();
                  if (current.isError || current.data?.id !== activeConsultationId || current.data.status !== "FINISHED") {
                    Alert.alert("Sesi belum bisa diakhiri", "Periksa koneksi dan coba lagi.");
                    return;
                  }
                } finally {
                  ending.current = false;
                }
              haptics.success();
              setActiveView("room");
              router.push({
                pathname: ROUTES.PRACTITIONER.DIAGNOSIS,
                params: {
                  consultationId: activeConsultationId,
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
