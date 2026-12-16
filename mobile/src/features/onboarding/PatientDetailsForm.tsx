import { ActivityIndicator } from "react-native";
import { Lock, ArrowRight } from "lucide-react-native";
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
} from "@/components/ui";
import { AppIcon } from "@/components/common/AppIcon";
import { haptics } from "@/utils/haptics";
import type { usePatientOnboarding } from "./usePatientOnboarding";

export function PatientDetailsForm({
  createProfileMutation,
  isVerified,
  verifiedIdentity,
  gender,
  setGender,
  phoneNumber,
  setPhoneNumber,
  address,
  setAddress,
  medicalRecordNumber, setMedicalRecordNumber,
  errorMsg,
  handleSubmitProfile,
}: Pick<ReturnType<typeof usePatientOnboarding>,
  "createProfileMutation" | "isVerified" | "verifiedIdentity" | "gender" | "setGender" | "phoneNumber" | "setPhoneNumber" | "address" | "setAddress" | "medicalRecordNumber" | "setMedicalRecordNumber" | "errorMsg" | "handleSubmitProfile"
>) {
  return (
    <VStack space="md">
      <Card className="bg-card rounded-2xl p-4 border border-border">
        <VStack space="md">
          <HStack space="xs" className="items-center mb-1">
            {isVerified && <AppIcon icon={Lock} size={16} tone="primary" />}
            <Text size="sm" className="font-bold text-foreground">
              {isVerified ? "Data Identitas Terverifikasi" : "Data Identitas & Rekam Medis"}
            </Text>
          </HStack>

          {isVerified && verifiedIdentity ? (
            <VStack space="xs">
              <Text bold>{verifiedIdentity.fullName ||
                [verifiedIdentity.firstName, verifiedIdentity.lastName].filter(Boolean).join(" ")}</Text>
              {verifiedIdentity.nik && <Text>NIK •••• {verifiedIdentity.nik.slice(-4)}</Text>}
              {verifiedIdentity.birthDate && <Text>Tanggal lahir {verifiedIdentity.birthDate.slice(0, 10)}</Text>}
            </VStack>
          ) : (
            <Text>Nama, NIK, dan tanggal lahir akan terisi setelah verifikasi e-KTP.</Text>
          )}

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

            <FormControl>
              <FormControlLabel>
                <FormControlLabelText>Nomor rekam medis (opsional)</FormControlLabelText>
              </FormControlLabel>
              <Input className="rounded-xl border-border bg-background h-11">
                <InputField
                  accessibilityLabel="Nomor rekam medis"
                  placeholder="Nomor dari fasilitas kesehatan"
                  value={medicalRecordNumber}
                  onChangeText={setMedicalRecordNumber}
                  autoCapitalize="characters"
                  maxLength={32}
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
              isDisabled={!isVerified || createProfileMutation.isPending}
              className="w-full h-12 rounded-xl bg-primary active:opacity-90 mt-2 flex-row items-center justify-center"
            >
              {createProfileMutation.isPending ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <HStack space="xs" className="items-center">
                  <ButtonText className="text-primary-foreground font-bold text-base">
                    Simpan dan lanjutkan
                  </ButtonText>
                  <ButtonIcon as={ArrowRight} className="text-primary-foreground ml-1" />
                </HStack>
              )}
            </Button>
          </VStack>
        </Card>
      </VStack>
  );
}
