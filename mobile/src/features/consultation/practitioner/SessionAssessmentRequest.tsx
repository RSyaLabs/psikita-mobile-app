import { actionErrorMessage } from "@/utils/action-error-message";
import { LoadingState, ErrorState } from "@/components/common/AsyncState";
import { Alert } from "react-native";
import { RequestAssessmentView } from "@/components/practitioner/session";
import { haptics } from "@/utils";
import type { usePractitionerChat } from "./usePractitionerChat";

export function SessionAssessmentRequest({
  setActiveView,
  activeConsultation,
  activeContext,
  psychometricInstruments,
  canInteract,
  sendMessageMutation,
  assignAssessmentMutation,
  setAssessmentSent,
}: Pick<ReturnType<typeof usePractitionerChat>,
  "setActiveView" | "activeConsultation" | "activeContext" | "psychometricInstruments" | "canInteract" | "sendMessageMutation" | "assignAssessmentMutation" | "setAssessmentSent"
>) {
  const back = () => setActiveView("room");
  if (!canInteract) return <ErrorState fullScreen label="Sesi tidak aktif" onRetry={back} retryLabel="Kembali" onBack={back} />;
  if (psychometricInstruments.isError) return <ErrorState fullScreen label="Instrumen gagal dimuat"
    onRetry={() => void psychometricInstruments.refetch()} onBack={back} />;
  if (psychometricInstruments.isPending) return <LoadingState fullScreen label="Memuat instrumen" onBack={back} />;
  return (
    <RequestAssessmentView
      instruments={
        psychometricInstruments.data?.length
          ? psychometricInstruments.data.map((ins) => ({
              id: `${ins.code}:${ins.version}`,
              name: ins.name,
              duration: ins.estimatedMinutes ? `${ins.estimatedMinutes} menit` : "Durasi belum tersedia",
            }))
          : undefined
      }
      onSendAssessment={async (instrumentId) => {
        if (!canInteract || !activeContext?.consultationId || !activeConsultation.context) {
          haptics.error();
          Alert.alert("Sesi Belum Aktif", "Pilih konsultasi aktif untuk mengirim asesmen.");
          return;
        }
        if (activeContext?.consultationId) {
          const chosen = psychometricInstruments.data?.find(
            (i) => `${i.code}:${i.version}` === instrumentId,
          );
          if (!chosen || assignAssessmentMutation.isPending) return;
          if (!chosen.version) {
            Alert.alert("Asesmen belum tersedia", "Muat ulang daftar asesmen dan coba lagi.");
            return;
          }
          const typeCode = chosen.code;
          try {
            await assignAssessmentMutation.mutateAsync({
              consultationId: activeContext.consultationId,
              dto: {
                typeCode,
                version: chosen.version,
              },
            });
          } catch (err: unknown) {
            haptics.error();
            Alert.alert(
              "Gagal Mengirim Asesmen",
              actionErrorMessage(err, "Instrumen asesmen belum dapat ditugaskan ke sesi ini."),
            );
            return;
          }
          if (activeContext.roomId) {
            await sendMessageMutation
              .mutateAsync({
                roomId: activeContext.roomId,
                dto: {
                  content: `[Permintaan Asesmen] Silakan lengkapi instrumen ${chosen.name} pada kartu asesmen sesi.`,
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
  );
}
