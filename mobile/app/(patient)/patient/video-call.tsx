import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, ButtonText, Heading, ScrollView, Text } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { patientDestination } from "@/features/notifications/patientDestination";

// Legacy links do not carry authority to open a room or start the camera.
export default function LegacyCallLink() {
  const router = useRouter();
  const { consultationId } = useLocalSearchParams<{ consultationId?: string }>();
  const target = patientDestination({
    entityType: "CONSULTATION",
    entityId: typeof consultationId === "string" ? consultationId : undefined,
    data: { action: "OPEN_CHAT" },
  });
  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 24, gap: 16 }}>
        <Heading size="xl">Panggilan video</Heading>
        <Text>Buka sesi yang sedang berlangsung, lalu pilih Panggilan video di ruang konsultasi.</Text>
        <Button className="min-h-[48px]" onPress={() => router.replace(target?.href ?? ROUTES.PATIENT.HISTORY)}>
          <ButtonText>{target?.label ?? "Buka daftar sesi"}</ButtonText>
        </Button>
        <Button className="min-h-[48px]" variant="outline" onPress={() => router.replace(ROUTES.PATIENT.DASHBOARD)}>
          <ButtonText>Kembali ke Beranda</ButtonText>
        </Button>
      </ScrollView>
    </SafeAreaView>
  );
}
