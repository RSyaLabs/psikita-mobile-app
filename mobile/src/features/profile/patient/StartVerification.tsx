import { Alert, Linking } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ShieldCheck, ArrowLeft } from "lucide-react-native";
import { WEB_BASE_URL } from "@/api/http/url";
import { haptics } from "@/utils/haptics";
import { ROUTES } from "@/constants/routes";
import { Box, Text, Heading, VStack, HStack, Pressable, ScrollView, Button, ButtonText } from "@/components/ui";
import type { usePatientAccount } from "./usePatientAccount";

export function StartVerification({ router, isKycStarting, handleStartRealKyc }: Pick<ReturnType<typeof usePatientAccount>,
  "router" | "isKycStarting" | "handleStartRealKyc"
>) {
  return (
    <SafeAreaView className="flex-1 bg-[#FAF8F5]">
      <HStack space="sm" className="items-center px-4 py-3 border-b border-[#EBE7E0]">
        <Pressable
          onPress={() => router.replace(ROUTES.PATIENT.PROFILE)}
          className="p-2 -ml-2 rounded-full active:bg-black/5"
        >
          <ArrowLeft size={22} color="#262130" />
        </Pressable>
        <Heading size="md" bold className="text-[#262130]">
          Verifikasi Identitas
        </Heading>
      </HStack>

      <ScrollView className="flex-1 px-5 py-6">
        <VStack space="lg" className="items-center">
          <Box className="w-20 h-20 rounded-full bg-[#4A3B6B]/10 items-center justify-center">
            <ShieldCheck size={40} color="#4A3B6B" />
          </Box>

          <VStack space="xs" className="items-center text-center">
            <Heading size="xl" bold className="text-[#262130] text-center">
              Verifikasi identitas Anda
            </Heading>
            <Text size="sm" className="text-[#75618E] text-center leading-relaxed">
              Anda akan diminta foto e-KTP dan selfie wajah.
            </Text>
          </VStack>

          {/* SIAPKAN Box */}
          <Box className="w-full bg-white p-5 rounded-2xl border border-[#EBE7E0] shadow-xs">
            <Text size="sm" bold className="text-[#75618E] uppercase tracking-wider mb-3">
              SIAPKAN
            </Text>
            <VStack space="sm">
              <HStack space="sm" className="items-start">
                <Text className="text-[#4A3B6B] font-bold">•</Text>
                <Text size="sm" className="text-[#262130] flex-1 leading-normal">
                  Dokumen identitas asli milik Anda (cth: e-KTP)
                </Text>
              </HStack>
              <HStack space="sm" className="items-start">
                <Text className="text-[#4A3B6B] font-bold">•</Text>
                <Text size="sm" className="text-[#262130] flex-1 leading-normal">
                  Ruangan dengan cahaya cukup
                </Text>
              </HStack>
              <HStack space="sm" className="items-start">
                <Text className="text-[#4A3B6B] font-bold">•</Text>
                <Text size="sm" className="text-[#262130] flex-1 leading-normal">
                  Wajah terlihat jelas, tanpa masker atau kacamata hitam
                </Text>
              </HStack>
              <HStack space="sm" className="items-start">
                <Text className="text-[#4A3B6B] font-bold">•</Text>
                <Text size="sm" className="text-[#262130] flex-1 leading-normal">
                  Izinkan akses kamera saat diminta
                </Text>
              </HStack>
            </VStack>
          </Box>

          <Text size="sm" className="text-[#75618E] text-center leading-relaxed px-4">
            Pelajari cara data identitas Anda digunakan.{" "}
            <Text
              size="sm"
              accessibilityRole="link"
              onPress={() => {
                haptics.light();
                void Linking.openURL(`${WEB_BASE_URL}/en/privacy-policy`).catch(() => {
                  Alert.alert("Tidak Dapat Membuka Tautan", "Silakan kunjungi seraphany.id/en/privacy-policy");
                });
              }}
              className="text-primary font-semibold underline"
            >
              Baca Kebijakan Privasi (English)
            </Text>
            .
          </Text>

          <VStack space="sm" className="w-full pt-4 pb-8">
            <Button
              className="w-full bg-[#4A3B6B] rounded-xl py-3.5 shadow-sm"
              disabled={isKycStarting}
              onPress={() => {
                haptics.medium();
                void handleStartRealKyc();
              }}
            >
              <ButtonText className="text-white font-semibold text-center text-base">
                Mulai Verifikasi
              </ButtonText>
            </Button>

            <Button
              variant="outline"
              className="w-full border-[#EBE7E0] bg-white rounded-xl py-3.5"
              onPress={() => router.replace(ROUTES.PATIENT.PROFILE)}
            >
              <ButtonText className="text-[#262130] font-semibold text-center text-base">
                Nanti saja
              </ButtonText>
            </Button>
          </VStack>
        </VStack>
      </ScrollView>
    </SafeAreaView>
  );
}
