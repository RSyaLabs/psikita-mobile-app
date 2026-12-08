import React, { useState, useEffect } from "react";
import { useRouter } from "expo-router";
import { Alert, Image as RNImage, Linking } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Smile,
  Meh,
  Clock,
  AlertCircle,
  Frown,
  ShieldCheck,
  ShieldAlert,
  Sparkles,
  ArrowRight,
  Lock,
  PhoneCall,
  Bell,
  ClipboardCheck,
  MessageSquare,
} from "lucide-react-native";
import {
  Box,
  Text,
  Heading,
  VStack,
  HStack,
  Pressable,
  Button,
  ButtonText,
  ButtonSpinner,
  Badge,
  BadgeText,
  ScrollView,
  useToast,
  Toast,
  ToastTitle,
  ToastDescription,
  Modal,
  ModalBackdrop,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
} from "@/components/ui";
import { PatientTabBar } from "@/components/navigation/PatientTabBar";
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
import {
  DashboardConnectionState,
  LoadingState,
  UnavailableState,
} from "@/components/common";
import { launchDiditVerification } from "@/services/didit-kyc";
import { useAuth } from "@/hooks/useAuth";
import {
  getPendingDisplayName,
  isKycVerifiedStatus,
  resolvePatientDisplayName,
} from "@/utils/profile-name";
import { haptics } from "@/utils/haptics";
import { selectLatestActiveConsultation } from "@/api/consultation.service";
import { ROUTES } from "@/constants/routes";

const SeraPhanyLogo = require("../../../assets/icon.png");

const MOODS = [
  { id: "Tenang", label: "Tenang", icon: Smile },
  { id: "Biasa", label: "Biasa", icon: Meh },
  { id: "Lelah", label: "Lelah", icon: Clock },
  { id: "Cemas", label: "Cemas", icon: AlertCircle },
  { id: "Sedih", label: "Sedih", icon: Frown },
] as const;

export default function PatientDashboard() {
  const router = useRouter();
  const toast = useToast();

  const [selectedMood, setSelectedMood] = useState("Tenang");
  const [kycModalOpen, setKycModalOpen] = useState(false);
  const [isKycLaunching, setIsKycLaunching] = useState(false);
  const [emergencyModalOpen, setEmergencyModalOpen] = useState(false);

  // Queries
  const { user } = useAuth();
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
  const retryDashboardQueries = () => {
    if (!user) return;
    void Promise.allSettled(
      dashboardQueries.map((query) => query.refetch()),
    );
  };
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
    waitingRoomStatus &&
      waitingRoomStatus !== "CANCELLED" &&
      waitingRoomStatus !== "TIMEOUT" &&
      waitingRoomStatus !== "COMPLETED" &&
      waitingRoomStatus !== "EXPIRED" &&
      waitingRoomStatus !== "FAILED",
  );
  const isWaitingRoomMatched =
    waitingRoomStatus === "AUTO_ALLOCATED" ||
    waitingRoomStatus === "CLAIMED" ||
    waitingRoomStatus === "ALLOCATED" ||
    waitingRoomStatus === "MATCHED";
  const activeConsultation = selectLatestActiveConsultation(
    allPatientConsultations ?? [],
  );
  const activePaymentContext = useValidatedServerPaymentContext(
    activeConsultation?.id,
  );
  const activePractitionerId =
    activeConsultation?.practitionerId ||
    waitingRoom?.assignedDoctor?.id ||
    matchingDetail?.assignedPractitionerId ||
    matchingDetail?.practitionerId;
  const { data: activePractitioner } = usePractitioner(activePractitionerId);
  const activePractitionerName =
    activePractitioner?.fullName ||
    waitingRoom?.assignedDoctor?.name ||
    activeConsultation?.practitionerName;
  const activePractitionerTitle =
    activePractitioner?.specialization ||
    activePractitioner?.title ||
    waitingRoom?.assignedDoctor?.title ||
    activeConsultation?.practitionerSpecialization;
  const isPaymentStatusLoading = Boolean(
    activeConsultation &&
      activeConsultation.status === "WAITING" &&
      activePaymentContext?.isLoading,
  );
  const isConsultationPaid = Boolean(
    activeConsultation &&
      (activeConsultation.status === "ACTIVE" ||
        activePaymentContext?.billingOrder?.paymentStatus === "PAID"),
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
      !isPaymentStatusLoading &&
      !isConsultationPaid &&
      !isConsultationPaymentExpired,
  );
  const isWaitingRoomDeadlinePassed = Boolean(
    isWaitingRoomMatched &&
      !activeConsultation &&
      matchingDetail?.deadlineAt &&
      Number.isFinite(Date.parse(matchingDetail.deadlineAt)) &&
      Date.parse(matchingDetail.deadlineAt) < Date.now(),
  );
  const hasPatientSessionSnapshot =
    waitingRoom !== undefined && allPatientConsultations !== undefined;
  const hasActiveConsultation =
    hasPatientSessionSnapshot &&
    (isWaitingRoomActive ||
      Boolean(activeConsultation && !isConsultationPaymentExpired));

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
                  Akun Anda telah terverifikasi. Layanan konsultasi dan triase mandiri kini aktif penuh!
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
                <ToastDescription>{err.message}</ToastDescription>
              </Toast>
            ),
          });
        },
      });
    } catch (err: unknown) {
      haptics.error();
      const msg =
        err instanceof Error
          ? err.message
          : "Gagal memulai sesi verifikasi identitas.";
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

  const handleMoodSelect = (moodId: string) => {
    haptics.light();
    setSelectedMood(moodId);
  };

  const dialEmergency = (phone: string) => {
    haptics.medium();
    Linking.openURL(`tel:${phone}`).catch(() => {});
  };

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView
        contentContainerStyle={{ paddingBottom: 110 }}
        showsVerticalScrollIndicator={false}
      >
        <Box className="w-full max-w-[640px] md:max-w-[720px] self-center px-5 pt-3">
          {/* ========================================================
           * TOP HEADER: SALUTATION & NOTIFICATION
           * ======================================================== */}
          <HStack className="justify-between items-center pb-4">
            <VStack space="xs" className="flex-1 pr-3">
              <Heading
                level={1}
                size="2xl"
                bold
                className="text-foreground tracking-tight"
              >
                Halo, {patientFirstName}
              </Heading>
              <Text className="text-sm text-muted-foreground font-medium">
                {!hasKycStatus
                  ? "Memeriksa status akunmu."
                  : !isVerified
                  ? "Satu langkah lagi sebelum mulai."
                  : hasActiveConsultation
                  ? "Lanjutkan dari mana kamu berhenti."
                  : "Apa kabarmu hari ini?"}
              </Text>
            </VStack>

            <HStack space="sm" className="items-center">
              <Pressable
                onPress={() => {
                  haptics.light();
                  router.push(ROUTES.PATIENT.NOTIFICATIONS as any);
                }}
                accessibilityRole="button"
                accessibilityLabel="Notifikasi"
                className="w-10 h-10 rounded-xl bg-card border border-border/80 items-center justify-center active:bg-muted"
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Bell size={20} color="#262130" strokeWidth={2} />
              </Pressable>
              <RNImage
                source={SeraPhanyLogo}
                style={{ width: 40, height: 40, borderRadius: 10 }}
                resizeMode="contain"
              />
            </HStack>
          </HStack>

          <DashboardConnectionState
            isLoading={isDashboardLoading && hasDashboardData}
            hasError={hasDashboardError}
            hasData={hasDashboardData}
            onRetry={retryDashboardQueries}
          />

          {/* ========================================================
           * CONDITIONAL HERO: WIREFRAME BR1 (LOCKED) vs BR3 (ACTIVE) vs BR2 (STANDARD)
           * ======================================================== */}

          {!hasKycStatus ? (
            verificationStatusQuery.isError || !user ? (
              <UnavailableState
                label="Status identitas belum tersedia"
                description="Kami perlu memastikan status verifikasi sebelum membuka layanan. Coba muat ulang dashboard."
              />
            ) : (
              <LoadingState
                label="Memeriksa status identitas"
                description="Layanan konsultasi akan tersedia setelah status akun terkonfirmasi."
              />
            )
          ) : !isVerified ? (
            /* ========================================================
             * WIREFRAME BR1: HERO GATE (VERIFIKASI IDENTITAS DULU)
             * ======================================================== */
            <VStack space="lg" className="pt-1">
              {/* Gate Card */}
              <Box className="rounded-xl bg-card border-[2px] border-border/90 p-5 shadow-sm">
                <VStack space="md">
                  <HStack space="sm" className="items-center">
                    <Box className="w-10 h-10 rounded-xl bg-primary/10 items-center justify-center">
                      <ShieldCheck size={22} color="#4A3B6B" />
                    </Box>
                    <Heading
                      level={2}
                      size="lg"
                      bold
                      className="text-foreground flex-1 tracking-tight"
                    >
                      Verifikasi identitas dulu
                    </Heading>
                  </HStack>

                  <Text className="text-sm text-muted-foreground leading-relaxed">
                    Butuh sekitar 3 menit. Siapkan e-KTP dan cari tempat dengan cahaya cukup.
                  </Text>

                  <Button
                    size="lg"
                    onPress={() => {
                      haptics.medium();
                      setKycModalOpen(true);
                    }}
                    className="w-full h-[52px] rounded-xl bg-primary active:opacity-90 flex-row items-center justify-center shadow-sm"
                  >
                    <ButtonText className="text-primary-foreground font-bold text-base">
                      Verifikasi Sekarang
                    </ButtonText>
                  </Button>

                  <Button
                    variant="outline"
                    size="lg"
                    onPress={() => {
                      haptics.selection();
                      router.push(ROUTES.PATIENT.ONBOARDING as any);
                    }}
                    className="w-full h-[48px] rounded-xl border-border bg-card active:bg-muted flex-row items-center justify-center"
                  >
                    <ButtonText className="text-foreground font-semibold text-sm">
                      Lengkapi Data & Verifikasi Bersama
                    </ButtonText>
                  </Button>

                  <Text className="text-sm text-muted-foreground text-center">
                    Verifikasi e-KTP Didit dan data profil dapat dilakukan bersama agar akun langsung aktif.
                  </Text>
                </VStack>
              </Box>

              {/* Locked Features Preview (Wireframe BR1) */}
              <VStack space="xs" className="pt-2">
                <Text className="text-sm font-bold text-muted-foreground uppercase tracking-wider mb-1">
                  SETELAH TERVERIFIKASI
                </Text>
                <Box className="rounded-xl bg-card border border-dashed border-border/80 overflow-hidden divide-y divide-dashed divide-border/80">
                  {[
                    { label: "Mulai konsultasi", target: "konsultasi" },
                    { label: "Tes mandiri", target: "tes mandiri" },
                    { label: "Feed komunitas", target: "feed komunitas" },
                    { label: "Riwayat & hasil", target: "riwayat & hasil" },
                  ].map((item, idx) => (
                    <Pressable
                      key={idx}
                      onPress={() => {
                        haptics.light();
                        setKycModalOpen(true);
                      }}
                      className="flex-row items-center justify-between p-4 active:bg-muted/50"
                    >
                      <Text className="text-base text-muted-foreground font-medium">
                        {item.label}
                      </Text>
                      <Box className="w-7 h-7 rounded-lg bg-muted items-center justify-center">
                        <Lock size={15} color="#8C829D" />
                      </Box>
                    </Pressable>
                  ))}
                </Box>
              </VStack>
            </VStack>
          ) : !hasPatientSessionSnapshot ? (
            waitingRoomQuery.isError || patientConsultationsQuery.isError ? (
              <UnavailableState
                label="Status konsultasi belum tersedia"
                description="Kami belum dapat memastikan apakah ada sesi aktif. Coba muat ulang sebelum memulai konsultasi baru."
              />
            ) : (
              <LoadingState
                label="Memeriksa sesi konsultasi"
                description="Kami memastikan tidak ada sesi aktif sebelum membuka konsultasi baru."
              />
            )
          ) : hasActiveConsultation ? (
            /* ========================================================
             * WIREFRAME BR3: HERO KONSULTASI AKTIF
             * ======================================================== */
            <VStack space="lg" className="pt-1">
              <Box className="rounded-xl bg-card border-[2px] border-primary/40 p-5 shadow-sm">
                <VStack space="md">
                  <HStack className="justify-between items-center">
                    <Text className="text-sm font-bold text-primary tracking-wider uppercase">
                      KONSULTASI AKTIF
                    </Text>
                    <Badge
                      variant="default"
                      className="bg-primary/10 border border-primary/20 rounded-full px-3 py-1"
                    >
                      <BadgeText className="text-sm font-bold text-primary">
                        {isConsultationPaid
                          ? activeConsultation?.status === "ACTIVE"
                            ? "Sesi Berlangsung"
                            : "Sudah Lunas · Siap Masuk"
                          : isConsultationPendingPayment
                            ? "Menunggu Pembayaran"
                            : isWaitingRoomActive
                              ? isWaitingRoomDeadlinePassed
                                ? "Tiket Kedaluwarsa"
                                : isWaitingRoomMatched
                                  ? "Psikolog ditemukan"
                                  : "Mencari psikolog"
                              : "Sesi Aktif"}
                      </BadgeText>
                    </Badge>
                  </HStack>

                  <VStack space="xs">
                    <Heading
                      level={2}
                      size="lg"
                      bold
                      className="text-foreground tracking-tight"
                    >
                      {isConsultationPaid
                        ? activePractitionerName
                          ? `Sesi dengan ${activePractitionerName}`
                          : "Sesi konsultasi Anda siap dimulai"
                        : isConsultationPendingPayment
                          ? activePractitionerName
                            ? `Lanjutkan pembayaran · ${activePractitionerName}`
                            : "Lanjutkan pembayaran sesi Anda"
                          : isWaitingRoomActive
                            ? isWaitingRoomDeadlinePassed
                              ? "Tiket alokasi psikolog berakhir"
                              : isWaitingRoomMatched
                                ? activePractitionerName
                                  ? `${activePractitionerName} siap mendampingimu`
                                  : "Psikolog sudah dialokasikan untukmu"
                                : "Kami sedang mencarikan psikolog untukmu"
                            : "Sesi konsultasi Anda sedang berlangsung"}
                    </Heading>
                    {activePractitionerName ? (
                      <Text className="text-sm font-semibold text-primary">
                        {activePractitionerName}
                        {activePractitionerTitle ? ` · ${activePractitionerTitle}` : ""}
                      </Text>
                    ) : null}
                    <Text className="text-sm text-muted-foreground leading-relaxed">
                      {isPaymentStatusLoading
                        ? "Sedang memeriksa status pembayaran dan kesiapan ruang konsultasi..."
                        : isConsultationPaid
                          ? "Pembayaran telah terkonfirmasi lunas. Tekan tombol di bawah untuk langsung masuk ke ruang konsultasi."
                          : isConsultationPendingPayment
                            ? "Selesaikan pembayaran untuk langsung masuk ke ruang konsultasi bersama psikolog Anda."
                            : isWaitingRoomActive
                              ? isWaitingRoomDeadlinePassed
                                ? "Batas waktu tiket sebelumnya telah lewat. Buka status pencocokan untuk mencari psikolog baru."
                                : isWaitingRoomMatched
                                  ? "Buka status pencocokan untuk melanjutkan ke pembayaran atau memeriksa masa berlaku tiket."
                                  : "Posisi antreanmu aman. Anda dapat melihat radar pencocokan atau menunggu di sini."
                              : "Tekan tombol di bawah untuk masuk ke ruang konsultasi."}
                    </Text>
                  </VStack>

                  {/* 4-Step Progress Indicator */}
                  <HStack space="xs" className="w-full py-1">
                    <Box className="flex-1 h-1.5 rounded-full bg-primary" />
                    <Box className="flex-1 h-1.5 rounded-full bg-primary" />
                    <Box
                      className={`flex-1 h-1.5 rounded-full ${
                        isConsultationPaid || isConsultationPendingPayment || !isWaitingRoomActive || isWaitingRoomMatched
                          ? "bg-primary"
                          : "bg-border"
                      }`}
                    />
                    <Box
                      className={`flex-1 h-1.5 rounded-full ${
                        isConsultationPaid || !isWaitingRoomActive ? "bg-primary" : "bg-border"
                      }`}
                    />
                  </HStack>

                  <Button
                    size="lg"
                    isDisabled={isPaymentStatusLoading}
                    onPress={() => {
                      if (isPaymentStatusLoading) return;
                      haptics.medium();
                      if (isConsultationPaid && activeConsultation?.id) {
                        router.push({
                          pathname: ROUTES.PATIENT.CHAT_ROOM,
                          params: { consultationId: activeConsultation.id },
                        } as any);
                      } else if (isConsultationPendingPayment && activeConsultation?.id) {
                        router.push({
                          pathname: ROUTES.PATIENT.CHECKOUT,
                          params: {
                            consultationId: activeConsultation.id,
                            ...(activePractitionerId ? { doctorId: activePractitionerId } : {}),
                            ...(activePractitionerName ? { doctorName: activePractitionerName } : {}),
                          },
                        } as any);
                      } else if (isWaitingRoomActive) {
                        router.push(ROUTES.PATIENT.MATCHING as any);
                      } else if (activeConsultation?.id) {
                        router.push({
                          pathname: ROUTES.PATIENT.CHAT_ROOM,
                          params: { consultationId: activeConsultation.id },
                        } as any);
                      }
                    }}
                    className="w-full h-[52px] rounded-xl bg-primary active:opacity-90 flex-row items-center justify-center shadow-sm"
                  >
                    <ButtonText className="text-primary-foreground font-bold text-base">
                      {isPaymentStatusLoading
                        ? "Memeriksa Status..."
                        : isConsultationPaid
                          ? "Masuk ke Ruang Konsultasi"
                          : isConsultationPendingPayment
                            ? "Lanjutkan Pembayaran"
                            : isWaitingRoomActive
                              ? isWaitingRoomDeadlinePassed
                                ? "Cari Psikolog Ulang"
                                : isWaitingRoomMatched
                                  ? "Lanjutkan Pembayaran"
                                  : "Lihat Status Pencocokan"
                              : "Masuk ke Sesi Konsultasi"}
                    </ButtonText>
                    <ArrowRight size={18} color="#FFFFFF" className="ml-1" />
                  </Button>
                </VStack>
              </Box>

              {/* Grid 2 Kolom (Wireframe BR3) */}
              <VStack space="xs" className="pt-1">
                <Text className="text-sm font-bold text-muted-foreground uppercase tracking-wider mb-1">
                  UNTUK DIRIMU SENDIRI
                </Text>
                <HStack space="sm" className="w-full">
                  <Pressable
                    onPress={() => {
                      haptics.light();
                      router.push({
                        pathname: ROUTES.PATIENT.TRIAGE,
                        params: { mode: "assessment", guest: "false" },
                      } as any);
                    }}
                    className="flex-1 rounded-xl bg-card border border-border p-4 active:bg-muted"
                  >
                    <Box className="w-10 h-10 rounded-xl bg-primary/10 items-center justify-center mb-3">
                      <ClipboardCheck size={20} color="#4A3B6B" />
                    </Box>
                    <Text className="text-base font-bold text-foreground">
                      Tes mandiri
                    </Text>
                    <Text className="text-sm text-muted-foreground mt-0.5 leading-snug">
                      Cek stres & kecemasan
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      haptics.light();
                      router.push(ROUTES.PATIENT.COMMUNITY as any);
                    }}
                    className="flex-1 rounded-xl bg-card border border-border p-4 active:bg-muted"
                  >
                    <Box className="w-10 h-10 rounded-xl bg-primary/10 items-center justify-center mb-3">
                      <MessageSquare size={20} color="#4A3B6B" />
                    </Box>
                    <Text className="text-base font-bold text-foreground">
                      Feed
                    </Text>
                    <Text className="text-sm text-muted-foreground mt-0.5 leading-snug">
                      Cerita & komunitas
                    </Text>
                  </Pressable>
                </HStack>
              </VStack>
            </VStack>
          ) : (
            /* ========================================================
             * WIREFRAME BR2: HERO STANDAR (TERVERIFIKASI & AKSES PENUH)
             * ======================================================== */
            <VStack space="lg" className="pt-1">
              {patientProfileQuery.isSuccess && !hasPatientProfile && (
                <Box className="rounded-xl bg-amber-50 border border-amber-200 p-4 shadow-xs">
                  <VStack space="sm">
                    <Text className="text-sm font-bold text-amber-900">
                      Identitas Terverifikasi • Lengkapi Data Rekam Medis
                    </Text>
                    <Text className="text-sm text-amber-800 leading-relaxed">
                      e-KTP Anda sudah terverifikasi. Lengkapi data profil pasien sekali lagi agar triase dan konsultasi bisa langsung berjalan.
                    </Text>
                    <Button
                      size="default"
                      onPress={() => {
                        haptics.medium();
                        router.push(ROUTES.PATIENT.ONBOARDING as any);
                      }}
                      className="w-full h-11 rounded-xl bg-primary items-center justify-center"
                    >
                      <ButtonText className="text-primary-foreground font-bold text-sm">
                        Lengkapi Data Pasien Sekarang
                      </ButtonText>
                    </Button>
                  </VStack>
                </Box>
              )}

              {/* Hero Mulai Konsultasi */}
              <Box className="rounded-xl bg-card border-[2px] border-primary/30 p-5 shadow-sm">
                <VStack space="md">
                  <HStack space="xs" className="items-center">
                    <Box className="w-10 h-10 rounded-xl bg-primary/10 items-center justify-center mr-2">
                      <Sparkles size={22} color="#4A3B6B" />
                    </Box>
                    <VStack className="flex-1">
                      <Heading
                        level={2}
                        size="lg"
                        bold
                        className="text-foreground tracking-tight"
                      >
                        Butuh bicara dengan psikolog?
                      </Heading>
                    </VStack>
                  </HStack>

                  <Text className="text-sm text-muted-foreground leading-relaxed">
                    Jawab beberapa pertanyaan singkat (sekitar 3 menit). Kami carikan psikolog yang sesuai.
                  </Text>

                  <Button
                    size="lg"
                    onPress={() => {
                      haptics.medium();
                      if (patientProfileQuery.isLoading) {
                        Alert.alert(
                          "Memeriksa Profil",
                          "Tunggu sebentar saat kami memuat profil pasien Anda.",
                        );
                        return;
                      }
                      if (patientProfileQuery.isError && !patient) {
                        Alert.alert(
                          "Profil Belum Tersedia",
                          "Kami tidak dapat memastikan status profil. Muat ulang dashboard sebelum melanjutkan.",
                        );
                        retryDashboardQueries();
                        return;
                      }
                      if (
                        waitingRoomQuery.isError ||
                        patientConsultationsQuery.isError ||
                        !hasPatientSessionSnapshot
                      ) {
                        Alert.alert(
                          "Status Konsultasi Belum Tersedia",
                          "Coba perbarui dashboard sebelum memulai sesi baru agar konsultasi aktif tidak terlewat.",
                        );
                        retryDashboardQueries();
                        return;
                      }
                      if (!patient?.id || patient.status !== "ACTIVE") {
                        router.push(ROUTES.PATIENT.ONBOARDING as any);
                        return;
                      }
                      router.push({
                        pathname: ROUTES.PATIENT.TRIAGE,
                        params: { mode: "consultation" },
                      } as any);
                    }}
                    className="w-full h-[52px] rounded-xl bg-primary active:opacity-90 flex-row items-center justify-center shadow-sm"
                  >
                    <ButtonText className="text-primary-foreground font-bold text-base">
                      Mulai Konsultasi
                    </ButtonText>
                    <ArrowRight size={18} color="#FFFFFF" className="ml-1" />
                  </Button>

                  <Text className="text-sm text-muted-foreground text-center">
                    Privat dan bukan diagnosis.
                  </Text>
                </VStack>
              </Box>

              {/* Mood Check-In Section (Wireframe BR2) */}
              <VStack space="xs" className="pt-1">
                <Text className="text-sm font-bold text-muted-foreground uppercase tracking-wider mb-1">
                  BAGAIMANA PERASAANMU HARI INI? (OPSIONAL)
                </Text>
                <HStack space="xs" className="w-full">
                  {MOODS.map((mood) => {
                    const isSelected = selectedMood === mood.id;
                    const IconComp = mood.icon;
                    return (
                      <Pressable
                        key={mood.id}
                        onPress={() => handleMoodSelect(mood.id)}
                        className={`flex-1 py-3 px-1 rounded-xl items-center justify-center border ${
                          isSelected
                            ? "bg-primary/10 border-primary"
                            : "bg-card border-border/80 active:bg-muted"
                        }`}
                      >
                        <IconComp
                          size={22}
                          color={isSelected ? "#4A3B6B" : "#75618E"}
                          strokeWidth={isSelected ? 2.5 : 2}
                        />
                        <Text
                          className={`text-sm mt-1.5 ${
                            isSelected
                              ? "font-bold text-primary"
                              : "font-semibold text-foreground"
                          }`}
                        >
                          {mood.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </HStack>
              </VStack>

              {/* Grid 2 Kolom: UNTUK DIRIMU SENDIRI (Wireframe BR2) */}
              <VStack space="xs" className="pt-1">
                <Text className="text-sm font-bold text-muted-foreground uppercase tracking-wider mb-1">
                  UNTUK DIRIMU SENDIRI
                </Text>
                <HStack space="sm" className="w-full">
                  <Pressable
                    onPress={() => {
                      haptics.light();
                      router.push({
                        pathname: ROUTES.PATIENT.TRIAGE,
                        params: { mode: "assessment", guest: "false" },
                      } as any);
                    }}
                    className="flex-1 rounded-xl bg-card border border-border p-4 active:bg-muted"
                  >
                    <Box className="w-10 h-10 rounded-xl bg-primary/10 items-center justify-center mb-3">
                      <ClipboardCheck size={20} color="#4A3B6B" />
                    </Box>
                    <Text className="text-base font-bold text-foreground">
                      Tes mandiri
                    </Text>
                    <Text className="text-sm text-muted-foreground mt-0.5 leading-snug">
                      Cek stres & kecemasan
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      haptics.light();
                      router.push(ROUTES.PATIENT.COMMUNITY as any);
                    }}
                    className="flex-1 rounded-xl bg-card border border-border p-4 active:bg-muted"
                  >
                    <Box className="w-10 h-10 rounded-xl bg-primary/10 items-center justify-center mb-3">
                      <MessageSquare size={20} color="#4A3B6B" />
                    </Box>
                    <Text className="text-base font-bold text-foreground">
                      Feed
                    </Text>
                    <Text className="text-sm text-muted-foreground mt-0.5 leading-snug">
                      Cerita & komunitas
                    </Text>
                  </Pressable>
                </HStack>
              </VStack>
            </VStack>
          )}

          {/* ========================================================
           * EMERGENCY CRISIS LINK (WIREFRAME BR1 - BR3 PERSISTENT)
           * ======================================================== */}
          <VStack className="pt-6 pb-2 items-center">
            <Pressable
              onPress={() => {
                haptics.light();
                setEmergencyModalOpen(true);
              }}
              className="py-2 px-3 active:opacity-75 flex-row items-center gap-1.5"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <PhoneCall size={16} color="#4A3B6B" />
              <Text className="text-sm font-bold text-primary underline">
                Butuh bantuan segera? Lihat kontak bantuan
              </Text>
            </Pressable>
          </VStack>
        </Box>
      </ScrollView>

      {/* Persistent Bottom Tab Bar */}
      <PatientTabBar activeTab="beranda" />

      {/* ========================================================
       * EMERGENCY / CRISIS HOTLINE MODAL
       * ======================================================== */}
      <Modal
        isOpen={emergencyModalOpen}
        onClose={() => setEmergencyModalOpen(false)}
      >
        <ModalBackdrop />
        <ModalContent className="max-w-[92%] p-5 rounded-2xl bg-card border border-border">
          <ModalHeader className="pb-3 border-b border-border">
            <HStack space="sm" className="items-center">
              <Box className="w-10 h-10 rounded-xl bg-destructive/10 items-center justify-center">
                <ShieldAlert size={22} color="#CF2424" />
              </Box>
              <VStack className="flex-1">
                <Heading size="md" bold className="text-foreground">
                  Kontak Bantuan Darurat
                </Heading>
                <Text className="text-sm text-muted-foreground">
                  Layanan Krisis 24 Jam
                </Text>
              </VStack>
              <ModalCloseButton />
            </HStack>
          </ModalHeader>
          <ModalBody className="py-4">
            <VStack space="md">
              <Text className="text-sm text-foreground leading-relaxed">
                Jika Anda atau orang terdekat sedang berada dalam krisis atau membutuhkan bantuan darurat segera:
              </Text>
              <Pressable
                onPress={() => dialEmergency("119")}
                className="p-3.5 rounded-xl bg-primary/10 border border-primary/20 flex-row items-center justify-between active:bg-primary/20"
              >
                <VStack space="xs" className="flex-1">
                  <Text className="text-base font-bold text-primary">
                    Hotline Sejiwa Kemenkes (119 ext 8)
                  </Text>
                  <Text className="text-sm text-muted-foreground">
                    Konseling krisis kesehatan jiwa gratis 24 jam
                  </Text>
                </VStack>
                <PhoneCall size={20} color="#4A3B6B" />
              </Pressable>

              <Pressable
                onPress={() => dialEmergency("112")}
                className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/20 flex-row items-center justify-between active:bg-destructive/20"
              >
                <VStack space="xs" className="flex-1">
                  <Text className="text-base font-bold text-destructive">
                    Panggilan Darurat Indonesia (112)
                  </Text>
                  <Text className="text-sm text-muted-foreground">
                    Ambulans & penanganan gawat darurat umum
                  </Text>
                </VStack>
                <PhoneCall size={20} color="#CF2424" />
              </Pressable>
            </VStack>
          </ModalBody>
          <ModalFooter className="pt-3 border-t border-border">
            <Button
              variant="outline"
              onPress={() => setEmergencyModalOpen(false)}
              className="w-full border-border rounded-xl h-11"
            >
              <ButtonText className="text-sm font-semibold text-foreground">
                Tutup
              </ButtonText>
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ========================================================
       * MODAL VERIFIKASI IDENTITAS KYC (GATE MODAL)
       * ======================================================== */}
      <Modal isOpen={kycModalOpen} onClose={() => setKycModalOpen(false)}>
        <ModalBackdrop />
        <ModalContent className="max-w-[92%] p-5 rounded-2xl bg-card border border-border">
          <ModalHeader className="pb-3 border-b border-border">
            <HStack space="sm" className="items-center">
              <Box className="w-10 h-10 rounded-xl bg-primary/10 items-center justify-center">
                <ShieldCheck size={22} color="#4A3B6B" />
              </Box>
              <VStack className="flex-1">
                <Heading size="md" bold className="text-foreground">
                  Verifikasi Identitas
                </Heading>
                <Text className="text-sm text-muted-foreground">
                  Keamanan Rekam Medis
                </Text>
              </VStack>
              <ModalCloseButton />
            </HStack>
          </ModalHeader>
          <ModalBody className="py-4">
            <VStack space="sm">
              <Text className="text-sm text-foreground leading-relaxed">
                Untuk mengakses layanan <Text className="font-bold">Konsultasi Langsung</Text> dan <Text className="font-bold">Pencocokan Praktisi</Text>, akun Anda memerlukan verifikasi e-KTP.
              </Text>
              <Text className="text-sm text-muted-foreground leading-relaxed">
                Verifikasi foto e-KTP dan pindai wajah berlangsung sekitar 3 menit langsung di dalam aplikasi.
              </Text>
            </VStack>
          </ModalBody>
          <ModalFooter className="flex-col gap-2 pt-3 border-t border-border">
            <Button
              onPress={handleLaunchDidit}
              disabled={isKycLaunching}
              className="w-full h-12 bg-primary rounded-xl flex-row items-center justify-center shadow-sm"
            >
              {isKycLaunching ? (
                <ButtonSpinner color="#FFFFFF" />
              ) : (
                <ButtonText className="text-base font-bold text-primary-foreground">
                  Mulai Verifikasi Didit (e-KTP)
                </ButtonText>
              )}
            </Button>
            <Button
              variant="outline"
              onPress={() => {
                setKycModalOpen(false);
                haptics.selection();
                router.push(ROUTES.PATIENT.ONBOARDING as any);
              }}
              className="w-full h-11 border-primary/40 bg-primary/5 rounded-xl"
            >
              <ButtonText className="text-sm font-bold text-primary">
                Isi Data & Verifikasi Bersama
              </ButtonText>
            </Button>
            <Button
              variant="outline"
              onPress={() => setKycModalOpen(false)}
              className="w-full h-11 border-border rounded-xl"
            >
              <ButtonText className="text-sm font-semibold text-foreground">
                Nanti Saja
              </ButtonText>
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </SafeAreaView>
  );
}
