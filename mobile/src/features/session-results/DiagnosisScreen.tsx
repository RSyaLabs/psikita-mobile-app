import { displayDeadline, matchesCarePlan } from "./carePlan";
import type { DiagnosisParams, DiagnosisView } from "./diagnosisTypes";
import { DocumentEditor } from "@/features/session-results/DocumentEditor";
import { newDocumentDraft } from "@/features/session-results/documentDraft";
import { ClinicalAlerts } from "@/features/session-results/ClinicalAlerts";
import { useAuth } from "@/hooks/useAuth";
import { Keyboard, Text, Button, Alert } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Box } from "@/components/ui";
import { ErrorState, LoadingState } from "@/components/common/AsyncState";
import {
  CompleteSessionResultView,
  ClinicalDecisionView,
  CarePlanEditorView,
} from "@/components/practitioner/diagnosis";
import { ROUTES } from "@/constants/routes";
import { haptics, safeNavigateBack } from "@/utils";

import { useResultSubmission } from "./useResultSubmission";

export default function DiagnosisScreen() {
  const owner = useAuth().user?.id;
  const params = useLocalSearchParams<{
    view?: DiagnosisView;
    consultationId?: string;
  }>();

  const routeConsultationId = (
    Array.isArray(params.consultationId) ? params.consultationId[0] : params.consultationId
  )?.trim();
  return (
    <DiagnosisSession
      key={JSON.stringify([owner, routeConsultationId])}
      owner={owner}
      routeConsultationId={routeConsultationId}
      routeView={params.view === "follow-up" ? "complete-result" : params.view}
    />
  );
}

function DiagnosisSession({
  owner,
  routeConsultationId,
  routeView,
}: DiagnosisParams) {
  const {
    router,
    setActiveView,
    consultation,
    soapMutation,
    finalizeNoteMutation,
    createDiagnosisMutation,
    finishMutation,
    submitResultMutation,
    carePlanMutation,
    carePlanQuery,
    patientId,
    alertQuery,
    sessionAlerts,
    alertsReady,
    reasonRequired,
    serverIcdCodes,
    activePatient,
    isResultSubmitted, canEditResult,
    userEditedRef,
    draftLoaded, draftReadFailed, retryDraftRead,
    isSubmittingResult,
    draftStatus,
    isSavingDraft,
    setSubjective,
    setObjective,
    diagnosis,
    setDiagnosis, coding, setCoding,
    advice,
    followUp,
    document,
    setDocument,
    prescriptionOption,
    setPrescriptionOption,
    profile,
    permittedDocument,
    scope,
    documentQuery,
    savedDocument,
    documentReady,
    carePlanTasks,
    carePlanValidUntil,
    pendingClinicalDecision,
    setPendingClinicalDecision,
    pendingCarePlan,
    setPendingCarePlan,
    serverTasks,
    serverValidUntil,
    requestExit,
    mayCreateCarePlan,
    canEditCarePlan,
    visibleView,
    handleAdviceChange,
    handleFollowUpChange,
    handleSaveDraftAndExit,
    reported,
    observed,
    handleSubmitResult,
    handleSaveCarePlan, noteFinal, useStoredPlan,
  } = useResultSubmission({owner, routeConsultationId, routeView});

  const checkingStatus = consultation.isPending || (consultation.isFetchedAfterMount === false && consultation.isFetching);
  const unavailable = !canEditResult && !isResultSubmitted;
  if (unavailable || !draftLoaded) {
    const goBack = () => safeNavigateBack(router, ROUTES.PRACTITIONER.DASHBOARD);
    if (unavailable && !checkingStatus && routeConsultationId) {
      return (
        <ErrorState
          fullScreen
          onBack={goBack}
          label={consultation.data?.status === "CANCELLED" ? "Sesi dibatalkan" :
            consultation.data?.status === "WAITING" ? "Sesi belum dimulai" : "Status hasil belum dapat dipastikan"}
          retryLabel="Coba lagi"
          onRetry={() => void consultation.refetch()}
        />
      );
    }
    if (draftReadFailed) {
      return (
        <ErrorState
          fullScreen
          onBack={goBack}
          label="Draf belum bisa dibuka"
          description="Isian sebelumnya belum diubah. Coba buka kembali draf Anda."
          retryLabel="Coba lagi"
          onRetry={retryDraftRead}
        />
      );
    }
    if (routeConsultationId && (!draftLoaded || checkingStatus)) {
      return <LoadingState fullScreen onBack={goBack} label="Memuat hasil sesi" />;
    }
    return (
      <ErrorState
        fullScreen
        onBack={goBack}
        label={routeConsultationId ? "Sesi belum bisa dimuat" : "Sesi tidak ditemukan"}
        retryLabel={routeConsultationId ? "Coba lagi" : "Kembali"}
        onRetry={routeConsultationId ? () => void consultation.refetch() : goBack}
      />
    );
  }

  const openEditor = (editor: "clinical-decision" | "care-plan") => {
    if (isResultSubmitted || (editor === "care-plan" && !canEditCarePlan)) return;
    Keyboard.dismiss();
    setActiveView(editor);
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      {!isResultSubmitted && visibleView === "complete-result" && (
        <Text
          accessibilityLiveRegion={draftStatus.includes("belum tersimpan") ? "polite" : "none"}
          style={{ textAlign: "center", paddingVertical: 4 }}
        >
          {draftStatus || " "}
        </Text>
      )}
      <Box className="flex-1">
        {visibleView === "complete-result" && (
          <CompleteSessionResultView
            patientName={
              activePatient?.fullName ||
              consultation.data?.patientName ||
              "Pasien"
            }
            clinicalNote={!isResultSubmitted ? {
              reported, observed,
              onReported: value => { userEditedRef.current = true; setSubjective(value); },
              onObserved: value => { userEditedRef.current = true; setObjective(value); },
            } : undefined}
            initialDiagnosis={diagnosis}
            advice={advice}
            onChangeAdvice={handleAdviceChange}
            followUp={followUp}
            onChangeFollowUp={handleFollowUpChange}
            reasonRequired={reasonRequired}
            alertsReady={alertsReady}
            prescriptionOption={prescriptionOption}
            documentReady={documentReady}
            documentPanel={!isResultSubmitted && prescriptionOption !== "none" && (
              !scope ? <ErrorState label="Kewenangan dokumen belum terkonfirmasi" onRetry={() => void profile.refetch()} /> :
              documentQuery.isError ? <ErrorState label="Dokumen belum bisa dimuat" onRetry={() => void documentQuery.refetch()} /> :
              documentQuery.isPending ? <LoadingState label="Memeriksa dokumen" /> :
              savedDocument ? <Text style={{ padding: 12 }}>
                {!documentReady ? "Dokumen tidak berlaku. Tinjau kembali keputusan klinis." :
                  scope.kind === "prescription" ? "Resep tersimpan" :
                  savedDocument.status === "PENDING_PSYCHIATRIST_VALIDATION" ? "Rujukan menunggu validasi psikiater" :
                  savedDocument.status === "SENT" ? "Rujukan terkirim" : "Rujukan tersimpan"}
              </Text> :
              <DocumentEditor key={scope.consultationId + scope.kind} scope={scope} patient={consultation.data?.patientName || "Pasien sesi ini"}
                draft={document?.kind === scope.kind ? document : newDocumentDraft(scope.kind)}
                onChange={next => { userEditedRef.current = true; setDocument(next); }}
                refresh={async () => {
                  const latest = await documentQuery.refetch({ throwOnError: true });
                  if (!latest.data) throw new Error("Dokumen belum terkonfirmasi.");
                }} />
            )}
            alertPanel={!isResultSubmitted && (
              <>
                {!mayCreateCarePlan && permittedDocument === "prescription" &&
                  (carePlanTasks.length > 0 || pendingCarePlan) && serverTasks.length === 0 && (
                    <Text className="text-justify">Draf rencana perawatan lama tidak akan dikirim. Hanya psikolog yang dapat membuat rencana perawatan.</Text>
                  )}
                {mayCreateCarePlan && carePlanQuery.data && !carePlanQuery.isError &&
                  carePlanQuery.data.consultationId === routeConsultationId && routeConsultationId &&
                  (pendingCarePlan || (carePlanTasks.length > 0 &&
                    !matchesCarePlan(carePlanQuery.data, routeConsultationId, carePlanTasks, carePlanValidUntil))) && (
                  <>
                    <Text>Rencana di perangkat berbeda dari rencana tersimpan.</Text>
                    <Text>Draf ({displayDeadline(carePlanValidUntil)})</Text>
                    {carePlanTasks.map(task => <Text key={task.id}>{task.title} · {task.frequency}</Text>)}
                    {pendingCarePlan && <Text>Ada perubahan yang belum disimpan di editor.</Text>}
                    <Button title="Gunakan rencana tersimpan" disabled={isSubmittingResult || isSavingDraft}
                      onPress={() => Alert.alert("Ganti draf perawatan?", "Tugas dan tanggal di perangkat akan diganti dengan rencana tersimpan.", [
                        {text: "Batal", style: "cancel"}, {text: "Ganti draf", onPress: useStoredPlan},
                      ])} />
                  </>
                )}
                <ClinicalAlerts
                  alerts={sessionAlerts.filter(item => item.status === "OPEN")}
                  refresh={alertQuery.refetch}
                  loading={alertQuery.isFetching}
                  failed={alertQuery.isError || !patientId}
                  disabled={isSubmittingResult || isSavingDraft}
                />
              </>
            )}
            hasCarePlan={(canEditCarePlan ? carePlanTasks : serverTasks).length > 0}
            carePlanTasks={canEditCarePlan ? carePlanTasks : serverTasks}
            carePlanValidUntil={canEditCarePlan ? displayDeadline(carePlanValidUntil) : serverValidUntil}
            noteFinal={noteFinal}
            isReadOnly={isResultSubmitted}
            isCarePlanReadOnly={!canEditCarePlan}
            carePlanLoading={carePlanQuery.isPending}
            carePlanUnavailable={carePlanQuery.isError}
            onRetryCarePlan={() => void carePlanQuery.refetch()}
            isSavingDraft={isSavingDraft}
            isSubmitting={
              isSubmittingResult ||
              soapMutation.isPending ||
              finalizeNoteMutation.isPending ||
              createDiagnosisMutation.isPending ||
              carePlanMutation.isPending ||
              finishMutation.isPending ||
              submitResultMutation.isPending
            }
            onOpenClinicalDecision={() => openEditor("clinical-decision")}
            onOpenCarePlan={() => openEditor("care-plan")}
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
            onSaveDraftAndExit={handleSaveDraftAndExit}
            onBack={requestExit}
          />
        )}

        {visibleView === "clinical-decision" && (
          <ClinicalDecisionView
            permittedDocument={permittedDocument}
            initialDiagnosis={pendingClinicalDecision?.diagnosis ?? diagnosis}
            initialCoding={pendingClinicalDecision ? pendingClinicalDecision.coding : coding}
            initialPrescriptionOption={
              pendingClinicalDecision?.prescriptionOption ?? prescriptionOption
            }
            initialDirty={Boolean(pendingClinicalDecision)}
            suggestedCodes={serverIcdCodes}
            onDraftChange={(pending) => {
              userEditedRef.current = true;
              setPendingClinicalDecision(pending);
            }}
            onSave={(data) => {
              haptics.light();
              userEditedRef.current = true;
              setCoding(data.coding);
              setDiagnosis(data.diagnosis);
              setPrescriptionOption(data.prescriptionOption);
              setPendingClinicalDecision(undefined);
              setActiveView("complete-result");
            }}
            onCancel={() => {
              setPendingClinicalDecision(undefined);
              setActiveView("complete-result");
            }}
          />
        )}

        {visibleView === "care-plan" && (
          <CarePlanEditorView
            initialTasks={pendingCarePlan?.tasks ?? carePlanTasks}
            initialValidUntil={
              pendingCarePlan
                ? pendingCarePlan.validUntil
                : displayDeadline(carePlanValidUntil)
            }
            initialPendingTitle={pendingCarePlan?.pendingTitle ?? ""}
            initialPendingFrequency={pendingCarePlan?.pendingFrequency ?? ""}
            initialDirty={Boolean(pendingCarePlan)}
            onDraftChange={(pending) => {
              userEditedRef.current = true;
              setPendingCarePlan(pending);
            }}
            onSavePlan={handleSaveCarePlan}
            onCancel={() => {
              setPendingCarePlan(undefined);
              setActiveView("complete-result");
            }}
          />
        )}

      </Box>
    </SafeAreaView>
  );
}
