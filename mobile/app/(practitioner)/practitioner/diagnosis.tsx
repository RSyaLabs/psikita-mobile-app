import React, { useState, useEffect, useRef } from "react";
import { Alert } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Box } from "@/components/ui";
import {
  CompleteSessionResultView,
  ClinicalDecisionView,
  CarePlanEditorView,
  FollowUpRecommendationsView,
  CarePlanTask,
  PrescriptionOption,
} from "@/components/practitioner/diagnosis";
import { ROUTES } from "@/constants/routes";
import {
  useActiveConsultation,
  useConsultationNotes,
  useCreateSoapNote,
  useFinalizeNote,
  useCreateDiagnosis,
  useFinishConsultation,
  useSubmitConsultationResult,
  useCloseCareEpisode,
  useCdssPatientAlerts,
  useDiagnosisCodes,
  useCreateCarePlan,
  usePatient,
} from "@/hooks/useApiQueries";
import { ApiError } from "@/api/client";
import { careEpisodeService } from "@/api/care-episode.service";
import { haptics, safeNavigateBack } from "@/utils";

type DiagnosisView =
  | "complete-result"
  | "clinical-decision"
  | "care-plan"
  | "follow-up";

type DiagnosisDraft = {
  diagnosis: string;
  advice: string;
  needFollowUp: boolean;
  prescriptionOption: PrescriptionOption;
  carePlanTasks: CarePlanTask[];
  carePlanValidUntil: string;
};

const diagnosisDraftStore = new Map<string, DiagnosisDraft>();

export default function DiagnosisScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    view?: DiagnosisView;
    consultationId?: string;
    guest?: string;
  }>();

  const isGuest = params.guest === "true";
  const initialView: DiagnosisView = params.view || "complete-result";
  const [activeView, setActiveView] = useState<DiagnosisView>(initialView);

  useEffect(() => {
    if (params.view) {
      setActiveView(params.view);
    }
  }, [params.view]);

  const routeConsultationId = Array.isArray(params.consultationId)
    ? params.consultationId[0]
    : params.consultationId;
  const consultation = useActiveConsultation(routeConsultationId);
  const context = consultation.context;

  const soapMutation = useCreateSoapNote();
  const finalizeNoteMutation = useFinalizeNote();
  const createDiagnosisMutation = useCreateDiagnosis();
  const finishMutation = useFinishConsultation();
  const submitResultMutation = useSubmitConsultationResult();
  const carePlanMutation = useCreateCarePlan();
  const notesQuery = useConsultationNotes(routeConsultationId);
  const savedStepsRef = useRef<{
    consultationId?: string;
    noteId?: string;
    diagnosisCreated?: boolean;
    finished?: boolean;
  }>({});
  useCloseCareEpisode();
  const { data: cdssAlerts = [] } = useCdssPatientAlerts(
    context?.patientId || consultation.data?.patientId,
  );
  const { data: serverIcdCodes = [] } = useDiagnosisCodes({ system: "ICD10" });
  const { data: activePatient } = usePatient(
    context?.patientId || consultation.data?.patientId,
  );

  const draftKey = routeConsultationId?.trim() || (isGuest ? "guest" : "default");
  const initialDraft = diagnosisDraftStore.get(draftKey);

  // State for clinical decisions (preserved across page switches)
  const [diagnosis, setDiagnosis] = useState(initialDraft?.diagnosis ?? "");
  const [advice, setAdvice] = useState(initialDraft?.advice ?? "");
  const [needFollowUp, setNeedFollowUp] = useState(
    initialDraft?.needFollowUp ?? true,
  );
  const [prescriptionOption, setPrescriptionOption] =
    useState<PrescriptionOption>(initialDraft?.prescriptionOption ?? "none");
  const [carePlanTasks, setCarePlanTasks] = useState<CarePlanTask[]>(
    initialDraft?.carePlanTasks ?? [],
  );
  const [carePlanValidUntil, setCarePlanValidUntil] = useState(
    initialDraft?.carePlanValidUntil ?? "",
  );

  useEffect(() => {
    const saved = diagnosisDraftStore.get(draftKey);
    if (saved) {
      setDiagnosis(saved.diagnosis);
      setAdvice(saved.advice);
      setNeedFollowUp(saved.needFollowUp);
      setPrescriptionOption(saved.prescriptionOption);
      setCarePlanTasks(saved.carePlanTasks);
      setCarePlanValidUntil(saved.carePlanValidUntil);
    }
  }, [draftKey]);

  useEffect(() => {
    diagnosisDraftStore.set(draftKey, {
      diagnosis,
      advice,
      needFollowUp,
      prescriptionOption,
      carePlanTasks,
      carePlanValidUntil,
    });
  }, [
    draftKey,
    diagnosis,
    advice,
    needFollowUp,
    prescriptionOption,
    carePlanTasks,
    carePlanValidUntil,
  ]);

  const handleSubmitResult = async (data: {
    advice: string;
    needFollowUp: boolean;
  }) => {
    setAdvice(data.advice);
    setNeedFollowUp(data.needFollowUp);
    if (isGuest) {
      haptics.success();
      router.replace({
        pathname: ROUTES.PRACTITIONER.HISTORY,
        params: { consultationId: routeConsultationId, guest: "true" },
      } as never);
      return;
    }

    if (!context) {
      haptics.error();
      Alert.alert(
        "Sesi Tidak Ditemukan",
        "Buka halaman ini dari ruang konsultasi aktif agar hasil klinis dapat dikirim ke pasien.",
      );
      return;
    }

    if (savedStepsRef.current.consultationId !== context.consultationId) {
      savedStepsRef.current = { consultationId: context.consultationId };
    }

    try {
      const existingNote = notesQuery.data?.[notesQuery.data.length - 1];
      let noteId = savedStepsRef.current.noteId;
      if (!noteId) {
        const savedNote = await soapMutation.mutateAsync({
          context,
          dto: {
            subjective:
              existingNote?.soap?.subjective || "Keluhan pasien selama sesi konsultasi.",
            objective:
              existingNote?.soap?.objective || "Evaluasi klinis selama sesi berlangsung.",
            assessment: diagnosis.trim() || "Evaluasi Klinis",
            plan: data.advice,
          },
        });
        noteId = savedNote.id;
        savedStepsRef.current.noteId = noteId;
        await finalizeNoteMutation.mutateAsync({ noteId }).catch(() => {});
      }

      if (!savedStepsRef.current.diagnosisCreated) {
        const trimmedDiagnosis = diagnosis.trim();
        const icdMatch = trimmedDiagnosis.match(/^([A-Z]\d{2}(?:\.\d{1,2})?)\b/i);
        await createDiagnosisMutation.mutateAsync({
          consultationId: context.consultationId,
          dto: {
            ...(icdMatch ? { code: icdMatch[1].toUpperCase() } : {}),
            system: icdMatch ? "ICD10" : "MANUAL",
            label: trimmedDiagnosis || "Evaluasi Klinis Psikologis",
            isManual: !icdMatch,
            clinicalNotes: data.advice.trim(),
            needsPrescription: prescriptionOption === "prescription",
            needsReferral: prescriptionOption === "referral",
          },
        });
        savedStepsRef.current.diagnosisCreated = true;
      }

      if (
        !savedStepsRef.current.finished &&
        (context.status === "ACTIVE" || context.status === "WAITING")
      ) {
        await finishMutation.mutateAsync(context);
        savedStepsRef.current.finished = true;
      }

      const trimmedAdvice =
        data.advice.trim().length >= 5
          ? data.advice.trim()
          : `${data.advice.trim() || "Lanjutkan"} pemantauan kondisi dan ikuti anjuran klinis sesi ini.`;
      await submitResultMutation.mutateAsync({
        consultationId: context.consultationId,
        dto: {
          followUp: data.needFollowUp
            ? {
                required: true,
                windowDays: 14,
                durationMinutes: 60,
                reason: "Evaluasi progres dan tindak lanjut klinis pasien.",
              }
            : { required: false },
          patientFacingAdvice: trimmedAdvice,
        },
      });

      if (!data.needFollowUp) {
        try {
          const episodes = await careEpisodeService.listPractitionerMine();
          const openEpisodes = episodes.filter((ep) => ep.status === "OPEN");
          for (const ep of openEpisodes) {
            const detail = await careEpisodeService.getById(ep.id);
            const belongsToConsultation = detail.consultations?.some(
              (c) => c.id === context.consultationId,
            );
            if (belongsToConsultation) {
              const closureReason =
                trimmedAdvice.length >= 10
                  ? trimmedAdvice
                  : `${trimmedAdvice} - Sesi konsultasi selesai.`;
              await careEpisodeService.close(ep.id, closureReason);
              break;
            }
          }
        } catch {
          // Episode may already be closed by backend or require further clinical steps
        }
      }

      diagnosisDraftStore.delete(draftKey);
      haptics.success();
      router.replace({
        pathname: ROUTES.PRACTITIONER.HISTORY,
        params: { consultationId: context.consultationId },
      } as never);
    } catch (err: unknown) {
      haptics.error();
      Alert.alert(
        "Gagal Mengirim Hasil Sesi",
        err instanceof ApiError
          ? err.message
          : "Catatan klinis gagal disimpan. Silakan coba lagi.",
      );
    }
  };

  const handleSaveCarePlan = async (data: {
    tasks: CarePlanTask[];
    validUntil: string;
  }) => {
    haptics.light();
    setCarePlanTasks(data.tasks);
    setCarePlanValidUntil(data.validUntil);
    if (!isGuest && context && data.tasks.length > 0) {
      try {
        const parsedTarget = data.validUntil ? new Date(data.validUntil) : null;
        const targetReviewIso =
          parsedTarget && !Number.isNaN(parsedTarget.getTime())
            ? parsedTarget.toISOString()
            : new Date(Date.now() + 30 * 86400000).toISOString();
        await carePlanMutation.mutateAsync({
          consultationId: context.consultationId,
          payload: {
            goals: ["Pemantauan progres dan kepatuhan intervensi pasien"],
            interventions: data.tasks.map((t) => ({
              title: t.title,
              description: t.frequency,
              frequency: t.frequency,
            })),
            targetReviewDate: targetReviewIso,
          },
        });
      } catch (err: unknown) {
        haptics.error();
        Alert.alert(
          "Gagal Menyimpan Care Plan",
          err instanceof ApiError
            ? err.message
            : "Rencana perawatan gagal disimpan. Silakan coba lagi.",
        );
        return;
      }
    }
    setActiveView("complete-result");
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <Box className="flex-1">
        {activeView === "complete-result" && (
          <CompleteSessionResultView
            patientName={
              activePatient?.fullName ||
              consultation.data?.patientName ||
              (context?.patientId ? `Pasien #${context.patientId.slice(-4)}` : "Pasien Sesi")
            }
            initialDiagnosis={diagnosis}
            initialAdvice={advice}
            initialNeedFollowUp={needFollowUp}
            prescriptionOption={prescriptionOption}
            cdssAlerts={cdssAlerts}
            hasCarePlan={carePlanTasks.length > 0}
            isSubmitting={
              soapMutation.isPending ||
              finalizeNoteMutation.isPending ||
              createDiagnosisMutation.isPending ||
              finishMutation.isPending ||
              submitResultMutation.isPending
            }
            onOpenClinicalDecision={() => setActiveView("clinical-decision")}
            onOpenCarePlan={() => setActiveView("care-plan")}
            onViewNotes={() => {
              haptics.light();
              router.push({
                pathname: ROUTES.PRACTITIONER.CHAT,
                params: { view: "notes", consultationId: routeConsultationId },
              } as never);
            }}
            onSubmitResult={handleSubmitResult}
            onSaveDraftAndExit={() =>
              safeNavigateBack(router, ROUTES.PRACTITIONER.DASHBOARD)
            }
            onBack={() =>
              safeNavigateBack(router, ROUTES.PRACTITIONER.DASHBOARD)
            }
          />
        )}

        {activeView === "clinical-decision" && (
          <ClinicalDecisionView
            initialDiagnosis={diagnosis}
            initialPrescriptionOption={prescriptionOption}
            suggestedCodes={serverIcdCodes}
            onSave={(data) => {
              haptics.light();
              setDiagnosis(data.diagnosis);
              setPrescriptionOption(data.prescriptionOption);
              setActiveView("complete-result");
            }}
            onCancel={() => setActiveView("complete-result")}
          />
        )}

        {activeView === "care-plan" && (
          <CarePlanEditorView
            initialTasks={carePlanTasks}
            initialValidUntil={carePlanValidUntil}
            onSavePlan={handleSaveCarePlan}
            onCancel={() => setActiveView("complete-result")}
          />
        )}

        {activeView === "follow-up" && (
          <FollowUpRecommendationsView
            onBack={() =>
              safeNavigateBack(router, ROUTES.PRACTITIONER.WAR_ROOM)
            }
            onSelectFollowUp={(id) => {
              haptics.light();
              router.push({
                pathname: ROUTES.PRACTITIONER.WAR_ROOM,
                params: { view: "my-cases", selectedId: id },
              } as never);
            }}
          />
        )}
      </Box>
    </SafeAreaView>
  );
}
