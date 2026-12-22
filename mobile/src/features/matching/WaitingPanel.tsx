import { Clock, Sparkles, ShieldCheck, UserCheck } from "lucide-react-native";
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
} from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import type { useMatching } from "./useMatching";

export function WaitingPanel({ router, isCancelling, handleCancelMatching, room, ticketMatches }: Pick<ReturnType<typeof useMatching>,
  "router" | "isCancelling" | "handleCancelMatching" | "room" | "ticketMatches"
>) {
  const queued = ticketMatches && room?.status === "WAITING_ROOM";
  const wait = queued ? room.estimatedWaitSeconds : 0;
  const position = queued ? room.position : 0;
  return (
    <VStack space="lg" className="items-center py-4">
      {/* Visual Pulse */}
      <Box className="w-20 h-20 rounded-full bg-primary/10 items-center justify-center border-4 border-primary/20 my-2">
        <Box className="w-14 h-14 rounded-full bg-primary/20 items-center justify-center border-2 border-primary/30">
          <Sparkles size={26} color="#4A3B6B" />
        </Box>
      </Box>

      <VStack space="xs" className="items-center px-2">
        <Heading size="xl" bold className="text-foreground text-center">
          Mencari praktisi…
        </Heading>
        <Text size="sm" className="text-muted-foreground text-center mt-1 leading-relaxed">
          Status diperbarui otomatis. Anda bisa kembali ke Beranda.
        </Text>
      </VStack>

      {queued && (
        <Card className="w-full rounded-xl p-4 bg-primary/5 gap-3">
          {wait > 0 && (
            <HStack space="sm" className="items-center">
              <Clock size={18} color="#4A3B6B" />
              <Text className="flex-1 text-foreground">Perkiraan tunggu {Math.ceil(wait / 60)} menit</Text>
            </HStack>
          )}
          {position > 0 && (
            <HStack space="sm" className="items-center">
              <UserCheck size={18} color="#4A3B6B" />
              <Text className="flex-1 text-foreground">Posisi antrean {position}</Text>
            </HStack>
          )}
          {!(wait > 0 || position > 0) && (
            <Text className="text-foreground text-center">Estimasi belum tersedia.</Text>
          )}
        </Card>
      )}
      <HStack space="sm" className="items-center px-2">
        <ShieldCheck size={20} color="#4A3B6B" />
        <Text size="sm" className="text-muted-foreground flex-1">
          Identitas Anda dirahasiakan sampai kasus diterima.
        </Text>
      </HStack>

      <Button
        variant="default"
        size="lg"
        disabled={isCancelling}
        onPress={() => router.replace(ROUTES.PATIENT.DASHBOARD)}
        className="w-full rounded-xl min-h-[48px] h-auto py-3"
      >
        <ButtonText className="text-primary-foreground">Kembali ke Beranda</ButtonText>
      </Button>

      <Button
        variant="link"
        size="lg"
        accessibilityLabel="Batalkan pencarian"
        disabled={isCancelling || !ticketMatches}
        onPress={handleCancelMatching}
        className="w-full mt-2 rounded-xl min-h-[48px] flex-row items-center justify-center"
      >
        {isCancelling ? (
          <ButtonSpinner color="#4A3B6B" />
        ) : (
          <ButtonText className="text-foreground font-semibold text-sm">
            Batalkan pencarian
          </ButtonText>
        )}
      </Button>
    </VStack>
  );
}
