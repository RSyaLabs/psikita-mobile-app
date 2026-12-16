import { actionErrorMessage } from "@/utils/action-error-message";
import { useState, useEffect } from "react";
import { Linking } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { ROUTES } from "@/constants/routes";
import { haptics } from "@/utils/haptics";
import { validateStrongPassword } from "@/utils/validation";
import { useAuth, getHomeRouteForRole } from "@/hooks/useAuth";
import { resolveEffectiveAppRole } from "@/hooks/queries/auth";
import { authService } from "@/api/auth.service";
import { setAuthTokens, ApiError } from "@/api/client";

export function usePasswordReset() {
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
        setErrorMsg(actionErrorMessage(err, "Gagal mengirim ulang kode OTP."));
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
          setErrorMsg(actionErrorMessage(err, "Gagal memverifikasi kode OTP."));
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
        setErrorMsg(actionErrorMessage(err, "Gagal memperbarui kata sandi."));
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

  return {
    router,
    params,
    email,
    isResetMode,
    step,
    otp,
    setOtp,
    countdown,
    canResend,
    newPassword,
    setNewPassword,
    confirmPassword,
    setConfirmPassword,
    showPassword,
    setShowPassword,
    showConfirmPassword,
    setShowConfirmPassword,
    errorMsg,
    setErrorMsg,
    isSubmitting,
    resendMsg,
    handleResendOtp,
    handleVerifyOtp,
    handleSaveNewPassword,
    openUrl,
    handleBack,
  };
}
