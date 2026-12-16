import { AssessmentAnswersView } from "@/components/practitioner/session";
import type { usePractitionerChat } from "./usePractitionerChat";

export function SessionAssessmentAnswers({ setActiveView, setNotesDraft, latestAssessment, currentPatientName }: Pick<ReturnType<typeof usePractitionerChat>,
  "setActiveView" | "setNotesDraft" | "latestAssessment" | "currentPatientName"
>) {
  const closed = latestAssessment?.status === "DECLINED" ? "Ditolak pasien"
    : latestAssessment?.status === "CANCELLED" ? "Dibatalkan" : undefined;
  const dimensionEntries = Object.entries(latestAssessment?.dimensionScores ?? {});
  const derivedAnswers = dimensionEntries.map(([dimension, score]) => {
    const severity = latestAssessment?.severity?.[dimension];
    return {
      question: `Dimensi ${dimension}`,
      answer: severity ? `Skor ${score} (${severity})` : `Skor ${score}`,
    };
  });
  return (
    <AssessmentAnswersView
      patientName={currentPatientName}
      isCompleted={latestAssessment?.status === "COMPLETED"}
      answers={derivedAnswers}
      instrumentName={
        latestAssessment
          ? latestAssessment.typeCode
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
            ? closed ?? "Menunggu pasien mengisi"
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
            : closed ?? "Menunggu jawaban pasien"
          : "Belum tersedia"
      }
      onTransferToNotes={latestAssessment?.status !== "COMPLETED" ? undefined : () => {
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
  );
}
