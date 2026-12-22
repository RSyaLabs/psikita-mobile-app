import { deliveryLabel, messageRole } from "../chatMessages";
import { useIsFocused } from "@react-navigation/native";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/hooks/useQueryKeys";
import type { ConsultationResponseDto } from "@/types/api";
import { actionErrorMessage } from "@/utils/action-error-message";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Alert, BackHandler } from "react-native";
import { ChatMessageItem } from "@/components/patient/chat";
import { ROUTES } from "@/constants/routes";
import {
  useActiveConsultation,
  useAnswerConsultationAssessment,
  useConsultationAssessments,
  useConsultationLifecycle,
  usePsychometricForm,
  useRoomMessages,
  useRoomRealtimeSync,
  useSendRoomMessage,
  usePractitioner,
} from "@/hooks/useApiQueries";
import { haptics, formatMessageTime } from "@/utils";
import {
  exitToSafePatientRoute,
  useOptionalNavigationRoutes,
} from "@/utils/navigation";

export function usePatientChat() {
  const router = useRouter();
  const {
    consultationId: routeConsultationId,
  } = useLocalSearchParams<{
    consultationId?: string;
  }>();

  const consultationId = Array.isArray(routeConsultationId)
    ? routeConsultationId[0]
    : routeConsultationId;

  const consultation = useActiveConsultation(consultationId);
  const navigationRoutes = useOptionalNavigationRoutes();
  const context = consultation.context;
  const focused = useIsFocused();
  const join = useConsultationLifecycle(
    context?.consultationId,
    context?.status,
    focused && Boolean(context?.consultationId),
  );
  const messagesQuery = useRoomMessages(
    !focused || join.pending ? undefined : context?.roomId,
    context?.status,
  );
  useRoomRealtimeSync(
    !focused || join.pending ? undefined : context?.roomId,
    context?.status,
  );
  const sendMessageMutation = useSendRoomMessage();
  const assessmentsQuery = useConsultationAssessments(context?.consultationId, {
    enabled: focused && Boolean(context?.consultationId),
    live: focused && context?.status === "ACTIVE",
  });
  const pendingAssessment = assessmentsQuery.data?.find(
    (a) => a.consultationId === consultationId && a.status === "ASSIGNED",
  );
  const assessmentFormQuery = usePsychometricForm(
    pendingAssessment?.typeCode, pendingAssessment?.typeVersion,
  );
  const answerAssessmentMutation = useAnswerConsultationAssessment();

  const [showLeaveDialog, setShowLeaveDialog] = useState(false);

  // In-session sub-screens state
  const [isAssessmentOpen, setIsAssessmentOpen] = useState(false);
  useEffect(() => {
    setIsAssessmentOpen(false);
  }, [consultationId, pendingAssessment?.id]);
  const isAssessmentCompleted = !pendingAssessment &&
    assessmentsQuery.data?.[0]?.status === "COMPLETED";
  const questions = assessmentFormQuery.data?.questions;
  const formReady = Boolean(questions?.length && questions.every(q =>
    q.id && q.questionText.trim() && q.options.length && q.options.every(o => o.label.trim() && Number.isFinite(o.value)),
  ));
  const [isOvertimeOpen, setIsOvertimeOpen] = useState(false);

  const scrollViewRef = useRef<any>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const queryClient = useQueryClient();
  const terminalStatus = context?.status === "FINISHED" || context?.status === "CANCELLED"
    ? context.status
    : consultation.data?.status === "FINISHED" || consultation.data?.status === "CANCELLED"
      ? consultation.data.status
      : undefined;
  const isConsultationFinished = Boolean(terminalStatus);
  const sessionId = consultation.data?.id;
  useEffect(() => {
    if (!terminalStatus || !sessionId || sessionId !== consultationId) return;
    const queryKey = [...queryKeys.consultations.all, "patient", "all"] as const;
    // Keep the dashboard and history consistent even if the next list request fails.
    void queryClient.cancelQueries({ queryKey, exact: true });
    queryClient.setQueryData<ConsultationResponseDto[]>(queryKey, rows =>
      rows?.map(row => row.id === sessionId
        ? { ...row, status: terminalStatus, activeConsultation: undefined }
        : row),
    );
    void queryClient.invalidateQueries({ queryKey: [...queryKeys.consultations.all, "patient"] });
  }, [consultationId, queryClient, sessionId, terminalStatus]);
  const isWaitingForPractitioner =
    !isConsultationFinished &&
    (consultation.data?.status === "WAITING" ||
      (!consultation.data?.status && context?.status === "WAITING"));

  useEffect(() => {
    if (!focused || isConsultationFinished) return;
    if (consultation.data?.status !== "ACTIVE" && context?.status !== "ACTIVE") {
      return;
    }
    setNowMs(Date.now());
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [focused, consultation.data?.status, context?.status, isConsultationFinished]);

  const exitToSafeRoute = useCallback(
    (fallbackRoute: string) => {
      exitToSafePatientRoute(router, navigationRoutes, fallbackRoute, {
        clearPaymentStack: true,
        rootAnchor: ROUTES.PATIENT.DASHBOARD,
      });
    },
    [navigationRoutes, router],
  );

  const practitioner = usePractitioner(context?.practitionerId);
  const practitionerName = (practitioner.data?.id === context?.practitionerId
    ? practitioner.data?.fullName : undefined) || "Praktisi";
  const handleBack = useCallback(() => {
    exitToSafeRoute(ROUTES.PATIENT.DASHBOARD);
  }, [exitToSafeRoute]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (isAssessmentOpen) {
          setIsAssessmentOpen(false);
          return true;
        }
        if (isOvertimeOpen) {
          setIsOvertimeOpen(false);
          return true;
        }
        if (showLeaveDialog) {
          setShowLeaveDialog(false);
          return true;
        }
        handleBack();
        return true;
      });
      return () => sub.remove();
    }, [handleBack, isAssessmentOpen, isOvertimeOpen, showLeaveDialog]),
  );

  const canInteract = focused && !join.pending && !isConsultationFinished && context?.status === "ACTIVE" &&
    consultation.data?.status === "ACTIVE" && context.consultationId === consultationId &&
    Boolean(context.roomId);

  const handleSendMessage = async (text: string): Promise<boolean> => {
    const trimmed = text.trim();
    if (!trimmed) return false;
    if (!canInteract || sendMessageMutation.isPending) return false;

    if (!context?.roomId) {
      haptics.error();
      Alert.alert(
        "Ruang Konsultasi Belum Aktif",
        "Masuk melalui jadwal atau sesi konsultasi yang sedang aktif untuk mengirim pesan.",
      );
      return false;
    }

    try {
      await sendMessageMutation.mutateAsync({
        roomId: context.roomId,
        dto: {
          content: trimmed,
          senderRole: "PATIENT",
        },
      });
      haptics.light();
      return true;
    } catch (err: unknown) {
      haptics.error();
      Alert.alert(
        "Gagal Mengirim Pesan",
        isWaitingForPractitioner
          ? "Tunggu hingga praktisi bergabung sebelum mengirim pesan."
          : actionErrorMessage(err, "Pesan belum terkirim. Silakan coba lagi."),
      );
      return false;
    }
  };

  const handleLeaveRoom = () => {
    setShowLeaveDialog(false);
    exitToSafeRoute(ROUTES.PATIENT.HISTORY);
  };

  const serverMessages: ChatMessageItem[] =
    messagesQuery.data?.map((m) => {
      const resolvedRole = messageRole(m, consultation.data);
      return {
        id: m.id,
        senderRole: resolvedRole,
        content: m.content,
        timestamp: formatMessageTime(m.createdAt),
        statusLabel: resolvedRole === "PATIENT" ? deliveryLabel(m) : undefined,
      };
    }) || [];

  const remainingLabel = React.useMemo(() => {
    const c = consultation.data;
    if (!c) return "--:--";
    if (c.status === "FINISHED" || c.status === "CANCELLED") return "00:00";
    const dur = c.durationMinutes;
    if (!dur || dur <= 0 || c.status !== "ACTIVE") return "--:--";
    if (c.startedAt) {
      const startMs = new Date(c.startedAt).getTime();
      if (!Number.isNaN(startMs)) {
        const remSec = Math.max(0, dur * 60 - Math.max(0, Math.floor((nowMs - startMs) / 1000)));
        return `${String(Math.floor(remSec / 60)).padStart(2, "0")}:${String(remSec % 60).padStart(2, "0")}`;
      }
    }
    return "--:--";
  }, [consultation.data, nowMs]);

  return {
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
  };
}
