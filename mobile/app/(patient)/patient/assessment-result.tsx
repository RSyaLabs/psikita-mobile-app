import React, { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ChevronLeft,
  ArrowRight,
  HeartPulse,
  Wind,
  BookOpen,
  ShieldCheck,
} from "lucide-react-native";
import {
  Badge,
  BadgeText,
  Box,
  Button,
  ButtonIcon,
  ButtonSpinner,
  ButtonText,
  Card,
  HStack,
  Heading,
  Pressable,
  Progress,
  ProgressFilledTrack,
  ScrollView,
  Text,
  VStack,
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
import {
  useTriageAssessment,
  useMyVerificationStatus,
  useStartDiditVerification,
} from "@/hooks/useApiQueries";
import { launchDiditVerification } from "@/services/didit-kyc";
import {
  ASSESSMENT_UNAVAILABLE_MESSAGE,
  isAssessmentResult,
} from "@/clinical/assessment";
import { ROUTES } from "@/constants";
import { haptics } from "@/utils/haptics";
import { safeNavigateBack } from "@/utils/navigation";
import {
  ErrorState,
  LoadingState,
  UnavailableState,
} from "@/components/common";

function formatServerDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Tanggal belum tersedia"
    : date.toLocaleDateString("id-ID");
}

export default function AssessmentResultScreen() {
  const router = useRouter();
  const toast = useToast();
  const { triageId, guest, mode } = useLocalSearchParams<{
    triageId?: string;
    guest?: string;
    mode?: string;
  }>();
  const normalizedTriageId = Array.isArray(triageId) ? triageId[0] : triageId;
  const isGuest = guest === "true";

  const [kycModalOpen, setKycModalOpen] = useState(false);
  const [isKycLaunching, setIsKycLaunching] = useState(false);

  const kycQuery = useMyVerificationStatus({ enabled: !isGuest });
  const kycStatus = kycQuery.data;
  const { refetch: refetchKyc } = kycQuery;
  const startKycMutation = useStartDiditVerification();

  const isVerified = kycStatus?.status === "VERIFIED";
  const hasKycStatus = kycStatus !== undefined;

  // Route value only. No invented triage id: the hook is disabled without one
  // (it never calls the service with an empty id) and the screen below states
  // the missing id instead of scoring a session that never happened.
  const assessmentQuery = useTriageAssessment(
    isGuest ? undefined : normalizedTriageId,
  );
  const result = isAssessmentResult(assessmentQuery.data)
    ? assessmentQuery.data
    : undefined;

  const handleLaunchDidit = async () => {
    haptics.selection();
    if (
      !hasKycStatus ||
      kycQuery.isLoading ||
      kycQuery.isError ||
      kycStatus.status !== "NOT_STARTED"
    ) {
      void refetchKyc();
      return;
    }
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
                <ToastTitle>Verifikasi Berhasil</ToastTitle>
                <ToastDescription>
                  Identitas resmi Anda telah terverifikasi. Melanjutkan ke antrean pencocokan psikolog...
                </ToastDescription>
              </Toast>
            ),
          });
          router.push({
            pathname: ROUTES.PATIENT.MATCHING,
            params: normalizedTriageId
              ? { triageId: normalizedTriageId }
              : undefined,
          } as never);
        },
        onCompleted: () => {
          refetchKyc();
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

  const handleBack = () => {
    haptics.light();
    safeNavigateBack(router, ROUTES.PATIENT.DASHBOARD);
  };

  const handleAction = () => {
    haptics.medium();
    if (isGuest) {
      router.push({
        pathname: ROUTES.AUTH.LOGIN,
        params: normalizedTriageId
          ? { triageId: normalizedTriageId, redirect: ROUTES.PATIENT.MATCHING }
          : { redirect: ROUTES.PATIENT.MATCHING },
      } as never);
    } else {
      if (!hasKycStatus || kycQuery.isLoading || kycQuery.isError) {
        void refetchKyc();
        return;
      }
      if (kycStatus.status === "PENDING") return;
      if (!isVerified) {
        setKycModalOpen(true);
        return;
      }
      router.push({
        pathname: ROUTES.PATIENT.MATCHING,
        params: normalizedTriageId
          ? { triageId: normalizedTriageId }
          : undefined,
      } as never);
    }
  };

  const handleBrowseDoctors = () => {
    haptics.light();
    router.push(ROUTES.PATIENT.DOCTORS as never);
  };

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Header */}
      <HStack
        space="sm"
        className="items-center justify-between px-5 pt-3.5 pb-2"
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={handleBack}
          className="w-10 h-10 rounded-full bg-card border border-border items-center justify-center active:bg-muted"
        >
          <ChevronLeft size={22} color="#262130" />
        </Pressable>
        <Heading size="sm" bold className="text-foreground">
          Hasil Asesmen
        </Heading>
        <Box className="w-10" />
      </HStack>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 110 }}
        showsVerticalScrollIndicator={false}
      >
        {!isGuest && result && assessmentQuery.isError ? (
          <ErrorState
            errorLabel="Hasil asesmen belum berhasil diperbarui"
            description="Hasil terakhir dari server tetap ditampilkan. Coba muat ulang."
            onRetry={() => void assessmentQuery.refetch()}
          />
        ) : null}
        {!isGuest && kycQuery.isError ? (
          <ErrorState
            errorLabel="Status verifikasi belum berhasil diperbarui"
            description="Perbarui status identitas sebelum memulai pencocokan psikolog."
            onRetry={() => void refetchKyc()}
          />
        ) : null}
        {!isGuest && !result && assessmentQuery.isLoading ? (
          <LoadingState
            label="Memuat hasil asesmen"
            description="Mengambil hasil yang dihitung server."
          />
        ) : !isGuest && !result && assessmentQuery.isError ? (
          <ErrorState
            errorLabel="Hasil asesmen belum tersedia"
            description="Periksa koneksi lalu coba lagi."
            onRetry={() => void assessmentQuery.refetch()}
          />
        ) : result ? (
          <VStack space="sm" className="mt-2">
            <Card className="bg-card rounded-3xl p-5 border border-border gap-3">
              <HStack space="sm" className="items-center justify-between">
                <Badge
                  variant="outline"
                  className="bg-muted border-border rounded-full px-3 py-1"
                >
                  <BadgeText className="text-sm font-semibold text-foreground">
                    {result.assessmentType}
                  </BadgeText>
                </Badge>
                <Text size="sm" className="text-muted-foreground font-medium">
                  {formatServerDate(result.createdAt)}
                </Text>
              </HStack>
              <Heading size="xl" bold className="text-foreground">
                {result.score}
              </Heading>
              <Text size="sm" className="text-muted-foreground">
                Level server: {result.level} • {result.disposition}
              </Text>
              {result.hasRedFlags && (
                <Text size="sm" className="text-destructive">
                  Server menandai red flag. Tindakan berikutnya harus mengikuti
                  protokol layanan.
                </Text>
              )}
            </Card>
            <Card className="bg-muted rounded-2xl p-4 border border-border gap-2">
              <Text size="sm" bold className="text-foreground">
                Catatan server
              </Text>
              <Text size="sm" className="text-muted-foreground">
                {result.notes || "Catatan assessment belum tersedia."}
              </Text>
            </Card>
          </VStack>
        ) : !isGuest ? (
          <UnavailableState
            label="Hasil asesmen belum tersedia"
            description={
              normalizedTriageId
                ? ASSESSMENT_UNAVAILABLE_MESSAGE
                : "Layar ini membutuhkan triageId dari navigasi. Tanpa ID tersebut tidak ada hasil yang bisa ditampilkan."
            }
          />
        ) : (
          <VStack space="md" className="mt-2">
            {/* Main Result Card */}
            <Box className="bg-primary rounded-3xl p-5 text-white relative overflow-hidden">
              <HStack space="xs" className="items-center justify-between mb-3">
                <Box className="bg-primary-foreground/20 px-3.5 py-1.5 rounded-full">
                  <Text size="sm" bold className="text-primary-foreground uppercase tracking-wider">
                    {isGuest ? "Skrining Mandiri" : "Asesmen Klinis Awal"}
                  </Text>
                </Box>
                <Text size="sm" className="text-primary-foreground/80 font-medium">
                  Mode Pratinjau
                </Text>
              </HStack>

              <VStack space="xs" className="my-2">
                <Text size="3xl" bold className="text-primary-foreground">
                  10{" "}
                  <Text size="md" className="text-primary-foreground/80 font-normal">
                    / 20
                  </Text>
                </Text>
                <Heading size="md" bold className="text-white mt-0.5">
                  Indikasi Gejala Kecemasan Situasional
                </Heading>
              </VStack>

              {/* Gauge Meter */}
              <VStack space="xs" className="my-3">
                <Progress value={50} className="w-full bg-primary-foreground/20 h-2.5 rounded-full overflow-hidden">
                  <ProgressFilledTrack className="bg-warning h-full rounded-full" />
                </Progress>
                <HStack space="xs" className="justify-between pt-1.5">
                  <Text size="sm" className="text-primary-foreground/80 font-medium">
                    Minimal (0-4)
                  </Text>
                  <Text size="sm" bold className="text-warning">
                    Sedang (5-14)
                  </Text>
                  <Text size="sm" className="text-primary-foreground/80 font-medium">
                    Berat (15-20)
                  </Text>
                </HStack>
              </VStack>
            </Box>

            {/* Clinical Meaning */}
            <VStack space="xs">
              <Heading size="sm" bold className="text-foreground px-1">
                Penjelasan Kondisi Anda
              </Heading>
              <Box className="bg-card rounded-2xl p-4 border border-border">
                <HStack space="xs" className="items-center mb-2">
                  <Box className="w-2.5 h-2.5 rounded-full bg-primary" />
                  <Text size="sm" bold className="text-foreground font-bold">
                    Evaluasi Non-Stigmatisasi
                  </Text>
                </HStack>
                <Text size="sm" className="text-foreground leading-relaxed font-normal">
                  Skor evaluasi mengindikasikan beban stres psikologis dan gejala cemas situasional dalam 2 pekan terakhir. Kondisi ini adalah respon alami saat menghadapi tekanan dan dapat dipulihkan dengan panduan praktisi yang tepat.
                </Text>
              </Box>
            </VStack>

            {/* Recommended Steps */}
            <VStack space="xs">
              <Heading size="sm" bold className="text-foreground px-1">
                Langkah Pemulihan yang Dianjurkan
              </Heading>
              <VStack space="sm">
                <Pressable
                  onPress={handleAction}
                  className="bg-card rounded-2xl p-4 border border-border active:border-primary flex-row items-center gap-3.5"
                >
                  <Box className="w-11 h-11 rounded-xl bg-primary items-center justify-center">
                    <HeartPulse size={22} color="#FFFFFF" />
                  </Box>
                  <VStack space="xs" className="flex-1">
                    <Heading size="sm" bold className="text-foreground">
                      Konsultasi 1-on-1 dengan Psikolog
                    </Heading>
                    <Text size="sm" className="text-muted-foreground font-medium">
                      Bahas pemicu kecemasan dan dapatkan panduan penanganan yang terarah.
                    </Text>
                  </VStack>
                </Pressable>

                <Box className="bg-card rounded-2xl p-4 border border-border flex-row items-center gap-3.5">
                  <Box className="w-11 h-11 rounded-xl bg-muted items-center justify-center">
                    <Wind size={22} color="#4A3B6B" />
                  </Box>
                  <VStack space="xs" className="flex-1">
                    <Heading size="sm" bold className="text-foreground">
                      Latihan Relaksasi Napas 4-7-8
                    </Heading>
                    <Text size="sm" className="text-muted-foreground font-medium">
                      Tarik napas 4 detik, tahan 7 detik, hembuskan 8 detik untuk menstabilkan detak jantung.
                    </Text>
                  </VStack>
                </Box>

                <Box className="bg-card rounded-2xl p-4 border border-border flex-row items-center gap-3.5">
                  <Box className="w-11 h-11 rounded-xl bg-muted items-center justify-center">
                    <BookOpen size={22} color="#4A3B6B" />
                  </Box>
                  <VStack space="xs" className="flex-1">
                    <Heading size="sm" bold className="text-foreground">
                      Jurnal Perasaan Berkala
                    </Heading>
                    <Text size="sm" className="text-muted-foreground font-medium">
                      Catat pikiran pemicu rasa cemas untuk dipetakan pola perilakunya.
                    </Text>
                  </VStack>
                </Box>
              </VStack>
            </VStack>
          </VStack>
        )}
      </ScrollView>

      {/* Floating CTA */}
      <Box className="absolute bottom-0 left-0 right-0 bg-card border-t border-border px-5 py-3">
        <Button
          size="lg"
          onPress={handleAction}
          disabled={
            !isGuest &&
            (kycQuery.isLoading || kycStatus?.status === "PENDING")
          }
          className="w-full bg-primary h-12 rounded-2xl"
        >
          <ButtonText className="text-base font-bold text-primary-foreground">
            {isGuest
              ? "Masuk Akun untuk Simpan & Konsultasi"
              : !hasKycStatus
                ? kycQuery.isError
                  ? "Coba lagi memeriksa status"
                  : "Memeriksa status identitas…"
                : kycStatus.status === "PENDING"
                  ? "Verifikasi sedang ditinjau"
                  : isVerified
                    ? "Mulai Pencarian Psikolog"
                    : "Verifikasi identitas untuk melanjutkan"}
          </ButtonText>
          <ButtonIcon as={ArrowRight} color="#FFFFFF" />
        </Button>
        {!isGuest && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Pilih dokter manual"
            onPress={handleBrowseDoctors}
            className="mt-2 py-1 items-center justify-center active:opacity-70"
          >
            <Text size="sm" className="text-muted-foreground font-semibold">
              Atau pilih jadwal dokter manual
            </Text>
          </Pressable>
        )}
      </Box>

      {/* Modal Verifikasi Identitas KYC */}
      <Modal isOpen={kycModalOpen} onClose={() => setKycModalOpen(false)}>
        <ModalBackdrop />
        <ModalContent className="max-w-[92%] p-5 rounded-3xl bg-card border border-border">
          <ModalHeader className="pb-3 border-b border-border">
            <HStack space="sm" className="items-center">
              <Box className="w-10 h-10 rounded-xl bg-primary/10 items-center justify-center">
                <ShieldCheck size={22} color="#4A3B6B" />
              </Box>
              <VStack className="flex-1">
                <Heading size="md" bold className="text-foreground">
                  Verifikasi Identitas
                </Heading>
                <Text size="sm" className="text-muted-foreground">
                  Keamanan Rekam Medis
                </Text>
              </VStack>
              <ModalCloseButton />
            </HStack>
          </ModalHeader>
          <ModalBody className="py-4">
            <VStack space="sm">
              <Text size="sm" className="text-foreground leading-relaxed">
                Sebelum memulai pencocokan psikolog di sistem antrean, akun Anda membutuhkan verifikasi e-KTP.
              </Text>
              <Box className="bg-muted p-3.5 rounded-2xl border border-border">
                <Text size="sm" className="text-muted-foreground leading-relaxed">
                  Verifikasi foto e-KTP dan pindai wajah berlangsung sekitar 3 menit untuk menjamin keselamatan dan kepatuhan medis.
                </Text>
              </Box>
            </VStack>
          </ModalBody>
          <ModalFooter className="flex-col gap-2 pt-3 border-t border-border">
            <Button
              onPress={handleLaunchDidit}
              disabled={isKycLaunching}
              className="w-full bg-primary rounded-xl py-3"
            >
              {isKycLaunching ? (
                <ButtonSpinner color="#FFFFFF" />
              ) : (
                <ButtonText className="text-sm font-bold text-primary-foreground">
                  Mulai Verifikasi Sekarang
                </ButtonText>
              )}
            </Button>
            <Button
              variant="outline"
              onPress={() => setKycModalOpen(false)}
              className="w-full border-border rounded-xl"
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
