import { VerificationHelp } from "@/features/onboarding/VerificationHelp";
import { consultationRestriction } from "@/features/profile/patient/consultationAccess";
import { Image as RNImage } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { PhoneCall, Bell } from "lucide-react-native";
import { Box, Text, Heading, VStack, HStack, Pressable, ScrollView } from "@/components/ui";
import { PatientTabBar } from "@/components/navigation/PatientTabBar";
import { DashboardConnectionState, ErrorState, LoadingState, UnavailableState } from "@/components/common";
import { haptics } from "@/utils/haptics";
import { ROUTES } from "@/constants/routes";
import { VerificationGate } from "./VerificationGate";
import { ConsultationOverview } from "./ConsultationOverview";
import { DashboardActions } from "./DashboardActions";
import { EmergencyContacts } from "./EmergencyContacts";
import { VerificationPrompt } from "./VerificationPrompt";
import { useDashboard } from "./useDashboard";

export default function PatientDashboard() {
  const model = useDashboard();
  const restriction = consultationRestriction(model.patient?.status);
  const {
    router,
    setEmergencyModalOpen,
    user,
    verificationStatusQuery,
    waitingRoomQuery,
    patientConsultationsQuery,
    retryDashboardQueries,
    hasDashboardData,
    isDashboardLoading,
    hasDashboardError,
    isVerified,
    hasKycStatus,
    hasPatientSessionSnapshot,
    hasActiveConsultation,
    patientFirstName,
    SeraPhanyLogo,
  } = model;

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView
        contentContainerStyle={{ paddingBottom: 132 }}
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

          {(hasKycStatus || restriction) && <DashboardConnectionState
            isLoading={isDashboardLoading && hasDashboardData}
            hasError={hasDashboardError}
            hasData={hasDashboardData}
            onRetry={retryDashboardQueries}
          />}

          {/* ========================================================
           * CONDITIONAL HERO: WIREFRAME BR1 (LOCKED) vs BR3 (ACTIVE) vs BR2 (STANDARD)
           * ======================================================== */}

          {restriction ? (
            <VStack space="md">
              <UnavailableState label={restriction.title} description={restriction.message} />
              <Pressable accessibilityRole="button" className="items-center py-3"
                onPress={() => router.push(ROUTES.PATIENT.HELP)}>
                <Text bold className="text-primary">Buka pusat bantuan</Text>
              </Pressable>
              <Pressable accessibilityRole="button" className="items-center py-3"
                disabled={model.patientProfileQuery.isFetching}
                onPress={() => void model.patientProfileQuery.refetch()}>
                <Text>{model.patientProfileQuery.isFetching ? "Memeriksa status…" : "Periksa kembali"}</Text>
              </Pressable>
            </VStack>
          ) : !hasKycStatus ? (
            !user && model.authStatus !== "loading" ? (
              <ErrorState
                errorLabel="Masuk untuk melanjutkan"
                retryLabel="Masuk ke akun"
                onRetry={() => router.replace(ROUTES.AUTH.LOGIN)}
              />
            ) : user && verificationStatusQuery.isError && !verificationStatusQuery.isFetching ? (
              <VStack>
                <ErrorState
                  errorLabel="Status identitas belum bisa dimuat"
                  description="Kami perlu memeriksa identitas Anda sebelum konsultasi."
                  retryLabel="Cek status identitas"
                  onRetry={retryDashboardQueries}
                />
                <VerificationHelp router={router} />
              </VStack>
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
            <VerificationGate {...model} />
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
            model.canStartNewConsultation ? (
              <VStack space="md">
                <DashboardActions {...model} />
                <Pressable accessibilityRole="button" className="items-center py-4"
                  onPress={() => model.router.push(ROUTES.PATIENT.MATCHING)}>
                  <Text bold className="text-primary">Periksa pencarian sebelumnya</Text>
                </Pressable>
              </VStack>
            ) : <ConsultationOverview {...model} />
          ) : (
            /* ========================================================
             * WIREFRAME BR2: HERO STANDAR (TERVERIFIKASI & AKSES PENUH)
             * ======================================================== */
            <DashboardActions {...model} />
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
      <EmergencyContacts {...model} />

      {/* ========================================================
       * MODAL VERIFIKASI IDENTITAS KYC (GATE MODAL)
       * ======================================================== */}
      <VerificationPrompt {...model} />
    </SafeAreaView>
  );
}
