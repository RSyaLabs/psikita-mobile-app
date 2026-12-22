import { fixedDeadline, matchesCarePlan, saveDeadline } from "./carePlan";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/hooks/useQueryKeys";
import { reviewSessionAlerts } from "./alertReview";
import { usableDocument } from "./documentPolicy";
import type { DiagnosisParams } from "./diagnosisTypes";
import { followUpPayload } from "@/features/session-results/followUpDecision";
import { reconcileClinicalNote } from "@/features/session-results/clinicalNote";
import { Alert } from "react-native";
import { CarePlanTask } from "@/components/practitioner/diagnosis";
import { ROUTES } from "@/constants/routes";
import { PublicationRejected, publicationConfirmed, submitAndVerify, validAdvice } from "@/features/session-results/publication";
import { haptics, safeNavigateBack } from "@/utils";
import { clearDiagnosisDraft } from "@/utils/diagnosis-draft";
import { canEditSessionResult, isConsultationPendingResult } from "@/utils/practitioner-session";

import { useResultDraft } from "./useResultDraft";

export function useResultSubmission({
  owner,
  routeConsultationId,
  routeView,
}: DiagnosisParams) {
  const client = useQueryClient();
  async function completePublication(id: string) {
    for (const queryKey of [
      queryKeys.consultations.all, queryKeys.carePlan.byConsultation(id),
      queryKeys.patient.all, queryKeys.practitioner.all, queryKeys.payout.all, ["careEpisodes"],
    ]) {
      void client.invalidateQueries({ queryKey });
    }
    if (draftKey) await clearDiagnosisDraft(draftKey);
  }

  const {
    router, activeView, setActiveView, consultation, context, updateSoap, soapMutation,
    finalizeNoteMutation, createDiagnosisMutation, finishMutation, submitResultMutation,
    carePlanMutation, notesQuery, carePlanQuery, savedStepsRef, patientId, alertQuery,
    sessionAlerts, alertsReady, setServerRequiresReason, reasonRequired, serverIcdCodes,
    activePatient, isResultSubmitted, canEditResult, draftKey, userEditedRef, draftLoaded, draftReadFailed, retryDraftRead,
    submittingResultRef, isSubmittingResult, setIsSubmittingResult, draftStatus,
    isSavingDraft, savingDraftRef, setSubjective, setObjective, diagnosis, setDiagnosis, coding, setCoding,
    advice, setAdvice, followUp, document, setDocument, prescriptionOption,
    setPrescriptionOption, profile, permittedDocument, scope, documentQuery, savedDocument,
    documentReady, carePlanTasks, setCarePlanTasks, carePlanValidUntil,
    setCarePlanValidUntil, pendingClinicalDecision, setPendingClinicalDecision,
    pendingCarePlan, setPendingCarePlan, serverTasks, serverValidUntil, requestExit, mayCreateCarePlan, canEditCarePlan,
    visibleView, handleAdviceChange, handleFollowUpChange, handleSaveDraftAndExit, reported,
    observed,
  } = useResultDraft({owner, routeConsultationId, routeView});
  const handleSubmitResult = async (data: {
    advice: string;
  }) => {
    if (isResultSubmitted) {
      safeNavigateBack(router, ROUTES.PRACTITIONER.DASHBOARD);
      return;
    }

    if (!validAdvice(data.advice)) {
      Alert.alert("Periksa saran", "Tulis saran antara 5 dan 4.000 karakter.");
      return;
    }
    setAdvice(data.advice);
    const decision = followUpPayload(followUp, reasonRequired);
    if (!documentReady) {
      Alert.alert("Dokumen belum lengkap", "Periksa resep atau rujukan sesi ini.");
      return;
    }
    if (!decision || !alertsReady) {
      Alert.alert("Periksa hasil sesi", "Lengkapi keputusan tindak lanjut dan tinjau peringatan kritis.");
      return;
    }
    if (!context || context.status === "WAITING" || context.status === "CANCELLED") {
      haptics.error();
      Alert.alert(
        "Sesi Tidak Ditemukan",
        "Buka halaman ini dari ruang konsultasi aktif agar hasil klinis dapat dikirim ke pasien.",
      );
      return;
    }

    if (!reported.trim() || !observed.trim() || notesQuery.isError || notesQuery.isPending) {
      Alert.alert("Periksa catatan", "Pastikan catatan sudah dimuat dan kedua bagian terisi.");
      return;
    }
    if (savedStepsRef.current.consultationId !== context.consultationId) {
      savedStepsRef.current = { consultationId: context.consultationId };
    }

    if ((carePlanTasks.length || pendingCarePlan) && !permittedDocument) {
      Alert.alert("Periksa akses rencana perawatan", "Muat ulang profil sebelum mengirim hasil.", [
        { text: "Tutup", style: "cancel" },
        { text: "Muat ulang", onPress: () => void profile.refetch() },
      ]);
      return;
    }
    if (mayCreateCarePlan && carePlanTasks.length > 0 && carePlanQuery.data === undefined) {
      Alert.alert("Rencana perawatan belum tersedia", "Muat ulang rencana perawatan sebelum mengirim hasil.", [
        { text: "Tutup", style: "cancel" },
        { text: "Muat ulang", onPress: () => void carePlanQuery.refetch() },
      ]);
      return;
    }
    if (submittingResultRef.current || savingDraftRef.current) return;
    if (!diagnosis.trim()) {
      Alert.alert("Lengkapi diagnosis", "Isi diagnosis sebelum mengirim hasil sesi.");
      return;
    }
    submittingResultRef.current = true;
    setIsSubmittingResult(true);
    let failureMessage = "Hasil sesi belum terkirim. Isian Anda tetap tersedia. Silakan coba lagi.";
    try {
      const consultationId = context.consultationId;
      failureMessage = "Status sesi belum dapat dipastikan. Muat ulang sesi dan coba lagi.";
      const refreshed = await consultation.refetch();
      const session = refreshed.data;
      if (refreshed.isError || !session || session.id !== consultationId ||
          consultationId !== routeConsultationId || session.patientId !== context.patientId ||
          session.practitionerId !== context.practitionerId) throw new Error("Session mismatch");
      if (publicationConfirmed(session, consultationId)) {
        await completePublication(consultationId);
        safeNavigateBack(router, ROUTES.PRACTITIONER.DASHBOARD);
        return;
      }
      if (!canEditSessionResult(session)) {
        throw new Error("Session unavailable");
      }
      if (session.status === "ACTIVE" && context.status !== "ACTIVE") {
        throw new Error("Session changed");
      }
      if (scope) {
        failureMessage = "Dokumen sesi belum dapat dikonfirmasi. Periksa kembali sebelum mengirim.";
        const checked = await documentQuery.refetch();
        if (!checked.isSuccess || !checked.data || checked.data.id !== savedDocument?.id ||
            !usableDocument(scope.kind, checked.data)) {
          throw new Error("Document changed");
        }
      }
      failureMessage = "Peringatan klinis belum dapat diperiksa. Coba lagi.";
      const currentAlerts = await alertQuery.refetch();
      const review = reviewSessionAlerts(currentAlerts.data, session.patientId, consultationId);
      if (!currentAlerts.isSuccess || !review.valid) throw new Error("Alerts unavailable");
      if (review.blocked) {
        failureMessage = "Tinjau peringatan kritis dan tulis alasan konfirmasi sebelum mengirim.";
        throw new Error("Pending alert");
      }
      if (!followUpPayload(followUp, reasonRequired || review.requiresReason)) {
        failureMessage = "Tulis alasan tanpa sesi lanjutan dalam minimal 10 karakter.";
        throw new Error("Missing reason");
      }
      let createPlan = false;
      const targetReviewDate = fixedDeadline(carePlanValidUntil);
      if (mayCreateCarePlan && carePlanTasks.length) {
        failureMessage = "Rencana perawatan belum dapat diperiksa. Coba lagi.";
        const plan = await carePlanQuery.refetch();
        if (plan.isError || plan.data === undefined) throw new Error("Plan unavailable");
        createPlan = plan.data === null;
        if (createPlan && (!targetReviewDate || carePlanTasks.some(task =>
          !task.title.trim() || !task.frequency.trim()))) {
          failureMessage = "Lengkapi tugas, frekuensi, dan batas waktu mendatang di rencana perawatan.";
          throw new Error("Incomplete care plan");
        }
        const existing = plan.data;
        if (existing && !matchesCarePlan(existing, consultationId, carePlanTasks, carePlanValidUntil)) {
          failureMessage = "Rencana tersimpan berbeda dari draf. Periksa kembali sebelum mengirim.";
          throw new Error("Plan changed");
        }
      }
      failureMessage = "Catatan belum dapat dimuat. Coba lagi.";
      const latest = await notesQuery.refetch();
      if (latest.isError || !latest.data) throw new Error("Catatan tidak tersedia.");
      const dto = {
        subjective: reported.trim(),
        objective: observed.trim(),
        assessment: diagnosis.trim(),
        plan: data.advice.trim(),
      };
      failureMessage = "Catatan belum dapat disimpan. Periksa kembali isian dan status catatan.";
      await reconcileClinicalNote(consultationId, dto, latest.data, savedStepsRef.current.note, {
        create: () => soapMutation.mutateAsync({ context, dto }),
        update: (noteId, version) => updateSoap.mutateAsync({ consultationId, noteId, version, dto }),
        finalize: (noteId, version) => {
          failureMessage = "Catatan klinis belum bisa difinalkan. Isian Anda tetap tersedia. Silakan coba lagi.";
          return finalizeNoteMutation.mutateAsync({ noteId, version });
        },
        remember: note => { savedStepsRef.current.note = note; },
        reload: async () => {
          const refreshed = await notesQuery.refetch();
          // A failed refetch can retain the previous draft in the query cache.
          if (refreshed.isError || !refreshed.data) throw new Error("Status catatan belum terkonfirmasi.");
          return refreshed.data;
        },
      });
      failureMessage = "Catatan dan saran sudah final. Kirim ulang untuk menyimpan diagnosis.";

      {
        const trimmedDiagnosis = diagnosis.trim();
        const savedDiagnosis = await createDiagnosisMutation.mutateAsync({
          consultationId: context.consultationId,
          dto: {
            ...(coding ? { code: coding.code } : {}),
            system: coding?.system ?? "MANUAL",
            label: trimmedDiagnosis,
            isManual: !coding,
            needsPrescription: prescriptionOption === "prescription",
            needsReferral: prescriptionOption === "referral",
          },
        });
        if (!savedDiagnosis?.id || savedDiagnosis.consultationId !== consultationId) {
          throw new Error("Diagnosis belum terkonfirmasi.");
        }
      }

      failureMessage = "Rencana perawatan belum dapat disimpan. Isian Anda tetap tersedia.";
      if (createPlan) {
        const createdPlan = await carePlanMutation.mutateAsync({
          consultationId: context.consultationId,
          payload: {
            goals: carePlanTasks.map(task => task.title.trim()),
            interventions: carePlanTasks.map((t) => ({
              title: t.title,
              description: t.frequency,
              frequency: t.frequency,
            })),
            targetReviewDate,
          },
        });
        if (!matchesCarePlan(createdPlan, consultationId, carePlanTasks, targetReviewDate)) {
          throw new Error("Rencana belum terkonfirmasi.");
        }
      }

      if (session.status === "ACTIVE") {
        failureMessage = "Sesi belum dapat diakhiri. Silakan coba lagi.";
        const finished = await finishMutation.mutateAsync(context);
        if (finished?.id !== consultationId || !isConsultationPendingResult(finished)) {
          failureMessage = "Status hasil belum terkonfirmasi. Muat ulang sesi sebelum mengirim.";
          await consultation.refetch();
          throw new Error("Unexpected result state");
        }
      }

      failureMessage = "Hasil sesi belum terkirim. Isian Anda tetap tersedia. Silakan coba lagi.";
      const trimmedAdvice = data.advice.trim();
      await submitAndVerify(context.consultationId, () => submitResultMutation.mutateAsync({
        consultationId: context.consultationId,
        dto: {
          followUp: decision,
          patientFacingAdvice: trimmedAdvice,
        },
      }), () => consultation.refetch());

      await completePublication(consultationId);
      haptics.success();
      router.replace({
        pathname: ROUTES.PRACTITIONER.CHAT,
        params: { view: "lobby", filter: "completed" },
      } as never);
    } catch (error) {
      if (error instanceof PublicationRejected) {
        if (error.needsReason) setServerRequiresReason(true);
        failureMessage = error.message;
      }
      void alertQuery.refetch();
      haptics.error();
      Alert.alert("Hasil belum terkirim", failureMessage);
    } finally {
      submittingResultRef.current = false;
      setIsSubmittingResult(false);
    }
  };

  const handleSaveCarePlan = (data: {
    tasks: CarePlanTask[];
    validUntil: string;
  }) => {
    if (!canEditCarePlan) return;
    const deadline = saveDeadline(data.validUntil, carePlanValidUntil);
    if (data.tasks.length && !deadline) {
      Alert.alert("Periksa batas waktu", "Pilih durasi atau tulis tanggal mendatang dalam format tahun-bulan-tanggal.");
      return;
    }
    haptics.light();
    userEditedRef.current = true;
    setCarePlanTasks(data.tasks);
    setCarePlanValidUntil(data.tasks.length ? deadline ?? "" : "");
    setPendingCarePlan(undefined);
    setActiveView("complete-result");
  };

  return {
    routeConsultationId, router, activeView, setActiveView, consultation, soapMutation,
    finalizeNoteMutation, createDiagnosisMutation, finishMutation, submitResultMutation,
    carePlanMutation, carePlanQuery, patientId, alertQuery, sessionAlerts, alertsReady,
    reasonRequired, serverIcdCodes, activePatient, isResultSubmitted, canEditResult, userEditedRef,
    draftLoaded, draftReadFailed, retryDraftRead, isSubmittingResult, draftStatus, isSavingDraft, setSubjective,
    setObjective, diagnosis, setDiagnosis, coding, setCoding, advice, followUp, document, setDocument,
    prescriptionOption, setPrescriptionOption, profile, permittedDocument, scope,
    documentQuery, savedDocument, documentReady, carePlanTasks, carePlanValidUntil,
    pendingClinicalDecision, setPendingClinicalDecision, pendingCarePlan, setPendingCarePlan,
    serverTasks, serverValidUntil, requestExit, mayCreateCarePlan, canEditCarePlan, visibleView,
    handleAdviceChange, handleFollowUpChange, handleSaveDraftAndExit, reported, observed,
    handleSubmitResult, handleSaveCarePlan,
    noteFinal: savedStepsRef.current.note?.status === "COMPLETED",
    useStoredPlan: () => {
      if (!carePlanQuery.data || carePlanQuery.data.consultationId !== routeConsultationId ||
          submittingResultRef.current || savingDraftRef.current) return;
      userEditedRef.current = true;
      setCarePlanTasks(serverTasks);
      setCarePlanValidUntil(carePlanQuery.data.targetReviewDate ?? "");
      setPendingCarePlan(undefined);
    },
  };
}
