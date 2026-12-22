import { ROUTES } from "@/constants/routes";
import { Box, Text, Heading, VStack, Pressable, Button, ButtonText, ButtonSpinner } from "@/components/ui";
import { OtpDigitInput } from "@/components/auth";
import type { usePasswordReset } from "./usePasswordReset";

export function VerifyResetCode({
  router,
  screeningRedirect,
  email,
  isResetMode,
  otp,
  setOtp,
  countdown,
  canResend,
  errorMsg,
  setErrorMsg,
  isSubmitting,
  handleResendOtp,
  handleVerifyOtp,
}: Pick<ReturnType<typeof usePasswordReset>,
  "screeningRedirect" | "router" | "email" | "isResetMode" | "otp" | "setOtp" | "countdown" | "canResend" | "errorMsg" | "setErrorMsg" | "isSubmitting" | "handleResendOtp" | "handleVerifyOtp"
>) {
  if (!email) {
    return (
      <VStack space="md">
        <Heading size="xl">Masukkan email terlebih dahulu</Heading>
        <Text>{isResetMode ? "Minta tautan untuk membuat kata sandi baru." : "Minta kode masuk melalui email Anda."}</Text>
        <Button className="min-h-[48px]" onPress={() => router.replace({
          pathname: ROUTES.AUTH.FORGOT_PASSWORD,
          params: { redirect: screeningRedirect, mode: isResetMode ? "reset" : "otp" },
        })}>
          <ButtonText>Masukkan email</ButtonText>
        </Button>
      </VStack>
    );
  }
  return (
    <VStack space="md">
      <VStack space="sm" className="pb-2">
        <Heading
          level={1}
          size="2xl"
          bold
          className="text-foreground tracking-tight"
        >
          Masukkan kode email
        </Heading>
        <Text className="text-sm text-muted-foreground leading-relaxed">
          Kode 6 digit sudah dikirim ke{" "}
          <Text className="text-sm font-bold text-foreground">
            {email}
          </Text>
          .
        </Text>
        <Pressable
          onPress={() =>
            router.replace({
              pathname: ROUTES.AUTH.FORGOT_PASSWORD,
              params: { redirect: screeningRedirect, mode: isResetMode ? "reset" : "otp", email },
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
  );
}
