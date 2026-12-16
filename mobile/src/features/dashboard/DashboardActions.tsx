import { Alert } from "react-native";
import { Sparkles, ArrowRight, ClipboardCheck, MessageSquare } from "lucide-react-native";
import { Box, Text, Heading, VStack, HStack, Pressable, Button, ButtonText } from "@/components/ui";
import { haptics } from "@/utils/haptics";
import { ROUTES } from "@/constants/routes";
import type { useDashboard } from "./useDashboard";

export function DashboardActions({
  router,
  selectedMood,
  patientProfileQuery,
  patient,
  waitingRoomQuery,
  patientConsultationsQuery,
  retryDashboardQueries,
  hasPatientProfile,
  hasPatientSessionSnapshot,
  handleMoodSelect,
  MOODS,
}: Pick<ReturnType<typeof useDashboard>,
  "router" | "selectedMood" | "patientProfileQuery" | "patient" | "waitingRoomQuery" | "patientConsultationsQuery" | "retryDashboardQueries" | "hasPatientProfile" | "hasPatientSessionSnapshot" | "handleMoodSelect" | "MOODS"
>) {
  return (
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
                Ingin mulai konsultasi?
              </Heading>
            </VStack>
          </HStack>

          <Text className="text-sm text-muted-foreground leading-relaxed">
            Dari jawabanmu, kami akan mencarikan psikolog atau psikiater yang sesuai.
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
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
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
                pathname: ROUTES.PATIENT.SELF_SCREENING,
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
  );
}
