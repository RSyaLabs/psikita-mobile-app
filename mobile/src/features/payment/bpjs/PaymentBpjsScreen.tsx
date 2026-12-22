import { TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, Check, ShieldCheck } from "lucide-react-native";
import {
  Box,
  Button,
  ButtonText,
  Card,
  HStack,
  Heading,
  Pressable,
  ScrollView,
  Text,
  VStack,
} from "@/components/ui";
import { ErrorState, LoadingState, UnavailableState } from "@/components/common";
import { haptics } from "@/utils/haptics";
import { safeNavigateBack } from "@/utils/navigation";
import { ROUTES } from "@/constants/routes";
import { useBpjsPayment } from "./useBpjsPayment";

export default function PaymentBpjsScreen() {
  const {
    router,
    patientProfile,
    memberNumber,
    setMemberNumber,
    eligibilityMutation,
    bpjsCapability,
    canRequestEligibility,
    isSubmitting,
    canConfirmBpjs,
    prerequisitesLoading,
    prerequisitesError,
    requestUnavailable,
    handleRetry,
    handlePrerequisiteRetry,
    handleConfirmBpjs,
    eligibilityLabel,
  } = useBpjsPayment();

  const showDetails = !requestUnavailable && !prerequisitesLoading && !prerequisitesError;
  return (
    <SafeAreaView className="flex-1 bg-background">
      <Box className="bg-card px-5 py-3.5 border-b border-border flex-row items-center gap-3">
        <Pressable
          onPress={() => {
            haptics.light();
            safeNavigateBack(router, ROUTES.PATIENT.CHECKOUT);
          }}
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          className="p-1 -ml-1 active:opacity-70"
        >
          <ArrowLeft size={22} color="#262130" />
        </Pressable>
        <VStack space="xs">
          <Heading level={1} size="md" bold className="text-foreground">
            Validasi BPJS
          </Heading>
        </VStack>
      </Box>

      <ScrollView
        contentContainerStyle={{ paddingBottom: 140 }}
        showsVerticalScrollIndicator={false}
      >
        <VStack space="md" className="p-5">
          {bpjsCapability === "unavailable" ? (
            <UnavailableState
              label="Layanan BPJS belum tersedia"
              description="Penjaminan BPJS belum dapat digunakan untuk sesi ini."
            />
          ) : prerequisitesError ? (
            <ErrorState
              errorLabel="Data BPJS gagal dimuat"
              description="Data kepesertaan BPJS belum dapat dimuat saat ini."
              onRetry={handlePrerequisiteRetry}
            />
          ) : prerequisitesLoading ? (
            <LoadingState label="Memuat data kepesertaan BPJS" />
          ) : requestUnavailable ? (
            <UnavailableState
              label="Layanan BPJS belum tersedia"
              description="Buka sesi dengan tagihan BPJS untuk memeriksa kepesertaan."
            />
          ) : eligibilityMutation.isError ? (
            <ErrorState
              errorLabel="Pemeriksaan gagal"
              description="Status kepesertaan BPJS belum dapat diperiksa saat ini."
              onRetry={handleRetry}
            />
          ) : null}

          {showDetails && (
            <Card className="bg-card rounded-2xl p-4 border border-border gap-3">
              <Text bold className="text-foreground">Data kepesertaan BPJS</Text>
              <VStack space="xs" className="border-t border-border pt-2.5">
                <HStack space="md" className="items-center justify-between">
                  <Text size="sm" className="text-muted-foreground font-medium">
                    Nomor Kartu BPJS
                  </Text>
                  <TextInput
                    accessibilityLabel="Nomor kartu BPJS"
                    placeholder="13 digit"
                    keyboardType="number-pad"
                    maxLength={13}
                    editable={!isSubmitting}
                    value={memberNumber}
                    onChangeText={setMemberNumber}
                    className="text-foreground"
                  />
                </HStack>
                <HStack space="md" className="items-center justify-between">
                  <Text size="sm" className="text-muted-foreground font-medium">
                    NIK
                  </Text>
                  <Text size="sm" bold className="text-foreground">
                    {patientProfile?.nik
                      ? `${patientProfile.nik.slice(0, 6)}******${patientProfile.nik.slice(-4)}`
                      : "Belum tersedia"}
                  </Text>
                </HStack>
                <HStack space="md" className="items-center justify-between">
                  <Text size="sm" className="text-muted-foreground font-medium">
                    Faskes Tingkat 1
                  </Text>
                  <Text size="sm" bold className="text-foreground">
                    {patientProfile?.faskes1
                      ? `${patientProfile.faskes1} (Faskes 1)`
                      : "Belum tersedia"}
                  </Text>
                </HStack>
              </VStack>
              <HStack space="sm" className="items-center">
                <ShieldCheck size={20} color="#75618E" />
                <VStack space="xs" className="flex-1 min-w-0">
                  <Text size="sm" bold className="text-foreground">
                    Status kepesertaan
                  </Text>
                  <Text size="sm" className="text-muted-foreground">
                    {eligibilityLabel}
                  </Text>
                </VStack>
              </HStack>
              {!/^\d{13}$/.test(memberNumber) && (
                <Text size="sm" className="text-muted-foreground">Masukkan 13 digit nomor kartu BPJS.</Text>
              )}
              {canRequestEligibility &&
                !isSubmitting &&
                !eligibilityMutation.isError && (
                  <Button
                    size="sm"
                    variant="outline"
                    onPress={handleRetry}
                    className="border-border bg-card"
                  >
                    <ButtonText className="text-sm font-bold text-foreground">
                      {eligibilityMutation.isSuccess ? "Periksa Ulang" : "Periksa Kepesertaan"}
                    </ButtonText>
                  </Button>
                )}
              <Text size="sm" className="text-muted-foreground">
                Pemeriksaan kepesertaan belum memastikan biaya sesi ditanggung.
              </Text>
            </Card>
          )}
        </VStack>
      </ScrollView>

      {showDetails && canConfirmBpjs && (
        <Box className="absolute bottom-0 left-0 right-0 bg-card border-t border-border p-4">
          <Button size="lg" onPress={handleConfirmBpjs}
            className="w-full min-h-[50px] rounded-xl flex-row items-center justify-center gap-2 bg-primary">
            <Check size={16} color="#FFFFFF" />
            <ButtonText className="font-bold text-sm text-primary-foreground">Buka ruang konsultasi</ButtonText>
          </Button>
        </Box>
      )}
    </SafeAreaView>
  );
}
