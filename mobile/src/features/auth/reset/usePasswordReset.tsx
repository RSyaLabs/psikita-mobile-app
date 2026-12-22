import { patientIntent, patientEntry, loginRoute } from "../loginRoute";
import { useExclusiveAction } from "../useExclusiveAction";
import { actionErrorMessage } from "@/utils/action-error-message";
import { useState, useEffect, useCallback, useRef } from "react";
import { Alert, Linking } from "react-native";
import { useRouter, useLocalSearchParams, useFocusEffect } from "expo-router";
import { haptics } from "@/utils/haptics";
import { validateStrongPassword } from "@/utils/validation";
import { useAuth, getHomeRouteForRole } from "@/hooks/useAuth";
import { resolveEffectiveAppRole } from "@/hooks/queries/auth";
import { authService } from "@/api/auth.service";
import { ApiError } from "@/api/client";

export function usePasswordReset() {
  const router = useRouter();
  const { acceptSession, beginAuthAttempt } = useAuth();
  const generation = useRef(0);
  const resetAccess = useRef<string | null>(null);
  const [resending, setResending] = useState(false);
  const params = useLocalSearchParams<{
    email?: string;
    redirect?: string;
    mode?: string;
    token?: string;
  }>();

  const email = typeof params.email === "string" ? params.email.trim().toLowerCase() : "";
  const screeningRedirect = patientIntent(params.redirect);
  const isResetMode = params.mode === "reset";

  useFocusEffect(useCallback(() => () => {
    generation.current += 1;
    resetAccess.current = null;
  }, [email, isResetMode, params.token]));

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

  const handleResendOtp = useExclusiveAction(async () => {
    if (!canResend || isSubmitting) return;
    if (!email) {
      setErrorMsg("Email tidak ditemukan. Silakan masukkan email kembali.");
      return;
    }
    haptics.light();
    setErrorMsg(null);
    setResendMsg(null);
    try {
      setResending(true);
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
    } finally {
      setResending(false);
    }
  });

  const handleVerifyOtp = useExclusiveAction(async () => {
    haptics.medium();
    setErrorMsg(null);
    setResendMsg(null);

    const trimmedOtp = otp.trim();
    if (!trimmedOtp || trimmedOtp.length !== 6 || !/^\d{6}$/.test(trimmedOtp)) {
      setErrorMsg("Masukkan kode 6 digit dari email Anda.");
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
      if (resending) return;
      const current = generation.current;
      const attempt = beginAuthAttempt();
      const tokens = await authService.verifyOtp({
        email,
        otp: trimmedOtp,
      });

      if (current !== generation.current) return;
      haptics.success();

      if (!isResetMode) {
        // Alur Wireframe MS4: OTP Login Langsung Masuk ke Dashboard sesuai peran akun
        const role = await resolveEffectiveAppRole(tokens);
        if (current !== generation.current) return;
        acceptSession(tokens, attempt, role ?? undefined);
        const resolvedRole = role ?? "patient";
        if (typeof (router as { dismissAll?: () => void }).dismissAll === "function") {
          try {
            (router as { dismissAll: () => void }).dismissAll();
          } catch {
            // Safe fallback if root stack has a single entry.
          }
        }
        const targetHome = resolvedRole === "patient" && screeningRedirect
          ? patientEntry(screeningRedirect) : getHomeRouteForRole(resolvedRole);
        router.replace(targetHome as any);
      } else {
        // Alur Reset Sandi: Lanjut ke Langkah 2 Buat Sandi Baru
        resetAccess.current = tokens.accessToken;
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
  });

  const handleSaveNewPassword = useExclusiveAction(async () => {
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
        if (!resetAccess.current) {
          setStep("otp");
          setErrorMsg("Minta kode baru untuk melanjutkan.");
          return;
        }
        await authService.updatePassword({ newPassword }, resetAccess.current);
        resetAccess.current = null;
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
  });

  const openUrl = (url: string) => {
    haptics.light();
    Linking.openURL(url).catch(() => Alert.alert("Tautan gagal dibuka", "Coba lagi."));
  };

  const handleBack = () => {
    generation.current += 1;
    resetAccess.current = null;
    haptics.light();
    if (step === "new_password" && !params.token) {
      setStep("otp");
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(loginRoute(params.redirect));
    }
  };

  return {
    router,
    loginTarget: loginRoute(params.redirect),
    params,
    screeningRedirect,
    email,
    isResetMode,
    step,
    otp,
    setOtp,
    countdown,
    canResend: canResend && !resending && !isSubmitting,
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
    isSubmitting: isSubmitting || resending,
    resendMsg,
    handleResendOtp,
    handleVerifyOtp,
    handleSaveNewPassword,
    openUrl,
    handleBack,
  };
}
