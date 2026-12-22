import { allocatedSession, hasEndedAllocation, isClosedTicket, ticketStatus } from "@/utils/matching-allocation";
import { useIsFocused } from "@react-navigation/native";
import { actionErrorMessage } from "@/utils/action-error-message";
import React from "react";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useToast, Toast, ToastTitle, ToastDescription } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import {
  useWaitingRoomStatus,
  useWarRoomRealtimeSync,
  useMatchingRequest,
  usePatientConsultations,
  usePractitioner,
  useStartDiditVerification,
} from "@/hooks/useApiQueries";
import { launchDiditVerification } from "@/services/didit-kyc";
import { matchingService } from "@/api";
import { ApiError } from "@/api/client";
import { haptics } from "@/utils/haptics";
import { safeNavigateBack } from "@/utils/navigation";

export function useWaitingTicket() {
  const router = useRouter();
  const params = useLocalSearchParams<{ triageId?: string }>();
  const toast = useToast();
  const focused = useIsFocused();
  const waitingRoom = useWaitingRoomStatus({ enabled: focused, watchingTicket: true });
  useWarRoomRealtimeSync({ enabled: focused });
  const pending = React.useRef<AbortController | null>(null);
  const [checking, setChecking] = React.useState(false);

  const startKycMutation = useStartDiditVerification();
  const [isKycLaunching, setIsKycLaunching] = React.useState(false);
  const [isCancelling, setIsCancelling] = React.useState(false);

  const is403Forbidden =
    waitingRoom.error instanceof ApiError &&
    waitingRoom.error.statusCode === 403;
  const emptyRoom = waitingRoom.isSuccess && waitingRoom.data === null;

  const cancelTicket = async (ticketId: string) => {
    const cancelled = await matchingService.cancelMatchingRequest(ticketId);
    if (cancelled.id !== ticketId || ticketStatus(cancelled.status) !== "CANCELLED") {
      throw new Error("Pembatalan belum terkonfirmasi.");
    }
  };

  const handleCancelMatching = async () => {
    if (!focused || pending.current || isCancelling) return;
    if (!ticketMatches || !room?.matchingRequestId) {
      safeNavigateBack(router, ROUTES.PATIENT.DASHBOARD);
      return;
    }
    const request = new AbortController();
    pending.current = request;
    setIsCancelling(true);
    haptics.medium();
    try {
      await cancelTicket(room.matchingRequestId);
      if (request.signal.aborted) return;
      haptics.success();
      safeNavigateBack(router, ROUTES.PATIENT.DASHBOARD);
    } catch (err: unknown) {
      if (request.signal.aborted) return;
      haptics.error();
      toast.show({
        placement: "top",
        render: ({ id }) => (
          <Toast nativeID={id} action="error">
            <ToastTitle>Gagal Membatalkan Pencarian</ToastTitle>
            <ToastDescription>
              {actionErrorMessage(err, "Terjadi kendala saat membatalkan antrean.")}
            </ToastDescription>
          </Toast>
        ),
      });
    } finally {
      if (pending.current === request) {
        pending.current = null;
        setIsCancelling(false);
      }
    }
  };

  const handleLaunchDidit = async () => {
    haptics.selection();
    setIsKycLaunching(true);
    try {
      const session = await startKycMutation.mutateAsync();
      await launchDiditVerification(session, {
        onApproved: () => {
          haptics.success();
          waitingRoom.refetch();
          toast.show({
            placement: "top",
            render: ({ id }) => (
              <Toast nativeID={id} action="success">
                <ToastTitle>Verifikasi Berhasil</ToastTitle>
                <ToastDescription>
                  Identitas Anda telah terverifikasi. Menghubungkan ulang ke antrean pencarian praktisi...
                </ToastDescription>
              </Toast>
            ),
          });
        },
        onCompleted: () => {
          waitingRoom.refetch();
        },
        onError: (err) => {
          haptics.error();
          toast.show({
            placement: "top",
            render: ({ id }) => (
              <Toast nativeID={id} action="error">
                <ToastTitle>Kendala Verifikasi</ToastTitle>
                <ToastDescription>{actionErrorMessage(err, "Verifikasi identitas belum bisa dimulai. Silakan coba lagi.")}</ToastDescription>
              </Toast>
            ),
          });
        },
      });
    } catch (err: unknown) {
      haptics.error();
      const msg =
        actionErrorMessage(err, "Gagal memulai sesi verifikasi identitas.");
      toast.show({
        placement: "top",
        render: ({ id }) => (
          <Toast nativeID={id} action="error">
            <ToastTitle>Gagal Memulai</ToastTitle>
            <ToastDescription>{msg}</ToastDescription>
          </Toast>
        ),
      });
    } finally {
      setIsKycLaunching(false);
    }
  };



  const room = waitingRoom.data;
  const normalizedStatus = room?.status?.trim().toUpperCase();
  const patientConsultations = usePatientConsultations({ enabled: focused });
  React.useEffect(() => () => {
    pending.current?.abort();
    pending.current = null;
  }, [focused, room?.matchingRequestId, params.triageId]);
  React.useEffect(() => {
    if (!pending.current) { setChecking(false); setIsCancelling(false); }
  }, [focused, room?.matchingRequestId, params.triageId]);

  const matchingDetail = useMatchingRequest(room?.matchingRequestId);
  const ticketMatches = Boolean(room?.matchingRequestId &&
    matchingDetail.data?.id === room.matchingRequestId &&
    (!params.triageId || params.triageId === matchingDetail.data.triageId));
  const findAllocatedConsultation = React.useCallback(
    (sessions: typeof patientConsultations.data) =>
      allocatedSession(sessions, room?.matchingRequestId, matchingDetail.data),
    [room?.matchingRequestId, matchingDetail.data],
  );
  const existingWaitingConsultation = findAllocatedConsultation(patientConsultations.data);
  React.useEffect(() => {
    if (focused && room?.matchingRequestId && normalizedStatus &&
        ticketStatus(matchingDetail.data?.status) !== normalizedStatus && matchingDetail.data) {
      void matchingDetail.refetch();
    }
  }, [focused, room?.matchingRequestId, normalizedStatus, matchingDetail.data?.status, matchingDetail.refetch]);

  React.useEffect(() => {
    if (focused && room?.matchingRequestId && ["CLAIMED", "AUTO_ALLOCATED", "MATCHED", "ALLOCATED"].includes(normalizedStatus ?? "")) {
      void patientConsultations.refetch();
      void matchingDetail.refetch();
    }
  }, [focused, room?.matchingRequestId, normalizedStatus, patientConsultations.refetch, matchingDetail.refetch]);

  const isMatched = ticketMatches && (
    normalizedStatus === "MATCHED" ||
    normalizedStatus === "AUTO_ALLOCATED" ||
    normalizedStatus === "CLAIMED" ||
    normalizedStatus === "ALLOCATED" ||
    Boolean(room?.assignedDoctor?.id) ||
    Boolean(existingWaitingConsultation));

  const resolvedPractitionerId = !ticketMatches ? undefined :
    room?.assignedDoctor?.id ||
    matchingDetail.data?.assignedPractitionerId ||
    matchingDetail.data?.practitionerId ||
    existingWaitingConsultation?.practitionerId ||
    undefined;

  const allocatedPractitioner = usePractitioner(resolvedPractitionerId);

  const closed = isClosedTicket(normalizedStatus) || isClosedTicket(matchingDetail.data?.status) ||
    hasEndedAllocation(patientConsultations.data, room?.matchingRequestId, matchingDetail.data);

  const handleRestartTriage = async () => {
    if (!focused || pending.current || isCancelling) return;
    const request = new AbortController();
    pending.current = request;
    setIsCancelling(true);
    haptics.medium();
    try {
      if (room?.matchingRequestId && !ticketMatches) throw new Error("Ticket changed");
      const ticket = matchingDetail.data;
      const ticketId = room?.matchingRequestId || ticket?.id;
      if (!ticketId && waitingRoom.isError) {
        throw waitingRoom.error;
      }
      if (ticketId && !closed) {
        await cancelTicket(ticketId);
      }
      if (request.signal.aborted) return;
      router.replace({
        pathname: ROUTES.PATIENT.TRIAGE,
        params: { mode: "triage" },
      } as never);
    } catch {
      if (request.signal.aborted) return;
      haptics.error();
      toast.show({
        placement: "top",
        render: ({ id }) => (
          <Toast nativeID={id} action="error">
            <ToastTitle>Antrean belum dibatalkan</ToastTitle>
            <ToastDescription>Silakan coba lagi sebelum memulai triase baru.</ToastDescription>
          </Toast>
        ),
      });
    } finally {
      if (pending.current === request) {
        pending.current = null;
        setIsCancelling(false);
      }
    }
  };

  const resolvedDoctorName =
    room?.assignedDoctor?.name ||
    allocatedPractitioner.data?.fullName ||
    existingWaitingConsultation?.practitionerName;
  const resolvedDoctorTitle =
    room?.assignedDoctor?.title ||
    allocatedPractitioner.data?.specialization ||
    allocatedPractitioner.data?.title ||
    existingWaitingConsultation?.practitionerSpecialization;
  const resolvedDoctorRating =
    typeof room?.assignedDoctor?.rating === "number" && room.assignedDoctor.rating > 0
      ? room.assignedDoctor.rating
        : undefined;
  const resolvedSessionDuration =
    existingWaitingConsultation?.durationMinutes;

  const canRequestConsultation = Boolean(
    focused && !closed && !checking && !isCancelling &&
    ticketMatches &&
    !waitingRoom.isError && !matchingDetail.isError &&
      isMatched &&
      room?.matchingRequestId &&
      (resolvedPractitionerId || existingWaitingConsultation?.id),
  );

  return {
    router,
    params,
    toast,
    waitingRoom,
    pending,
    checking,
    setChecking,
    isKycLaunching,
    isCancelling,
    is403Forbidden,
    emptyRoom,
    handleCancelMatching,
    handleLaunchDidit,
    room,
    patientConsultations,
    matchingDetail,
    ticketMatches,
    existingWaitingConsultation,
    isMatched,
    resolvedPractitionerId,
    allocatedPractitioner,
    closed,
    handleRestartTriage,
    resolvedDoctorName,
    resolvedDoctorTitle,
    resolvedDoctorRating,
    resolvedSessionDuration,
    canRequestConsultation,
  };
}
