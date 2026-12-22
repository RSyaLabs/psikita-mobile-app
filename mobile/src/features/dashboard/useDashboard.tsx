import { useConsultationEntry } from "./useConsultationEntry";
import { canStartAfterCompletedSession, hasEndedAllocation, isClosedTicket } from "@/utils/matching-allocation";
import { isConsultationPaidByOrder } from "@/features/payment/consultationPayment";
import { actionErrorMessage } from "@/utils/action-error-message";
import { useState, useEffect } from "react";
import { useRouter } from "expo-router";
import { Alert, Linking } from "react-native";
import { useToast, Toast, ToastTitle, ToastDescription } from "@/components/ui";
import {
  usePatientProfile,
  useMyVerificationStatus,
  useStartDiditVerification,
  useWaitingRoomStatus,
  useMatchingRequest,
  useWarRoomRealtimeSync,
  usePatientConsultations,
  useValidatedServerPaymentContext,
  usePractitioner,
} from "@/hooks/useApiQueries";
import { launchDiditVerification } from "@/services/didit-kyc";
import { useAuth } from "@/hooks/useAuth";
import { getPendingDisplayName, isKycVerifiedStatus, resolvePatientDisplayName } from "@/utils/profile-name";
import { haptics } from "@/utils/haptics";
import { selectLatestActiveConsultation } from "@/api/consultation.service";
import { ROUTES } from "@/constants/routes";

export function useDashboard() {
const SeraPhanyLogo = require("../../../assets/icon.png");
  const router = useRouter();
  const toast = useToast();

  const [kycModalOpen, setKycModalOpen] = useState(false);
  const [isKycLaunching, setIsKycLaunching] = useState(false);
  const [emergencyModalOpen, setEmergencyModalOpen] = useState(false);

  // Queries
  const { user, status: authStatus } = useAuth();
  const patientProfileQuery = usePatientProfile({ enabled: Boolean(user) });
  const patient = patientProfileQuery.data;
  const verificationStatusQuery = useMyVerificationStatus({
    enabled: Boolean(user),
  });
  const kycStatus = verificationStatusQuery.data;
  const { refetch: refetchKyc } = verificationStatusQuery;
  const waitingRoomQuery = useWaitingRoomStatus({ enabled: Boolean(user) });
  const waitingRoom = waitingRoomQuery.data;
  useWarRoomRealtimeSync({ enabled: Boolean(user) });
  const matchingDetailQuery = useMatchingRequest(waitingRoom?.matchingRequestId);
  const matchingDetail = matchingDetailQuery.data;
  const patientConsultationsQuery = usePatientConsultations({
    enabled: Boolean(user),
  });
  const allPatientConsultations = patientConsultationsQuery.data;
  const startKycMutation = useStartDiditVerification();

  const dashboardQueries = [
    patientProfileQuery,
    verificationStatusQuery,
    waitingRoomQuery,
    patientConsultationsQuery,
    ...(waitingRoom?.matchingRequestId ? [matchingDetailQuery] : []),
  ];
  const hasDashboardData = dashboardQueries.some(
    (query) => query.data !== undefined,
  );
  const isDashboardLoading = dashboardQueries.some((query) => query.isLoading);
  const hasDashboardError = dashboardQueries.some((query) => query.isError);

  // Verification state: Wireframe BR1 (unverified) vs BR2/BR3 (verified)
  const isVerified = isKycVerifiedStatus(kycStatus?.status);
  const hasKycStatus = kycStatus !== undefined;
  const hasPatientProfile = Boolean(patient?.id);

  // Active consultation state: Wireframe BR3
  const waitingRoomStatus = waitingRoom?.status?.trim().toUpperCase();
  const isWaitingRoomActive = Boolean(
    waitingRoomStatus && !isClosedTicket(waitingRoomStatus) &&
    !isClosedTicket(matchingDetail?.status) &&
    !hasEndedAllocation(allPatientConsultations, waitingRoom?.matchingRequestId, matchingDetail),
  );
  const isWaitingRoomMatched = isWaitingRoomActive &&
    ["AUTO_ALLOCATED", "CLAIMED", "ALLOCATED", "MATCHED"].includes(waitingRoomStatus ?? "");
  const activeConsultation = selectLatestActiveConsultation(
    allPatientConsultations ?? [],
  );
  const activePaymentContext = useValidatedServerPaymentContext(
    activeConsultation?.id,
  );
  const retryDashboardQueries = () => {
    if (!user) return;
    void Promise.allSettled([
      ...dashboardQueries.map((query) => query.refetch()),
      ...(activeConsultation?.id ? [activePaymentContext.refetch()] : []),
    ]);
  };
  const isPaymentStatusLoading = Boolean(
    activeConsultation &&
      activeConsultation.status === "WAITING" &&
      (activePaymentContext.isLoading || activePaymentContext.isFetching),
  );
  const paymentError = activeConsultation?.status === "WAITING" && activePaymentContext.isError;
  const isBpjs = activePaymentContext.billingOrder?.payerType === "BPJS";
  const isConsultationPaid = isConsultationPaidByOrder(
    activeConsultation?.id, activePaymentContext.billingOrder,
  );
  const activeBillingOrder = activePaymentContext?.billingOrder;
  const isConsultationPaymentExpired = Boolean(
    activeConsultation &&
      activeConsultation.status === "WAITING" &&
      !isConsultationPaid &&
      activeBillingOrder &&
      (activeBillingOrder.paymentStatus === "EXPIRED" ||
        activeBillingOrder.paymentStatus === "FAILED" ||
        activeBillingOrder.paymentStatus === "CANCELLED" ||
        (activeBillingOrder.paymentStatus === "PENDING" &&
          activeBillingOrder.expiresAt &&
          Number.isFinite(Date.parse(activeBillingOrder.expiresAt)) &&
          Date.parse(activeBillingOrder.expiresAt) < Date.now())),
  );
  const isConsultationPendingPayment = Boolean(
    activeConsultation &&
      activeConsultation.status === "WAITING" &&
      !paymentError && !isPaymentStatusLoading &&
      !isConsultationPaid &&
      !isConsultationPaymentExpired,
  );
  const showConsultationPractitioner = Boolean(
    activeConsultation && !isConsultationPaymentExpired,
  );
  const assigned = showConsultationPractitioner ? undefined : waitingRoom?.assignedDoctor;
  const activePractitionerId = showConsultationPractitioner
    ? activeConsultation?.practitionerId
    : assigned?.id || matchingDetail?.assignedPractitionerId || matchingDetail?.practitionerId;
  const { data: activePractitioner } = usePractitioner(activePractitionerId);
  const activePractitionerName =
    activePractitioner?.fullName ||
    (showConsultationPractitioner ? activeConsultation?.practitionerName : assigned?.name);
  const activePractitionerTitle =
    activePractitioner?.specialization ||
    activePractitioner?.title ||
    (showConsultationPractitioner ? activeConsultation?.practitionerSpecialization : assigned?.title);
  const isWaitingRoomDeadlinePassed = waitingRoomStatus === "EXPIRED" || waitingRoomStatus === "TIMEOUT";
  const hasPatientSessionSnapshot =
    waitingRoom !== undefined && allPatientConsultations !== undefined;
  const hasActiveConsultation =
    hasPatientSessionSnapshot &&
    (isWaitingRoomActive ||
      Boolean(activeConsultation && !isConsultationPaymentExpired));

  const canStartNewConsultation = isWaitingRoomMatched &&
    (!activeConsultation || isConsultationPaymentExpired) &&
    waitingRoomQuery.isSuccess && patientConsultationsQuery.isSuccess && matchingDetailQuery.isSuccess &&
    canStartAfterCompletedSession(allPatientConsultations, matchingDetail, waitingRoom?.matchingRequestId);

  useConsultationEntry({
    loading: authStatus === "loading" || isDashboardLoading || dashboardQueries.some(query => query.isFetching),
    eligible: authStatus === "authenticated" && Boolean(user && patient?.id) && patient?.status === "ACTIVE" &&
      isVerified && hasPatientSessionSnapshot && !hasActiveConsultation && !hasDashboardError &&
      !dashboardQueries.some(query => query.isPaused),
  });

  const [savedDisplayName, setSavedDisplayName] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    getPendingDisplayName(user?.email).then((name) => {
      if (mounted) setSavedDisplayName(name);
    });
    return () => {
      mounted = false;
    };
  }, [user?.email]);

  const patientFirstName = resolvePatientDisplayName({
    patientFullName: patient?.fullName,
    verifiedFullName: kycStatus?.identity?.fullName,
    savedDisplayName,
    fallback: "Pasien",
  }).split(" ")[0];

  // Handlers
  const handleLaunchDidit = async () => {
    haptics.selection();
    setIsKycLaunching(true);
    try {
      const session = await startKycMutation.mutateAsync();
      await launchDiditVerification(session, {
        onApproved: () => {
          haptics.success();
          setKycModalOpen(false);
          refetchKyc();
          toast.show({
            placement: "top",
            render: ({ id }) => (
              <Toast nativeID={id} action="success">
                <ToastTitle>Identitas Terverifikasi</ToastTitle>
                <ToastDescription>
                  Identitas Anda sudah terverifikasi. Periksa status konsultasi di Beranda.
                </ToastDescription>
              </Toast>
            ),
          });
        },
        onCompleted: () => {
          refetchKyc();
        },
        onCancelled: () => {
          toast.show({
            placement: "top",
            render: ({ id }) => (
              <Toast nativeID={id} action="info">
                <ToastTitle>Verifikasi Ditunda</ToastTitle>
                <ToastDescription>
                  Selesaikan verifikasi identitas e-KTP sebelum memulai konsultasi langsung.
                </ToastDescription>
              </Toast>
            ),
          });
        },
        onFallbackUrlLaunched: () => {
          setKycModalOpen(false);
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
      if (msg.toLowerCase().includes("already been completed")) {
        await refetchKyc();
        setKycModalOpen(false);
        if (!patient?.id) {
          router.push(ROUTES.PATIENT.ONBOARDING as never);
        } else {
          toast.show({
            placement: "top",
            render: ({ id }) => (
              <Toast nativeID={id} action="info">
                <ToastTitle>Identitas Sudah Terverifikasi</ToastTitle>
                <ToastDescription>
                  Akun Anda sudah terverifikasi dan siap digunakan.
                </ToastDescription>
              </Toast>
            ),
          });
        }
        return;
      }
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

  const dialEmergency = (phone: string) => {
    haptics.medium();
    Linking.openURL(`tel:${phone}`).catch(() => {
      Alert.alert("Telepon tidak bisa dibuka", `Hubungi ${phone} melalui aplikasi telepon.`);
    });
  };

  return {
    router, kycModalOpen, setKycModalOpen, isKycLaunching, emergencyModalOpen,
    setEmergencyModalOpen, user, authStatus, patientProfileQuery, patient, verificationStatusQuery,
    waitingRoomQuery, patientConsultationsQuery, retryDashboardQueries, hasDashboardData,
    isDashboardLoading, hasDashboardError, isVerified, hasKycStatus, hasPatientProfile,
    waitingRoomStatus, isWaitingRoomActive, isWaitingRoomMatched, activeConsultation,
    activePractitionerName, activePractitionerTitle, isPaymentStatusLoading, paymentError, isBpjs,
    isConsultationPaid, isConsultationPendingPayment, isWaitingRoomDeadlinePassed,
    hasPatientSessionSnapshot, hasActiveConsultation, canStartNewConsultation, patientFirstName, handleLaunchDidit,
    dialEmergency, SeraPhanyLogo,
  };
}
