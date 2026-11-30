import React from "react";
import type { PractitionerType } from "@/constants/enums";
import {
  Brain,
  Stethoscope,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Lock,
} from "lucide-react-native";
import {
  Box,
  VStack,
  HStack,
  Heading,
  Text,
  Pressable,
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

export interface RegisterStepRoleProps {
  practitionerType: PractitionerType;
  onSelectType: (type: PractitionerType) => void;
  fullName: string;
  onChangeFullName: (val: string) => void;
  nik: string;
  onChangeNik: (val: string) => void;
  phone: string;
  onChangePhone: (val: string) => void;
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

const SPECIALTIES = [
  "Psikologi Klinis Dewasa",
  "Anak & Remaja",
  "Trauma & PTSD",
  "Adiksi & Ketergantungan",
  "Neuropsikiatri & Mood Disorder",
];

export function RegisterStepRole({
  practitionerType,
  onSelectType,
  fullName,
  onChangeFullName,
  nik,
  onChangeNik,
  phone,
  onChangePhone,
  almamater,
  onChangeAlmamater,
  selectedSpecialty,
  onSelectSpecialty,
  birthDate = "",
  onChangeBirthDate,
  gender = "FEMALE",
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
  const isNikValid = nik.trim().length === 16;

  return (
    <VStack space="lg">
      {/* Header info */}
      <VStack space="xs">
        <Heading size="lg" className="font-bold text-foreground">
          Pilih Jenis Praktik
        </Heading>
        <Text size="sm" className="text-muted-foreground">
          Kredensial diverifikasi secara ketat sesuai regulasi Kemenkes RI.
        </Text>
      </VStack>

      {/* Segmented Role Selector */}
      <HStack space="sm">
        <Pressable
          onPress={() => onSelectType("PSYCHOLOGIST")}
          accessibilityRole="button"
          accessibilityLabel="Pilih jenis Psikolog Klinis"
          className={`flex-1 p-3.5 rounded-2xl border ${
            practitionerType === "PSYCHOLOGIST"
              ? "bg-primary/10 border-primary"
              : "bg-card border-border active:bg-muted/50"
          }`}
        >
          <HStack space="xs" className="items-center justify-between mb-1">
            <Brain
              size={20}
              className={
                practitionerType === "PSYCHOLOGIST"
                  ? "text-primary"
                  : "text-muted-foreground"
              }
            />
            {practitionerType === "PSYCHOLOGIST" && (
              <CheckCircle2 size={16} className="text-primary" />
            )}
          </HStack>
          <Text
            size="sm"
            className={`font-bold ${
              practitionerType === "PSYCHOLOGIST"
                ? "text-primary"
                : "text-foreground"
            }`}
          >
            Psikolog Klinis
          </Text>
          <Text size="sm" className="text-muted-foreground font-medium text-sm mt-0.5">
            Konseling, tes psikologi & psikoterapi
          </Text>
        </Pressable>

        <Pressable
          onPress={() => onSelectType("PSYCHIATRIST")}
          accessibilityRole="button"
          accessibilityLabel="Pilih jenis Psikiater"
          className={`flex-1 p-3.5 rounded-2xl border ${
            practitionerType === "PSYCHIATRIST"
              ? "bg-primary/10 border-primary"
              : "bg-card border-border active:bg-muted/50"
          }`}
        >
          <HStack space="xs" className="items-center justify-between mb-1">
            <Stethoscope
              size={20}
              color={practitionerType === "PSYCHIATRIST" ? "#4A3B6B" : "#4B4656"}
            />
            {practitionerType === "PSYCHIATRIST" && (
              <CheckCircle2 size={16} color="#4A3B6B" />
            )}
          </HStack>
          <Text
            size="sm"
            className={`font-bold ${
              practitionerType === "PSYCHIATRIST"
                ? "text-primary"
                : "text-foreground"
            }`}
          >
            Psikiater (Sp.KJ)
          </Text>
          <Text size="sm" className="text-muted-foreground font-medium text-sm mt-0.5">
            Diagnosa medis & wewenang resep obat
          </Text>
        </Pressable>
      </HStack>

      {/* Form Inputs */}
      <VStack
        space="md"
        className="bg-card p-4 rounded-3xl border border-border"
      >
        {isVerifiedDidit ? (
          <Box className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-3 flex-row items-center">
            <ShieldCheck size={18} color="#10B981" />
            <Text size="sm" className="font-semibold text-emerald-700 ml-2 flex-1">
              Data identitas NIK & Nama terverifikasi e-KTP
            </Text>
          </Box>
        ) : onStartDidit ? (
          <Box className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-3.5 gap-2.5">
            <HStack space="sm" className="items-center">
              <ShieldCheck size={18} color="#D97706" />
              <Text size="sm" className="font-semibold text-amber-800 flex-1">
                {kycStatusLabel === "PENDING"
                  ? "Verifikasi e-KTP Didit sedang diproses. Lengkapi data di bawah sambil menunggu."
                  : "Verifikasi e-KTP Didit dan pengisian data profil dapat dilakukan bersama di halaman ini."}
              </Text>
            </HStack>
            <HStack space="sm">
              <Button
                size="sm"
                onPress={onStartDidit}
                disabled={isKycLaunching}
                className="flex-1 rounded-xl bg-primary h-10 items-center justify-center"
              >
                <ButtonText className="text-primary-foreground font-semibold text-sm">
                  {isKycLaunching ? "Membuka..." : "Verifikasi Didit"}
                </ButtonText>
              </Button>
              {onRefreshDidit && (
                <Button
                  size="sm"
                  variant="outline"
                  onPress={onRefreshDidit}
                  disabled={isKycRefreshing}
                  className="rounded-xl border-border bg-background h-10 px-3 items-center justify-center"
                >
                  <ButtonText className="text-foreground font-semibold text-sm">
                    {isKycRefreshing ? "..." : "Cek Status"}
                  </ButtonText>
                </Button>
              )}
            </HStack>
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
          <HStack space="xs" className="items-center justify-between mb-1">
            <HStack space="xs" className="items-center">
              <FormControlLabelText className="text-sm font-semibold text-foreground">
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
              placeholder="3171xxxxxxxxxxxx (16 digit sesuai e-KTP)"
              keyboardType="number-pad"
              maxLength={16}
              value={nik}
              onChangeText={onChangeNik}
              editable={!isVerifiedDidit}
              className="text-sm text-foreground placeholder:text-muted-foreground"
            />
          </Input>
        </FormControl>

        {/* No WhatsApp */}
        <FormControl>
          <FormControlLabel>
            <FormControlLabelText className="text-sm font-semibold text-foreground">
              No. WhatsApp Aktif
            </FormControlLabelText>
          </FormControlLabel>
          <Input className="bg-background rounded-xl px-3.5 h-12 border-border">
            <InputField
              placeholder="cth: 081234567890"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={onChangePhone}
              className="text-sm text-foreground placeholder:text-muted-foreground"
            />
          </Input>
        </FormControl>

        {/* Almamater / Asosiasi */}
        <FormControl>
          <FormControlLabel>
            <FormControlLabelText className="text-sm font-semibold text-foreground">
              Almamater Pendidikan Profesi
            </FormControlLabelText>
          </FormControlLabel>
          <Input className="bg-background rounded-xl px-3.5 h-12 border-border">
            <InputField
              placeholder="cth: Fakultas Psikologi / Kedokteran UI"
              value={almamater}
              onChangeText={onChangeAlmamater}
              className="text-sm text-foreground placeholder:text-muted-foreground"
            />
          </Input>
        </FormControl>

        {onChangeBirthDate && (
          <FormControl>
            <FormControlLabel>
              <FormControlLabelText className="text-sm font-semibold text-foreground">
                Tanggal Lahir (YYYY-MM-DD)
              </FormControlLabelText>
            </FormControlLabel>
            <Input className="bg-background rounded-xl px-3.5 h-12 border-border">
              <InputField
                placeholder="cth: 1990-05-14"
                value={birthDate}
                onChangeText={onChangeBirthDate}
                className="text-sm text-foreground placeholder:text-muted-foreground"
              />
            </Input>
          </FormControl>
        )}

        {onChangeGender && (
          <VStack space="xs">
            <Text size="sm" className="text-sm font-semibold text-foreground mb-1">
              Jenis Kelamin
            </Text>
            <HStack space="sm">
              {[
                { val: "FEMALE" as const, label: "Perempuan" },
                { val: "MALE" as const, label: "Laki-laki" },
              ].map((g) => (
                <Pressable
                  key={g.val}
                  onPress={() => {
                    haptics.selection();
                    onChangeGender(g.val);
                  }}
                  className={`flex-1 py-2.5 rounded-xl border items-center ${
                    gender === g.val
                      ? "bg-primary/10 border-primary"
                      : "bg-card border-border"
                  }`}
                >
                  <Text
                    size="sm"
                    className={
                      gender === g.val
                        ? "text-primary font-bold"
                        : "text-foreground font-medium"
                    }
                  >
                    {g.label}
                  </Text>
                </Pressable>
              ))}
            </HStack>
          </VStack>
        )}

        {onChangeNpwp && (
          <FormControl>
            <FormControlLabel>
              <FormControlLabelText className="text-sm font-semibold text-foreground">
                Nomor NPWP (15/16 Digit)
              </FormControlLabelText>
            </FormControlLabel>
            <Input className="bg-background rounded-xl px-3.5 h-12 border-border">
              <InputField
                placeholder="cth: 092542943407000"
                keyboardType="number-pad"
                maxLength={16}
                value={npwp}
                onChangeText={onChangeNpwp}
                className="text-sm text-foreground placeholder:text-muted-foreground"
              />
            </Input>
          </FormControl>
        )}

        {/* Pilihan Spesialisasi Chips */}
        <VStack space="xs">
          <Text size="sm" className="text-sm font-semibold text-foreground mb-1">
            Fokus Spesialisasi
          </Text>
          <HStack space="xs" className="flex-wrap gap-1.5">
            {SPECIALTIES.map((spec) => {
              const isSelected = selectedSpecialty === spec;
              return (
                <Pressable
                  key={spec}
                  onPress={() => {
                    haptics.selection();
                    onSelectSpecialty(spec);
                  }}
                  className={`px-3 py-1.5 rounded-full border ${
                    isSelected
                      ? "bg-primary border-primary"
                      : "bg-muted/60 border-border active:bg-muted"
                  }`}
                >
                  <Text
                    size="sm"
                    className={`text-sm font-semibold ${
                      isSelected ? "text-primary-foreground font-bold" : "text-foreground font-medium"
                    }`}
                  >
                    {spec}
                  </Text>
                </Pressable>
              );
            })}
          </HStack>
        </VStack>
      </VStack>

      {/* Next Button */}
      <Button
        size="default"
        onPress={() => {
          haptics.medium();
          onNext();
        }}
        accessibilityRole="button"
        accessibilityLabel="Lanjut ke Legalitas STR dan SIP"
        className="w-full h-13 bg-primary rounded-2xl flex-row items-center justify-center gap-2 active:opacity-90"
      >
        <ButtonText className="text-primary-foreground font-semibold text-sm">
          Lanjut ke Legalitas STR & SIP
        </ButtonText>
        <ButtonIcon as={ArrowRight} className="text-primary-foreground" />
      </Button>
    </VStack>
  );
}
