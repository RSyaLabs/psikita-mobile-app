import { ExploreActions } from "./ExploreActions";
import { ArrowRight } from "lucide-react-native";
import {
  Box,
  Text,
  Heading,
  VStack,
  HStack,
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
  isPaymentStatusLoading, paymentError, retryDashboardQueries, isBpjs,
  isConsultationPaid,
  isConsultationPendingPayment,
  waitingRoomStatus, isWaitingRoomDeadlinePassed,
}: Pick<ReturnType<typeof useDashboard>,
  "waitingRoomStatus" | "paymentError" | "retryDashboardQueries" | "isBpjs" | "router" | "isWaitingRoomActive" | "isWaitingRoomMatched" | "activeConsultation" | "activePractitionerName" | "activePractitionerTitle" | "isPaymentStatusLoading" | "isConsultationPaid" | "isConsultationPendingPayment" | "isWaitingRoomDeadlinePassed"
>) {
  const stage = waitingRoomStatus === "AWAITING_PACKAGE_SELECTION" ? "Pilih paket konsultasi"
    : waitingRoomStatus === "ESCALATED" ? "Bantuan darurat"
    : ["REVIEW_PENDING", "MANUAL_REQUIRED"].includes(waitingRoomStatus ?? "") ? "Menunggu tinjauan klinis" : undefined;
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
                {paymentError || isPaymentStatusLoading ? "Menunggu status" : canEnter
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
                          : stage ? "Status konsultasi" : "Mencari praktisi"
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
              {paymentError || isPaymentStatusLoading ? "Status sesi" : canEnter
                ? activePractitionerName
                  ? `Sesi dengan ${activePractitionerName}`
                  : "Sesi konsultasi Anda siap dimulai"
                : isConsultationPendingPayment
                  ? isBpjs ? "Validasi kepesertaan BPJS" : activePractitionerName
                    ? `Lanjutkan pembayaran · ${activePractitionerName}`
                    : "Lanjutkan pembayaran sesi Anda"
                  : isWaitingRoomActive
                    ? isWaitingRoomDeadlinePassed
                      ? "Waktu pencarian berakhir"
                      : isWaitingRoomMatched
                        ? activePractitionerName
                          ? `${activePractitionerName} siap mendampingi Anda`
                          : "Praktisi sudah menerima sesi Anda"
                        : stage ?? "Kami sedang mencari praktisi untuk Anda"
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
                ? "Memeriksa pembayaran…"
                : paymentError ? "Status pembayaran belum tersedia"
                : isConsultationPaid
                  ? "Pembayaran sudah diterima. Anda bisa masuk ke ruang konsultasi."
                  : activeConsultation?.status === "ACTIVE"
                    ? "Sesi sedang berlangsung. Masuk untuk melanjutkan konsultasi."
                    : isConsultationPendingPayment
                    ? isBpjs ? "Periksa kepesertaan untuk sesi ini." : "Periksa rincian tagihan sesi ini."
                    : isWaitingRoomActive
                      ? isWaitingRoomDeadlinePassed
                        ? "Mulai pencarian baru untuk melanjutkan konsultasi."
                        : isWaitingRoomMatched
                          ? "Periksa apakah sesi Anda sudah bisa dimulai."
                          : stage ? "Buka rincian untuk melihat langkah berikutnya." : "Anda dapat menunggu di sini atau membuka rincian pencarian."
                      : "Tekan tombol di bawah untuk masuk ke ruang konsultasi."}
            </Text>
          </VStack>

          <Button
            size="lg"
            isDisabled={isPaymentStatusLoading}
            onPress={() => {
              if (isPaymentStatusLoading) return;
              if (paymentError) return retryDashboardQueries();
              haptics.medium();
              if (canEnter && activeConsultation?.id) {
                router.push({
                  pathname: ROUTES.PATIENT.CHAT_ROOM,
                  params: { consultationId: activeConsultation.id },
                } as any);
              } else if (isConsultationPendingPayment && activeConsultation?.id) {
                router.push({
                  pathname: isBpjs ? ROUTES.PATIENT.PAYMENT_BPJS : ROUTES.PATIENT.CHECKOUT,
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
            className="w-full min-h-[52px] py-3 rounded-xl bg-primary active:opacity-90 flex-row items-center justify-center shadow-sm"
          >
            <ButtonText className="text-primary-foreground font-bold text-base">
              {isPaymentStatusLoading
                ? "Memeriksa…"
                : paymentError ? "Periksa lagi"
                : canEnter
                  ? "Buka ruang konsultasi"
                  : isConsultationPendingPayment
                    ? isBpjs ? "Periksa BPJS" : "Lanjutkan pembayaran"
                    : isWaitingRoomActive
                      ? isWaitingRoomDeadlinePassed
                        ? "Cari Praktisi Lagi"
                        : stage ? "Buka rincian" : "Lihat status pencarian"
                      : "Masuk ke Sesi Konsultasi"}
            </ButtonText>
            <ArrowRight size={18} color="#FFFFFF" className="ml-1" />
          </Button>
        </VStack>
      </Box>

      <ExploreActions router={router} />
    </VStack>
  );
}
