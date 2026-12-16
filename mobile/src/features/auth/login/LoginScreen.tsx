import { Image, KeyboardAvoidingView, Platform } from "react-native";
import { ROUTES } from "@/constants/routes";
import { SafeAreaView } from "react-native-safe-area-context";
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
import { WEB_BASE_URL } from "@/api/client";
import { useLoginForm } from "./useLoginForm";

export default function LoginScreen() {
  const {
    router,
    username,
    setUsername,
    password,
    setPassword,
    showPassword,
    setShowPassword,
    loginErrorMsg,
    setLoginErrorMsg,
    isLoading,
    handleCredentialLogin,
    openUrl,
  } = useLoginForm();

  return (
    <SafeAreaView className="flex-1 bg-[#FAF8F5]">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: 22,
            paddingTop: 20,
            paddingBottom: 28,
            flexGrow: 1,
            justifyContent: "space-between",
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Main Container matching MS2 Wireframe */}
          <Box className="w-full max-w-[440px] self-center">
            {/* MS2 Top Brand Lockup (Left aligned, Logo + SeraPhany + Ruang aman untuk bercerita) */}
            <Pressable
              onPress={() => {
                haptics.light();
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace(ROUTES.INDEX as any);
                }
              }}
              accessibilityRole="button"
              accessibilityLabel="Kembali ke halaman awal"
              className="flex-row items-center gap-3 pb-7"
            >
              <Box className="w-11 h-11 rounded-2xl overflow-hidden items-center justify-center bg-white border border-[#E5E0D8]">
                <Image
                  source={require("../../../../assets/icon.png")}
                  style={{ width: 34, height: 34 }}
                  resizeMode="contain"
                />
              </Box>
              <VStack>
                <Heading size="xl" bold className="text-[#262130] tracking-tight">
                  SeraPhany
                </Heading>
                <Text size="sm" className="text-[#75618E]">
                  Ruang aman untuk bercerita
                </Text>
              </VStack>
            </Pressable>

            {/* Title */}
            <Heading
              level={1}
              size="2xl"
              bold
              className="text-[#262130] tracking-tight pb-5"
            >
              Masuk ke Akun
            </Heading>

            {/* Error Banner */}
            {loginErrorMsg && (
              <Box className="bg-destructive/10 border border-destructive/20 p-3.5 rounded-xl mb-4">
                <Text className="text-sm text-destructive font-medium leading-relaxed">
                  {loginErrorMsg}
                </Text>
              </Box>
            )}

            {/* Clean Wireframe Form Inputs (No enclosing card box) */}
            <VStack space="md">
              {/* Email atau username */}
              <FormControl isRequired>
                <FormControlLabel>
                  <FormControlLabelText className="text-sm font-semibold text-[#262130] mb-1.5">
                    Email atau username
                  </FormControlLabelText>
                </FormControlLabel>
                <Input className="h-[52px] rounded-xl border-[1.5px] border-[#D6CFC7] bg-white px-4">
                  <InputField
                    placeholder="username atau email"
                    placeholderTextColor="#8C829D"
                    value={username}
                    onChangeText={(val) => {
                      setUsername(val);
                      if (loginErrorMsg) setLoginErrorMsg(null);
                    }}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    returnKeyType="next"
                    className="text-base text-foreground flex-1"
                  />
                </Input>
              </FormControl>

              {/* Kata sandi + Lupa kata sandi? inline */}
              <FormControl isRequired>
                <HStack className="items-center justify-between mb-1.5">
                  <FormControlLabel>
                    <FormControlLabelText className="text-sm font-semibold text-[#262130]">
                      Kata sandi
                    </FormControlLabelText>
                  </FormControlLabel>
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: ROUTES.AUTH.FORGOT_PASSWORD,
                        params: { mode: "reset" },
                      } as any)
                    }
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text className="text-sm text-[#262130] font-semibold underline">
                      Lupa kata sandi?
                    </Text>
                  </Pressable>
                </HStack>
                <Input className="h-[52px] rounded-xl border-[1.5px] border-[#D6CFC7] bg-white px-4">
                  <InputField
                    placeholder="Masukkan kata sandi"
                    placeholderTextColor="#8C829D"
                    value={password}
                    onChangeText={(val) => {
                      setPassword(val);
                      if (loginErrorMsg) setLoginErrorMsg(null);
                    }}
                    secureTextEntry={!showPassword}
                    returnKeyType="done"
                    onSubmitEditing={handleCredentialLogin}
                    className="text-base text-foreground flex-1"
                  />
                  <InputSlot
                    onPress={() => setShowPassword(!showPassword)}
                    className="pl-2"
                  >
                    <Text className="text-sm font-semibold text-[#4A3B6B]">
                      {showPassword ? "Tutup" : "Lihat"}
                    </Text>
                  </InputSlot>
                </Input>
              </FormControl>

              {/* Submit Button */}
              <Button
                size="lg"
                disabled={isLoading}
                onPress={handleCredentialLogin}
                className="w-full h-[52px] rounded-xl bg-[#4A3B6B] active:opacity-90 flex-row items-center justify-center mt-2"
              >
                {isLoading ? (
                  <ButtonSpinner className="text-primary-foreground" />
                ) : (
                  <ButtonText className="text-white font-bold text-base">
                    Masuk
                  </ButtonText>
                )}
              </Button>
            </VStack>

            {/* Divider (Wireframe MS2) */}
            <VStack space="sm" className="pt-5 items-center">
              <HStack space="sm" className="items-center w-full">
                <Box className="flex-1 h-[1px] bg-[#D6CFC7]" />
                <Text className="text-sm text-[#75618E] px-2">atau</Text>
                <Box className="flex-1 h-[1px] bg-[#D6CFC7]" />
              </HStack>

              <Pressable
                onPress={() => {
                  haptics.light();
                  router.push({
                    pathname: ROUTES.AUTH.FORGOT_PASSWORD,
                    params: { mode: "otp" },
                  } as any);
                }}
                className="w-full h-[52px] rounded-xl bg-white border-[1.5px] border-[#D6CFC7] items-center justify-center active:bg-muted mt-2"
              >
                <Text className="text-base font-bold text-[#262130]">
                  Masuk dengan Kode OTP
                </Text>
              </Pressable>
            </VStack>

            {/* Register Link */}
            <HStack space="sm" className="items-center justify-center pt-6">
              <Text className="text-sm text-[#555060]">
                Belum punya akun?
              </Text>
              <Pressable
                onPress={() => {
                  haptics.light();
                  router.push(ROUTES.AUTH.REGISTER as any);
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text className="text-sm font-bold text-[#262130] underline">
                  Daftar
                </Text>
              </Pressable>
            </HStack>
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
