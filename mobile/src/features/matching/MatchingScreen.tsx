import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, Clock, ShieldAlert, WifiOff } from "lucide-react-native";
import {
  Box,
  Button,
  ButtonSpinner,
  ButtonText,
  Card,
  HStack,
  Heading,
  Pressable,
  ScrollView,
  Text,
  VStack,
} from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { safeNavigateBack } from "@/utils/navigation";
import { WaitingPanel } from "./WaitingPanel";
import { MatchedPanel } from "./MatchedPanel";
import { useMatching } from "./useMatching";

export default function MatchingScreen() {
  const model = useMatching();
  const {
    router,
    waitingRoom,
    isKycLaunching,
    isCancelling,
    is403Forbidden,
    emptyRoom,
    awaitingTicket,
    handleLaunchDidit,
    room,
    matchingDetail,
    ticketMatches,
    isMatched,
    closed,
    handleRestartTriage,
  } = model;

  const noTicket = emptyRoom && !awaitingTicket;
  const showStatus = waitingRoom.isError || emptyRoom;

  if (closed && ticketMatches && !waitingRoom.isError) {
    return (
      <SafeAreaView className="flex-1 bg-background items-center justify-center px-5 gap-4">
        <Text>Pencarian praktisi sudah berakhir.</Text>
        <Button isDisabled={isCancelling} onPress={handleRestartTriage}>
          <ButtonText>Mulai pencarian baru</ButtonText>
        </Button>
        <Button variant="outline" onPress={() => router.replace(ROUTES.PATIENT.DASHBOARD)}>
          <ButtonText>Kembali ke beranda</ButtonText>
        </Button>
      </SafeAreaView>
    );
  }

  if (room?.matchingRequestId && !waitingRoom.isError && !ticketMatches) {
    return (
      <SafeAreaView className="flex-1 bg-background items-center justify-center px-5 gap-4">
        <Text className="text-center mb-4">
          {matchingDetail.isFetching ? "Memeriksa antrean…" : "Antrean untuk konsultasi ini belum ditemukan."}
        </Text>
        <Button disabled={matchingDetail.isFetching || waitingRoom.isFetching} onPress={() => {
          void waitingRoom.refetch();
          void matchingDetail.refetch();
        }}>
          <ButtonText>Coba lagi</ButtonText>
        </Button>
        <Button variant="outline" onPress={() => router.replace(ROUTES.PATIENT.DASHBOARD)}>
          <ButtonText>Kembali ke beranda</ButtonText>
        </Button>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <Box className="w-full max-w-[640px] md:max-w-[720px] self-center flex-1">
        {/* Top Header */}
        <Box className="px-5 pt-3.5 pb-2 border-b border-border/70 bg-card">
          <HStack space="sm" className="items-center justify-between">
            <Pressable
              onPress={() => safeNavigateBack(router, ROUTES.PATIENT.DASHBOARD)}
              accessibilityRole="button"
              accessibilityLabel="Kembali"
              className="w-10 h-10 rounded-xl border border-border/80 bg-card items-center justify-center active:bg-muted"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <ArrowLeft size={20} color="#262130" strokeWidth={2} />
            </Pressable>
            <Heading size="md" bold className="text-foreground">
              {showStatus ? "Status pencarian" : isMatched ? "Praktisi ditemukan" : "Mencari praktisi"}
            </Heading>
            <Box className="w-10" />
          </HStack>
        </Box>

        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 20,
            paddingBottom: 40,
          }}
          showsVerticalScrollIndicator={false}
        >
          {/* Loading State */}
          {waitingRoom.isLoading && (
            <VStack space="md" className="items-center py-10">
              <Box className="w-24 h-24 rounded-full bg-primary/10 items-center justify-center mb-3 border border-primary/20">
                <Clock size={36} color="#4A3B6B" />
              </Box>
              <Heading size="lg" bold className="text-foreground text-center">
                Memeriksa Antrean
              </Heading>
              <Text size="sm" className="text-muted-foreground text-center px-4">
                Mengecek ketersediaan praktisi…
              </Text>
            </VStack>
          )}

          {/* Error State (Wireframe Screen 31: Status belum bisa diperbarui / 403 KYC / 404 Belum Mengantre) */}
          {showStatus && (
            <Card className="bg-card rounded-xl p-5 border border-border/80 shadow-xs gap-3 my-4">
              <HStack space="sm" className="items-center">
                {is403Forbidden ? (
                  <ShieldAlert size={22} color="#DC2626" />
                ) : noTicket ? (
                  <Clock size={22} color="#4A3B6B" />
                ) : (
                  <WifiOff size={22} color="#D97706" />
                )}
                <Heading size="sm" bold className="text-foreground">
                  {is403Forbidden
                    ? "Verifikasi Identitas Diperlukan"
                    : noTicket
                      ? "Belum Ada Pencarian Aktif"
                      : awaitingTicket ? "Menunggu antrean" : "Status belum bisa diperbarui"}
                </Heading>
              </HStack>
              <Text size="sm" className="text-muted-foreground leading-relaxed">
                {is403Forbidden
                  ? "Layanan pencocokan praktisi memerlukan akun yang terverifikasi. Selesaikan verifikasi identitas e-KTP untuk masuk ke antrean."
                  : noTicket
                    ? "Belum ada pencarian aktif. Jawab beberapa pertanyaan untuk memulai konsultasi."
                    : awaitingTicket ? "Jawaban sudah dikirim. Periksa lagi sebentar tanpa mengisi ulang." : "Periksa kembali status pencarian sebelum mengirim jawaban baru."}
              </Text>

              {is403Forbidden ? (
                <Button
                  size="sm"
                  onPress={handleLaunchDidit}
                  disabled={isKycLaunching}
                  className="mt-2 rounded-xl bg-primary py-2.5 h-11 flex-row items-center justify-center shadow-xs"
                >
                  {isKycLaunching ? (
                    <ButtonSpinner color="#FFFFFF" />
                  ) : (
                    <ButtonText className="text-primary-foreground font-bold text-sm">
                      Mulai Verifikasi Sekarang
                    </ButtonText>
                  )}
                </Button>
              ) : noTicket ? (
                <Button
                  size="sm"
                  onPress={() => router.push(ROUTES.PATIENT.TRIAGE as never)}
                  className="mt-2 rounded-xl bg-primary py-2.5 h-11 flex-row items-center justify-center shadow-xs"
                >
                  <ButtonText className="text-primary-foreground font-bold text-sm">
                    Mulai Triase Sekarang
                  </ButtonText>
                </Button>
              ) : (
                <Button
                  variant="default"
                  size="sm"
                  onPress={() => waitingRoom.refetch()}
                  className="mt-2 rounded-xl bg-primary h-11 flex-row items-center justify-center shadow-xs"
                >
                  <ButtonText className="text-primary-foreground font-bold text-sm">
                    Periksa lagi
                  </ButtonText>
                </Button>
              )}
            </Card>
          )}

          {/* Searching / Waiting Room State (Wireframe Screen 29) */}
          {((!waitingRoom.isLoading && !showStatus)) && !isMatched && (
            <WaitingPanel {...model} />
          )}

          {((!waitingRoom.isLoading && !showStatus && isMatched)) && (
            <MatchedPanel {...model} />
          )}
        </ScrollView>
      </Box>
    </SafeAreaView>
  );
}
