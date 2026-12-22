import { useLayoutEffect, useRef } from "react";
import { resolvePatientAllocation } from "./resolvePatientAllocation";
import { isClosedTicket } from "@/utils/matching-allocation";
import { Toast, ToastTitle, ToastDescription } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { consultationService, paymentService } from "@/api";
import { ApiError } from "@/api/client";
import { haptics } from "@/utils/haptics";
import { useWaitingTicket } from "./useWaitingTicket";

export function useMatching() {
  const {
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
  } = useWaitingTicket();
  const billingSession = useRef<string | undefined>(undefined);
  const patientId = matchingDetail.data?.patientId;
  const triageId = matchingDetail.data?.triageId;
  useLayoutEffect(() => {
    if (!checking) return;
    const request = pending.current;
    if (closed || !isMatched || !ticketMatches ||
        (billingSession.current && existingWaitingConsultation?.id !== billingSession.current)) {
      request?.abort();
    }
  }, [checking, closed, isMatched, ticketMatches, existingWaitingConsultation?.id, pending]);

  useLayoutEffect(() => {
    if (!checking) return;
    const request = pending.current;
    return () => request?.abort();
  }, [checking, patientId, triageId, resolvedPractitionerId, pending]);

  const handleContinue = async () => {
    if (pending.current) return;
    if (!canRequestConsultation) {
      haptics.error();
      toast.show({
        placement: "top",
        render: ({ id }) => (
          <Toast nativeID={id} action="error">
            <ToastTitle>Data Praktisi Belum Siap</ToastTitle>
            <ToastDescription>
              Periksa kembali status sesi setelah profil praktisi dimuat.
            </ToastDescription>
          </Toast>
        ),
      });
      return;
    }

    const request = new AbortController();
    pending.current = request;
    billingSession.current = undefined;
    setChecking(true);
    try {
      await openAllocatedSession(request.signal);
    } catch {
      if (!request.signal.aborted) {
        toast.show({
          placement: "top",
          render: ({ id }) => (
            <Toast nativeID={id} action="error">
              <ToastTitle>Antrean belum bisa diperiksa. Coba lagi.</ToastTitle>
            </Toast>
          ),
        });
      }
    } finally {
      if (pending.current === request) {
        pending.current = null;
        setChecking(false);
      }
    }
  };

  const openAllocatedSession = async (signal: AbortSignal) => {
    const [current, detail, sessions] = await Promise.all([
      waitingRoom.refetch(), matchingDetail.refetch(), patientConsultations.refetch(),
    ]);
    if (signal.aborted) return;
    const ticketId = current.data?.matchingRequestId;
    const allocated = current.isSuccess && detail.isSuccess && sessions.isSuccess &&
      !isClosedTicket(current.data?.status) &&
      detail.data?.triageId === matchingDetail.data?.triageId &&
      detail.data?.patientId === matchingDetail.data?.patientId &&
      ticketId === room?.matchingRequestId && detail.data?.id === ticketId &&
      (!params.triageId || detail.data?.triageId === params.triageId)
      ? await resolvePatientAllocation(sessions.data, ticketId, detail.data, signal, consultationService.getById)
      : undefined;

    if (signal.aborted) return;
    if (allocated?.id && allocated.practitionerId === resolvedPractitionerId &&
        (!existingWaitingConsultation || allocated.id === existingWaitingConsultation.id) &&
        (!current.data?.assignedDoctor?.id || current.data.assignedDoctor.id === allocated.practitionerId)) {
      let bpjs = false;
      let canEnter = allocated.status === "ACTIVE";
      if (!canEnter) {
        try {
          billingSession.current = allocated.id;
          const order = await paymentService.getCurrentBillingOrder(allocated.id, { forceRefresh: true, signal });
          if (order && (order.consultationId !== allocated.id || order.orderType !== "INITIAL")) {
            throw new Error("Tagihan tidak sesuai dengan sesi.");
          }
          bpjs = order?.payerType === "BPJS";
          canEnter = order?.paymentStatus === "PAID";
        } catch (error) {
          if (signal.aborted) return;
          if (!(error instanceof ApiError && error.statusCode === 404)) {
            toast.show({
              placement: "top",
              render: ({ id }) => (
                <Toast nativeID={id} action="error">
                  <ToastTitle>Tagihan belum bisa diperiksa. Coba lagi.</ToastTitle>
                </Toast>
              ),
            });
            return;
          }
        }
      }
      if (signal.aborted) return;
      haptics.success();
      if (canEnter) {
        router.push({
          pathname: ROUTES.PATIENT.CHAT_ROOM,
          params: { consultationId: allocated.id },
        } as never);
      } else {
        router.push({
          pathname: bpjs ? ROUTES.PATIENT.PAYMENT_BPJS : ROUTES.PATIENT.CHECKOUT,
          params: { consultationId: allocated.id },
        } as never);
      }
      return;
    }

    toast.show({
      placement: "top",
      render: ({ id }) => (
        <Toast nativeID={id} action="info">
          <ToastTitle>Sesi sedang disiapkan. Coba lagi sebentar.</ToastTitle>
        </Toast>
      ),
    });
  };

  return {
    router,
    waitingRoom,
    checking,
    isKycLaunching,
    isCancelling,
    is403Forbidden,
    emptyRoom,
    awaitingTicket: emptyRoom && Boolean(params.triageId),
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
    handleContinue,
  };
}
