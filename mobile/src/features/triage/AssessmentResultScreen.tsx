import { SafeAreaView } from "react-native-safe-area-context";
import { ChevronLeft, ArrowRight, ShieldCheck } from "lucide-react-native";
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
  ScrollView,
  Text,
  VStack,
  Modal,
  ModalBackdrop,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
} from "@/components/ui";
import { ASSESSMENT_UNAVAILABLE_MESSAGE } from "@/clinical/assessment";
import { useAssessmentResult } from "./useAssessmentResult";

function formatServerDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Tanggal belum tersedia"
    : date.toLocaleDateString("id-ID");
}

export default function AssessmentResultScreen() {
  const {
    normalizedTriageId,
    kycModalOpen,
    setKycModalOpen,
    isKycLaunching,
    assessmentQuery,
    result,
    handleLaunchDidit,
    handleBack,
    handleHistory,
    handleAction,
  } = useAssessmentResult();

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
        {result ? (
          <VStack space="sm" className="mt-2">
            <Card className="bg-card rounded-3xl p-5 border border-border gap-3">
              <HStack space="sm" className="items-center justify-between">
                <Badge
                  variant="outline"
                  className="bg-muted border-border rounded-full px-3 py-1"
                >
                  <BadgeText className="text-sm font-semibold text-foreground">
                    {result.assessmentType === "SELF_ASSESSMENT" ? "Asesmen mandiri" : "Asesmen praktisi"}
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
                {result.level === "RED" ? "Perlu perhatian segera" : result.level === "YELLOW" ? "Perlu perhatian" : "Risiko rendah"}
              </Text>
              {result.hasRedFlags && (
                <Text size="sm" className="text-destructive">
                  Terdeteksi tanda perlu perhatian khusus. Tindakan berikutnya mengikuti
                  protokol layanan.
                </Text>
              )}
            </Card>
          </VStack>
        ) : assessmentQuery.isFetching ? (
          <Text>Memuat hasil asesmen…</Text>
        ) : (
          <VStack space="md">
            <Text>{ASSESSMENT_UNAVAILABLE_MESSAGE}</Text>
            <Button onPress={handleHistory}>
              <ButtonText>Buka riwayat tes mandiri</ButtonText>
            </Button>
            {normalizedTriageId && (
              <Button onPress={() => void assessmentQuery.refetch()}>
                <ButtonText>Coba lagi</ButtonText>
              </Button>
            )}
          </VStack>
        )}
      </ScrollView>

      {result && <Box className="absolute bottom-0 left-0 right-0 bg-card border-t border-border px-5 py-3">
        <Button
          size="lg"
          onPress={handleAction}
          className="w-full bg-primary h-12 rounded-2xl"
        >
          <ButtonText className="text-base font-bold text-primary-foreground">
            Lihat status pencarian
          </ButtonText>
          <ButtonIcon as={ArrowRight} color="#FFFFFF" />
        </Button>
      </Box>}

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
                Verifikasi identitas Anda dengan e-KTP sebelum memulai konsultasi.
              </Text>
              <Box className="bg-muted p-3.5 rounded-2xl border border-border">
                <Text size="sm" className="text-muted-foreground leading-relaxed">
                  Siapkan e-KTP dan pilih tempat yang terang untuk memindai wajah.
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
