import { ExploreActions } from "./ExploreActions";
import { Alert } from "react-native";
import { MessagesSquare, ArrowRight } from "lucide-react-native";
import { Box, Text, Heading, VStack, HStack, Button, ButtonText } from "@/components/ui";
import { haptics } from "@/utils/haptics";
import { ROUTES } from "@/constants/routes";
import type { useDashboard } from "./useDashboard";

export function DashboardActions({
  router,
  patientProfileQuery,
  patient,
  waitingRoomQuery,
  patientConsultationsQuery,
  retryDashboardQueries,
  hasPatientProfile,
  hasPatientSessionSnapshot,
}: Pick<ReturnType<typeof useDashboard>,
  "router" | "patientProfileQuery" | "patient" | "waitingRoomQuery" | "patientConsultationsQuery" | "retryDashboardQueries" | "hasPatientProfile" | "hasPatientSessionSnapshot"
>) {
  return (
    <VStack space="lg" className="pt-1">
      {patientProfileQuery.isSuccess && !hasPatientProfile && (
        <Box className="rounded-xl bg-amber-50 border border-amber-200 p-4 shadow-xs">
          <VStack space="sm">
            <Text className="text-sm font-bold text-amber-900">
              Lengkapi profil pasien
            </Text>
            <Text className="text-sm text-amber-800 leading-relaxed">
              Identitas Anda sudah terverifikasi. Lengkapi profil sebelum memulai konsultasi.
            </Text>
            <Button
              size="default"
              onPress={() => {
                haptics.medium();
                router.push(ROUTES.PATIENT.ONBOARDING as any);
              }}
              className="w-full min-h-12 rounded-xl bg-primary items-center justify-center"
            >
              <ButtonText className="text-primary-foreground font-bold text-sm">
                Lengkapi Data Pasien Sekarang
              </ButtonText>
            </Button>
          </VStack>
        </Box>
      )}

      {!(patientProfileQuery.isSuccess && !hasPatientProfile) && (
      <Box className="rounded-xl bg-card border border-border p-5 shadow-sm">
        <VStack space="md">
          <HStack space="xs" className="items-center">
            <Box className="w-10 h-10 rounded-xl bg-primary/10 items-center justify-center mr-2">
              <MessagesSquare size={22} color="#4A3B6B" />
            </Box>
            <VStack className="flex-1">
              <Heading
                level={2}
                size="lg"
                bold
                className="text-foreground tracking-tight"
              >
                Konsultasi pribadi
              </Heading>
            </VStack>
          </HStack>

          <Text className="text-sm text-muted-foreground leading-relaxed">
            Jawaban Anda membantu kami mencarikan psikolog atau psikiater.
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
                  "Kami tidak dapat memastikan status profil. Muat ulang Beranda sebelum melanjutkan.",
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
                  "Coba perbarui Beranda sebelum memulai sesi baru agar konsultasi aktif tidak terlewat.",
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
            className="w-full min-h-[52px] rounded-xl bg-primary active:opacity-90 flex-row items-center justify-center shadow-sm"
          >
            <ButtonText className="text-primary-foreground font-bold text-base">
              Mulai Konsultasi
            </ButtonText>
            <ArrowRight size={18} color="#FFFFFF" className="ml-1" />
          </Button>

          <Text className="text-sm text-muted-foreground text-center">
            Biaya ditampilkan sebelum pembayaran.
          </Text>
        </VStack>
      </Box>

      )}
      <ExploreActions router={router} />
    </VStack>
  );
}
