import { reviewSessionAlerts } from "./alertReview";
import { permittedClinicalDocument, usableDocument } from "./documentPolicy";
import type { DiagnosisParams, DiagnosisView } from "./diagnosisTypes";
import type { NoteResponseDto } from "@/types/api";
import { useQuery } from "@tanstack/react-query";
import { usePractitionerProfile } from "@/hooks/queries/practitioner";
import { findDocument, type DocumentScope } from "@/features/session-results/documents";
import { useConsultationTriageHistory } from "@/hooks/queries/triage";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "expo-router";
import { CarePlanTask, PrescriptionOption } from "@/components/practitioner/diagnosis";
import {
  useActiveConsultation,
  useConsultationDiagnosis,
  useConsultationNotes,
  useCreateSoapNote,
  useUpdateSoapNote,
  useFinalizeNote,
  useCreateDiagnosis,
  useFinishConsultation,
  useSubmitConsultationResult,
  useCdssPatientAlerts,
  useDiagnosisCodes,
  useCarePlan,
  useCreateCarePlan,
  usePatient,
} from "@/hooks/useApiQueries";
import { diagnosisDraftStore, EMPTY_DIAGNOSIS_DRAFT, loadPersistedDiagnosisDraft } from "@/utils/diagnosis-draft";
import { canEditSessionResult, isConsultationResultSubmitted } from "@/utils/practitioner-session";


export function useClinicalSession({
  owner,
  routeConsultationId,
  routeView,
}: DiagnosisParams) {
  const router = useRouter();
  const initialView: DiagnosisView = routeView || "complete-result";
  const [activeView, setActiveView] = useState<DiagnosisView>(initialView);

  useEffect(() => {
    if (routeView) {
      setActiveView(routeView);
    }
  }, [routeView]);

  const consultation = useActiveConsultation(routeConsultationId, true);
  const context = consultation.context;

  const updateSoap = useUpdateSoapNote();
  const soapMutation = useCreateSoapNote();
  const finalizeNoteMutation = useFinalizeNote();
  const createDiagnosisMutation = useCreateDiagnosis();
  const finishMutation = useFinishConsultation();
  const submitResultMutation = useSubmitConsultationResult();
  const carePlanMutation = useCreateCarePlan();
  const notesQuery = useConsultationNotes(routeConsultationId || "");
  const diagnosisQuery = useConsultationDiagnosis(routeConsultationId, {
    enabled: Boolean(routeConsultationId),
  });
  const carePlanQuery = useCarePlan(routeConsultationId, {
    enabled: Boolean(routeConsultationId),
  });
  const savedStepsRef = useRef<{
    consultationId?: string;
    note?: NoteResponseDto;
  }>({});
  const patientId = context?.patientId || consultation.data?.patientId;
  const alertQuery = useCdssPatientAlerts(patientId);
  const triageQuery = useConsultationTriageHistory(routeConsultationId);
  const review = reviewSessionAlerts(alertQuery.data, patientId, routeConsultationId);
  const sessionAlerts = review.alerts;
  const alertsReady = alertQuery.isSuccess && !alertQuery.isFetching && review.valid && !review.blocked;
  const latestTriage = [...(triageQuery.data ?? [])]
    .filter(item => item.patientId === patientId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
  const [serverRequiresReason, setServerRequiresReason] = useState(false);
  const reasonRequired = serverRequiresReason || latestTriage?.level === "RED" ||
    review.requiresReason;
  const { data: serverIcdCodes = [] } = useDiagnosisCodes({ system: "ICD10" });
  const { data: activePatient } = usePatient(
    context?.patientId || consultation.data?.patientId,
  );

  const isResultSubmitted =
    isConsultationResultSubmitted(consultation.data);

  // Keep an already-loaded editable session mounted across transient refetch errors
  // so handleSubmitResult can alert cleanly without discarding the open form.
  const canEditResult = Boolean(owner && routeConsultationId && consultation.data?.id === routeConsultationId &&
    canEditSessionResult(consultation.data) && consultation.isFetchedAfterMount !== false);
  const draftKey = owner && routeConsultationId ? owner + "." + routeConsultationId : undefined;
  const cachedDraft = draftKey && !isResultSubmitted ? diagnosisDraftStore.get(draftKey) : undefined;
  const initialDraft = cachedDraft ?? EMPTY_DIAGNOSIS_DRAFT;
  const userEditedRef = useRef(Boolean(cachedDraft));
  const [draftLoaded, setDraftLoaded] = useState(!draftKey || Boolean(cachedDraft));
  const [draftReadFailed, setDraftReadFailed] = useState(false);
  const [readAttempt, setReadAttempt] = useState(0);
  const retryDraftRead = () => {
    setDraftReadFailed(false);
    setReadAttempt(value => value + 1);
  };
  const submittingResultRef = useRef(false);
  const [isSubmittingResult, setIsSubmittingResult] = useState(false);
  const [draftStatus, setDraftStatus] = useState("");
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const savingDraftRef = useRef(false);

  // State for clinical decisions (hoisted & preserved across all sub-views)
  const [subjective, setSubjective] = useState(initialDraft.subjective);
  const [objective, setObjective] = useState(initialDraft.objective);
  const [coding, setCoding] = useState(initialDraft.coding);
  const [diagnosis, setDiagnosis] = useState(initialDraft.diagnosis);
  const [advice, setAdvice] = useState(initialDraft.advice);
  const [followUp, setFollowUp] = useState(initialDraft.followUp);
  const [document, setDocument] = useState(initialDraft.document);
  const [prescriptionOption, setPrescriptionOption] =
    useState<PrescriptionOption>(initialDraft.prescriptionOption);
  const profile = usePractitionerProfile({ enabled: !isResultSubmitted });
  const permittedDocument = canEditResult && !profile.isError &&
    context?.consultationId === routeConsultationId
    ? permittedClinicalDocument(profile.data, owner, context?.practitionerId)
    : undefined;
  const scope: DocumentScope | undefined = context && permittedDocument &&
    prescriptionOption === permittedDocument ? {
      consultationId: context.consultationId, practitionerId: context.practitionerId,
      patientId: context.patientId, kind: permittedDocument,
    } : undefined;
  const documentQuery = useQuery({
    queryKey: ["session-document", owner, scope],
    queryFn: ({ signal }) => scope ? findDocument(scope, signal) : Promise.resolve(null),
    enabled: Boolean(scope), retry: false, refetchOnMount: "always",
  });
  const savedDocument = documentQuery.data;
  const documentReady = prescriptionOption === "none" || Boolean(scope &&
    documentQuery.isSuccess && savedDocument &&
    usableDocument(scope.kind, savedDocument));
  const [carePlanTasks, setCarePlanTasks] = useState<CarePlanTask[]>(
    initialDraft.carePlanTasks,
  );
  const [carePlanValidUntil, setCarePlanValidUntil] = useState(
    initialDraft.carePlanValidUntil,
  );
  const [pendingClinicalDecision, setPendingClinicalDecision] = useState(
    initialDraft.pendingClinicalDecision,
  );
  const [pendingCarePlan, setPendingCarePlan] = useState(
    initialDraft.pendingCarePlan,
  );

  // Hydrate draft from device storage if user has not started editing yet
  useEffect(() => {
    if (isResultSubmitted) {
      setDraftLoaded(true);
      setDraftReadFailed(false);
      return;
    }
    if (!canEditResult || !draftKey || draftLoaded) return;
    let active = true;
    void loadPersistedDiagnosisDraft(draftKey).then((persisted) => {
      if (!active) return;
      if (persisted && !userEditedRef.current) {
        userEditedRef.current = true;
        setSubjective(persisted.subjective);
        setObjective(persisted.objective);
        setCoding(persisted.coding);
        setDiagnosis(persisted.diagnosis);
        setAdvice(persisted.advice);
        setFollowUp(persisted.followUp);
        setDocument(persisted.document);
        setPrescriptionOption(persisted.prescriptionOption);
        setCarePlanTasks(persisted.carePlanTasks);
        setCarePlanValidUntil(persisted.carePlanValidUntil);
        setPendingClinicalDecision(persisted.pendingClinicalDecision);
        setPendingCarePlan(persisted.pendingCarePlan);
        if (!routeView) {
          if (persisted.pendingClinicalDecision) setActiveView("clinical-decision");
          else if (persisted.pendingCarePlan) setActiveView("care-plan");
        }
      }
      setDraftLoaded(true);
    }).catch(() => {
      if (active) setDraftReadFailed(true);
    });
    return () => {
      active = false;
    };
  }, [canEditResult, draftKey, draftLoaded, isResultSubmitted, readAttempt]);

  return {
    routeConsultationId,
    router,
    activeView,
    setActiveView,
    consultation,
    context,
    updateSoap,
    soapMutation,
    finalizeNoteMutation,
    createDiagnosisMutation,
    finishMutation,
    submitResultMutation,
    carePlanMutation,
    notesQuery,
    diagnosisQuery,
    carePlanQuery,
    savedStepsRef,
    patientId,
    alertQuery,
    sessionAlerts,
    alertsReady,
    setServerRequiresReason,
    reasonRequired,
    serverIcdCodes,
    activePatient,
    isResultSubmitted, canEditResult,
    draftKey,
    userEditedRef,
    draftLoaded, draftReadFailed, retryDraftRead,
    submittingResultRef,
    isSubmittingResult,
    setIsSubmittingResult,
    draftStatus,
    setDraftStatus,
    isSavingDraft,
    setIsSavingDraft,
    savingDraftRef,
    subjective,
    setSubjective,
    objective,
    setObjective,
    diagnosis,
    setDiagnosis, coding, setCoding,
    advice,
    setAdvice,
    followUp,
    setFollowUp,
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
    setCarePlanTasks,
    carePlanValidUntil,
    setCarePlanValidUntil,
    pendingClinicalDecision,
    setPendingClinicalDecision,
    pendingCarePlan,
    setPendingCarePlan,
  };
}
