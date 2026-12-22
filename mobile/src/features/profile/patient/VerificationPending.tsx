import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, CheckCircle2, Clock } from "lucide-react-native";
import { ROUTES } from "@/constants/routes";
import { Box, Text, Heading, VStack, HStack, Pressable, ScrollView, Button, ButtonText } from "@/components/ui";
import type { usePatientAccount } from "./usePatientAccount";

export function VerificationPending({ router }: Pick<ReturnType<typeof usePatientAccount>,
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
          Verifikasi Sedang Ditinjau
        </Heading>
      </HStack>

      <ScrollView className="flex-1 px-5 py-8">
        <VStack space="xl" className="items-center">
          <Box className="w-20 h-20 rounded-full bg-[#E8AF38]/15 items-center justify-center">
            <Clock size={40} color="#D97706" />
          </Box>

          <VStack space="xs" className="items-center text-center">
            <Heading size="xl" bold className="text-[#262130] text-center">
              Verifikasi sedang ditinjau
            </Heading>
            <Text size="sm" className="text-[#75618E] text-center leading-relaxed">
              Dokumen Anda sudah kami terima.
            </Text>
          </VStack>

          {/* Steps Timeline Card */}
          <Box className="w-full bg-white p-5 rounded-2xl border border-[#EBE7E0] shadow-xs">
            <VStack space="md">
              <HStack space="sm" className="items-center">
                <Box className="w-8 h-8 rounded-full bg-emerald-100 items-center justify-center">
                  <CheckCircle2 size={18} color="#059669" />
                </Box>
                <Text size="sm" bold className="text-[#262130]">
                  1. Dokumen diterima
                </Text>
              </HStack>

              <HStack space="sm" className="items-center">
                <Box className="w-8 h-8 rounded-full bg-amber-100 items-center justify-center">
                  <Text size="sm" bold className="text-amber-800">
                    2
                  </Text>
                </Box>
                <Text size="sm" bold className="text-amber-800">
                  Peninjauan · sedang berlangsung
                </Text>
              </HStack>

              <HStack space="sm" className="items-center">
                <Box className="w-8 h-8 rounded-full bg-gray-100 items-center justify-center">
                  <Text size="sm" bold className="text-gray-500">
                    3
                  </Text>
                </Box>
                <Text size="sm" className="text-gray-500 font-medium">
                  Hasil dikabarkan
                </Text>
              </HStack>
            </VStack>
          </Box>

          <Text size="sm" className="text-[#75618E] text-center leading-relaxed px-4">
            Anda bisa memeriksa hasil verifikasi di halaman akun.
          </Text>

          <Button
            className="w-full bg-[#4A3B6B] rounded-xl py-3.5 mt-4"
            onPress={() => router.replace(ROUTES.PATIENT.PROFILE)}
          >
            <ButtonText className="text-white font-semibold text-center text-base">
              Kembali ke Akun
            </ButtonText>
          </Button>
        </VStack>
      </ScrollView>
    </SafeAreaView>
  );
}
