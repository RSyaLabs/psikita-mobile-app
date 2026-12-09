import React, { useState, useEffect, useRef, useCallback } from "react";
import { Alert, BackHandler } from "react-native";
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
  useConsultationDiagnosis,
  useConsultationNotes,
  useCreateSoapNote,
  useFinalizeNote,
  useCreateDiagnosis,
  useFinishConsultation,
  useSubmitConsultationResult,
  useCloseCareEpisode,
  useCdssPatientAlerts,
  useDiagnosisCodes,
  useCarePlan,
  useCreateCarePlan,
  usePatient,
} from "@/hooks/useApiQueries";
import { ApiError } from "@/api/client";
import { careEpisodeService } from "@/api/care-episode.service";
import { haptics, safeNavigateBack } from "@/utils";
import {
  clearDiagnosisDraft,
  diagnosisDraftStore,
  EMPTY_DIAGNOSIS_DRAFT,
  hasNonEmptyDiagnosisDraft,
  loadPersistedDiagnosisDraft,
  persistDiagnosisDraft,
  saveDiagnosisDraftSync,
} from "@/utils/diagnosis-draft";
import {
  formatConsultationDiagnosisLabel,
  isConsultationResultSubmitted,
  resolvePrescriptionOptionFromDiagnosis,
  resolveTargetReviewDateIso,
} from "@/utils/practitioner-session";

type DiagnosisView =
  | "complete-result"
  | "clinical-decision"
  | "care-plan"
  | "follow-up";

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
  const notesQuery = useConsultationNotes(routeConsultationId || "");
  const diagnosisQuery = useConsultationDiagnosis(routeConsultationId, {
    enabled: !isGuest && Boolean(routeConsultationId),
  });
  const carePlanQuery = useCarePlan(routeConsultationId, {
    enabled: !isGuest && Boolean(routeConsultationId),
  });
  const savedStepsRef = useRef<{
    consultationId?: string;
    noteId?: string;
    diagnosisCreated?: boolean;
    carePlanCreated?: boolean;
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

  const isResultSubmitted =
    !isGuest && isConsultationResultSubmitted(consultation.data);

  const draftKey = routeConsultationId?.trim() || (isGuest ? "guest" : "default");
  const initialDraft = diagnosisDraftStore.get(draftKey) ?? EMPTY_DIAGNOSIS_DRAFT;
  const userEditedRef = useRef(hasNonEmptyDiagnosisDraft(initialDraft));

  // State for clinical decisions (hoisted & preserved across all sub-views)
  const [diagnosis, setDiagnosis] = useState(initialDraft.diagnosis);
  const [advice, setAdvice] = useState(initialDraft.advice);
  const [needFollowUp, setNeedFollowUp] = useState(initialDraft.needFollowUp);
  const [prescriptionOption, setPrescriptionOption] =
    useState<PrescriptionOption>(initialDraft.prescriptionOption);
  const [carePlanTasks, setCarePlanTasks] = useState<CarePlanTask[]>(
    initialDraft.carePlanTasks,
  );
  const [carePlanValidUntil, setCarePlanValidUntil] = useState(
    initialDraft.carePlanValidUntil,
  );

  // Hydrate draft from device storage if user has not started editing yet
  useEffect(() => {
    let active = true;
    userEditedRef.current = hasNonEmptyDiagnosisDraft(
      diagnosisDraftStore.get(draftKey) ?? EMPTY_DIAGNOSIS_DRAFT,
    );
    const cached = diagnosisDraftStore.get(draftKey);
    if (cached) {
      setDiagnosis(cached.diagnosis);
      setAdvice(cached.advice);
      setNeedFollowUp(cached.needFollowUp);
      setPrescriptionOption(cached.prescriptionOption);
      setCarePlanTasks(cached.carePlanTasks);
      setCarePlanValidUntil(cached.carePlanValidUntil);
    } else {
      void loadPersistedDiagnosisDraft(draftKey).then((persisted) => {
        if (!active || !persisted || userEditedRef.current) return;
        setDiagnosis(persisted.diagnosis);
        setAdvice(persisted.advice);
        setNeedFollowUp(persisted.needFollowUp);
        setPrescriptionOption(persisted.prescriptionOption);
        setCarePlanTasks(persisted.carePlanTasks);
        setCarePlanValidUntil(persisted.carePlanValidUntil);
      });
    }
    return () => {
      active = false;
    };
  }, [draftKey]);

  // Hydrate server-recorded diagnosis, advice, and care plan for submitted sessions
  // or when resuming a session that already has partial clinical records on the backend.
  useEffect(() => {
    if (isGuest) return;
    const latestNote = notesQuery.data?.[notesQuery.data.length - 1];
    const serverDiagLabel = formatConsultationDiagnosisLabel(diagnosisQuery.data);
    const fallbackDiagLabel =
      serverDiagLabel ||
      consultation.data?.icdCode?.trim() ||
      (isResultSubmitted ? latestNote?.soap?.assessment?.trim() || "" : "");
    const serverPrescription = resolvePrescriptionOptionFromDiagnosis(
      diagnosisQuery.data,
    );
    const serverAdvice =
      consultation.data?.patientFacingAdvice?.trim() ||
      consultation.data?.note?.trim() ||
      (isResultSubmitted ? latestNote?.soap?.plan?.trim() || "" : "");
    const serverTasks: CarePlanTask[] =
      carePlanQuery.data?.interventions?.map((item, idx) => ({
        id: `srv-${idx}-${item.title}`,
        title: item.title,
        frequency: item.frequency || item.description || "Sesuai rencana",
      })) ?? [];
    const serverValidUntil = carePlanQuery.data?.targetReviewDate
      ? (() => {
          const d = new Date(carePlanQuery.data.targetReviewDate);
          return Number.isNaN(d.getTime())
            ? carePlanQuery.data.targetReviewDate
            : d.toLocaleDateString("id-ID", {
                day: "numeric",
                month: "short",
                year: "numeric",
              });
        })()
      : "";

    if (isResultSubmitted) {
      if (fallbackDiagLabel) setDiagnosis(fallbackDiagLabel);
      setPrescriptionOption(serverPrescription);
      if (serverAdvice) setAdvice(serverAdvice);
      if (serverTasks.length > 0) setCarePlanTasks(serverTasks);
      if (serverValidUntil) setCarePlanValidUntil(serverValidUntil);
      return;
    }

    if (!userEditedRef.current) {
      if (!diagnosis && fallbackDiagLabel) {
        setDiagnosis(fallbackDiagLabel);
        setPrescriptionOption(serverPrescription);
      }
      if (!advice && serverAdvice) {
        setAdvice(serverAdvice);
      }
      if (carePlanTasks.length === 0 && serverTasks.length > 0) {
        setCarePlanTasks(serverTasks);
        if (!carePlanValidUntil && serverValidUntil) {
          setCarePlanValidUntil(serverValidUntil);
        }
      }
    }
  }, [
    isGuest,
    isResultSubmitted,
    diagnosisQuery.data,
    consultation.data,
    carePlanQuery.data,
    notesQuery.data,
    diagnosis,
    advice,
    carePlanTasks.length,
    carePlanValidUntil,
  ]);

  // Synchronize draft on every change (for editable sessions only)
  useEffect(() => {
    if (isResultSubmitted) return;
    const snapshot = {
      diagnosis,
      advice,
      needFollowUp,
      prescriptionOption,
      carePlanTasks,
      carePlanValidUntil,
    };
    saveDiagnosisDraftSync(draftKey, snapshot);
    if (hasNonEmptyDiagnosisDraft(snapshot)) {
      userEditedRef.current = true;
      void persistDiagnosisDraft(draftKey, snapshot);
    }
  }, [
    isResultSubmitted,
    draftKey,
    diagnosis,
    advice,
    needFollowUp,
    prescriptionOption,
    carePlanTasks,
    carePlanValidUntil,
  ]);

  // Intercept Android hardware back button when inside nested sub-views
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (activeView === "clinical-decision" || activeView === "care-plan") {
        setActiveView("complete-result");
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [activeView]);

  const handleAdviceChange = useCallback((nextAdvice: string) => {
    userEditedRef.current = true;
    setAdvice(nextAdvice);
  }, []);

  const handleNeedFollowUpChange = useCallback((nextValue: boolean) => {
    userEditedRef.current = true;
    setNeedFollowUp(nextValue);
  }, []);

  const handleSaveDraftAndExit = async (latest?: {
    advice: string;
    needFollowUp: boolean;
  }) => {
    const nextAdvice = latest?.advice ?? advice;
    const nextNeedFollowUp = latest?.needFollowUp ?? needFollowUp;
    setAdvice(nextAdvice);
    setNeedFollowUp(nextNeedFollowUp);

    if (!isResultSubmitted) {
      await persistDiagnosisDraft(draftKey, {
        diagnosis,
        advice: nextAdvice,
        needFollowUp: nextNeedFollowUp,
        prescriptionOption,
        carePlanTasks,
        carePlanValidUntil,
      });
    }
    haptics.light();
    safeNavigateBack(router, ROUTES.PRACTITIONER.DASHBOARD);
  };

  const handleSubmitResult = async (data: {
    advice: string;
    needFollowUp: boolean;
  }) => {
    if (isResultSubmitted) {
      safeNavigateBack(router, ROUTES.PRACTITIONER.DASHBOARD);
      return;
    }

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
        !savedStepsRef.current.carePlanCreated &&
        carePlanTasks.length > 0 &&
        !carePlanQuery.data?.id
      ) {
        await carePlanMutation.mutateAsync({
          consultationId: context.consultationId,
          payload: {
            goals: ["Pemantauan progres dan kepatuhan intervensi pasien"],
            interventions: carePlanTasks.map((t) => ({
              title: t.title,
              description: t.frequency,
              frequency: t.frequency,
            })),
            targetReviewDate: resolveTargetReviewDateIso(carePlanValidUntil),
          },
        });
        savedStepsRef.current.carePlanCreated = true;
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

      await clearDiagnosisDraft(draftKey);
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

  const handleSaveCarePlan = (data: {
    tasks: CarePlanTask[];
    validUntil: string;
  }) => {
    haptics.light();
    userEditedRef.current = true;
    setCarePlanTasks(data.tasks);
    setCarePlanValidUntil(data.validUntil);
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
            advice={advice}
            onChangeAdvice={handleAdviceChange}
            needFollowUp={needFollowUp}
            onChangeNeedFollowUp={handleNeedFollowUpChange}
            prescriptionOption={prescriptionOption}
            cdssAlerts={cdssAlerts}
            hasCarePlan={carePlanTasks.length > 0}
            carePlanTasks={carePlanTasks}
            carePlanValidUntil={carePlanValidUntil}
            isReadOnly={isResultSubmitted}
            isSubmitting={
              soapMutation.isPending ||
              finalizeNoteMutation.isPending ||
              createDiagnosisMutation.isPending ||
              carePlanMutation.isPending ||
              finishMutation.isPending ||
              submitResultMutation.isPending
            }
            onOpenClinicalDecision={() => {
              if (!isResultSubmitted) setActiveView("clinical-decision");
            }}
            onOpenCarePlan={() => {
              if (!isResultSubmitted) setActiveView("care-plan");
            }}
            onViewNotes={() => {
              haptics.light();
              router.push({
                pathname: ROUTES.PRACTITIONER.CHAT,
                params: {
                  view: "notes",
                  consultationId: routeConsultationId,
                  returnTo: "diagnosis",
                },
              } as never);
            }}
            onSubmitResult={handleSubmitResult}
            onSaveDraftAndExit={(latest) => {
              void handleSaveDraftAndExit(latest);
            }}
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
              userEditedRef.current = true;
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
