import React, { useState, useEffect } from "react";
import { ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ShieldCheck,
  ShieldAlert,
  Lock,
  ExternalLink,
  RefreshCw,
  ArrowRight,
  LogOut,
} from "lucide-react-native";
import {
  Box,
  Text,
  VStack,
  HStack,
  Pressable,
  Button,
  ButtonText,
  ButtonIcon,
  Input,
  InputField,
  FormControl,
  FormControlLabel,
  FormControlLabelText,
  Card,
  Badge,
  BadgeText,
  ScrollView,
  useToast,
  Toast,
  ToastTitle,
  ToastDescription,
} from "@/components/ui";
import { AppHeader } from "@/components/common";
import { AppIcon } from "@/components/common/AppIcon";
import { ROUTES } from "@/constants/routes";
import { haptics } from "@/utils/haptics";
import {
  useMyVerificationStatus,
  useStartDiditVerification,
  useCreatePatientProfile,
} from "@/hooks/useApiQueries";
import { useAuth } from "@/hooks/useAuth";
import { launchDiditVerification } from "@/services/didit-kyc";
import { getPendingDisplayName, isKycVerifiedStatus } from "@/utils/profile-name";

export default function PatientOnboardingScreen() {
  const router = useRouter();
  const toast = useToast();
  const { user, signOut } = useAuth();
  const [savedDisplayName, setSavedDisplayName] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    getPendingDisplayName(user?.email).then((name) => {
      if (mounted) setSavedDisplayName(name);
    });
    return () => {
      mounted = false;
    };
  }, [user?.email]);

  const {
    data: kycStatus,
    isLoading: isKycLoading,
    refetch: refetchKyc,
    isRefetching: isKycRefetching,
  } = useMyVerificationStatus();

  const startKycMutation = useStartDiditVerification();
  const createProfileMutation = useCreatePatientProfile();

  const isVerified = isKycVerifiedStatus(kycStatus?.status);
  const verifiedIdentity = kycStatus?.identity;

  // Form Fields (selalu tampil berdampingan dengan verifikasi Didit)
  const [fullName, setFullName] = useState("");
  const [nik, setNik] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [gender, setGender] = useState<"MALE" | "FEMALE">("MALE");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [address, setAddress] = useState("");
  const [bpjsNumber, setBpjsNumber] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const hasEditedNameRef = React.useRef(false);

  useEffect(() => {
    if (verifiedIdentity?.nik) {
      setNik(verifiedIdentity.nik);
    }
    const verifiedName =
      verifiedIdentity?.fullName ||
      [verifiedIdentity?.firstName, verifiedIdentity?.lastName]
        .filter(Boolean)
        .join(" ")
        .trim();
    if (verifiedName) {
      setFullName(verifiedName);
    } else if (savedDisplayName && !hasEditedNameRef.current) {
      setFullName((prev) => (prev.trim() ? prev : savedDisplayName));
    }
    if (verifiedIdentity?.birthDate) {
      setBirthDate(verifiedIdentity.birthDate.split("T")[0]);
    }
  }, [verifiedIdentity, savedDisplayName]);

  const handleStartDidit = async () => {
    haptics.selection();
    try {
      const session = await startKycMutation.mutateAsync();
      await launchDiditVerification(session, {
        onApproved: () => {
          haptics.success();
          refetchKyc();
          toast.show({
            placement: "top",
            render: ({ id }) => (
              <Toast nativeID={id} action="success">
                <ToastTitle>Verifikasi Berhasil</ToastTitle>
                <ToastDescription>
                  Identitas Anda telah terverifikasi. Silakan lengkapi profil di bawah ini.
                </ToastDescription>
              </Toast>
            ),
          });
        },
        onCompleted: () => {
          refetchKyc();
        },
        onCancelled: () => {
          toast.show({
            placement: "top",
            render: ({ id }) => (
              <Toast nativeID={id} action="info">
                <ToastTitle>Verifikasi Dibatalkan</ToastTitle>
                <ToastDescription>
                  Proses verifikasi belum selesai. Silakan coba kembali kapan saja.
                </ToastDescription>
              </Toast>
            ),
          });
        },
        onFallbackUrlLaunched: () => {
          toast.show({
            placement: "top",
            render: ({ id }) => (
              <Toast nativeID={id} action="info">
                <ToastTitle>Verifikasi Identitas</ToastTitle>
                <ToastDescription>
                  Membuka portal verifikasi identitas untuk menyelesaikan validasi akun Anda.
                </ToastDescription>
              </Toast>
            ),
          });
        },
        onError: (err) => {
          haptics.error();
          toast.show({
            placement: "top",
            render: ({ id }) => (
              <Toast nativeID={id} action="error">
                <ToastTitle>Kendala Verifikasi</ToastTitle>
                <ToastDescription>{err.message}</ToastDescription>
              </Toast>
            ),
          });
        },
      });
    } catch (err: unknown) {
      haptics.error();
      const message =
        err instanceof Error
          ? err.message
          : "Gagal memulai sesi verifikasi. Silakan coba lagi.";
      toast.show({
        placement: "top",
        render: ({ id }) => (
          <Toast nativeID={id} action="error">
            <ToastTitle>Kendala Memulai Verifikasi</ToastTitle>
            <ToastDescription>{message}</ToastDescription>
          </Toast>
        ),
      });
    }
  };

  const handleRefreshStatus = async () => {
    haptics.light();
    await refetchKyc();
  };

  const handleSubmitProfile = async () => {
    setErrorMsg(null);
    haptics.medium();

    const effectiveNik = (verifiedIdentity?.nik || nik).trim();
    const effectiveName = (
      verifiedIdentity?.fullName ||
      fullName ||
      savedDisplayName ||
      ""
    ).trim();
    const effectiveBirthDate = (
      verifiedIdentity?.birthDate || birthDate
    ).trim();

    if (!effectiveName) {
      setErrorMsg("Nama lengkap sesuai KTP wajib diisi.");
      haptics.error();
      return;
    }

    if (!/^\d{16}$/.test(effectiveNik)) {
      setErrorMsg(
        "NIK 16 digit wajib diisi atau dilengkapi melalui verifikasi e-KTP Didit.",
      );
      haptics.error();
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}/.test(effectiveBirthDate)) {
      setErrorMsg("Tanggal lahir wajib diisi dengan format YYYY-MM-DD (cth: 1995-05-14).");
      haptics.error();
      return;
    }

    if (!phoneNumber.trim()) {
      setErrorMsg("Nomor telepon aktif wajib diisi.");
      haptics.error();
      return;
    }

    if (!address.trim()) {
      setErrorMsg("Alamat domisili lengkap wajib diisi.");
      haptics.error();
      return;
    }

    const nameParts = effectiveName.split(/\s+/);
    const firstName =
      verifiedIdentity?.firstName?.trim() || nameParts[0] || "Pasien";
    const lastName =
      verifiedIdentity?.lastName !== undefined && verifiedIdentity?.lastName !== null
        ? verifiedIdentity.lastName
        : nameParts.slice(1).join(" ") || firstName;
    const generatedMRN = `RM-${new Date().getFullYear()}-${Math.floor(
      1000 + Math.random() * 9000,
    )}`;

    try {
      await createProfileMutation.mutateAsync({
        firstName,
        lastName,
        fullName: effectiveName,
        birthDate: effectiveBirthDate.split("T")[0],
        gender,
        nik: effectiveNik,
        phoneNumber: phoneNumber.trim(),
        address: address.trim(),
        medicalRecordNumber: generatedMRN,
        healthCoverageType: "BPJS",
        healthInsuranceId: bpjsNumber.trim() || effectiveNik,
        bpjsNumber: bpjsNumber.trim() || undefined,
      });

      haptics.success();
      toast.show({
        placement: "top",
        render: ({ id }) => (
          <Toast nativeID={id} action="success">
            <ToastTitle>Profil Pasien Berhasil Dibuat</ToastTitle>
            <ToastDescription>
              Selamat datang di SeraPhany. Rekam medis Anda telah aktif.
            </ToastDescription>
          </Toast>
        ),
      });

      router.replace(ROUTES.PATIENT.DASHBOARD);
    } catch (err: unknown) {
      haptics.error();
      const rawMessage =
        err instanceof Error
          ? err.message
          : "Gagal membuat profil pasien. Silakan coba lagi.";
      const message =
        !isVerified && rawMessage.toLowerCase().includes("verif")
          ? `${rawMessage} Data formulir tetap tersimpan — tekan "Mulai Verifikasi" Didit lalu klik Lanjut.`
          : rawMessage;
      setErrorMsg(message);
    }
  };

  const handleSignOut = async () => {
    haptics.medium();
    await signOut();
    router.replace(ROUTES.AUTH.LOGIN);
  };

  return (
    <SafeAreaView className="flex-1 bg-background">
      <AppHeader
        title="Pendaftaran Profil Pasien"
        fallbackRoute={ROUTES.PATIENT.DASHBOARD}
        onBack={() => {
          haptics.light();
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace(ROUTES.PATIENT.DASHBOARD);
          }
        }}
        rightAction={
          <Pressable
            onPress={handleSignOut}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            className="flex-row items-center p-1"
          >
            <AppIcon icon={LogOut} size={18} tone="muted" />
          </Pressable>
        }
      />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 16,
          paddingBottom: 48,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Step Badge */}
        <VStack space="xs" className="mb-4">
          <Text size="sm" className="font-bold text-foreground tracking-wide uppercase">
            Verifikasi Identitas & Input Data Pasien
          </Text>
          <Text size="sm" className="text-muted-foreground leading-relaxed">
            Selesaikan verifikasi e-KTP Didit dan lengkapi data rekam medis Anda secara bersamaan.
          </Text>
        </VStack>

        {/* KYC Verification Card */}
        <Card className="bg-card rounded-2xl p-4 border border-border mb-5">
          <VStack space="sm">
            <HStack space="md" className="items-center justify-between">
              <HStack space="sm" className="items-center flex-1">
                <Box
                  className={`w-10 h-10 rounded-xl items-center justify-center ${
                    isVerified ? "bg-emerald-500/10" : "bg-amber-500/10"
                  }`}
                >
                  <AppIcon
                    icon={isVerified ? ShieldCheck : ShieldAlert}
                    size={22}
                    color={isVerified ? "#10B981" : "#F59E0B"}
                  />
                </Box>
                <VStack space="xs" className="flex-1">
                  <Text size="sm" className="font-bold text-foreground">
                    Status Verifikasi
                  </Text>
                  <Text size="sm" className="text-muted-foreground">
                    {isVerified
                      ? "Identitas e-KTP Terverifikasi"
                      : kycStatus?.status === "PENDING"
                        ? "Sedang diproses..."
                        : "Belum diverifikasi"}
                  </Text>
                </VStack>
              </HStack>
              <Badge
                variant="outline"
                className={`px-2.5 py-0.5 rounded-full ${
                  isVerified
                    ? "border-emerald-500/30 bg-emerald-500/10"
                    : "border-amber-500/30 bg-amber-500/10"
                }`}
              >
                <BadgeText
                  className={`text-sm font-bold ${
                    isVerified ? "text-emerald-600" : "text-amber-600"
                  }`}
                >
                  {isVerified ? "TERVERIFIKASI" : "BELUM LENGKAP"}
                </BadgeText>
              </Badge>
            </HStack>

            {!isVerified && (
              <VStack space="sm" className="pt-2">
                <Text size="sm" className="text-muted-foreground leading-relaxed">
                  Lakukan foto e-KTP dan pindai wajah untuk memvalidasi akun Anda.
                </Text>
                <Button
                  size="lg"
                  onPress={handleStartDidit}
                  disabled={startKycMutation.isPending}
                  className="w-full h-12 rounded-xl bg-primary active:opacity-90 flex-row items-center justify-center"
                >
                  {startKycMutation.isPending ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <HStack space="xs" className="items-center">
                      <ButtonText className="text-primary-foreground font-bold text-base">
                        Mulai Verifikasi
                      </ButtonText>
                      <ButtonIcon as={ExternalLink} className="text-primary-foreground ml-1" />
                    </HStack>
                  )}
                </Button>

                <Button
                  variant="outline"
                  onPress={handleRefreshStatus}
                  disabled={isKycRefetching}
                  className="w-full h-11 rounded-xl border border-border bg-card flex-row items-center justify-center"
                >
                  {isKycRefetching ? (
                    <ActivityIndicator size="small" color="#4A3B6B" />
                  ) : (
                    <HStack space="xs" className="items-center">
                      <ButtonIcon as={RefreshCw} className="text-foreground mr-1" />
                      <ButtonText className="text-foreground font-semibold text-sm">
                        Cek Status
                      </ButtonText>
                    </HStack>
                  )}
                </Button>
              </VStack>
            )}
          </VStack>
        </Card>

        {/* Patient Profile Form (Always visible together with Didit verification) */}
        <VStack space="md">
          <Card className="bg-card rounded-2xl p-4 border border-border">
            <VStack space="md">
              <HStack space="xs" className="items-center mb-1">
                {isVerified && <AppIcon icon={Lock} size={16} tone="primary" />}
                <Text size="sm" className="font-bold text-foreground">
                  {isVerified ? "Data Identitas Terverifikasi" : "Data Identitas & Rekam Medis"}
                </Text>
              </HStack>

              {/* NIK */}
              <FormControl isRequired>
                <FormControlLabel>
                  <FormControlLabelText className="text-sm font-semibold text-foreground">
                    Nomor Induk Kependudukan (NIK 16 Digit)
                  </FormControlLabelText>
                </FormControlLabel>
                <Input
                  className={`rounded-xl border-border h-11 ${
                    isVerified && Boolean(verifiedIdentity?.nik) ? "bg-muted/40" : "bg-background"
                  }`}
                >
                  <InputField
                    placeholder="3171xxxxxxxxxxxx (16 digit)"
                    value={verifiedIdentity?.nik || nik}
                    onChangeText={setNik}
                    keyboardType="number-pad"
                    maxLength={16}
                    editable={!(isVerified && Boolean(verifiedIdentity?.nik))}
                    className="text-sm font-medium text-foreground"
                  />
                </Input>
              </FormControl>

              {/* Nama Lengkap */}
              <FormControl isRequired>
                <FormControlLabel>
                  <FormControlLabelText className="text-sm font-semibold text-foreground">
                    Nama Lengkap (Sesuai KTP)
                  </FormControlLabelText>
                </FormControlLabel>
                <Input
                  className={`rounded-xl border-border h-11 ${
                    isVerified && Boolean(verifiedIdentity?.fullName) ? "bg-muted/40" : "bg-background"
                  }`}
                >
                  <InputField
                    placeholder="Nama lengkap Anda"
                    value={verifiedIdentity?.fullName || fullName}
                    onChangeText={(txt) => {
                      hasEditedNameRef.current = true;
                      setFullName(txt);
                    }}
                    editable={!(isVerified && Boolean(verifiedIdentity?.fullName))}
                    className="text-sm font-medium text-foreground"
                  />
                </Input>
              </FormControl>

              {/* Tanggal Lahir */}
              <FormControl isRequired>
                <FormControlLabel>
                  <FormControlLabelText className="text-sm font-semibold text-foreground">
                    Tanggal Lahir (YYYY-MM-DD)
                  </FormControlLabelText>
                </FormControlLabel>
                <Input
                  className={`rounded-xl border-border h-11 ${
                    isVerified && Boolean(verifiedIdentity?.birthDate) ? "bg-muted/40" : "bg-background"
                  }`}
                >
                  <InputField
                    placeholder="cth: 1995-05-14"
                    value={verifiedIdentity?.birthDate?.split("T")[0] || birthDate}
                    onChangeText={setBirthDate}
                    editable={!(isVerified && Boolean(verifiedIdentity?.birthDate))}
                    className="text-sm font-medium text-foreground"
                  />
                </Input>
              </FormControl>

              {/* Jenis Kelamin */}
                <FormControl isRequired>
                  <FormControlLabel>
                    <FormControlLabelText className="text-sm font-semibold text-foreground">
                      Jenis Kelamin
                    </FormControlLabelText>
                  </FormControlLabel>
                  <HStack space="sm" className="pt-1">
                    <Pressable
                      onPress={() => {
                        haptics.selection();
                        setGender("MALE");
                      }}
                      className={`flex-1 p-3 rounded-xl border flex-row items-center justify-center ${
                        gender === "MALE"
                          ? "bg-primary/10 border-primary"
                          : "bg-background border-border"
                      }`}
                    >
                      <Text
                        size="sm"
                        className={`font-bold ${
                          gender === "MALE" ? "text-primary" : "text-foreground"
                        }`}
                      >
                        Laki-laki
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        haptics.selection();
                        setGender("FEMALE");
                      }}
                      className={`flex-1 p-3 rounded-xl border flex-row items-center justify-center ${
                        gender === "FEMALE"
                          ? "bg-primary/10 border-primary"
                          : "bg-background border-border"
                      }`}
                    >
                      <Text
                        size="sm"
                        className={`font-bold ${
                          gender === "FEMALE" ? "text-primary" : "text-foreground"
                        }`}
                      >
                        Perempuan
                      </Text>
                    </Pressable>
                  </HStack>
                </FormControl>

                {/* Nomor Telepon */}
                <FormControl isRequired>
                  <FormControlLabel>
                    <FormControlLabelText className="text-sm font-semibold text-foreground">
                      Nomor Telepon / WhatsApp
                    </FormControlLabelText>
                  </FormControlLabel>
                  <Input className="rounded-xl border-border bg-background h-11">
                    <InputField
                      placeholder="081234567890"
                      value={phoneNumber}
                      onChangeText={setPhoneNumber}
                      keyboardType="phone-pad"
                      className="text-sm font-medium text-foreground"
                    />
                  </Input>
                </FormControl>

                {/* Alamat Lengkap */}
                <FormControl isRequired>
                  <FormControlLabel>
                    <FormControlLabelText className="text-sm font-semibold text-foreground">
                      Alamat Domisili Lengkap
                    </FormControlLabelText>
                  </FormControlLabel>
                  <Input className="rounded-xl border-border bg-background h-11">
                    <InputField
                      placeholder="Jl. Merdeka No. 1, Jakarta"
                      value={address}
                      onChangeText={setAddress}
                      className="text-sm font-medium text-foreground"
                    />
                  </Input>
                </FormControl>

                {/* Nomor BPJS (Opsional) */}
                <FormControl>
                  <FormControlLabel>
                    <FormControlLabelText className="text-sm font-semibold text-foreground">
                      Nomor BPJS Kesehatan (Opsional)
                    </FormControlLabelText>
                  </FormControlLabel>
                  <Input className="rounded-xl border-border bg-background h-11">
                    <InputField
                      placeholder="000123456789 (opsional)"
                      value={bpjsNumber}
                      onChangeText={setBpjsNumber}
                      keyboardType="number-pad"
                      className="text-sm font-medium text-foreground"
                    />
                  </Input>
                </FormControl>

                {errorMsg && (
                  <Box className="bg-destructive/10 border border-destructive/20 p-3 rounded-xl">
                    <Text size="sm" className="text-destructive font-medium">
                      {errorMsg}
                    </Text>
                  </Box>
                )}

                <Button
                  size="lg"
                  onPress={handleSubmitProfile}
                  disabled={createProfileMutation.isPending}
                  className="w-full h-12 rounded-xl bg-primary active:opacity-90 mt-2 flex-row items-center justify-center"
                >
                  {createProfileMutation.isPending ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <HStack space="xs" className="items-center">
                      <ButtonText className="text-primary-foreground font-bold text-base">
                        Lanjut & Masuk ke Dashboard
                      </ButtonText>
                      <ButtonIcon as={ArrowRight} className="text-primary-foreground ml-1" />
                    </HStack>
                  )}
                </Button>
              </VStack>
            </Card>
          </VStack>
      </ScrollView>
    </SafeAreaView>
  );
}
