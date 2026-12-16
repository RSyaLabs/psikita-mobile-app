import { actionErrorMessage } from "@/utils/action-error-message";
import { useState, useEffect } from "react";
import { Linking } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { ROUTES } from "@/constants/routes";
import { haptics } from "@/utils/haptics";
import { useRequestOtp, useForgotPassword } from "@/hooks/useApiQueries";
import { ApiError } from "@/api/client";

export function useAccountRecovery() {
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
          actionErrorMessage(err, isResetMode
            ? "Tautan untuk mengatur ulang kata sandi belum terkirim."
            : "Kode verifikasi belum terkirim."),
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

  return {
    router,
    setMode,
    email,
    setEmail,
    errorMsg,
    setErrorMsg,
    resetEmailSent,
    setResetEmailSent,
    countdown,
    isResetMode,
    isLoading,
    handleSubmit,
    openUrl,
    handleBack,
  };
}
