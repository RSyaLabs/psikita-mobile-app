import type { DiagnosisParams } from "./diagnosisTypes";
import { type FollowUpDraft } from "@/features/session-results/followUpDecision";
import React, { useEffect, useCallback } from "react";
import { Alert, BackHandler, Platform } from "react-native";
import { useFocusEffect } from "expo-router";
import { CarePlanTask } from "@/components/practitioner/diagnosis";
import { ROUTES } from "@/constants/routes";
import { haptics, safeNavigateBack } from "@/utils";
import { persistDiagnosisDraft } from "@/utils/diagnosis-draft";
import { formatConsultationDiagnosisLabel, resolvePrescriptionOptionFromDiagnosis } from "@/utils/practitioner-session";

import { useClinicalSession } from "./useClinicalSession";

export function useResultDraft({
  owner,
  routeConsultationId,
  routeView,
}: DiagnosisParams) {
  const {
    router, activeView, setActiveView, consultation, context, updateSoap, soapMutation,
    finalizeNoteMutation, createDiagnosisMutation, finishMutation, submitResultMutation,
    carePlanMutation, notesQuery, diagnosisQuery, carePlanQuery, savedStepsRef, patientId,
    alertQuery, sessionAlerts, alertsReady, setServerRequiresReason, reasonRequired,
    serverIcdCodes, activePatient, isResultSubmitted, canEditResult, draftKey, userEditedRef, draftLoaded, draftReadFailed, retryDraftRead,
    submittingResultRef, isSubmittingResult, setIsSubmittingResult, draftStatus,
    setDraftStatus, isSavingDraft, setIsSavingDraft, savingDraftRef, subjective,
    setSubjective, objective, setObjective, diagnosis, setDiagnosis, coding, setCoding, advice, setAdvice,
    followUp, setFollowUp, document, setDocument, prescriptionOption, setPrescriptionOption,
    profile, permittedDocument, scope, documentQuery, savedDocument, documentReady,
    carePlanTasks, setCarePlanTasks, carePlanValidUntil, setCarePlanValidUntil,
    pendingClinicalDecision, setPendingClinicalDecision, pendingCarePlan, setPendingCarePlan,
  } = useClinicalSession({owner, routeConsultationId, routeView});
  const savedCarePlan = carePlanQuery.data;
  const { tasks: serverTasks, validUntil: serverValidUntil } = React.useMemo(() => {
    const serverTasks: CarePlanTask[] =
      savedCarePlan?.interventions?.map((item, idx) => ({
        id: `srv-${idx}-${item.title}`,
        title: item.title,
        frequency: item.frequency || item.description || "",
      })) ?? [];
    const serverValidUntil = savedCarePlan?.targetReviewDate
      ? (() => {
          const d = new Date(savedCarePlan.targetReviewDate);
          return Number.isNaN(d.getTime())
            ? savedCarePlan.targetReviewDate
            : d.toLocaleDateString("id-ID", {
                day: "numeric",
                month: "short",
                year: "numeric",
              });
        })()
      : "";
    return { tasks: serverTasks, validUntil: serverValidUntil };
  }, [savedCarePlan]);

  // Hydrate server-recorded diagnosis, advice, and care plan for submitted sessions
  // or when resuming a session that already has partial clinical records on the backend.
  useEffect(() => {
    if (!draftLoaded) return;
    const latestNote = notesQuery.data?.[notesQuery.data.length - 1];
    const serverDiagLabel = formatConsultationDiagnosisLabel(diagnosisQuery.data);
    const fallbackDiagLabel =
      serverDiagLabel ||
      consultation.data?.icdCode?.trim() ||
      (isResultSubmitted ? latestNote?.soap?.assessment?.trim() || "" : "");
    const serverPrescription = resolvePrescriptionOptionFromDiagnosis(
      diagnosisQuery.data,
    );
    const serverAdvice = consultation.data?.patientFacingAdvice?.trim() ?? "";

    if (isResultSubmitted) {
      setDiagnosis(fallbackDiagLabel);
      setPrescriptionOption(serverPrescription);
      setAdvice(serverAdvice);
      setCarePlanTasks(serverTasks);
      setCarePlanValidUntil(savedCarePlan?.targetReviewDate ?? "");
      return;
    }

    if (!userEditedRef.current) {
      if (!diagnosis && fallbackDiagLabel) {
        const saved = diagnosisQuery.data;
        if (saved?.code && saved.system !== "MANUAL") setCoding({ code: saved.code, system: saved.system });
        setDiagnosis(fallbackDiagLabel);
        setPrescriptionOption(serverPrescription);
      }
      if (!advice && serverAdvice) {
        setAdvice(serverAdvice);
      }
      if (carePlanTasks.length === 0 && serverTasks.length > 0) {
        setCarePlanTasks(serverTasks);
        if (!carePlanValidUntil && serverValidUntil) {
          setCarePlanValidUntil(savedCarePlan?.targetReviewDate ?? "");
        }
      }
    }
  }, [
    draftLoaded,
    isResultSubmitted,
    diagnosisQuery.data,
    consultation.data,
    serverTasks,
    serverValidUntil,
    notesQuery.data,
    diagnosis,
    advice,
    carePlanTasks.length,
    carePlanValidUntil,
  ]);

  // Synchronize draft on every change (for editable sessions only)
  useEffect(() => {
    if (!canEditResult || !draftKey || !draftLoaded || isResultSubmitted || !userEditedRef.current) return;
    const snapshot = {
      subjective, objective, diagnosis, coding,
      advice,
      followUp,
      document,
      prescriptionOption,
      carePlanTasks,
      carePlanValidUntil,
      pendingClinicalDecision,
      pendingCarePlan,
    };
    let current = true;
    setDraftStatus("Menyimpan draf…");
    void persistDiagnosisDraft(draftKey, snapshot, "autosave").then(saved => {
      if (!current) return;
      const success = Platform.OS === "web" ? "Draf tersimpan selama halaman ini terbuka" : "Draf tersimpan";
      setDraftStatus(saved ? success : "Draf belum tersimpan. Coba simpan lagi.");
    });
    return () => { current = false; };
  }, [
    isResultSubmitted, canEditResult,
    draftKey,
    draftLoaded,
    subjective, objective, diagnosis, coding,
    advice,
    followUp,
    document,
    prescriptionOption,
    carePlanTasks,
    carePlanValidUntil,
    pendingClinicalDecision,
    pendingCarePlan,
  ]);

  const requestExit = () => {
    if (savingDraftRef.current || submittingResultRef.current) return;
    if (canEditResult && userEditedRef.current && !isResultSubmitted) {
      void handleSaveDraftAndExit();
      return;
    }
    safeNavigateBack(router, ROUTES.PRACTITIONER.DASHBOARD);
  };

  // Only the verified psychologist assigned to this consultation can create a plan.
  const mayCreateCarePlan = canEditResult && !isResultSubmitted && !profile.isError &&
    profile.data?.type === "PSYCHOLOGIST" && permittedDocument !== undefined;
  const canEditCarePlan = mayCreateCarePlan && carePlanQuery.data === null;
  const visibleView = isResultSubmitted ||
    (activeView === "care-plan" && !canEditCarePlan)
    ? "complete-result"
    : activeView;

  useFocusEffect(
    useCallback(() => {
      if (visibleView !== "complete-result") return;
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        requestExit();
        return true;
      });
      return () => subscription.remove();
    }, [visibleView, requestExit]),
  );

  const handleAdviceChange = useCallback((nextAdvice: string) => {
    userEditedRef.current = true;
    setAdvice(nextAdvice);
  }, []);

  const handleFollowUpChange = useCallback((nextValue: FollowUpDraft) => {
    userEditedRef.current = true;
    setFollowUp(nextValue);
  }, []);

  const handleSaveDraftAndExit = async () => {
    if (!draftLoaded || savingDraftRef.current || submittingResultRef.current || isResultSubmitted) return;
    if (!draftKey) {
      Alert.alert("Draf belum tersimpan", "Akun atau sesi belum tersedia. Isian Anda tetap terbuka.");
      return;
    }
    savingDraftRef.current = true;
    setIsSavingDraft(true);

    const saved = await persistDiagnosisDraft(draftKey, {
      subjective, objective, diagnosis, coding,
      advice,
      followUp,
      document,
      prescriptionOption,
      carePlanTasks,
      carePlanValidUntil,
      pendingClinicalDecision,
      pendingCarePlan,
    });
    savingDraftRef.current = false;
    setIsSavingDraft(false);
    if (!saved) {
      haptics.error();
      Alert.alert("Draft gagal disimpan", "Isian masih terbuka. Coba simpan lagi.");
      return;
    }
    haptics.light();
    safeNavigateBack(router, ROUTES.PRACTITIONER.DASHBOARD);
  };

  const previousSoap = [...(notesQuery.data ?? [])].reverse().find(note => note.soap)?.soap;
  const reported = subjective ?? previousSoap?.subjective ?? "";
  const observed = objective ?? previousSoap?.objective ?? "";

  return {
    routeConsultationId, router, activeView, setActiveView, consultation, context,
    updateSoap, soapMutation, finalizeNoteMutation, createDiagnosisMutation, finishMutation,
    submitResultMutation, carePlanMutation, notesQuery, carePlanQuery, savedStepsRef,
    patientId, alertQuery, sessionAlerts, alertsReady, setServerRequiresReason,
    reasonRequired, serverIcdCodes, activePatient, isResultSubmitted, canEditResult, draftKey,
    userEditedRef, draftLoaded, draftReadFailed, retryDraftRead, submittingResultRef, isSubmittingResult,
    setIsSubmittingResult, draftStatus, isSavingDraft, savingDraftRef, setSubjective,
    setObjective, diagnosis, setDiagnosis, coding, setCoding, advice, setAdvice, followUp, document,
    setDocument, prescriptionOption, setPrescriptionOption, profile, permittedDocument,
    scope, documentQuery, savedDocument, documentReady, carePlanTasks, setCarePlanTasks,
    carePlanValidUntil, setCarePlanValidUntil, pendingClinicalDecision, setPendingClinicalDecision,
    pendingCarePlan, setPendingCarePlan, serverTasks, serverValidUntil, requestExit,
    mayCreateCarePlan, canEditCarePlan, visibleView, handleAdviceChange, handleFollowUpChange,
    handleSaveDraftAndExit, reported, observed,
  };
}
