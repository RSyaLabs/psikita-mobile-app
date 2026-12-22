import type { PractitionerType } from "@/constants/enums";
import { ArrowRight, ShieldCheck, Lock } from "lucide-react-native";
import {
  Box,
  VStack,
  HStack,
  Heading,
  Text,
  Button,
  ButtonText,
  ButtonIcon,
  Input,
  InputField,
  FormControl,
  FormControlLabel,
  FormControlLabelText,
} from "@/components/ui";
import { haptics } from "@/utils/haptics";
import { PractitionerRoleSelector } from "./PractitionerRoleSelector";
import { PractitionerBackground } from "./PractitionerBackground";
import { SpecialtyPicker } from "./SpecialtyPicker";

export interface RegisterStepRoleProps {
  practitionerType: PractitionerType;
  onSelectType: (type: PractitionerType) => void;
  fullName: string;
  onChangeFullName: (val: string) => void;
  nik: string;
  onChangeNik: (val: string) => void;
  degree: string;
  onChangeDegree: (value: string) => void;
  graduationYear: string;
  onChangeGraduationYear: (value: string) => void;
  almamater: string;
  onChangeAlmamater: (val: string) => void;
  selectedSpecialty: string;
  onSelectSpecialty: (val: string) => void;
  birthDate?: string;
  onChangeBirthDate?: (val: string) => void;
  gender?: "MALE" | "FEMALE";
  onChangeGender?: (val: "MALE" | "FEMALE") => void;
  npwp?: string;
  onChangeNpwp?: (val: string) => void;
  onNext: () => void;
  isVerifiedDidit?: boolean;
  kycStatusLabel?: string;
  isKycLaunching?: boolean;
  isKycRefreshing?: boolean;
  onStartDidit?: () => void;
  onRefreshDidit?: () => void;
}

export function RegisterStepRole({
  practitionerType,
  onSelectType,
  fullName,
  onChangeFullName,
  nik,
  onChangeNik,
  almamater,
  onChangeAlmamater,
  degree, onChangeDegree, graduationYear, onChangeGraduationYear,
  selectedSpecialty,
  onSelectSpecialty,
  birthDate = "",
  onChangeBirthDate,
  gender,
  onChangeGender,
  npwp = "",
  onChangeNpwp,
  onNext,
  isVerifiedDidit,
  kycStatusLabel,
  isKycLaunching = false,
  isKycRefreshing = false,
  onStartDidit,
  onRefreshDidit,
}: RegisterStepRoleProps) {
  const checkingStatus = kycStatusLabel === "PENDING";
  const nextLabel = practitionerType === "PSYCHIATRIST" ? "Lanjut ke STR dan SIP" : "Lanjut ke SIPP";
  const isNikValid = nik.trim().length === 16;

  return (
    <VStack space="lg">
      <Heading size="lg" className="font-bold text-foreground">Pilih profesi</Heading>
      <PractitionerRoleSelector
        practitionerType={practitionerType}
        onSelectType={onSelectType}
      />
      {/* Form Inputs */}
      <VStack
        space="md"
        className="bg-card p-4 rounded-3xl border border-border"
      >
        <Heading size="md" bold>Identitas Anda</Heading>
        {isVerifiedDidit ? (
          <Box className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-3 flex-row items-center">
            <ShieldCheck size={18} color="#10B981" />
            <Text size="sm" className="font-semibold text-emerald-700 ml-2 flex-1">
              Nama dan NIK terverifikasi
            </Text>
          </Box>
        ) : onStartDidit ? (
          <Box className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-3.5 gap-2.5">
            <HStack space="sm" className="items-center">
              <ShieldCheck size={18} color="#D97706" />
              <Text size="sm" className="font-semibold text-amber-800 flex-1">
                {kycStatusLabel === "PENDING"
                  ? "e-KTP sedang diperiksa. Anda bisa melengkapi profil sambil menunggu."
                  : "Verifikasi e-KTP dulu, lalu lengkapi profil Anda."}
              </Text>
            </HStack>
            <VStack space="sm">
              <Button
                size="sm"
                onPress={checkingStatus ? onRefreshDidit : onStartDidit}
                isDisabled={isKycLaunching || isKycRefreshing || (checkingStatus && !onRefreshDidit)}
                className="rounded-xl bg-primary min-h-[48px] px-3 items-center justify-center"
              >
                <ButtonText className="text-primary-foreground font-semibold text-sm">
                  {checkingStatus ? (isKycRefreshing ? "Memeriksa…" : "Cek Status")
                    : isKycLaunching ? "Membuka…" : "Verifikasi e-KTP"}
                </ButtonText>
              </Button>
            </VStack>
          </Box>
        ) : null}

        {/* Nama Lengkap & Gelar */}
        <FormControl>
          <FormControlLabel>
            <FormControlLabelText className="text-sm font-semibold text-foreground">
              Nama Lengkap & Gelar Profesi
            </FormControlLabelText>
          </FormControlLabel>
          <Input className="bg-background rounded-xl px-3.5 h-12 border-border">
            <InputField
              placeholder={
                practitionerType === "PSYCHIATRIST"
                  ? "cth: dr. Nadia Putri, Sp.KJ"
                  : "cth: Ahmad Fauzi, M.Psi., Psikolog"
              }
              value={fullName}
              onChangeText={onChangeFullName}
              className="text-sm text-foreground placeholder:text-muted-foreground"
            />
          </Input>
        </FormControl>

        {/* NIK KTP (16 Digit) */}
        <FormControl>
          <HStack space="xs" className="items-center justify-between mb-1 gap-2">
            <HStack space="xs" className="items-center flex-1 min-w-0">
              <FormControlLabelText className="text-sm font-semibold text-foreground flex-shrink">
                Nomor Induk Kependudukan (NIK)
              </FormControlLabelText>
              {isVerifiedDidit && <Lock size={14} color="#6B7280" />}
            </HStack>
            <Text
              size="sm"
              className={`text-sm font-bold ${
                isNikValid ? "text-primary" : "text-muted-foreground"
              }`}
            >
              {nik.length}/16 Digit
            </Text>
          </HStack>
          <Input
            className={`bg-background rounded-xl px-3.5 h-12 ${
              isVerifiedDidit ? "bg-muted/40 border-border" : isNikValid ? "border-primary" : "border-border"
            }`}
          >
            <InputField
              placeholder="16 digit sesuai e-KTP"
              keyboardType="number-pad"
              maxLength={16}
              value={nik}
              onChangeText={onChangeNik}
              editable={!isVerifiedDidit}
              className="text-sm text-foreground placeholder:text-muted-foreground"
            />
          </Input>
        </FormControl>

        <PractitionerBackground
          almamater={almamater}
          onChangeAlmamater={onChangeAlmamater}
          degree={degree}
          onChangeDegree={onChangeDegree}
          graduationYear={graduationYear}
          onChangeGraduationYear={onChangeGraduationYear}
          birthDate={birthDate}
          onChangeBirthDate={isVerifiedDidit ? undefined : onChangeBirthDate}
          gender={gender}
          onChangeGender={onChangeGender}
          npwp={npwp}
          onChangeNpwp={onChangeNpwp}
        />
        <SpecialtyPicker
          selectedSpecialty={selectedSpecialty}
          onSelectSpecialty={onSelectSpecialty}
        />
      </VStack>

      {/* Next Button */}
      <Button
        size="default"
        onPress={() => {
          haptics.medium();
          onNext();
        }}
        accessibilityRole="button"
        accessibilityLabel={nextLabel}
        className="w-full min-h-[52px] bg-primary rounded-2xl flex-row items-center justify-center gap-2 active:opacity-90"
      >
        <ButtonText className="text-primary-foreground font-semibold text-sm">
          {nextLabel}
        </ButtonText>
        <ButtonIcon as={ArrowRight} className="text-primary-foreground" />
      </Button>
    </VStack>
  );
}
