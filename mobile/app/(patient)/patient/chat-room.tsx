import React, { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Alert, KeyboardAvoidingView, Platform } from "react-native";
import {
  Box,
  Heading,
  Text,
  HStack,
  Card,
  Button,
  ButtonText,
  ScrollView,
} from "@/components/ui";
import {
  ChatHeaderBar,
  ChatMessageBubble,
  ChatMessageItem,
  ChatAssessmentPromptCard,
  ChatInputBar,
  InSessionAssessmentModal,
  SessionOvertimeSheet,
} from "@/components/patient/chat";
import { ROUTES } from "@/constants/routes";
import {
  useActiveConsultation,
  useAnswerConsultationAssessment,
  useConsultationAssessments,
  useConsultationLifecycle,
  usePsychometricForm,
  useRoomMessages,
  useRoomRealtimeSync,
  useSendRoomMessage,
  usePractitioner,
} from "@/hooks/useApiQueries";
import { ApiError } from "@/api/client";
import { haptics, safeNavigateBack, formatMessageTime } from "@/utils";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  UnavailableState,
} from "@/components/common";

export default function ChatRoomScreen() {
  const router = useRouter();
  const {
    consultationId: routeConsultationId,
    mode,
    guest,
    simulation,
  } = useLocalSearchParams<{
    consultationId?: string;
    mode?: string;
    guest?: string;
    simulation?: string;
  }>();

  const consultationId = Array.isArray(routeConsultationId)
    ? routeConsultationId[0]
    : routeConsultationId;

  const isGuest = guest === "true";
  const isSimulation = isGuest || simulation === "true";
  const consultation = useActiveConsultation(
    isSimulation ? undefined : consultationId,
  );
  const context = consultation.context;
  useConsultationLifecycle(
    context?.consultationId,
    context?.status,
    !isSimulation && Boolean(context?.consultationId),
  );
  const messagesQuery = useRoomMessages(
    isSimulation ? undefined : context?.roomId,
    context?.status,
  );
  useRoomRealtimeSync(
    isSimulation ? undefined : context?.roomId,
    context?.status,
  );
  const sendMessageMutation = useSendRoomMessage();
  const assessmentsQuery = useConsultationAssessments(context?.consultationId, {
    enabled: !isSimulation && Boolean(context?.consultationId),
  });
  const pendingAssessment = assessmentsQuery.data?.find(
    (a) => a.status !== "COMPLETED" && a.status !== "CANCELLED" && a.status !== "DECLINED",
  );
  const assessmentFormQuery = usePsychometricForm(
    !isSimulation ? pendingAssessment?.typeCode : undefined,
  );
  const answerAssessmentMutation = useAnswerConsultationAssessment();

  const [showLeaveDialog, setShowLeaveDialog] = useState(false);

  // In-session sub-screens state
  const [isAssessmentOpen, setIsAssessmentOpen] = useState(mode === "assessment");
  const [isAssessmentCompleted, setIsAssessmentCompleted] = useState(false);
  const [isOvertimeOpen, setIsOvertimeOpen] = useState(mode === "overtime");

  // Local message state for guest preview / immediate optimistic feedback
  const [localMessages, setLocalMessages] = useState<ChatMessageItem[]>([]);

  const practitioner = usePractitioner(context?.practitionerId);
  const practitionerName = practitioner.data?.fullName || "Psikolog Sesi";

  const handleBack = () => {
    haptics.light();
    safeNavigateBack(router, ROUTES.PATIENT.DASHBOARD);
  };

  const handleSendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    if (isSimulation) {
      const patientMsg: ChatMessageItem = {
        id: "msg-" + Date.now(),
        senderRole: "PATIENT",
        content: trimmed,
        statusLabel: "Terkirim",
        timestamp: formatMessageTime(new Date().toISOString()),
      };
      const practitionerReply: ChatMessageItem = {
        id: "msg-reply-" + (Date.now() + 1),
        senderRole: "PRACTITIONER",
        content: "Terima kasih sudah bercerita. Pesanmu sudah diterima di ruang simulasi — silakan lanjutkan atau coba panggilan video.",
        timestamp: formatMessageTime(new Date().toISOString()),
      };
      setLocalMessages((prev) => [...prev, patientMsg, practitionerReply]);
      haptics.light();
      return;
    }

    if (!context?.roomId) {
      haptics.error();
      Alert.alert(
        "Ruang Konsultasi Belum Aktif",
        "Masuk melalui jadwal atau sesi konsultasi yang sedang aktif untuk mengirim pesan.",
      );
      return;
    }

    try {
      await sendMessageMutation.mutateAsync({
        roomId: context.roomId,
        dto: {
          content: trimmed,
          senderRole: "PATIENT",
        },
      });
      haptics.light();
    } catch (err: unknown) {
      haptics.error();
      Alert.alert(
        "Gagal Mengirim Pesan",
        err instanceof ApiError
          ? err.message
          : "Pesan tidak dapat dikirim ke ruang konsultasi saat ini.",
      );
      throw err;
    }
  };

  const handleLeaveRoom = () => {
    setShowLeaveDialog(false);
    haptics.light();
    safeNavigateBack(router, ROUTES.PATIENT.HISTORY);
  };

  const serverMessages: ChatMessageItem[] =
    messagesQuery.data?.map((m) => ({
      id: m.id,
      senderRole: m.senderRole,
      content: m.content || "Pesan terenkripsi",
      timestamp: formatMessageTime(m.createdAt),
      statusLabel: m.senderRole === "PATIENT" ? "Terkirim" : undefined,
    })) || [];

  const displayMessages =
    serverMessages.length > 0
      ? [...serverMessages, ...localMessages]
      : localMessages;

  const remainingLabel = React.useMemo(() => {
    const c = consultation.data;
    if (!c) return "--:--";
    if (c.status === "FINISHED") return "00:00";
    const dur = c.durationMinutes ?? 60;
    if (c.startedAt) {
      const startMs = new Date(c.startedAt).getTime();
      if (!Number.isNaN(startMs)) {
        const remSec = Math.max(0, dur * 60 - Math.floor((Date.now() - startMs) / 1000));
        return `${String(Math.floor(remSec / 60)).padStart(2, "0")}:${String(remSec % 60).padStart(2, "0")}`;
      }
    }
    return `${dur}:00`;
  }, [consultation.data]);

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1 max-w-[640px] md:max-w-[720px] self-center w-full"
      >
        {/* Screen 43: Canonical Chat Header */}
        <ChatHeaderBar
          practitionerName={practitionerName}
          timeRemaining={remainingLabel}
          onBack={handleBack}
          onOpenOvertime={() => setIsOvertimeOpen(true)}
          onVoiceCall={() => {
            haptics.selection();
            router.push({
              pathname: ROUTES.PATIENT.VIDEO_CALL,
              params: {
                ...(context?.consultationId || consultationId
                  ? { consultationId: context?.consultationId || consultationId }
                  : {}),
                ...(isGuest ? { guest: "true" } : {}),
                ...(simulation === "true" ? { simulation: "true" } : {}),
              },
            } as any);
          }}
          onVideoCall={() => {
            haptics.selection();
            router.push({
              pathname: ROUTES.PATIENT.VIDEO_CALL,
              params: {
                ...(context?.consultationId || consultationId
                  ? { consultationId: context?.consultationId || consultationId }
                  : {}),
                ...(isGuest ? { guest: "true" } : {}),
                ...(simulation === "true" ? { simulation: "true" } : {}),
              },
            } as any);
          }}
        />

        <ScrollView
          className="flex-1 px-4"
          contentContainerStyle={{ paddingVertical: 14, gap: 10 }}
          showsVerticalScrollIndicator={false}
        >
          {!isSimulation && !context ? (
            consultation.isLoading ? (
              <LoadingState
                label="Memuat sesi konsultasi"
                description="Mengonfirmasi ruang chat dari server."
              />
            ) : consultation.isError ? (
              <ErrorState
                errorLabel="Sesi konsultasi belum tersedia"
                description="Periksa koneksi lalu coba muat ulang sesi."
                onRetry={() => void consultation.refetch()}
              />
            ) : (
              <UnavailableState
                label="Ruang chat tidak aktif"
                description="Buka chat melalui jadwal atau konsultasi yang sedang berlangsung."
              />
            )
          ) : (
            <>
              {!isSimulation && consultation.isError ? (
                <ErrorState
                  errorLabel="Status sesi belum berhasil diperbarui"
                  description="Sesi terakhir yang tersimpan tetap ditampilkan."
                  onRetry={() => void consultation.refetch()}
                />
              ) : null}
              {!isSimulation &&
              messagesQuery.isLoading &&
              messagesQuery.data === undefined ? (
                <LoadingState
                  label="Memuat pesan"
                  description="Riwayat pesan sedang disinkronkan."
                />
              ) : null}
              {!isSimulation && messagesQuery.isError ? (
                <ErrorState
                  errorLabel="Pesan belum berhasil diperbarui"
                  description={
                    messagesQuery.data !== undefined
                      ? "Pesan terakhir tetap terlihat. Periksa koneksi lalu coba lagi."
                      : "Periksa koneksi internet lalu coba lagi."
                  }
                  onRetry={() => void messagesQuery.refetch()}
                />
              ) : null}
              {(isSimulation || messagesQuery.isSuccess) &&
              displayMessages.length === 0 ? (
                <EmptyState
                  label="Belum ada pesan"
                  description="Kirim pesan pertama untuk memulai percakapan dengan praktisi."
                />
              ) : null}
              {displayMessages.map((msg) => (
                <ChatMessageBubble key={msg.id} message={msg} />
              ))}
            </>
          )}

          {/* Screen 43: In-Session Assessment prompt card */}
          <ChatAssessmentPromptCard
            isCompleted={isAssessmentCompleted}
            onOpenAssessment={() => setIsAssessmentOpen(true)}
          />

          {/* Safe Navigation Action: Leave room without closing clinical episode */}
          <Box className="self-center mt-3 mb-2">
            <Button
              variant="outline"
              size="sm"
              onPress={() => setShowLeaveDialog(true)}
              className="border-border rounded-xl px-4 active:bg-muted"
            >
              <ButtonText className="text-sm font-semibold text-muted-foreground">
                Keluar dari ruang chat
              </ButtonText>
            </Button>
          </Box>
        </ScrollView>

        {/* Screen 43: Canonical Chat Input Bar */}
        <ChatInputBar
          placeholder="Tulis pesan..."
          onSendMessage={handleSendMessage}
          disabled={
            sendMessageMutation.isPending ||
            (!isSimulation && !context?.roomId)
          }
          onAttach={() => {
            haptics.light();
            Alert.alert(
              "Lampiran Berkas Belum Tersedia",
              "Pengiriman gambar dan dokumen di ruang konsultasi sedang menunggu integrasi layanan pesan server.",
            );
          }}
        />

        {/* Screen 44: In-Session Clinical Assessment Modal */}
        <InSessionAssessmentModal
          isOpen={isAssessmentOpen}
          practitionerName={practitionerName}
          questions={
            assessmentFormQuery.data?.questions?.length
              ? assessmentFormQuery.data.questions.map((q) => ({
                  id: q.id,
                  question: q.questionText,
                }))
              : undefined
          }
          onClose={() => setIsAssessmentOpen(false)}
          onSubmitAnswers={async (submittedAnswers) => {
            if (!isGuest && context?.consultationId && pendingAssessment?.id) {
              try {
                await answerAssessmentMutation.mutateAsync({
                  consultationId: context.consultationId,
                  assessmentId: pendingAssessment.id,
                  answers: submittedAnswers,
                });
              } catch (err: unknown) {
                haptics.error();
                Alert.alert(
                  "Gagal Mengirim Jawaban",
                  err instanceof ApiError
                    ? err.message
                    : "Jawaban asesmen belum tersimpan ke server.",
                );
                return;
              }
            }
            setIsAssessmentCompleted(true);
            setIsAssessmentOpen(false);
            haptics.success();
          }}
        />

        {/* Screen 45: Perpanjang Sesi Sheet */}
        <SessionOvertimeSheet
          isOpen={isOvertimeOpen}
          timeRemaining={remainingLabel}
          practitionerName={practitionerName}
          onClose={() => setIsOvertimeOpen(false)}
          onProceedToPayment={(minutes) => {
            setIsOvertimeOpen(false);
            router.push({
              pathname: ROUTES.PATIENT.CHECKOUT,
              params: {
                consultationId: consultationId || "",
                overtime: String(minutes),
                ...(isGuest ? { guest: "true" } : {}),
              },
            } as any);
          }}
          onEndSessionOnTime={() => {
            setIsOvertimeOpen(false);
            setShowLeaveDialog(true);
          }}
        />

        {/* Safe Navigation Dialog: Keluar Ruang Chat (tidak menyelesaikan sesi klinis) */}
        {showLeaveDialog && (
          <Box className="absolute inset-0 bg-black/40 items-center justify-center p-5 z-50">
            <Card className="bg-card rounded-3xl p-5 border border-border w-full max-w-[420px]">
              <Heading size="md" bold className="text-foreground text-lg">
                Keluar dari Ruang Chat?
              </Heading>
              <Text className="text-sm text-muted-foreground mt-2 leading-relaxed">
                Sesi hanya dapat diakhiri oleh praktisi yang ditugaskan. Keluar dari ruang chat tidak menyelesaikan sesi klinis.
              </Text>
              <HStack space="sm" className="mt-5">
                <Button
                  variant="outline"
                  onPress={() => setShowLeaveDialog(false)}
                  className="flex-1 rounded-xl h-11"
                >
                  <ButtonText className="text-sm font-semibold text-foreground">
                    Batal
                  </ButtonText>
                </Button>
                <Button
                  onPress={handleLeaveRoom}
                  className="flex-1 rounded-xl h-11 bg-primary"
                >
                  <ButtonText className="text-sm font-semibold text-primary-foreground">
                    Keluar Chat
                  </ButtonText>
                </Button>
              </HStack>
            </Card>
          </Box>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
