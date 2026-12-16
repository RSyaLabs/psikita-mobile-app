import { ArrowRight, ClipboardCheck, MessageSquare } from "lucide-react-native";
import {
  Box,
  Text,
  Heading,
  VStack,
  HStack,
  Pressable,
  Button,
  ButtonText,
  Badge,
  BadgeText,
} from "@/components/ui";
import { haptics } from "@/utils/haptics";
import { ROUTES } from "@/constants/routes";
import type { useDashboard } from "./useDashboard";

export function ConsultationOverview({
  router,
  isWaitingRoomActive,
  isWaitingRoomMatched,
  activeConsultation,
  activePractitionerName,
  activePractitionerTitle,
  isPaymentStatusLoading,
  isConsultationPaid,
  isConsultationPendingPayment,
  isWaitingRoomDeadlinePassed,
}: Pick<ReturnType<typeof useDashboard>,
  "router" | "isWaitingRoomActive" | "isWaitingRoomMatched" | "activeConsultation" | "activePractitionerName" | "activePractitionerTitle" | "isPaymentStatusLoading" | "isConsultationPaid" | "isConsultationPendingPayment" | "isWaitingRoomDeadlinePassed"
>) {
  const canEnter = activeConsultation?.status === "ACTIVE" || isConsultationPaid;
  return (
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
                {canEnter
                  ? activeConsultation?.status === "ACTIVE"
                    ? "Sesi Berlangsung"
                    : "Sudah Lunas · Siap Masuk"
                  : isConsultationPendingPayment
                    ? "Periksa Pembayaran"
                    : isWaitingRoomActive
                      ? isWaitingRoomDeadlinePassed
                        ? "Tiket Kedaluwarsa"
                        : isWaitingRoomMatched
                          ? "Praktisi ditemukan"
                          : "Mencari praktisi"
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
              {canEnter
                ? activePractitionerName
                  ? `Sesi dengan ${activePractitionerName}`
                  : "Sesi konsultasi Anda siap dimulai"
                : isConsultationPendingPayment
                  ? activePractitionerName
                    ? `Lanjutkan pembayaran · ${activePractitionerName}`
                    : "Lanjutkan pembayaran sesi Anda"
                  : isWaitingRoomActive
                    ? isWaitingRoomDeadlinePassed
                      ? "Waktu pencarian berakhir"
                      : isWaitingRoomMatched
                        ? activePractitionerName
                          ? `${activePractitionerName} siap mendampingimu`
                          : "Praktisi sudah menerima sesimu"
                        : "Kami sedang mencarikan praktisi untukmu"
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
                  : activeConsultation?.status === "ACTIVE"
                    ? "Sesi sedang berlangsung. Masuk untuk melanjutkan konsultasi."
                    : isConsultationPendingPayment
                    ? "Buka rincian tagihan untuk memeriksa pembayaran sesi ini."
                    : isWaitingRoomActive
                      ? isWaitingRoomDeadlinePassed
                        ? "Mulai pencarian baru untuk melanjutkan konsultasi."
                        : isWaitingRoomMatched
                          ? "Buka status pencocokan untuk memeriksa ketersediaan sesi."
                          : "Buka status pencocokan atau tunggu di sini."
                      : "Tekan tombol di bawah untuk masuk ke ruang konsultasi."}
            </Text>
          </VStack>

          {/* 4-Step Progress Indicator */}
          <HStack space="xs" className="w-full py-1">
            <Box className="flex-1 h-1.5 rounded-full bg-primary" />
            <Box className="flex-1 h-1.5 rounded-full bg-primary" />
            <Box
              className={`flex-1 h-1.5 rounded-full ${
                canEnter || isConsultationPendingPayment || !isWaitingRoomActive || isWaitingRoomMatched
                  ? "bg-primary"
                  : "bg-border"
              }`}
            />
            <Box
              className={`flex-1 h-1.5 rounded-full ${
                canEnter || !isWaitingRoomActive ? "bg-primary" : "bg-border"
              }`}
            />
          </HStack>

          <Button
            size="lg"
            isDisabled={isPaymentStatusLoading}
            onPress={() => {
              if (isPaymentStatusLoading) return;
              haptics.medium();
              if (canEnter && activeConsultation?.id) {
                router.push({
                  pathname: ROUTES.PATIENT.CHAT_ROOM,
                  params: { consultationId: activeConsultation.id },
                } as any);
              } else if (isConsultationPendingPayment && activeConsultation?.id) {
                router.push({
                  pathname: ROUTES.PATIENT.CHECKOUT,
                  params: {
                    consultationId: activeConsultation.id,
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
                : canEnter
                  ? "Masuk ke Ruang Konsultasi"
                  : isConsultationPendingPayment
                    ? "Lanjutkan Pembayaran"
                    : isWaitingRoomActive
                      ? isWaitingRoomDeadlinePassed
                        ? "Cari Praktisi Lagi"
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
