import { Eye, EyeOff } from "lucide-react-native";
import { ActivateInApp } from "./ActivateInApp";
import { EnglishLegalLinks } from "./EnglishLegalLinks";
import { Alert, KeyboardAvoidingView, Platform } from "react-native";
import { ROUTES } from "@/constants/routes";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChevronLeft, MailCheck, Check } from "lucide-react-native";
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
import { PASSWORD_REQUIREMENT_HINT } from "@/utils/validation";
import { WEB_BASE_URL } from "@/api/client";
import { useRegistration } from "./useRegistration";

export default function RegisterScreen() {
  const {
    router, loginTarget, fullName, setFullName, email, setEmail, password, setPassword, showPassword,
    setShowPassword, agreed, setAgreed, errorMsg, setErrorMsg, registeredEmail, isLoading,
    handleRegister, openUrl, handleBack,
  } = useRegistration();

  function activated() {
    router.replace(loginTarget);
    Alert.alert("Akun aktif", "Silakan masuk dengan email dan kata sandi Anda.");
  }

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
                    Buka kotak masuk email{" "}
                    <Text className="text-sm font-bold text-foreground">
                      {registeredEmail}
                    </Text>{" "}
                    lalu ketuk tautan untuk mengaktifkan akun Anda.
                  </Text>
                </VStack>

                <ActivateInApp email={registeredEmail} onSuccess={activated} />
                <VStack space="sm" className="w-full pt-4">
                  <Button
                    size="lg"
                    onPress={() => router.replace(loginTarget)}
                    className="w-full h-[52px] rounded-xl bg-primary flex-row items-center justify-center"
                  >
                    <ButtonText className="text-primary-foreground font-bold text-base">
                      {typeof loginTarget === "string" ? "Masuk" : "Masuk untuk tes mandiri"}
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
                      className="text-base text-foreground flex-1 min-w-0"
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
                      className="text-base text-foreground flex-1 min-w-0"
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
                      placeholder="Buat kata sandi"
                      placeholderTextColor="#8C829D"
                      value={password}
                      onChangeText={(val) => {
                        setPassword(val);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      secureTextEntry={!showPassword}
                      returnKeyType="done"
                      onSubmitEditing={handleRegister}
                      className="text-base text-foreground flex-1 min-w-0"
                    />
                    <InputSlot
                      onPress={() => setShowPassword(!showPassword)}
                      accessibilityRole="button"
                      accessibilityLabel={showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                      className="w-12 h-12 shrink-0"
                    >
                      {showPassword ? <EyeOff size={20} color="#4A3B6B" /> : <Eye size={20} color="#4A3B6B" />}
                    </InputSlot>
                  </Input>
                  <Text className="text-sm text-muted-foreground mt-1.5">
                    {PASSWORD_REQUIREMENT_HINT}
                  </Text>
                </FormControl>

                {/* Checkbox Persetujuan (Wireframe MS5) */}
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: agreed }}
                  onPress={() => setAgreed(!agreed)}
                  className="flex-row items-start gap-2.5 pt-2 min-h-[48px]"
                >
                  <Box
                    className={`w-5 h-5 mt-0.5 rounded-md border-[1.5px] items-center justify-center ${
                      agreed ? "bg-primary border-primary" : "border-[#D6CFC7] bg-white"
                    }`}
                  >
                    {agreed && <Check size={14} color="#FFFFFF" />}
                  </Box>
                  <Text className="text-sm text-muted-foreground flex-1 leading-relaxed">
                    Saya menyetujui Syarat Layanan dan Kebijakan Privasi.
                  </Text>
                </Pressable>
                <HStack className="flex-wrap justify-between">
                  <Pressable accessibilityRole="link" className="min-h-[48px] justify-center"
                    onPress={() => openUrl(`${WEB_BASE_URL}/syarat-layanan`)}>
                    <Text className="text-sm font-bold text-primary underline">Syarat Layanan</Text>
                  </Pressable>
                  <Pressable accessibilityRole="link" className="min-h-[48px] justify-center"
                    onPress={() => openUrl(`${WEB_BASE_URL}/kebijakan-privasi`)}>
                    <Text className="text-sm font-bold text-primary underline">Kebijakan Privasi</Text>
                  </Pressable>
                </HStack>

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

                <ActivateInApp onSuccess={activated} />
                {/* Sudah punya akun */}
                <HStack space="sm" className="justify-center items-center pt-4">
                  <Text className="text-sm text-muted-foreground font-medium">
                    Sudah punya akun?
                  </Text>
                  <Pressable
                    onPress={() => router.replace(loginTarget)}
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

          <EnglishLegalLinks openUrl={openUrl} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
