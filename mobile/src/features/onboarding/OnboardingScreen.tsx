import { SafeAreaView } from "react-native-safe-area-context";
import { LogOut } from "lucide-react-native";
import { Text, VStack, Pressable, ScrollView } from "@/components/ui";
import { AppHeader } from "@/components/common";
import { AppIcon } from "@/components/common/AppIcon";
import { ROUTES } from "@/constants/routes";
import { haptics } from "@/utils/haptics";
import { VerificationCard } from "./VerificationCard";
import { PatientDetailsForm } from "./PatientDetailsForm";
import { usePatientOnboarding } from "./usePatientOnboarding";

export default function PatientOnboardingScreen() {
  const model = usePatientOnboarding();
  const { router, handleSignOut } = model;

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
            Selesaikan verifikasi e-KTP dan lengkapi data rekam medis Anda secara bersamaan.
          </Text>
        </VStack>

        {/* KYC Verification Card */}
        <VerificationCard {...model} />

        {/* Patient Profile Form (Always visible together with Didit verification) */}
        <PatientDetailsForm {...model} />
      </ScrollView>
    </SafeAreaView>
  );
}
