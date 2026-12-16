import { Clock, Sparkles, ShieldCheck, UserCheck, CheckCircle2 } from "lucide-react-native";
import {
  Box,
  Button,
  ButtonSpinner,
  ButtonText,
  Card,
  HStack,
  Heading,
  Text,
  VStack,
  Badge,
  BadgeText,
} from "@/components/ui";
import { haptics } from "@/utils/haptics";
import type { useMatching } from "./useMatching";

export function WaitingPanel({ waitingRoom, isCancelling, handleCancelMatching, room, ticketMatches }: Pick<ReturnType<typeof useMatching>,
  "waitingRoom" | "isCancelling" | "handleCancelMatching" | "room" | "ticketMatches"
>) {
  const queued = ticketMatches && room?.status === "WAITING_ROOM";
  return (
    <VStack space="lg" className="items-center py-4">
      {/* Visual Pulse */}
      <Box className="w-36 h-36 rounded-full bg-primary/10 items-center justify-center border-4 border-primary/20 my-2">
        <Box className="w-24 h-24 rounded-full bg-primary/20 items-center justify-center border-2 border-primary/30">
          <Sparkles size={38} color="#4A3B6B" />
        </Box>
      </Box>

      <VStack space="xs" className="items-center px-2">
        <Badge
          variant="outline"
          className="bg-primary/10 border-primary/30 rounded-lg px-3 py-1 mb-1.5"
        >
          <BadgeText className="text-sm font-bold text-primary">
            MENCARI PRAKTISI
          </BadgeText>
        </Badge>
        <Heading size="xl" bold className="text-foreground text-center">
          Kami sedang mencari praktisi
        </Heading>
        <Text size="sm" className="text-muted-foreground text-center mt-1 leading-relaxed">
          Status pencarian diperbarui otomatis. Kamu juga bisa memeriksanya dari Beranda.
        </Text>
      </VStack>

      {/* Progress Stepper (Wireframe Screen 29) */}
      <Card className="w-full bg-card rounded-xl p-4 border border-border/80 shadow-xs gap-3 mt-1">
        <HStack space="sm" className="items-center">
          <CheckCircle2 size={16} color="#16A34A" />
          <Text size="sm" className="text-foreground font-semibold">
            Jawaban diterima
          </Text>
        </HStack>
        <HStack space="sm" className="items-center">
          <Box className="w-4 h-4 rounded-full bg-primary/20 items-center justify-center">
            <Box className="w-2 h-2 rounded-full bg-primary" />
          </Box>
          <Text size="sm" className="text-primary font-bold">
            Mencari praktisi yang tersedia
          </Text>
        </HStack>
        <HStack space="sm" className="items-center">
          <Box className="w-4 h-4 rounded-full border border-border/80" />
          <Text size="sm" className="text-muted-foreground font-medium">
            Praktisi menerima kasus
          </Text>
        </HStack>
        <HStack space="sm" className="items-center">
          <Box className="w-4 h-4 rounded-full border border-border/80" />
          <Text size="sm" className="text-muted-foreground font-medium">
            Pembayaran
          </Text>
        </HStack>
        <HStack space="sm" className="items-center">
          <Box className="w-4 h-4 rounded-full border border-border/80" />
          <Text size="sm" className="text-muted-foreground font-medium">
            Sesi dimulai
          </Text>
        </HStack>
      </Card>

      {/* Status Queue Card */}
      <Card className="w-full bg-card rounded-xl p-4 border border-border/80 shadow-xs gap-3">
        <HStack space="md" className="items-center justify-between pb-2 border-b border-border/70">
          <HStack space="sm" className="items-center">
            <Clock size={18} color="#4A3B6B" />
            <Text size="sm" className="text-foreground font-medium">
              Estimasi Waktu Tunggu
            </Text>
          </HStack>
          <Text size="sm" bold className="text-primary font-bold">
            {queued && room.estimatedWaitSeconds != null && room.estimatedWaitSeconds > 0
              ? `Sekitar ${Math.ceil(room.estimatedWaitSeconds / 60)} menit`
              : "Belum tersedia"}
          </Text>
        </HStack>

        <HStack space="md" className="items-center justify-between">
          <HStack space="sm" className="items-center">
            <UserCheck size={18} color="#4A3B6B" />
            <Text size="sm" className="text-foreground font-medium">
              Posisi Antrean
            </Text>
          </HStack>
          <Badge
            variant="outline"
            className="bg-muted border-border/80 rounded-lg px-2.5 py-0.5"
          >
            <BadgeText className="text-sm font-bold text-foreground">
              {queued && room.position != null && room.position > 0 ? `#${room.position}` : "Belum tersedia"}
            </BadgeText>
          </Badge>
        </HStack>
      </Card>

      {/* Privacy Assurance */}
      <Card className="w-full bg-card rounded-xl p-3.5 border border-border/80 shadow-xs flex-row items-center gap-3">
        <ShieldCheck size={20} color="#4A3B6B" />
        <Text size="sm" className="text-muted-foreground flex-1 font-medium leading-snug">
          Identitas dan jawabanmu tersimpan privat sesuai etika kerahasiaan psikologi.
        </Text>
      </Card>

      {/* Refresh + Cancel Actions */}
        <Button
          variant="default"
          size="lg"
          disabled={waitingRoom.isFetching}
          onPress={() => {
            haptics.light();
            void waitingRoom.refetch();
          }}
          className="w-full mt-2 rounded-xl bg-primary h-12 flex-row items-center justify-center"
        >
          {waitingRoom.isFetching ? (
            <ButtonSpinner color="#FFFFFF" />
          ) : (
            <ButtonText className="text-primary-foreground font-bold text-sm">
              Periksa status pencarian
            </ButtonText>
          )}
        </Button>

      <Button
        variant="outline"
        size="lg"
        disabled={isCancelling || !ticketMatches}
        onPress={handleCancelMatching}
        className="w-full mt-2 rounded-xl border-border/80 bg-card h-12 flex-row items-center justify-center"
      >
        {isCancelling ? (
          <ButtonSpinner color="#4A3B6B" />
        ) : (
          <ButtonText className="text-foreground font-semibold text-sm">
            Batalkan Pencarian
          </ButtonText>
        )}
      </Button>
    </VStack>
  );
}
