import { useIsFocused } from "@react-navigation/native";
import { formatPatientBio } from "./patientBio";
import { actionErrorMessage } from "@/utils/action-error-message";
import React, { useState, useEffect, useCallback, useRef } from "react";
import { Alert, BackHandler } from "react-native";
import { secureStorage } from "@/utils/storage";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { type LobbySessionItem } from "@/components/practitioner/session";
import {
  useFinishConsultation,
  useConsultations,
  useActiveConsultation,
  useAssignConsultationAssessment,
  useConsultationAssessments,
  useConsultationLifecycle,
  useConsultationNotes,
  useConsultationTriageHistory,
  useCreateTextNote,
  useRoomMessages,
  useRoomRealtimeSync,
  useSendRoomMessage,
  usePatient,
  usePatientsMap,
  useSessionInstruments,
} from "@/hooks/useApiQueries";
import { ROUTES } from "@/constants/routes";
import { haptics, safeNavigateBack } from "@/utils";
import {
  buildPractitionerLobbySessions,
  computePractitionerSessionTiming,
  isConsultationPendingResult,
  isConsultationResultSubmitted,
  type LobbySessionFilter,
} from "@/utils/practitioner-session";
type SessionView =
  | "lobby"
  | "room"
  | "context"
  | "request-assessment"
  | "assessment-answers"
  | "notes"
  | "disconnected"
  | "end-session";

export function usePractitionerChat() {
  const router = useRouter();
  const finish = useFinishConsultation();
  const ending = React.useRef(false);
  const params = useLocalSearchParams<{
    filter?: LobbySessionFilter;
    view?: SessionView;
    consultationId?: string;
    id?: string;
    returnTo?: string;
  }>();

  const isReturningToDiagnosis = params.returnTo === "diagnosis";
  const paramId = params.consultationId || params.id;
  const initialView: SessionView =
    paramId ? params.view || "room" : "lobby";
  const [activeView, setActiveView] = useState<SessionView>(initialView);
  const [lobbyFilter, setLobbyFilter] = useState<LobbySessionFilter>(params.filter ?? "today");
  const [consultationId, setConsultationId] = useState<string>(
    paramId || "",
  );

  useEffect(() => {
    if (params.view && (paramId || params.view === "lobby")) {
      setActiveView(params.view);
    } else if (paramId) {
      setActiveView("room");
    } else {
      setActiveView("lobby");
        setConsultationId("");
    }
  }, [params.view, paramId]);

  useEffect(() => {
    if (paramId) {
      setConsultationId(paramId);
    }
  }, [paramId]);

  const consultationsQuery = useConsultations({ enabled: true });
  const { getPatientName } = usePatientsMap(
    (consultationsQuery.data ?? []).map((c) => c.patientId),
  );
  const activeConsultationId = consultationId;
  const activeConsultation = useActiveConsultation(activeConsultationId || undefined);
  const activeContext = activeConsultation.context;
  const isInSessionScreen =
    activeView !== "lobby" &&
    activeView !== "disconnected" &&
    Boolean(activeContext?.consultationId);
  const focused = useIsFocused();
  const join = useConsultationLifecycle(
    activeContext?.consultationId,
    activeContext?.status,
    focused && isInSessionScreen,
    true,
  );
  const activePatientId = activeConsultation.data?.patientId ?? activeContext?.patientId;
  const { data: currentPatient } = usePatient(activePatientId);
  const isRoomActive = focused && isInSessionScreen && !join.pending;
  const canInteract = isRoomActive && activeContext?.status === "ACTIVE" &&
    activeConsultation.data?.status === "ACTIVE" && activeContext.consultationId === activeConsultationId &&
    Boolean(activeContext.roomId);
  const messagesQuery = useRoomMessages(
    isRoomActive ? activeContext?.roomId : undefined,
    activeContext?.status,
  );
  useRoomRealtimeSync(
    isRoomActive ? activeContext?.roomId : undefined,
    activeContext?.status,
  );
  const sendMessageMutation = useSendRoomMessage();
  const notesQuery = useConsultationNotes(activeConsultationId);
  const psychometricInstruments = useSessionInstruments(activeConsultationId,
    focused && canInteract && activeView === "request-assessment");
  const assessmentsQuery = useConsultationAssessments(activeConsultationId, {
    enabled: focused && Boolean(activeConsultationId),
    live: focused && canInteract,
  });
  const triageHistoryQuery = useConsultationTriageHistory(activeConsultationId, {
    enabled: Boolean(activeConsultationId),
  });
  const latestTriage = triageHistoryQuery.data?.[0];
  const textNoteMutation = useCreateTextNote();
  const assignAssessmentMutation = useAssignConsultationAssessment();
  const [assessmentSent, setAssessmentSent] = useState(false);
  const [notesDraft, setNotesDraft] = useState<string>("");
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const savingNotesRef = useRef(false);
  const [loadedDraftKey, setLoadedDraftKey] = useState("");
  const userEditedNotesRef = useRef(false);
  const [roomDraftByConsultation, setRoomDraftByConsultation] = useState<
    Record<string, string>
  >({});
  const [nowMs, setNowMs] = useState(() => Date.now());

  const activeListItem = consultationsQuery.data?.find(
    (c) => c.id === activeConsultationId,
  );
  const effectiveStatus = activeContext?.status || activeConsultation.data?.status || activeListItem?.status;
  const isRoomReadOnly =
    (effectiveStatus === "FINISHED" || effectiveStatus === "CANCELLED");
  const isResultSubmitted =
    isConsultationResultSubmitted(activeConsultation.data ?? activeListItem);
  const currentRoomDraftKey = activeConsultationId || "default";
  const currentRoomInputText = roomDraftByConsultation[currentRoomDraftKey] ?? "";
  const latestAssessment = assessmentsQuery.data?.[0];
  const latestNote = notesQuery.data?.[notesQuery.data.length - 1];

  useEffect(() => {
    setAssessmentSent(false);
    userEditedNotesRef.current = false;
  }, [activeConsultationId]);

  const noteDraftStorageKey = activeConsultationId
    ? `seraphany.session_note_draft.${activeConsultationId.replace(/[^A-Za-z0-9._-]/g, "_")}`
    : "";

  useEffect(() => {
    setLoadedDraftKey("");
    if (!noteDraftStorageKey || isRoomReadOnly) {
      setNotesDraft("");
      return;
    }
    let active = true;
    void secureStorage.getItem(noteDraftStorageKey).then((saved) => {
      if (!active || userEditedNotesRef.current) return;
      if (typeof saved === "string" && saved.trim()) {
        userEditedNotesRef.current = true;
        setNotesDraft(saved);
      }
    }).catch(() => {}).finally(() => { if (active) setLoadedDraftKey(noteDraftStorageKey); });
    return () => { active = false; };
  }, [noteDraftStorageKey, isRoomReadOnly]);

  useEffect(() => {
    if (isRoomReadOnly) userEditedNotesRef.current = false;
    if (userEditedNotesRef.current) return;
    setNotesDraft(latestNote?.text || latestNote?.soap?.subjective || "");
  }, [activeConsultationId, isRoomReadOnly, latestNote?.id, latestNote?.text, latestNote?.soap?.subjective]);

  const handleNotesDraftChange = useCallback((nextText: string) => {
    userEditedNotesRef.current = true;
    setNotesDraft(nextText);
    if (noteDraftStorageKey) {
      void secureStorage.setItem(noteDraftStorageKey, nextText).catch(() => {});
    }
  }, [noteDraftStorageKey, isRoomReadOnly]);

  useEffect(() => {
    if (
      !focused || effectiveStatus !== "ACTIVE" ||
      (activeView !== "room" && activeView !== "end-session")
    ) {
      return;
    }
    setNowMs(Date.now());
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [focused, activeView, effectiveStatus]);

  const currentPatientName =
    currentPatient?.fullName ||
    getPatientName(activePatientId, activeListItem?.patientName) ||
    "Pasien Sesi";

  const patientBioText = React.useMemo(() => formatPatientBio(currentPatient), [currentPatient]);
  const sessionTiming = React.useMemo(
    () => computePractitionerSessionTiming(activeConsultation.data ?? activeListItem, nowMs),
    [activeConsultation.data, activeListItem, nowMs],
  );

  const pendingResultSummary = React.useMemo(() => {
    const item = (consultationsQuery.data ?? []).find(isConsultationPendingResult);
    if (!item) return null;
    const rawTime = item.finishedAt || item.updatedAt || item.createdAt;
    const d = rawTime ? new Date(rawTime) : null;
    return {
      id: item.id,
      patientName: getPatientName(item.patientId, item.patientName),
      finishedTime:
        d && !Number.isNaN(d.getTime())
          ? d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
          : "Waktu belum tersedia",
    };
  }, [consultationsQuery.data, getPatientName]);

  const lobbySessions: LobbySessionItem[] = React.useMemo(
    () =>
      buildPractitionerLobbySessions(
        consultationsQuery.data ?? [],
        getPatientName,
      ),
    [consultationsQuery.data, getPatientName],
  );

  const exitNotesView = useCallback(() => {
    if (isReturningToDiagnosis || params.view === "notes") {
      safeNavigateBack(
        router,
        activeConsultationId
          ? ({ pathname: ROUTES.PRACTITIONER.DIAGNOSIS, params: { consultationId: activeConsultationId } } as any)
          : ROUTES.PRACTITIONER.DIAGNOSIS,
      );
      return;
    }
    setActiveView("room");
  }, [activeConsultationId, isReturningToDiagnosis, params.view, router]);

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        if (activeView === "notes") {
          exitNotesView();
          return true;
        }
        if (activeView === "context" && params.view === "context") {
          safeNavigateBack(router, ROUTES.PRACTITIONER.WAR_ROOM);
          return true;
        }
        if (
          activeView === "context" ||
          activeView === "request-assessment" ||
          activeView === "assessment-answers" ||
          activeView === "end-session"
        ) {
          setActiveView("room");
          return true;
        }
        if (activeView === "room" && !paramId) {
          setActiveView("lobby");
          setConsultationId("");
          return true;
        }
        return false;
      });
      return () => subscription.remove();
    }, [activeView, exitNotesView, paramId, params.view, router]),
  );

  const handleEnterSession = (id: string) => {
    haptics.light();
    setConsultationId(id);
    setActiveView("room");
  };

  const handleCompleteResult = (id: string) => {
    haptics.light();
    router.push({
      pathname: ROUTES.PRACTITIONER.DIAGNOSIS,
      params: { consultationId: id || activeConsultationId },
    } as never);
  };

  const handleSaveNotes = async (notesText: string) => {
    if (savingNotesRef.current) return;
    if (isRoomReadOnly) {
      haptics.light();
      exitNotesView();
      return;
    }

    handleNotesDraftChange(notesText);
    const trimmed = notesText.trim();
    if (!trimmed) {
      exitNotesView();
      return;
    }

    const context = activeConsultation.context;
    if (!context) {
      haptics.error();
      Alert.alert("Sesi Belum Aktif", "Pilih sesi aktif sebelum menyimpan catatan klinis.");
      return;
    }

    savingNotesRef.current = true;
    setIsSavingNotes(true);
    try {
      await textNoteMutation.mutateAsync({
        context,
        text: trimmed,
      });
      if (noteDraftStorageKey) {
        void secureStorage.removeItem(noteDraftStorageKey).catch(() => {});
      }
      userEditedNotesRef.current = false;
      haptics.success();
      exitNotesView();
    } catch (err: unknown) {
      haptics.error();
      Alert.alert(
        "Gagal Menyimpan Catatan",
        actionErrorMessage(err, "Catatan klinis gagal disimpan. Silakan coba lagi."),
      );
    } finally {
      savingNotesRef.current = false;
      setIsSavingNotes(false);
    }
  };

  return {
    router, paramId, finish, ending, activeView, routeView: params.view, setActiveView, lobbyFilter, setLobbyFilter,
    setConsultationId, consultationsQuery, activeConsultationId, activeConsultation,
    activeContext, join, activePatientId, psychometricInstruments, canInteract,
    messagesQuery, sendMessageMutation, assessmentsQuery, latestTriage, triageHistoryQuery,
    assignAssessmentMutation, assessmentSent, setAssessmentSent, notesDraft,
    canTransferScore: !isRoomReadOnly && canInteract && notesQuery.isSuccess &&
      !!noteDraftStorageKey && loadedDraftKey === noteDraftStorageKey,
    notesDirty: userEditedNotesRef.current,
    handleNotesDraftChange, isSavingNotes,
    setRoomDraftByConsultation, activeListItem, effectiveStatus, isRoomReadOnly,
    isResultSubmitted, currentRoomDraftKey, currentRoomInputText, latestAssessment,
    latestNote, currentPatientName, patientBioText, sessionTiming, pendingResultSummary,
    lobbySessions, exitNotesView, handleEnterSession, handleCompleteResult, handleSaveNotes,
  };
}
