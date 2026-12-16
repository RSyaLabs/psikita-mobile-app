import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, CheckCircle2 } from "lucide-react-native";
import { ROUTES } from "@/constants/routes";
import { Box, Text, Heading, VStack, HStack, Pressable, ScrollView, Button, ButtonText } from "@/components/ui";
import type { usePatientAccount } from "./usePatientAccount";

export function VerificationApproved({ router }: Pick<ReturnType<typeof usePatientAccount>,
  "router"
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
          Verifikasi Berhasil
        </Heading>
      </HStack>

      <ScrollView className="flex-1 px-5 py-8">
        <VStack space="xl" className="items-center">
          <Box className="w-20 h-20 rounded-full bg-emerald-100 items-center justify-center">
            <CheckCircle2 size={44} color="#059669" />
          </Box>

          <VStack space="xs" className="items-center text-center">
            <Heading size="xl" bold className="text-[#262130] text-center">
              Identitasmu terverifikasi
            </Heading>
            <Text size="sm" className="text-[#75618E] text-center leading-relaxed">
              Terima kasih, verifikasi identitasmu berhasil. Layanan konsultasi dan matching psikolog kini aktif penuh.
            </Text>
          </VStack>

          <VStack space="sm" className="w-full pt-6">
            <Button
              className="w-full bg-[#4A3B6B] rounded-xl py-3.5"
              onPress={() => router.push(ROUTES.PATIENT.DASHBOARD as any)}
            >
              <ButtonText className="text-white font-semibold text-center text-base">
                Ke Beranda
              </ButtonText>
            </Button>

            <Button
              variant="outline"
              className="w-full border-[#EBE7E0] bg-white rounded-xl py-3.5"
              onPress={() => router.replace(ROUTES.PATIENT.PROFILE)}
            >
              <ButtonText className="text-[#262130] font-semibold text-center text-base">
                Kembali ke Akun
              </ButtonText>
            </Button>
          </VStack>
        </VStack>
      </ScrollView>
    </SafeAreaView>
  );
}
