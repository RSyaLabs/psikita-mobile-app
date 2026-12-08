import React, { useState } from "react";
import { Linking, KeyboardAvoidingView, Platform } from "react-native";
import { useRouter } from "expo-router";
import { ROUTES } from "@/constants/routes";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ChevronLeft,
  MailCheck,
  Check,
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
import { haptics } from "@/utils/haptics";
import { PASSWORD_REQUIREMENT_HINT, validateStrongPassword } from "@/utils/validation";
import { savePendingDisplayName } from "@/utils/profile-name";
import { useRegisterPatient } from "@/hooks/useApiQueries";
import { ApiError, WEB_BASE_URL } from "@/api/client";

export default function RegisterScreen() {
  const router = useRouter();
  const registerMutation = useRegisterPatient();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [agreed, setAgreed] = useState(true);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);

  const isLoading = registerMutation.isPending;

  const handleRegister = async () => {
    haptics.medium();
    setErrorMsg(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedName) {
      setErrorMsg("Nama lengkap wajib diisi.");
      haptics.error();
      return;
    }

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg("Format alamat email tidak valid.");
      haptics.error();
      return;
    }

    const passwordError = validateStrongPassword(password);
    if (passwordError) {
      setErrorMsg(passwordError);
      haptics.error();
      return;
    }

    if (!agreed) {
      setErrorMsg("Anda harus menyetujui Syarat Layanan dan Kebijakan Privasi.");
      haptics.error();
      return;
    }

    // Prefer sanitized full name prefix (e.g. "marsal") over raw email prefix for readable username.
    const namePrefix = trimmedName
      .toLowerCase()
      .replace(/\s+/g, ".")
      .replace(/[^a-z0-9._-]/g, "")
      .replace(/[._-]{2,}/g, ".")
      .replace(/^[._-]+|[._-]+$/g, "");
    const mailPrefix = trimmedEmail
      .split("@")[0]
      .replace(/[^a-zA-Z0-9._-]/g, "")
      .replace(/[._-]{2,}/g, "_")
      .replace(/^[._-]+|[._-]+$/g, "")
      .toLowerCase();
    const cleanUsername =
      namePrefix.length >= 3
        ? namePrefix.slice(0, 24)
        : mailPrefix.length >= 3
          ? mailPrefix.slice(0, 24)
          : `user_${Date.now().toString().slice(-6)}`;

    const attemptRegister = async (candidateUsername: string) => {
      await registerMutation.mutateAsync({
        username: candidateUsername,
        email: trimmedEmail,
        password,
      });
    };

    try {
      await attemptRegister(cleanUsername);
      await savePendingDisplayName(trimmedEmail, trimmedName);
      haptics.success();
      setRegisteredEmail(trimmedEmail);
    } catch (err: unknown) {
      if (
        err instanceof ApiError &&
        err.statusCode === 409 &&
        err.message.toLowerCase().includes("username")
      ) {
        try {
          const suffix = Math.random().toString(36).slice(2, 6);
          await attemptRegister(`${cleanUsername.slice(0, 19)}_${suffix}`);
          await savePendingDisplayName(trimmedEmail, trimmedName);
          haptics.success();
          setRegisteredEmail(trimmedEmail);
          return;
        } catch (retryErr: unknown) {
          err = retryErr;
        }
      }

      haptics.error();
      if (err instanceof ApiError) {
        if (err.statusCode === 409) {
          setErrorMsg(
            "Alamat email atau username ini sudah terdaftar. Silakan gunakan akun lain atau masuk.",
          );
        } else {
          setErrorMsg(err.message || "Gagal melakukan pendaftaran akun.");
        }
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
    if (router.canGoBack()) {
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
            {/* Clean Minimal Back Button (Wireframe MS5) */}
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

            {registeredEmail ? (
              /* Success Activation Banner */
              <VStack
                space="lg"
                className="pt-8 items-center"
              >
                <Box className="w-16 h-16 rounded-full bg-primary/10 items-center justify-center">
                  <MailCheck size={36} color="#4A3B6B" />
                </Box>
                <VStack space="sm" className="items-center">
                  <Heading
                    level={1}
                    size="2xl"
                    bold
                    className="text-foreground text-center"
                  >
                    Aktivasi Akun Dikirim
                  </Heading>
                  <Text className="text-sm text-muted-foreground text-center leading-relaxed mt-1">
                    Silakan periksa inbox email di{" "}
                    <Text className="text-sm font-bold text-foreground">
                      {registeredEmail}
                    </Text>{" "}
                    lalu klik tautan aktivasi untuk mengaktifkan akun Anda.
                  </Text>
                </VStack>

                <VStack space="sm" className="w-full pt-4">
                  <Button
                    size="lg"
                    onPress={() => router.replace(ROUTES.AUTH.LOGIN as any)}
                    className="w-full h-[52px] rounded-xl bg-primary flex-row items-center justify-center"
                  >
                    <ButtonText className="text-primary-foreground font-bold text-base">
                      Ke Halaman Masuk
                    </ButtonText>
                  </Button>
                </VStack>
              </VStack>
            ) : (
              /* Registration Form (Wireframe MS5 - borderless on cream canvas) */
              <VStack space="md">
                <Heading
                  level={1}
                  size="2xl"
                  bold
                  className="text-foreground tracking-tight pb-1"
                >
                  Buat Akun Baru
                </Heading>

                {errorMsg && (
                  <Box className="bg-destructive/10 border border-destructive/20 p-3.5 rounded-xl mb-1">
                    <Text className="text-sm text-destructive font-medium leading-relaxed">
                      {errorMsg}
                    </Text>
                  </Box>
                )}

                {/* Nama Lengkap */}
                <FormControl isRequired>
                  <FormControlLabel>
                    <FormControlLabelText className="text-sm font-semibold text-foreground mb-1">
                      Nama lengkap
                    </FormControlLabelText>
                  </FormControlLabel>
                  <Input className="h-[52px] rounded-xl border-[1.5px] border-[#D6CFC7] bg-white px-4">
                    <InputField
                      placeholder="Contoh: Sinta Maharani"
                      placeholderTextColor="#8C829D"
                      value={fullName}
                      onChangeText={(val) => {
                        setFullName(val);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      autoCapitalize="words"
                      returnKeyType="next"
                      className="text-base text-foreground flex-1"
                    />
                  </Input>
                </FormControl>

                {/* Email */}
                <FormControl isRequired>
                  <FormControlLabel>
                    <FormControlLabelText className="text-sm font-semibold text-foreground mb-1">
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
                      returnKeyType="next"
                      className="text-base text-foreground flex-1"
                    />
                  </Input>
                </FormControl>

                {/* Kata Sandi */}
                <FormControl isRequired>
                  <FormControlLabel>
                    <FormControlLabelText className="text-sm font-semibold text-foreground mb-1">
                      Kata sandi
                    </FormControlLabelText>
                  </FormControlLabel>
                  <Input className="h-[52px] rounded-xl border-[1.5px] border-[#D6CFC7] bg-white px-4">
                    <InputField
                      placeholder="Min. 8 karakter (A-Z, a-z, 0-9, !@#$)"
                      placeholderTextColor="#8C829D"
                      value={password}
                      onChangeText={(val) => {
                        setPassword(val);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      secureTextEntry={!showPassword}
                      returnKeyType="done"
                      onSubmitEditing={handleRegister}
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

                {/* Checkbox Persetujuan (Wireframe MS5) */}
                <Pressable
                  onPress={() => setAgreed(!agreed)}
                  className="flex-row items-start gap-2.5 pt-2"
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Box
                    className={`w-5 h-5 mt-0.5 rounded-md border-[1.5px] items-center justify-center ${
                      agreed ? "bg-primary border-primary" : "border-[#D6CFC7] bg-white"
                    }`}
                  >
                    {agreed && <Check size={14} color="#FFFFFF" />}
                  </Box>
                  <Text className="text-sm text-muted-foreground flex-1 leading-relaxed">
                    Saya menyetujui{" "}
                    <Text
                      onPress={() => openUrl(`${WEB_BASE_URL}/syarat-layanan`)}
                      className="text-sm font-bold text-primary underline"
                    >
                      Syarat Layanan
                    </Text>{" "}
                    dan{" "}
                    <Text
                      onPress={() => openUrl(`${WEB_BASE_URL}/kebijakan-privasi`)}
                      className="text-sm font-bold text-primary underline"
                    >
                      Kebijakan Privasi
                    </Text>{" "}
                    SeraPhany.
                  </Text>
                </Pressable>

                {/* Tombol Submit */}
                <Button
                  size="lg"
                  disabled={isLoading}
                  onPress={handleRegister}
                  className="w-full h-[52px] rounded-xl bg-primary active:opacity-90 flex-row items-center justify-center mt-2 shadow-sm"
                >
                  {isLoading ? (
                    <ButtonSpinner className="text-primary-foreground" />
                  ) : (
                    <ButtonText className="text-primary-foreground font-bold text-base">
                      Daftar Sekarang
                    </ButtonText>
                  )}
                </Button>

                {/* Sudah punya akun */}
                <HStack space="sm" className="justify-center items-center pt-4">
                  <Text className="text-sm text-muted-foreground font-medium">
                    Sudah punya akun?
                  </Text>
                  <Pressable
                    onPress={() => router.replace(ROUTES.AUTH.LOGIN as any)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text className="text-sm font-bold text-primary underline">
                      Masuk
                    </Text>
                  </Pressable>
                </HStack>

                <HStack space="xs" className="justify-center items-center pt-1">
                  <Text className="text-sm text-muted-foreground font-medium">
                    Psikolog / Psikiater?
                  </Text>
                  <Pressable
                    onPress={() => router.push(ROUTES.PRACTITIONER.REGISTER as any)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text className="text-sm font-bold text-primary underline">
                      Daftar Mitra Praktisi
                    </Text>
                  </Pressable>
                </HStack>
              </VStack>
            )}
          </Box>

          {/* Dashed Legal Footer (Wireframe MS5) */}
          <VStack
            space="sm"
            className="w-full max-w-[440px] md:max-w-[480px] self-center items-center border-t border-dashed border-[#D6CFC7] pt-5 mt-8"
          >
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
