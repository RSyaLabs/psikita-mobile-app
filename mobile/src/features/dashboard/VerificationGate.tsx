import { ShieldCheck, Lock } from "lucide-react-native";
import { Box, Text, Heading, VStack, HStack, Pressable, Button, ButtonText } from "@/components/ui";
import { haptics } from "@/utils/haptics";
import { ROUTES } from "@/constants/routes";
import type { useDashboard } from "./useDashboard";

export function VerificationGate({ router, setKycModalOpen }: Pick<ReturnType<typeof useDashboard>,
  "router" | "setKycModalOpen"
>) {
  return (
    <VStack space="lg" className="pt-1">
      {/* Gate Card */}
      <Box className="rounded-xl bg-card border-[2px] border-border/90 p-5 shadow-sm">
        <VStack space="md">
          <HStack space="sm" className="items-center">
            <Box className="w-10 h-10 rounded-xl bg-primary/10 items-center justify-center">
              <ShieldCheck size={22} color="#4A3B6B" />
            </Box>
            <Heading
              level={2}
              size="lg"
              bold
              className="text-foreground flex-1 tracking-tight"
            >
              Verifikasi identitas dulu
            </Heading>
          </HStack>

          <Text className="text-sm text-muted-foreground leading-relaxed">
            Siapkan e-KTP dan cari tempat dengan cahaya cukup.
          </Text>

          <Button
            size="lg"
            onPress={() => {
              haptics.medium();
              setKycModalOpen(true);
            }}
            className="w-full h-[52px] rounded-xl bg-primary active:opacity-90 flex-row items-center justify-center shadow-sm"
          >
            <ButtonText className="text-primary-foreground font-bold text-base">
              Verifikasi Sekarang
            </ButtonText>
          </Button>

          <Button
            variant="outline"
            size="lg"
            onPress={() => {
              haptics.selection();
              router.push(ROUTES.PATIENT.ONBOARDING as any);
            }}
            className="w-full h-[48px] rounded-xl border-border bg-card active:bg-muted flex-row items-center justify-center"
          >
            <ButtonText className="text-foreground font-semibold text-sm">
              Lengkapi Data & Verifikasi Bersama
            </ButtonText>
          </Button>

          <Text className="text-sm text-muted-foreground text-center">
            Verifikasi e-KTP dan data profil dapat dilakukan bersama agar akun langsung aktif.
          </Text>
        </VStack>
      </Box>

      {/* Locked Features Preview (Wireframe BR1) */}
      <VStack space="xs" className="pt-2">
        <Text className="text-sm font-bold text-muted-foreground uppercase tracking-wider mb-1">
          SETELAH TERVERIFIKASI
        </Text>
        <Box className="rounded-xl bg-card border border-dashed border-border/80 overflow-hidden divide-y divide-dashed divide-border/80">
          {[
            { label: "Mulai konsultasi", target: "konsultasi" },
            { label: "Tes mandiri", target: "tes mandiri" },
            { label: "Feed komunitas", target: "feed komunitas" },
            { label: "Riwayat & hasil", target: "riwayat & hasil" },
          ].map((item, idx) => (
            <Pressable
              key={idx}
              onPress={() => {
                haptics.light();
                setKycModalOpen(true);
              }}
              className="flex-row items-center justify-between p-4 active:bg-muted/50"
            >
              <Text className="text-base text-muted-foreground font-medium">
                {item.label}
              </Text>
              <Box className="w-7 h-7 rounded-lg bg-muted items-center justify-center">
                <Lock size={15} color="#8C829D" />
              </Box>
            </Pressable>
          ))}
        </Box>
      </VStack>
    </VStack>
  );
}
