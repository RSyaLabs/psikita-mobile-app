import React, { useEffect, useRef, useState } from "react";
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
  const scrollViewRef = useRef<any>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const isConsultationFinished =
    context?.status === "FINISHED" ||
    context?.status === "CANCELLED" ||
    consultation.data?.status === "FINISHED" ||
    consultation.data?.status === "CANCELLED";
  const isWaitingForPractitioner =
    !isSimulation &&
    !isConsultationFinished &&
    (consultation.data?.status === "WAITING" ||
      (!consultation.data?.status && context?.status === "WAITING"));

  useEffect(() => {
    if (isSimulation || isConsultationFinished) return;
    if (consultation.data?.status !== "ACTIVE" && context?.status !== "ACTIVE") {
      return;
    }
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [consultation.data?.status, context?.status, isConsultationFinished, isSimulation]);

  const practitioner = usePractitioner(context?.practitionerId);
  const practitionerName = practitioner.data?.fullName || "Psikolog Sesi";
  const practitionerUserId = consultation.data?.participants?.find(
    (p) => p.role === "PRACTITIONER",
  )?.userId;

  const handleBack = () => {
    haptics.light();
    safeNavigateBack(router, ROUTES.PATIENT.DASHBOARD);
  };

  const handleSendMessage = async (text: string): Promise<boolean> => {
    const trimmed = text.trim();
    if (!trimmed) return false;
    if (isConsultationFinished) return false;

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
        content: "Terima kasih sudah bercerita. Pesanmu sudah diterima.",
        timestamp: formatMessageTime(new Date().toISOString()),
      };
      setLocalMessages((prev) => [...prev, patientMsg, practitionerReply]);
      haptics.light();
      return true;
    }

    if (!context?.roomId) {
      haptics.error();
      Alert.alert(
        "Ruang Konsultasi Belum Aktif",
        "Masuk melalui jadwal atau sesi konsultasi yang sedang aktif untuk mengirim pesan.",
      );
      return false;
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
      return true;
    } catch (err: unknown) {
      haptics.error();
      const rawMessage = err instanceof Error ? err.message : "";
      const isGenericServerFailure =
        /internal server error|conversation room not found|not active/i.test(
          rawMessage,
        );
      Alert.alert(
        "Gagal Mengirim Pesan",
        err instanceof ApiError && !isGenericServerFailure
          ? err.message
          : isWaitingForPractitioner
            ? "Sesi konsultasi belum dimulai oleh psikolog. Tunggu hingga psikolog bergabung."
            : "Pesan tidak dapat dikirim ke ruang konsultasi saat ini. Coba beberapa saat lagi.",
      );
      return false;
    }
  };

  const handleLeaveRoom = () => {
    setShowLeaveDialog(false);
    haptics.light();
    safeNavigateBack(router, ROUTES.PATIENT.HISTORY);
  };

  const serverMessages: ChatMessageItem[] =
    messagesQuery.data?.map((m) => {
      const resolvedRole: ChatMessageItem["senderRole"] =
        m.senderRole === "PATIENT" ||
        m.senderRole === "PRACTITIONER" ||
        m.senderRole === "SYSTEM"
          ? m.senderRole
          : m.senderId &&
              ((practitionerUserId && m.senderId === practitionerUserId) ||
                (!practitionerUserId &&
                  context?.practitionerId &&
                  m.senderId === context.practitionerId))
            ? "PRACTITIONER"
            : "PATIENT";
      return {
        id: m.id,
        senderRole: resolvedRole,
        content: m.content || "Pesan",
        timestamp: formatMessageTime(m.createdAt),
        statusLabel: resolvedRole === "PATIENT" ? "Terkirim" : undefined,
      };
    }) || [];

  const displayMessages =
    serverMessages.length > 0
      ? [...serverMessages, ...localMessages]
      : [
          {
            id: "system-empty",
            senderRole: "SYSTEM" as const,
            content: isWaitingForPractitioner
              ? "Menunggu psikolog bergabung ke ruang konsultasi. Pesan dapat dikirim setelah sesi dimulai."
              : "Belum ada riwayat pesan pada sesi konsultasi ini.",
          },
          ...localMessages,
        ];

  const remainingLabel = React.useMemo(() => {
    const c = consultation.data;
    if (!c) return "--:--";
    if (c.status === "FINISHED" || c.status === "CANCELLED") return "00:00";
    const dur = c.durationMinutes ?? 60;
    if (c.startedAt) {
      const startMs = new Date(c.startedAt).getTime();
      if (!Number.isNaN(startMs)) {
        const remSec = Math.max(0, dur * 60 - Math.floor((nowMs - startMs) / 1000));
        return `${String(Math.floor(remSec / 60)).padStart(2, "0")}:${String(remSec % 60).padStart(2, "0")}`;
      }
    }
    return `${dur}:00`;
  }, [consultation.data, nowMs]);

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
          statusText={
            isConsultationFinished
              ? "Sesi konsultasi telah berakhir"
              : isWaitingForPractitioner
                ? "Menunggu psikolog bergabung"
                : undefined
          }
          onBack={handleBack}
          onOpenOvertime={isGuest ? () => setIsOvertimeOpen(true) : undefined}
          onVoiceCall={() => {
            if (isWaitingForPractitioner) {
              haptics.light();
              Alert.alert(
                "Sesi Belum Dimulai",
                "Tunggu psikolog bergabung ke ruang konsultasi sebelum memulai panggilan.",
              );
              return;
            }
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
            if (isWaitingForPractitioner) {
              haptics.light();
              Alert.alert(
                "Sesi Belum Dimulai",
                "Tunggu psikolog bergabung ke ruang konsultasi sebelum memulai panggilan.",
              );
              return;
            }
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
          ref={scrollViewRef}
          onContentSizeChange={() => {
            scrollViewRef.current?.scrollToEnd?.({ animated: true });
          }}
          className="flex-1 px-4"
          contentContainerStyle={{ paddingVertical: 14, gap: 10 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Messages & Connection State */}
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
          ) : isWaitingForPractitioner ? (
            displayMessages.map((msg) => (
              <ChatMessageBubble key={msg.id} message={msg} />
            ))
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
              serverMessages.length === 0 &&
              localMessages.length === 0 ? (
                <EmptyState
                  label="Belum ada pesan"
                  description="Kirim pesan pertama untuk memulai percakapan dengan praktisi."
                />
              ) : (
                displayMessages.map((msg) => (
                  <ChatMessageBubble key={msg.id} message={msg} />
                ))
              )}
            </>
          )}

          {/* Screen 43: In-Session Assessment prompt card (only when requested or guest preview) */}
          {(Boolean(pendingAssessment) || (isGuest && mode === "assessment") || isAssessmentCompleted) && (
            <ChatAssessmentPromptCard
              isCompleted={isAssessmentCompleted}
              onOpenAssessment={() => setIsAssessmentOpen(true)}
            />
          )}
        </ScrollView>

        {isConsultationFinished ? (
          <Box className="px-4 py-3 bg-muted border-t border-border items-center">
            <Text size="sm" className="text-muted-foreground font-medium text-center">
              Sesi konsultasi telah berakhir. Kamu dapat melihat hasil sesi di menu Riwayat.
            </Text>
          </Box>
        ) : isWaitingForPractitioner ? (
          <Box className="px-4 py-3 bg-muted border-t border-border items-center">
            <Text size="sm" className="text-muted-foreground font-medium text-center">
              Menunggu psikolog bergabung ke ruang konsultasi...
            </Text>
          </Box>
        ) : (
          <ChatInputBar
            placeholder="Tulis pesan..."
            draftKey={
              context?.roomId ? `patient:${context.roomId}` : undefined
            }
            disabled={
              sendMessageMutation.isPending ||
              (!isSimulation && !context?.roomId)
            }
            onSendMessage={handleSendMessage}
            onAttach={() => {
              haptics.light();
              Alert.alert(
                "Lampiran Berkas Belum Tersedia",
                "Pengiriman gambar dan dokumen belum tersedia saat ini.",
              );
            }}
          />
        )}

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
                    : "Jawaban asesmen gagal dikirim. Silakan coba lagi.",
                );
                return false;
              }
            }
            setIsAssessmentCompleted(true);
            setIsAssessmentOpen(false);
            haptics.success();
            return true;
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
