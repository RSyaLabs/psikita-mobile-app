import React, { useState, useEffect } from "react";
import { KeyboardAvoidingView, Platform, Linking } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { ROUTES } from "@/constants/routes";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ChevronLeft,
  CheckCircle2,
} from "lucide-react-native";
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
  InputSlot,
  FormControl,
  FormControlLabel,
  FormControlLabelText,
  ScrollView,
} from "@/components/ui";
import { OtpDigitInput } from "@/components/auth";
import { haptics } from "@/utils/haptics";
import { PASSWORD_REQUIREMENT_HINT, validateStrongPassword } from "@/utils/validation";
import { useAuth, getHomeRouteForRole } from "@/hooks/useAuth";
import { resolveEffectiveAppRole } from "@/hooks/queries/auth";
import { authService } from "@/api/auth.service";
import { setAuthTokens, ApiError, WEB_BASE_URL } from "@/api/client";

export default function ResetPasswordScreen() {
  const router = useRouter();
  const { acceptSession } = useAuth();
  const params = useLocalSearchParams<{
    email?: string;
    mode?: string;
    token?: string;
  }>();

  const email = (params.email ?? "").trim().toLowerCase();
  const isResetMode = params.mode === "reset";

  // Step state for reset mode: "otp" -> "new_password" -> "success"
  const [step, setStep] = useState<"otp" | "new_password" | "success">(
    params.token ? "new_password" : "otp",
  );

  // OTP State
  const [otp, setOtp] = useState(params.token ?? "");
  const [countdown, setCountdown] = useState(30);
  const [canResend, setCanResend] = useState(false);

  // New Password State (Only used in reset mode step 2)
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Status & Feedback
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resendMsg, setResendMsg] = useState<string | null>(null);

  useEffect(() => {
    if (params.token) {
      setOtp(params.token);
      setStep("new_password");
    } else if (params.mode !== "reset" && !params.token) {
      setStep("otp");
    }
  }, [params.token, params.mode]);

  // Resend Countdown Timer
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (countdown > 0 && !canResend) {
      timer = setTimeout(() => {
        setCountdown((c) => c - 1);
      }, 1000);
    } else if (countdown === 0) {
      setCanResend(true);
    }
    return () => clearTimeout(timer);
  }, [countdown, canResend]);

  const handleResendOtp = async () => {
    if (!email) {
      setErrorMsg("Email tidak ditemukan. Silakan masukkan email kembali.");
      return;
    }
    haptics.light();
    setErrorMsg(null);
    setResendMsg(null);
    try {
      await authService.requestOtp({ email });
      haptics.success();
      setCountdown(30);
      setCanResend(false);
      setResendMsg("Kode OTP baru telah dikirimkan ke email Anda.");
    } catch (err: unknown) {
      haptics.error();
      if (err instanceof ApiError) {
        setErrorMsg(err.message || "Gagal mengirim ulang kode OTP.");
      } else {
        setErrorMsg("Terjadi kendala jaringan saat mengirim ulang kode.");
      }
    }
  };

  const handleVerifyOtp = async () => {
    haptics.medium();
    setErrorMsg(null);
    setResendMsg(null);

    const trimmedOtp = otp.trim();
    if (!trimmedOtp || trimmedOtp.length !== 6 || !/^\d{6}$/.test(trimmedOtp)) {
      setErrorMsg("Masukkan 6 digit angka kode OTP verifikasi.");
      haptics.error();
      return;
    }

    if (!email) {
      setErrorMsg("Email tidak ditemukan. Silakan kembali dan masukkan email Anda.");
      haptics.error();
      return;
    }

    setIsSubmitting(true);
    try {
      const tokens = await authService.verifyOtp({
        email,
        otp: trimmedOtp,
      });

      haptics.success();

      if (!isResetMode) {
        // Alur Wireframe MS4: OTP Login Langsung Masuk ke Dashboard sesuai peran akun
        const resolvedRole = (await resolveEffectiveAppRole(tokens)) ?? "patient";
        acceptSession(tokens, undefined, resolvedRole);
        if (typeof (router as { dismissAll?: () => void }).dismissAll === "function") {
          try {
            (router as { dismissAll: () => void }).dismissAll();
          } catch {
            // Safe fallback if root stack has a single entry.
          }
        }
        const targetHome = getHomeRouteForRole(resolvedRole);
        router.replace(targetHome as any);
      } else {
        // Alur Reset Sandi: Lanjut ke Langkah 2 Buat Sandi Baru
        await setAuthTokens(tokens);
        setStep("new_password");
      }
    } catch (err: unknown) {
      haptics.error();
      if (err instanceof ApiError) {
        if (err.statusCode === 400 || err.statusCode === 401) {
          setErrorMsg("Kode OTP tidak valid atau telah kedaluwarsa. Silakan periksa kembali atau kirim ulang.");
        } else {
          setErrorMsg(err.message || "Gagal memverifikasi kode OTP.");
        }
      } else {
        setErrorMsg("Terjadi kendala jaringan. Periksa koneksi internet Anda lalu coba lagi.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveNewPassword = async () => {
    haptics.medium();
    setErrorMsg(null);

    const passwordError = validateStrongPassword(newPassword);
    if (passwordError) {
      setErrorMsg(passwordError);
      haptics.error();
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg("Konfirmasi kata sandi tidak cocok dengan kata sandi baru.");
      haptics.error();
      return;
    }

    setIsSubmitting(true);
    try {
      if (params.token) {
        await authService.resetPassword(params.token, newPassword);
      } else {
        await authService.updatePassword({ newPassword });
        await setAuthTokens(null);
      }
      haptics.success();
      setStep("success");
    } catch (err: unknown) {
      haptics.error();
      if (err instanceof ApiError) {
        setErrorMsg(err.message || "Gagal memperbarui kata sandi.");
      } else {
        setErrorMsg("Terjadi kendala jaringan saat memperbarui kata sandi.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const openUrl = (url: string) => {
    haptics.light();
    Linking.openURL(url).catch(() => {});
  };

  const handleBack = () => {
    haptics.light();
    if (step === "new_password" && !params.token) {
      setStep("otp");
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(ROUTES.AUTH.LOGIN as any);
    }
  };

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
              <VStack space="md">
                <VStack space="sm" className="pb-2">
                  <Heading
                    level={1}
                    size="2xl"
                    bold
                    className="text-foreground tracking-tight"
                  >
                    Masukkan Kode OTP
                  </Heading>
                  <Text className="text-sm text-muted-foreground leading-relaxed">
                    Kode 6 digit sudah dikirim ke{" "}
                    <Text className="text-sm font-bold text-foreground">
                      {email || "email Anda"}
                    </Text>
                    .{"\n"}Kode berlaku 10 menit.
                  </Text>
                  <Pressable
                    onPress={() =>
                      router.replace({
                        pathname: ROUTES.AUTH.FORGOT_PASSWORD,
                        params: { mode: isResetMode ? "reset" : "otp", email },
                      } as any)
                    }
                    className="pt-1 self-start"
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text className="text-sm font-bold text-foreground underline">
                      Ganti email
                    </Text>
                  </Pressable>
                </VStack>

                {/* 6 Individual Discrete Digit Input Boxes (Wireframe MS4) */}
                <Box className="py-2">
                  <OtpDigitInput
                    value={otp}
                    onChange={(val) => {
                      setOtp(val);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    disabled={isSubmitting}
                    autoFocus={true}
                  />
                </Box>

                {/* Submit Button */}
                <Button
                  size="lg"
                  disabled={isSubmitting || otp.length !== 6}
                  onPress={handleVerifyOtp}
                  className="w-full h-[52px] rounded-xl bg-primary active:opacity-90 flex-row items-center justify-center mt-1 shadow-sm"
                >
                  {isSubmitting ? (
                    <ButtonSpinner className="text-primary-foreground" />
                  ) : (
                    <ButtonText className="text-primary-foreground font-bold text-base">
                      {isResetMode ? "Verifikasi Kode" : "Verifikasi & Masuk"}
                    </ButtonText>
                  )}
                </Button>

                {/* Resend Countdown (Wireframe MS4) */}
                <VStack space="sm" className="items-center pt-4">
                  <Text className="text-sm text-muted-foreground font-medium">
                    Kirim ulang kode dalam{" "}
                    <Text className="text-sm font-bold text-foreground">
                      00:{countdown < 10 ? `0${countdown}` : countdown}
                    </Text>
                  </Text>
                  <Pressable
                    disabled={!canResend}
                    onPress={handleResendOtp}
                    className={`py-1 ${canResend ? "active:opacity-80" : "opacity-50"}`}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text className="text-sm font-semibold text-muted-foreground underline">
                      Kirim ulang kode
                    </Text>
                  </Pressable>
                </VStack>
              </VStack>
            )}

            {step === "new_password" && (
              /* ========================================================
               * STEP 2 (KHUSUS RESET SANDI): BUAT KATA SANDI BARU
               * ======================================================== */
              <VStack space="md">
                <VStack space="sm" className="pb-2">
                  <Heading
                    level={1}
                    size="2xl"
                    bold
                    className="text-foreground tracking-tight"
                  >
                    Buat Kata Sandi Baru
                  </Heading>
                  <Text className="text-sm text-muted-foreground leading-relaxed">
                    {params.token
                      ? "Tautan pemulihan kata sandi terverifikasi. Buat kata sandi baru untuk akun Anda."
                      : "Kode OTP terverifikasi. Masukkan kata sandi baru untuk akun Anda."}
                  </Text>
                </VStack>

                {/* Password Baru */}
                <FormControl isRequired>
                  <FormControlLabel>
                    <FormControlLabelText className="text-sm font-semibold text-foreground mb-1">
                      Kata Sandi Baru
                    </FormControlLabelText>
                  </FormControlLabel>
                  <Input className="h-[52px] rounded-xl border-[1.5px] border-[#D6CFC7] bg-white px-4">
                    <InputField
                      placeholder="Min. 8 karakter (A-Z, a-z, 0-9, !@#$)"
                      placeholderTextColor="#8C829D"
                      value={newPassword}
                      onChangeText={(val) => {
                        setNewPassword(val);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      secureTextEntry={!showPassword}
                      returnKeyType="next"
                      className="text-base text-foreground flex-1"
                    />
                    <InputSlot
                      onPress={() => setShowPassword(!showPassword)}
                      className="pl-2"
                    >
                      <Text className="text-sm font-semibold text-foreground">
                        {showPassword ? "Tutup" : "Lihat"}
                      </Text>
                    </InputSlot>
                  </Input>
                  <Text className="text-sm text-muted-foreground mt-1.5">
                    {PASSWORD_REQUIREMENT_HINT}
                  </Text>
                </FormControl>

                {/* Konfirmasi Password Baru */}
                <FormControl isRequired>
                  <FormControlLabel>
                    <FormControlLabelText className="text-sm font-semibold text-foreground mb-1">
                      Konfirmasi Kata Sandi Baru
                    </FormControlLabelText>
                  </FormControlLabel>
                  <Input className="h-[52px] rounded-xl border-[1.5px] border-[#D6CFC7] bg-white px-4">
                    <InputField
                      placeholder="Ulangi kata sandi baru"
                      placeholderTextColor="#8C829D"
                      value={confirmPassword}
                      onChangeText={(val) => {
                        setConfirmPassword(val);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      secureTextEntry={!showConfirmPassword}
                      returnKeyType="done"
                      onSubmitEditing={handleSaveNewPassword}
                      className="text-base text-foreground flex-1"
                    />
                    <InputSlot
                      onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="pl-2"
                    >
                      <Text className="text-sm font-semibold text-foreground">
                        {showConfirmPassword ? "Tutup" : "Lihat"}
                      </Text>
                    </InputSlot>
                  </Input>
                </FormControl>

                {/* Submit New Password */}
                <Button
                  size="lg"
                  disabled={isSubmitting}
                  onPress={handleSaveNewPassword}
                  className="w-full h-[52px] rounded-xl bg-primary active:opacity-90 flex-row items-center justify-center mt-2 shadow-sm"
                >
                  {isSubmitting ? (
                    <ButtonSpinner className="text-primary-foreground" />
                  ) : (
                    <ButtonText className="text-primary-foreground font-bold text-base">
                      Simpan Kata Sandi Baru
                    </ButtonText>
                  )}
                </Button>
              </VStack>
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
