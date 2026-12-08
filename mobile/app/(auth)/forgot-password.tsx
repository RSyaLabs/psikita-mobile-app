import React, { useState, useEffect } from "react";
import { KeyboardAvoidingView, Platform, Linking } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { ROUTES } from "@/constants/routes";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChevronLeft, Mail, RotateCcw } from "lucide-react-native";
import {
  Box,
  Text,
  Heading,
  VStack,
  HStack,
  Pressable,
  Button,
  ButtonText,
  ButtonSpinner,
  Input,
  InputField,
  FormControl,
  FormControlLabel,
  FormControlLabelText,
  ScrollView,
} from "@/components/ui";
import { haptics } from "@/utils/haptics";
import { useRequestOtp, useForgotPassword } from "@/hooks/useApiQueries";
import { ApiError, WEB_BASE_URL } from "@/api/client";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string; email?: string }>();
  const initialMode = params.mode === "otp" ? "otp" : "reset";
  const [mode, setMode] = useState<"otp" | "reset">(initialMode);

  const requestOtpMutation = useRequestOtp();
  const forgotPasswordMutation = useForgotPassword();
  const [email, setEmail] = useState(params.email ?? "");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resetEmailSent, setResetEmailSent] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    setMode(params.mode === "otp" ? "otp" : "reset");
    setResetEmailSent(null);
  }, [params.mode]);

  useEffect(() => {
    if (params.email) {
      setEmail(params.email);
    }
  }, [params.email]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const isResetMode = mode === "reset";
  const isLoading = isResetMode
    ? forgotPasswordMutation.isPending
    : requestOtpMutation.isPending;

  const handleSubmit = async () => {
    haptics.medium();
    setErrorMsg(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg("Masukkan alamat email yang valid.");
      haptics.error();
      return;
    }

    try {
      if (isResetMode) {
        // Wireframe MS6 -> MS7: POST /auth/password/forgot -> Cek Emailmu
        await forgotPasswordMutation.mutateAsync(trimmedEmail);
        haptics.success();
        setResetEmailSent(trimmedEmail);
        setCountdown(30);
        return;
      }

      // Wireframe MS3 -> MS4: OTP Login uses /auth/otp/request -> 6-digit OTP entry
      await requestOtpMutation.mutateAsync({ email: trimmedEmail });
      haptics.success();
      router.push({
        pathname: ROUTES.AUTH.RESET_PASSWORD,
        params: {
          email: trimmedEmail,
          mode: "otp",
        },
      } as any);
    } catch (err: unknown) {
      haptics.error();
      if (err instanceof ApiError) {
        setErrorMsg(
          err.message ||
            (isResetMode
              ? "Gagal mengirimkan tautan reset kata sandi."
              : "Gagal mengirimkan kode OTP verifikasi."),
        );
      } else {
        setErrorMsg("Terjadi kendala jaringan. Periksa koneksi internet Anda lalu coba lagi.");
      }
    }
  };

  const openUrl = (url: string) => {
    haptics.light();
    Linking.openURL(url).catch(() => {});
  };

  const handleBack = () => {
    haptics.light();
    if (resetEmailSent) {
      setResetEmailSent(null);
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(ROUTES.AUTH.LOGIN as any);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#FAF8F5]">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: 22,
            paddingTop: 18,
            paddingBottom: 28,
            flexGrow: 1,
            justifyContent: "space-between",
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Box className="w-full max-w-[440px] self-center">
            {/* Clean Top Back Chevron (Wireframe MS3 & MS6) */}
            {!resetEmailSent && (
              <HStack className="pb-5">
                <Pressable
                  onPress={handleBack}
                  accessibilityRole="button"
                  accessibilityLabel="Kembali"
                  className="w-10 h-10 -ml-2 rounded-full items-center justify-center active:bg-muted"
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <ChevronLeft size={24} color="#262130" strokeWidth={2} />
                </Pressable>
              </HStack>
            )}

            {resetEmailSent ? (
              /* WIREFRAME MS7: LUPA KATA SANDI - TERKIRIM (CEK EMAILMU) */
              <VStack space="md" className="pt-12 items-center">
                <Box className="w-20 h-20 rounded-full border border-dashed border-[#ACA49B] bg-white items-center justify-center mb-2">
                  <Mail size={32} color="#4A3B6B" />
                </Box>

                <Heading
                  level={1}
                  size="2xl"
                  bold
                  className="text-[#262130] text-center"
                >
                  Cek Emailmu
                </Heading>

                <Text className="text-sm text-[#555060] text-center leading-relaxed max-w-[340px]">
                  Tautan untuk mengatur ulang kata sandi sudah dikirim ke{" "}
                  <Text className="text-sm font-bold text-[#262130]">
                    {resetEmailSent}
                  </Text>
                  . Tautan berlaku 30 menit.
                </Text>

                <Button
                  size="lg"
                  onPress={() => router.replace(ROUTES.AUTH.LOGIN as any)}
                  className="w-full h-[52px] rounded-xl bg-[#4A3B6B] items-center justify-center mt-4"
                >
                  <ButtonText className="text-white font-bold text-base">
                    Kembali ke Masuk
                  </ButtonText>
                </Button>

                <HStack space="sm" className="items-center justify-center pt-2">
                  <Text className="text-sm text-[#555060]">
                    Tidak menerima email?
                  </Text>
                  {countdown > 0 ? (
                    <Text className="text-sm font-semibold text-[#75618E]">
                      00:{countdown < 10 ? `0${countdown}` : countdown}
                    </Text>
                  ) : (
                    <Pressable
                      onPress={handleSubmit}
                      disabled={isLoading}
                      className="flex-row items-center gap-1 active:opacity-80"
                    >
                      <RotateCcw size={14} color="#262130" />
                      <Text className="text-sm font-bold text-[#262130] underline">
                        Kirim ulang
                      </Text>
                    </Pressable>
                  )}
                </HStack>

                <Pressable
                  onPress={() => setResetEmailSent(null)}
                  className="py-1 active:opacity-80"
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text className="text-sm font-bold text-[#262130] underline">
                    Salah email? Ganti email
                  </Text>
                </Pressable>
              </VStack>
            ) : (
              /* WIREFRAME MS3 (Masuk OTP) & MS6 (Lupa Kata Sandi) */
              <VStack>
                <VStack space="sm" className="pb-5">
                  <Heading
                    level={1}
                    size="2xl"
                    bold
                    className="text-[#262130] tracking-tight"
                  >
                    {isResetMode ? "Lupa Kata Sandi?" : "Masuk dengan Kode OTP"}
                  </Heading>
                  <Text className="text-sm text-[#555060] leading-relaxed">
                    {isResetMode
                      ? "Masukkan email akunmu. Kami akan mengirim tautan untuk mengatur ulang kata sandi."
                      : "Masukkan email akunmu. Kami akan mengirim kode 6 digit ke email tersebut."}
                  </Text>
                </VStack>

                {errorMsg && (
                  <Box className="bg-destructive/10 border border-destructive/20 p-3.5 rounded-xl mb-4">
                    <Text className="text-sm text-destructive font-medium leading-relaxed">
                      {errorMsg}
                    </Text>
                  </Box>
                )}

                <VStack space="md">
                  <FormControl isRequired>
                    <FormControlLabel>
                      <FormControlLabelText className="text-sm font-semibold text-[#262130] mb-1.5">
                        Email
                      </FormControlLabelText>
                    </FormControlLabel>
                    <Input className="h-[52px] rounded-xl border-[1.5px] border-[#D6CFC7] bg-white px-4">
                      <InputField
                        placeholder="nama@email.com"
                        placeholderTextColor="#8C829D"
                        value={email}
                        onChangeText={(val) => {
                          setEmail(val);
                          if (errorMsg) setErrorMsg(null);
                        }}
                        autoCapitalize="none"
                        autoCorrect={false}
                        keyboardType="email-address"
                        returnKeyType="done"
                        onSubmitEditing={handleSubmit}
                        className="text-base text-foreground flex-1"
                      />
                    </Input>
                  </FormControl>

                  <Button
                    size="lg"
                    disabled={isLoading}
                    onPress={handleSubmit}
                    className="w-full h-[52px] rounded-xl bg-[#4A3B6B] active:opacity-90 flex-row items-center justify-center mt-2"
                  >
                    {isLoading ? (
                      <ButtonSpinner className="text-primary-foreground" />
                    ) : (
                      <ButtonText className="text-white font-bold text-base">
                        {isResetMode ? "Kirim Tautan Reset" : "Kirim Kode OTP"}
                      </ButtonText>
                    )}
                  </Button>

                  <VStack space="sm" className="items-center pt-5 gap-2">
                    {isResetMode ? (
                      <>
                        <Pressable
                          onPress={() => {
                            haptics.selection();
                            setMode("otp");
                            setErrorMsg(null);
                          }}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          className="py-1"
                        >
                          <Text className="text-sm font-bold text-[#262130] underline">
                            Masuk dengan Kode OTP saja
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => router.replace(ROUTES.AUTH.LOGIN as any)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          className="py-1"
                        >
                          <Text className="text-sm font-bold text-[#262130] underline">
                            Kembali ke Masuk
                          </Text>
                        </Pressable>
                      </>
                    ) : (
                      <Pressable
                        onPress={() => router.replace(ROUTES.AUTH.LOGIN as any)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        className="py-1"
                      >
                        <Text className="text-sm font-bold text-[#262130] underline">
                          Masuk dengan kata sandi
                        </Text>
                      </Pressable>
                    )}
                  </VStack>
                </VStack>
              </VStack>
            )}
          </Box>

          {/* Dashed Divider + Legal Footer */}
          <VStack
            space="sm"
            className="w-full max-w-[440px] self-center items-center border-t border-dashed border-[#D6CFC7] pt-4 mt-8"
          >
            <Text className="text-sm text-[#555060] text-center leading-relaxed">
              Dengan melanjutkan, Anda menyetujui{" "}
              <Text
                onPress={() => openUrl(`${WEB_BASE_URL}/syarat-layanan`)}
                className="text-sm text-[#262130] underline"
              >
                Syarat Layanan
              </Text>{" "}
              dan{" "}
              <Text
                onPress={() => openUrl(`${WEB_BASE_URL}/kebijakan-privasi`)}
                className="text-sm text-[#262130] underline"
              >
                Kebijakan Privasi
              </Text>
              .
            </Text>
            <HStack space="sm" className="items-center">
              <Text className="text-sm text-[#75618E]">English:</Text>
              <Text
                onPress={() => openUrl(`${WEB_BASE_URL}/en/terms-of-service`)}
                className="text-sm text-[#555060] underline"
              >
                Terms of Service
              </Text>
              <Text className="text-sm text-[#75618E]">•</Text>
              <Text
                onPress={() => openUrl(`${WEB_BASE_URL}/en/privacy-policy`)}
                className="text-sm text-[#555060] underline"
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
