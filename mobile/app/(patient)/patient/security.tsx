import { actionErrorMessage } from "@/utils/action-error-message";
import React, { useCallback, useState, useEffect } from "react";
import { useFocusEffect, useRouter, useLocalSearchParams } from "expo-router";
import { Alert, BackHandler } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  SecuritySettingsView,
  ChangePasswordView,
  DeleteAccountView,
} from "@/components/patient/account";
import { useAuth } from "@/hooks/useAuth";
import { authService } from "@/api/auth.service";

import { ROUTES } from "@/constants/routes";
import { safeNavigateBack } from "@/utils/navigation";
import { haptics } from "@/utils/haptics";
import { showPlatformAlert } from "@/utils/platformAlert";

export type SecurityStep = "main" | "change-password" | "delete-account";

function resolveSecurityStep(step?: string, view?: string): SecurityStep {
  if (view === "password" || step === "change-password") return "change-password";
  if (view === "delete" || step === "delete-account") return "delete-account";
  return "main";
}

export default function SecurityScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ step?: SecurityStep; view?: string }>();
  const [step, setStep] = useState<SecurityStep>(() =>
    resolveSecurityStep(params.step, params.view),
  );
  const { user, signOut } = useAuth();
  const [activeSessionCount, setActiveSessionCount] = useState<number | undefined>(undefined);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    setStep(resolveSecurityStep(params.step, params.view));
  }, [params.step, params.view]);

  useEffect(() => {
    if (!user) return;
    let mounted = true;
    authService
      .getMySessions()
      .then((res) => {
        if (!mounted) return;
        setActiveSessionCount(res.count);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [user]);

  const handleBack = () => {
    if (step !== "main") setStep("main");
    else safeNavigateBack(router, ROUTES.PATIENT.PROFILE);
  };

  useFocusEffect(
    useCallback(() => {
      if (step === "main") return;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        setStep("main");
        return true;
      });
      return () => sub.remove();
    }, [step]),
  );

  const executeLogoutCurrentSession = async () => {
    if (!user) {
      haptics.error();
      Alert.alert("Belum Masuk Akun", "Silakan masuk akun terlebih dahulu untuk keluar.");
      return;
    }
    setIsBusy(true);
    try {
      haptics.success();
      await signOut();
      router.replace(ROUTES.AUTH.LOGIN as any);
    } catch (err: unknown) {
      haptics.error();
      const message =
        actionErrorMessage(err, "Terjadi kendala saat mengakhiri sesi perangkat.");
      Alert.alert("Gagal Mengakhiri Sesi", message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleLogoutOtherDevices = () => {
    showPlatformAlert(
      "Keluar dari Perangkat Lain",
      "Untuk mengamankan akun dari perangkat lain, ubah kata sandi Anda atau keluar dari sesi aktif pada perangkat ini.",
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Ubah Kata Sandi",
          onPress: () => setStep("change-password"),
        },
        {
          text: "Keluar Sesi Ini",
          style: "destructive",
          onPress: () => {
            void executeLogoutCurrentSession();
          },
        },
      ],
    );
  };

  const handleLogoutAllDevices = () => {
    showPlatformAlert(
      "Keluar dari Sesi Ini",
      "Sesi aktif pada perangkat ini akan diakhiri melalui logout aman.",
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Keluar",
          style: "destructive",
          onPress: () => {
            void executeLogoutCurrentSession();
          },
        },
      ],
    );
  };

  const handleChangePasswordSubmit = async (data: {
    currentPass: string;
    newPass: string;
  }) => {
    if (!user) {
      haptics.error();
      Alert.alert("Belum Masuk Akun", "Masuk ke akun Anda untuk memperbarui kata sandi.", [
        { text: "OK", onPress: () => setStep("main") },
      ]);
      return;
    }
    setIsBusy(true);
    try {
      await authService.updatePassword({
        oldPassword: data.currentPass,
        newPassword: data.newPass,
      });
      haptics.success();
      Alert.alert("Sukses", "Kata sandi Anda berhasil diperbarui.", [
        { text: "OK", onPress: () => setStep("main") },
      ]);
    } catch (err: unknown) {
      haptics.error();
      const message =
        actionErrorMessage(err, "Gagal memperbarui kata sandi. Periksa koneksi Anda.");
      Alert.alert("Gagal Mengubah Kata Sandi", message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmDelete = async (_password: string) => {
    if (!user) {
      haptics.error();
      Alert.alert("Belum Masuk Akun", "Penghapusan akun hanya tersedia pada akun terdaftar.", [
        { text: "Mengerti", onPress: () => setStep("main") },
      ]);
      return;
    }
    setIsBusy(true);
    try {
      await authService.deleteMyAccount();
      haptics.success();
      showPlatformAlert(
        "Penghapusan Akun Dijadwalkan",
        "Permintaan penghapusan akun Anda sudah diterima.",
        [
          {
            text: "Mengerti",
            onPress: async () => {
              try {
                await signOut();
              } finally {
                router.replace(ROUTES.AUTH.LOGIN as any);
              }
            },
          },
        ],
      );
    } catch (err: unknown) {
      haptics.error();
      const message =
        actionErrorMessage(err, "Gagal memproses penghapusan akun. Silakan coba lagi.");
      Alert.alert("Gagal Menghapus Akun", message);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#FAF8F5]" edges={["top", "bottom"]}>
      {step === "main" && (
        <SecuritySettingsView
          onBack={handleBack}
          onChangePassword={() => setStep("change-password")}
          onOtpLogin={() =>
            router.push({
              pathname: ROUTES.AUTH.FORGOT_PASSWORD,
              params: { mode: "otp", email: user?.email },
            } as any)
          }
          onGoogleAccountInfo={() =>
            Alert.alert(
              "Akun Google",
              user?.email
                ? `Masuk cepat tersedia melalui email ${user.email} di halaman login.`
                : "Masuk dengan Google tersedia di halaman login aplikasi.",
            )
          }
          onLogoutOtherDevice={handleLogoutOtherDevices}
          onLogoutAllDevices={handleLogoutAllDevices}
          onDeleteAccount={() => setStep("delete-account")}
          activeSessionCount={activeSessionCount}
          isRevoking={isBusy}
        />
      )}
      {step === "change-password" && (
        <ChangePasswordView
          onBack={handleBack}
          onSubmit={(data) => {
            void handleChangePasswordSubmit(data);
          }}
          onForgotPassword={() => router.push(ROUTES.AUTH.FORGOT_PASSWORD as any)}
          onCancel={() => setStep("main")}
          isLoading={isBusy}
        />
      )}
      {step === "delete-account" && (
        <DeleteAccountView
          onBack={handleBack}
          onConfirmDelete={handleConfirmDelete}
          onCancel={() => setStep("main")}
          isLoading={isBusy}
        />
      )}
    </SafeAreaView>
  );
}
