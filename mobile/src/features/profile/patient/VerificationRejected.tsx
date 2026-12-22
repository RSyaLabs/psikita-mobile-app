import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, AlertCircle } from "lucide-react-native";
import { haptics } from "@/utils/haptics";
import { ROUTES } from "@/constants/routes";
import { Box, Text, Heading, VStack, HStack, Pressable, ScrollView, Button, ButtonText } from "@/components/ui";
import type { usePatientAccount } from "./usePatientAccount";

export function VerificationRejected({ router }: Pick<ReturnType<typeof usePatientAccount>,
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
          Verifikasi Belum Berhasil
        </Heading>
      </HStack>

      <ScrollView className="flex-1 px-5 py-8">
        <VStack space="xl" className="items-center">
          <Box className="w-20 h-20 rounded-full bg-rose-100 items-center justify-center">
            <AlertCircle size={44} color="#E11D48" />
          </Box>

          <VStack space="xs" className="items-center text-center">
            <Heading size="xl" bold className="text-[#262130] text-center">
              Verifikasi belum berhasil
            </Heading>
            <Text size="sm" className="text-[#75618E] text-center leading-relaxed">
              Kami belum bisa memverifikasi identitas Anda.
            </Text>
          </VStack>


          <VStack space="sm" className="w-full pt-4">
            <Button
              className="w-full bg-[#4A3B6B] rounded-xl py-3.5"
              onPress={() => {
                haptics.medium();
                router.replace({
                  pathname: ROUTES.PATIENT.PROFILE,
                  params: { kyc: "start" },
                } as any);
              }}
            >
              <ButtonText className="text-white font-semibold text-center text-base">
                Coba Lagi
              </ButtonText>
            </Button>

            <Button
              variant="outline"
              className="w-full border-[#EBE7E0] bg-white rounded-xl py-3.5"
              onPress={() => router.push(ROUTES.PATIENT.HELP as any)}
            >
              <ButtonText className="text-[#262130] font-semibold text-center text-base">
                Hubungi Tim Support
              </ButtonText>
            </Button>

            <Button
              variant="ghost"
              className="w-full py-2.5"
              onPress={() => router.replace(ROUTES.PATIENT.PROFILE)}
            >
              <ButtonText className="text-[#75618E] font-medium text-center text-sm">
                Kembali ke Akun
              </ButtonText>
            </Button>
          </VStack>
        </VStack>
      </ScrollView>
    </SafeAreaView>
  );
}
