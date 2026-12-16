import { KeyboardAvoidingView, Platform } from "react-native";
import { ROUTES } from "@/constants/routes";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChevronLeft, CheckCircle2 } from "lucide-react-native";
import { Box, Text, Heading, VStack, HStack, Pressable, Button, ButtonText, ScrollView } from "@/components/ui";
import { WEB_BASE_URL } from "@/api/client";
import { VerifyResetCode } from "./VerifyResetCode";
import { NewPasswordForm } from "./NewPasswordForm";
import { usePasswordReset } from "./usePasswordReset";

export default function ResetPasswordScreen() {
  const model = usePasswordReset();
  const { router, step, errorMsg, resendMsg, openUrl, handleBack } = model;

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 16,
            paddingBottom: 40,
            flexGrow: 1,
            justifyContent: "space-between",
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Box className="w-full max-w-[440px] md:max-w-[480px] self-center">
            {/* Clean Minimal Back Button (Wireframe MS4) */}
            <Box className="pb-4">
              <Pressable
                onPress={handleBack}
                accessibilityRole="button"
                accessibilityLabel="Kembali"
                className="w-10 h-10 -ml-2 items-center justify-center active:opacity-70"
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <ChevronLeft size={26} color="#262130" strokeWidth={2.2} />
              </Pressable>
            </Box>

            {/* Error & Feedback Banner */}
            {errorMsg && (
              <Box className="bg-destructive/10 border border-destructive/20 p-3.5 rounded-xl mb-4">
                <Text className="text-sm text-destructive font-medium leading-relaxed">
                  {errorMsg}
                </Text>
              </Box>
            )}

            {resendMsg && (
              <Box className="bg-primary/10 border border-primary/20 p-3.5 rounded-xl mb-4">
                <Text className="text-sm text-primary font-medium leading-relaxed">
                  {resendMsg}
                </Text>
              </Box>
            )}

            {step === "otp" && (
              /* ========================================================
               * WIREFRAME MS4: STANDALONE OTP SCREEN (6 DISCRETE DIGIT BOXES)
               * ======================================================== */
              <VerifyResetCode {...model} />
            )}

            {step === "new_password" && (
              /* ========================================================
               * STEP 2 (KHUSUS RESET SANDI): BUAT KATA SANDI BARU
               * ======================================================== */
              <NewPasswordForm {...model} />
            )}

            {step === "success" && (
              /* ========================================================
               * STEP 3: KATA SANDI BERHASIL DIPERBARUI
               * ======================================================== */
              <VStack
                space="lg"
                className="pt-8 items-center"
              >
                <Box className="w-16 h-16 rounded-full bg-primary/10 items-center justify-center">
                  <CheckCircle2 size={36} color="#4A3B6B" />
                </Box>
                <VStack space="sm" className="items-center">
                  <Heading
                    level={1}
                    size="2xl"
                    bold
                    className="text-foreground text-center"
                  >
                    Kata Sandi Diperbarui
                  </Heading>
                  <Text className="text-sm text-muted-foreground text-center leading-relaxed mt-1">
                    Kata sandi baru Anda telah berhasil disimpan. Silakan masuk menggunakan kata sandi baru.
                  </Text>
                </VStack>

                <VStack space="sm" className="w-full pt-4">
                  <Button
                    size="lg"
                    onPress={() => router.replace(ROUTES.AUTH.LOGIN as any)}
                    className="w-full h-[52px] rounded-xl bg-primary flex-row items-center justify-center"
                  >
                    <ButtonText className="text-primary-foreground font-bold text-base">
                      Masuk ke Akun Sekarang
                    </ButtonText>
                  </Button>
                </VStack>
              </VStack>
            )}
          </Box>

          {/* Dashed Legal Footer (Wireframe MS4) */}
          <VStack
            space="sm"
            className="w-full max-w-[440px] md:max-w-[480px] self-center items-center border-t border-dashed border-[#D6CFC7] pt-5 mt-12"
          >
            <Text className="text-sm text-muted-foreground text-center leading-relaxed">
              Dengan melanjutkan, Anda menyetujui{" "}
              <Text
                onPress={() => openUrl(`${WEB_BASE_URL}/syarat-layanan`)}
                className="text-sm text-primary font-bold underline"
              >
                Syarat Layanan
              </Text>{" "}
              dan{" "}
              <Text
                onPress={() => openUrl(`${WEB_BASE_URL}/kebijakan-privasi`)}
                className="text-sm text-primary font-bold underline"
              >
                Kebijakan Privasi
              </Text>
              .
            </Text>
            <HStack space="sm" className="items-center flex-wrap justify-center">
              <Text className="text-sm text-muted-foreground">English:</Text>
              <Text
                onPress={() => openUrl(`${WEB_BASE_URL}/en/terms-of-service`)}
                className="text-sm text-muted-foreground underline"
              >
                Terms of Service
              </Text>
              <Text className="text-sm text-muted-foreground">•</Text>
              <Text
                onPress={() => openUrl(`${WEB_BASE_URL}/en/privacy-policy`)}
                className="text-sm text-muted-foreground underline"
              >
                Privacy Policy
              </Text>
            </HStack>
          </VStack>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
