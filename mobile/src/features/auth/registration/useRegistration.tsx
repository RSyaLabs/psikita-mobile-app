import { loginRoute } from "../loginRoute";
import { useExclusiveAction } from "../useExclusiveAction";
import { actionErrorMessage } from "@/utils/action-error-message";
import { useState } from "react";
import { Alert, Linking } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { haptics } from "@/utils/haptics";
import { validateStrongPassword } from "@/utils/validation";
import { savePendingDisplayName } from "@/utils/profile-name";
import { useRegisterPatient } from "@/hooks/useApiQueries";
import { ApiError } from "@/api/client";

export function useRegistration() {
  const router = useRouter();
  const params = useLocalSearchParams<{ redirect?: string }>();
  const registerMutation = useRegisterPatient();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);

  const isLoading = registerMutation.isPending;

  const handleRegister = useExclusiveAction(async () => {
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
          setErrorMsg(actionErrorMessage(err, "Gagal melakukan pendaftaran akun."));
        }
      } else {
        setErrorMsg("Terjadi kendala jaringan. Periksa koneksi internet Anda lalu coba lagi.");
      }
    }
  });

  const openUrl = (url: string) => {
    haptics.light();
    Linking.openURL(url).catch(() => Alert.alert("Tautan gagal dibuka", "Coba lagi."));
  };

  const handleBack = () => {
    haptics.light();
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(loginRoute(params.redirect));
    }
  };

  return {
    router,
    loginTarget: loginRoute(params.redirect),
    fullName,
    setFullName,
    email,
    setEmail,
    password,
    setPassword,
    showPassword,
    setShowPassword,
    agreed,
    setAgreed,
    errorMsg,
    setErrorMsg,
    registeredEmail,
    isLoading,
    handleRegister,
    openUrl,
    handleBack,
  };
}
