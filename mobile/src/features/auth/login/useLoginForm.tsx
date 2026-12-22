import { patientIntent, patientEntry } from "../loginRoute";
import { useExclusiveAction } from "../useExclusiveAction";
import { actionErrorMessage } from "@/utils/action-error-message";
import { useState, useEffect } from "react";
import { Alert, Linking } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { ROUTES } from "@/constants/routes";
import { haptics } from "@/utils/haptics";
import { useAuth, parseServerSession } from "@/hooks/useAuth";
import { decodeAccessToken } from "@/utils/jwt";
import { useLogin } from "@/hooks/useApiQueries";
import { ApiError } from "@/api/client";

export function useLoginForm() {
  const router = useRouter();
  const { status, homeRoute } = useAuth();
  const { redirect, triageId } = useLocalSearchParams<{
    redirect?: string;
    triageId?: string;
  }>();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginErrorMsg, setLoginErrorMsg] = useState<string | null>(null);

  const loginMutation = useLogin();
  const isLoading = loginMutation.isPending;

  useEffect(() => {
    if (status === "authenticated" && homeRoute) {
      if (homeRoute === ROUTES.PATIENT.DASHBOARD && typeof triageId === "string" && triageId.trim()) {
        router.replace({
          pathname: ROUTES.PATIENT.MATCHING,
          params: { triageId },
        } as any);
      } else if (redirect && patientIntent(redirect) && homeRoute === ROUTES.PATIENT.DASHBOARD) {
        router.replace(patientEntry(redirect));
      } else {
        router.replace(homeRoute as any);
      }
    }
  }, [status, homeRoute, redirect, triageId, router]);

  const handleCredentialLogin = useExclusiveAction(async () => {
    haptics.medium();
    setLoginErrorMsg(null);

    const normalizedUsername = username.trim();
    if (!normalizedUsername || !password) {
      setLoginErrorMsg("Silakan lengkapi username/email dan kata sandi.");
      haptics.error();
      return;
    }

    try {
      const response = await loginMutation.mutateAsync({
        username: normalizedUsername,
        password,
      });

      if (typeof response?.accessToken === "string") {
        const parsedSession = parseServerSession(response);
        if (!parsedSession) {
          const tokenClaims = decodeAccessToken(response.accessToken);
          haptics.error();
          if (tokenClaims?.role === "ADMIN") {
            setLoginErrorMsg(
              "Akun Admin hanya dapat mengakses Dashboard Admin Web dan tidak memiliki tampilan di aplikasi seluler Pasien/Praktisi.",
            );
          } else {
            setLoginErrorMsg(
              "Peran akun Anda tidak didukung pada aplikasi seluler ini.",
            );
          }
          return;
        }
        haptics.success();
      }
    } catch (err: unknown) {
      haptics.error();
      if (err instanceof ApiError) {
        if (err.statusCode === 401) {
          setLoginErrorMsg(
            "Periksa email dan kata sandi Anda.",
          );
        } else if (err.statusCode === 403) {
          setLoginErrorMsg(
            "Akun belum aktif. Buka kotak masuk email Anda untuk mengaktifkan akun.",
          );
        } else if (err.statusCode === 408 || err.error === "TIMEOUT") {
          setLoginErrorMsg(
            "Koneksi internet kehabisan waktu. Periksa koneksi Anda lalu coba lagi.",
          );
        } else {
          setLoginErrorMsg(
            actionErrorMessage(err, "Gagal masuk ke akun. Silakan coba lagi."),
          );
        }
      } else {
        setLoginErrorMsg(actionErrorMessage(err, "Gagal masuk ke akun. Silakan coba lagi."));
      }
    }
  });

  const openUrl = (url: string) => {
    haptics.light();
    Linking.openURL(url).catch(() => Alert.alert("Tautan gagal dibuka", "Coba lagi."));
  };

  return {
    router,
    screeningRedirect: patientIntent(redirect),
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
  };
}
