import { useCallback } from "react";
import { BackHandler } from "react-native";
import { useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { safeNavigateBack } from "@/utils/navigation";
import { HelpCircle } from "lucide-react-native";
import {
  Box,
  Text,
  VStack,
  HStack,
  Pressable,
  ScrollView,
  Badge,
  BadgeText,
  Toast,
  ToastTitle,
  ToastDescription,
} from "@/components/ui";
import { AppHeader } from "@/components/common";
import { RegisterStepRole, RegisterStepLegal } from "@/components/practitioner/register";
import { haptics } from "@/utils/haptics";
import { usePractitionerRegistration } from "./usePractitionerRegistration";

export default function PractitionerRegisterScreen() {
  const {
    router,
    toast,
    registerFallbackRoute,
    registerMutation,
    startKycMutation,
    kycStatus,
    refetchKyc,
    isKycRefetching,
    isVerified,
    step,
    setStep,
    degree,
    setDegree,
    graduationYear,
    setGraduationYear,
    practitionerType,
    fullName,
    setFullName,
    nik,
    setNik,
    almamater,
    setAlmamater,
    birthDate,
    setBirthDate,
    gender,
    setGender,
    npwp,
    setNpwp,
    selectedSpecialty,
    setSelectedSpecialty,
    handleStartDidit,
    strNumber,
    setStrNumber,
    sippNumber,
    setSippNumber,
    agreedToEthic,
    setAgreedToEthic,
    handleSelectType,
    handleNextStep1,
    handleSubmit,
  } = usePractitionerRegistration();

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (step === 2) {
          setStep(1);
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, [setStep, step]),
  );

  return (
    <SafeAreaView className="flex-1 bg-background">
      <AppHeader
        title="Registrasi Praktisi"
        fallbackRoute={registerFallbackRoute}
        onBack={() => {
          if (step === 2) {
            setStep(1);
          } else {
            safeNavigateBack(router, registerFallbackRoute);
          }
        }}
        rightAction={
          <Pressable
            onPress={() => {
              haptics.light();
              toast.show({
                placement: "top",
                render: ({ id }) => (
                  <Toast nativeID={id} action="info">
                    <ToastTitle>Panduan Registrasi Mitra</ToastTitle>
                    <ToastDescription>
                      Lengkapi verifikasi e-KTP dan data STR/SIP Kemenkes.
                    </ToastDescription>
                  </Toast>
                ),
              });
            }}
            accessibilityRole="button"
            accessibilityLabel="Bantuan registrasi praktisi"
            className="w-9 h-9 items-center justify-center rounded-lg active:bg-muted"
          >
            <HelpCircle size={18} color="#75618E" />
          </Pressable>
        }
      />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 14,
          paddingBottom: 40,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Sleek Step Progress Indicator */}
        <VStack space="xs" className="mb-5">
          <HStack space="xs" className="items-center justify-between">
            <Text
              size="sm"
              className="font-bold text-foreground tracking-wide uppercase text-sm"
            >
              {step === 1
                ? "Langkah 1/2 • Identitas & Profesi"
                : "Langkah 2/2 • Legalitas Kemenkes"}
            </Text>
            <Badge
              variant="outline"
              className="border-primary/30 bg-primary/5 px-2.5 py-0.5 rounded-full"
            >
              <BadgeText className="text-sm font-bold text-primary">
                {practitionerType === "PSYCHOLOGIST"
                  ? "Psikolog Klinis"
                  : "Dokter Psikiater"}
              </BadgeText>
            </Badge>
          </HStack>

          {/* Minimal 2-segment progress line */}
          <HStack space="xs" className="items-center mt-1">
            <Box
              className={`flex-1 h-1.5 rounded-full ${step >= 1 ? "bg-primary" : "bg-muted"}`}
            />
            <Box
              className={`flex-1 h-1.5 rounded-full ${step === 2 ? "bg-primary" : "bg-muted"}`}
            />
          </HStack>
        </VStack>

        {/* STEP 1: Identitas & Profesi */}
        {step === 1 && (
          <RegisterStepRole
            practitionerType={practitionerType}
            onSelectType={handleSelectType}
            fullName={fullName}
            onChangeFullName={setFullName}
            nik={nik}
            onChangeNik={setNik}
            almamater={almamater}
            onChangeAlmamater={setAlmamater}
            degree={degree}
            onChangeDegree={setDegree}
            graduationYear={graduationYear}
            onChangeGraduationYear={setGraduationYear}
            selectedSpecialty={selectedSpecialty}
            onSelectSpecialty={setSelectedSpecialty}
            birthDate={birthDate}
            onChangeBirthDate={setBirthDate}
            gender={gender}
            onChangeGender={setGender}
            npwp={npwp}
            onChangeNpwp={setNpwp}
            onNext={handleNextStep1}
            isVerifiedDidit={isVerified}
            kycStatusLabel={kycStatus?.status}
            isKycLaunching={startKycMutation.isPending}
            isKycRefreshing={isKycRefetching}
            onStartDidit={() => {
              void handleStartDidit();
            }}
            onRefreshDidit={() => {
              haptics.light();
              void refetchKyc();
            }}
          />
        )}

        {/* STEP 2: Legalitas & Berkas Kemenkes */}
        {step === 2 && (
          <RegisterStepLegal
            practitionerType={practitionerType}
            strNumber={strNumber}
            onChangeStrNumber={setStrNumber}
            sippNumber={sippNumber}
            onChangeSippNumber={setSippNumber}
            agreedToEthic={agreedToEthic}
            onToggleEthic={() => setAgreedToEthic(!agreedToEthic)}
            isSubmitting={registerMutation.isPending}
            onSubmit={handleSubmit}
            onBack={() => setStep(1)}
          />
        )}
      </ScrollView>


    </SafeAreaView>
  );
}
