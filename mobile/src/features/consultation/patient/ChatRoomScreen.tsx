import { PractitionerProfileButton } from "./PractitionerProfileButton";
import { VideoCall } from "@/features/video/VideoCall";
import { DeclineAssessment } from "./DeclineAssessment";
import { JoiningRoom } from "@/features/consultation/JoiningRoom";
import { actionErrorMessage } from "@/utils/action-error-message";
import { SafeAreaView } from "react-native-safe-area-context";
import { Alert, KeyboardAvoidingView, Platform } from "react-native";
import { Box, Heading, Text, HStack, Card, Button, ButtonText, ScrollView } from "@/components/ui";
import {
  ChatHeaderBar,
  ChatMessageBubble,
  ChatAssessmentPromptCard,
  ChatInputBar,
  InSessionAssessmentModal,
  SessionOvertimeSheet,
} from "@/components/patient/chat";
import { ROUTES } from "@/constants/routes";
import { haptics } from "@/utils";
import { EmptyState, ErrorState, LoadingState } from "@/components/common";
import { usePatientChat } from "./usePatientChat";

export default function ChatRoomScreen() {
  const {
    router,
    consultationId,
    consultation,
    context,
    join,
    messagesQuery,
    sendMessageMutation,
    pendingAssessment,
    assessmentFormQuery,
    answerAssessmentMutation,
    showLeaveDialog,
    setShowLeaveDialog,
    isAssessmentOpen,
    setIsAssessmentOpen,
    isAssessmentCompleted,
    questions,
    formReady,
    isOvertimeOpen,
    setIsOvertimeOpen,
    scrollViewRef,
    isConsultationFinished,
    terminalStatus,
    isWaitingForPractitioner,
    canInteract,
    practitionerName,
    practitioner,
    handleBack,
    handleSendMessage,
    handleLeaveRoom,
    serverMessages,
    remainingLabel,
  } = usePatientChat();

  if (join.pending) {
    return <JoiningRoom failed={join.failed} retry={join.retry} back={handleBack} />;
  }

  if (!context && !isConsultationFinished && !isWaitingForPractitioner) {
    if (consultation.isLoading) {
      return <LoadingState fullScreen onBack={handleBack} label="Memuat sesi konsultasi" />;
    }
    if (consultation.isError) {
      return <ErrorState fullScreen onBack={handleBack} errorLabel="Sesi belum bisa dimuat"
        onRetry={() => void consultation.refetch()} />;
    }
    return (
      <EmptyState fullScreen onBack={handleBack}
        label="Ruang chat tidak aktif"
        description="Pilih sesi yang sedang berlangsung untuk membuka chat."
        actionLabel="Buka daftar sesi"
        onAction={() => router.replace(ROUTES.PATIENT.HISTORY)}
      />
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1 max-w-[640px] md:max-w-[720px] self-center w-full"
      >
        {/* Screen 43: Canonical Chat Header */}
        <ChatHeaderBar
          practitionerName={practitionerName}
          profileButton={context?.practitionerId ? (
            <PractitionerProfileButton
              compact
              practitionerId={context.practitionerId}
              query={practitioner}
              name={practitionerName}
            />
          ) : undefined}
          timeRemaining={remainingLabel}
          statusText={
            terminalStatus === "CANCELLED" ? "Sesi dibatalkan"
              : isConsultationFinished ? "Sesi konsultasi telah berakhir"
              : isWaitingForPractitioner
                ? "Menunggu praktisi bergabung"
                : !canInteract ? "Memeriksa status sesi" : undefined
          }
          onBack={handleBack}
          onOpenOvertime={canInteract ? () => setIsOvertimeOpen(true) : undefined}
        />

        {canInteract && context?.roomId && (
          <VideoCall key={context.roomId} roomId={context.roomId} name={practitionerName || "Peserta sesi"} />
        )}
        <ScrollView
          ref={scrollViewRef}
          onContentSizeChange={() => {
            scrollViewRef.current?.scrollToEnd?.({ animated: true });
          }}
          className="flex-1 px-4"
          contentContainerStyle={{ paddingVertical: 14, gap: 10 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Messages & Connection State */}
          {!context ? null : isWaitingForPractitioner ? (
            serverMessages.map((msg) => (
              <ChatMessageBubble key={msg.id} message={msg} />
            ))
          ) : (
            <>
              {consultation.isError ? (
                <ErrorState
                  errorLabel="Status sesi belum berhasil diperbarui"
                  description="Sesi terakhir yang tersimpan tetap ditampilkan."
                  onRetry={() => void consultation.refetch()}
                />
              ) : null}
              {messagesQuery.isLoading &&
              messagesQuery.data === undefined ? (
                <LoadingState
                  label="Memuat pesan"
                  description="Riwayat pesan sedang disinkronkan."
                />
              ) : null}
              {messagesQuery.isError ? (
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
              {(messagesQuery.isSuccess) &&
              serverMessages.length === 0 ? (
                <EmptyState
                  label="Belum ada pesan"
                  description={canInteract ? "Kirim pesan pertama untuk memulai percakapan dengan praktisi." : undefined}
                />
              ) : (
                serverMessages.map((msg) => (
                  <ChatMessageBubble key={msg.id} message={msg} />
                ))
              )}
            </>
          )}

          {canInteract && pendingAssessment && !isAssessmentOpen && !answerAssessmentMutation.isPending && (
            <DeclineAssessment
              key={pendingAssessment.id}
              consultationId={pendingAssessment.consultationId}
              assessmentId={pendingAssessment.id}
            >
              {formReady ? (
                <ChatAssessmentPromptCard isCompleted={false} onOpenAssessment={() => setIsAssessmentOpen(true)} />
              ) : assessmentFormQuery.isFetching ? (
                <LoadingState label="Memuat asesmen" />
              ) : (
                <ErrorState errorLabel="Pertanyaan belum tersedia" onRetry={() => void assessmentFormQuery.refetch()} />
              )}
            </DeclineAssessment>
          )}
          {canInteract && isAssessmentCompleted && (
            <ChatAssessmentPromptCard isCompleted onOpenAssessment={() => setIsAssessmentOpen(false)} />
          )}
        </ScrollView>

        {isConsultationFinished ? (
          <Box className="px-4 py-3 bg-muted border-t border-border items-center">
            <Text size="sm" className="text-muted-foreground font-medium text-center">
              {terminalStatus === "CANCELLED" ? "Sesi dibatalkan." : "Sesi konsultasi telah berakhir."}
            </Text>
            {terminalStatus === "FINISHED" && consultationId && consultation.data?.id === consultationId && (
              <Button className="mt-2 w-full" onPress={() => router.replace({
                pathname: ROUTES.PATIENT.SESSION_SUMMARY,
                params: { consultationId, step: "result" },
              })}>
                <ButtonText>
                  {consultation.data?.resultStatus === "RESULT_SUBMITTED" ? "Lihat hasil konsultasi" : "Periksa status hasil"}
                </ButtonText>
              </Button>
            )}
          </Box>
        ) : isWaitingForPractitioner ? (
          <Box className="px-4 py-3 bg-muted border-t border-border items-center">
            <Text size="sm" className="text-muted-foreground font-medium text-center">
              Menunggu praktisi bergabung ke ruang konsultasi...
            </Text>
          </Box>
        ) : context?.status === "ACTIVE" ? (
          <ChatInputBar
            key={context?.roomId}
            placeholder="Tulis pesan..."
            draftKey={
              context?.roomId ? `patient:${context.roomId}` : undefined
            }
            disabled={sendMessageMutation.isPending || !canInteract}
            onSendMessage={handleSendMessage}
          />
        ) : null}

        {/* Screen 44: In-Session Clinical Assessment Modal */}
        {canInteract && pendingAssessment && formReady && questions && (
          <InSessionAssessmentModal
            key={pendingAssessment.id}
            isOpen={isAssessmentOpen}
            practitionerName={practitionerName}
            questions={questions.map(q => ({ id: q.id, question: q.questionText, options: q.options }))}
            onClose={() => setIsAssessmentOpen(false)}
            onSubmitAnswers={async submittedAnswers => {
              if (!context?.consultationId || !pendingAssessment.id) return false;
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
                  actionErrorMessage(err, "Jawaban asesmen gagal dikirim. Silakan coba lagi."),
                );
                return false;
              }
              setIsAssessmentOpen(false);
              haptics.success();
              return true;
            }}
          />
        )}

        {/* Screen 45: Perpanjang Sesi Sheet */}
        <SessionOvertimeSheet
          isOpen={canInteract && isOvertimeOpen}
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
              <Text className="text-justify text-sm text-muted-foreground mt-2 leading-relaxed">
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
