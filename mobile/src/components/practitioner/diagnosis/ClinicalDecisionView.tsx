import { useEditorExit } from "@/features/session-results/useEditorExit";
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform } from "react-native";
import {
  Box,
  Button,
  ButtonText,
  HStack,
  Heading,
  Pressable,
  ScrollView,
  Text,
  Textarea,
  TextareaInput,
  VStack,
} from "@/components/ui";
import { ArrowLeft, CheckCircle2, Circle } from "lucide-react-native";
import type { DiagnosisCoding } from "@/utils/diagnosis-draft";

export type PrescriptionOption = "none" | "referral" | "prescription";

export interface ClinicalDecisionViewProps {
  permittedDocument?: "referral" | "prescription";
  initialDiagnosis?: string;
  initialCoding?: DiagnosisCoding;
  initialPrescriptionOption?: PrescriptionOption;
  initialDirty?: boolean;
  suggestedCodes?: Array<{ code: string; label: string; description?: string | null }>;
  onDraftChange?: (data: {
    coding?: DiagnosisCoding;
    diagnosis: string;
    prescriptionOption: PrescriptionOption;
  }) => void;
  onSave: (data: { coding?: DiagnosisCoding; diagnosis: string; prescriptionOption: PrescriptionOption }) => void;
  onCancel: () => void;
}

const PRESCRIPTION_OPTIONS: Array<{ id: PrescriptionOption; label: string }> = [
  { id: "none", label: "Tidak diperlukan" },
  { id: "referral", label: "Rujukan ke profesional lain" },
  { id: "prescription", label: "Resep dari dokter terkait" },
];

export function ClinicalDecisionView({
  permittedDocument,
  initialDiagnosis = "",
  initialCoding,
  initialPrescriptionOption = "none",
  initialDirty = false,
  suggestedCodes,
  onDraftChange,
  onSave,
  onCancel,
}: ClinicalDecisionViewProps) {
  const [coding, setCoding] = useState(initialCoding);
  const [diagnosis, setDiagnosis] = useState(initialDiagnosis);
  const [prescriptionOption, setPrescriptionOption] =
    useState<PrescriptionOption>(initialPrescriptionOption);
  const [validationError, setValidationError] = useState<string | null>(null);
  const codingChanged =
    coding?.code !== initialCoding?.code || coding?.system !== initialCoding?.system;
  const requestExit = useEditorExit(
    initialDirty || codingChanged || diagnosis !== initialDiagnosis || prescriptionOption !== initialPrescriptionOption,
    onCancel,
  );

  const emitDraft = (
    nextCoding: DiagnosisCoding | undefined,
    nextDiagnosis: string,
    nextPrescriptionOption: PrescriptionOption,
  ) => {
    onDraftChange?.({
      coding: nextCoding,
      diagnosis: nextDiagnosis,
      prescriptionOption: nextPrescriptionOption,
    });
  };

  const codeOptions = suggestedCodes ?? [];
  const handleSelectIcd = (code: string) => {
    const matched = codeOptions.find(item => item.code === code);
    if (!matched) return;
    const nextCoding: DiagnosisCoding = { code, system: "ICD10" };
    const nextDiagnosis = matched.label.startsWith(code) ? matched.label : `${code} — ${matched.label}`;
    setCoding(nextCoding);
    setDiagnosis(nextDiagnosis);
    setValidationError(null);
    emitDraft(nextCoding, nextDiagnosis, prescriptionOption);
  };

  const handleSave = () => {
    if (prescriptionOption !== "none" && prescriptionOption !== permittedDocument) {
      setValidationError("Periksa kembali pilihan dokumen sesuai kewenangan Anda.");
      return;
    }
    if (!diagnosis.trim()) {
      setValidationError(
        "Pilih kode ICD-10 atau tulis asesmen klinis terlebih dahulu.",
      );
      return;
    }
    if (diagnosis.trim().length > 500) {
      setValidationError("Batasi diagnosis hingga 500 karakter.");
      return;
    }
    setValidationError(null);
    onSave({ coding, diagnosis: diagnosis.trim(), prescriptionOption });
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1 bg-background"
    >
      {/* Header */}
      <HStack className="items-center px-4 py-3 border-b border-border bg-card gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={requestExit}
          className="w-11 h-11 items-center justify-center -ml-2"
        >
          <ArrowLeft size={22} color="#262130" />
        </Pressable>
        <Heading size="md" bold className="text-foreground">
          Keputusan klinis
        </Heading>
      </HStack>

      <ScrollView
        className="flex-1 px-5 py-4"
        contentContainerStyle={{ gap: 16, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Notice */}
        <Box className="border border-border rounded-xl p-3.5 bg-muted/40">
          <Text size="sm" className="text-foreground leading-relaxed">
            Isi sesuai kewenangan profesimu. Bagian ini tidak otomatis terlihat oleh pasien.
          </Text>
        </Box>

        {/* Diagnosis Asesmen Profesional */}
        <VStack space="xs" className="gap-1.5">
          <Heading size="sm" bold className="text-foreground">
            Diagnosis / asesmen profesional{" "}
            <Text size="sm" className="text-muted-foreground font-normal">
              (wajib)
            </Text>
          </Heading>

          {/* Quick ICD-10 Chips */}
          <HStack space="xs" className="flex-wrap gap-1.5 my-1">
            {codeOptions.map((item) => {
              const isChipActive = coding?.system === "ICD10" && coding.code === item.code;
              return (
                <Pressable
                  key={item.code}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  onPress={() => handleSelectIcd(item.code)}
                  className={`px-3 py-1.5 rounded-full border ${
                    isChipActive
                      ? "border-2 border-foreground bg-muted"
                      : "border-border bg-card active:bg-muted"
                  }`}
                >
                  <Text size="sm" bold className="text-foreground">
                    {item.code}
                  </Text>
                </Pressable>
              );
            })}
          </HStack>

          <Textarea
            className={`rounded-xl border bg-card p-3 min-h-[110px] ${
              validationError ? "border-red-500" : "border-border"
            }`}
          >
            <TextareaInput
              placeholder="Tulis asesmen klinis dan temuan sesi"
              value={diagnosis}
              onChangeText={(text) => {
                setCoding(undefined);
                setDiagnosis(text);
                if (validationError && text.trim()) {
                  setValidationError(null);
                }
                emitDraft(undefined, text, prescriptionOption);
              }}
              className="text-foreground text-sm leading-relaxed"
            />
          </Textarea>
          {validationError && (
            <Text size="sm" className="text-red-600">
              {validationError}
            </Text>
          )}
        </VStack>

        {/* Resep / Rujukan */}
        <VStack space="xs" className="gap-2">
          <Heading size="sm" bold className="text-foreground">
            Resep / rujukan
          </Heading>

          <VStack space="sm" className="gap-2">
            {PRESCRIPTION_OPTIONS.filter(opt => opt.id === "none" || opt.id === permittedDocument).map((opt) => {
              const isSelected = prescriptionOption === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={opt.label}
                  onPress={() => {
                    setPrescriptionOption(opt.id);
                    emitDraft(coding, diagnosis, opt.id);
                  }}
                  className={`flex-row items-center p-3.5 rounded-2xl min-h-[58px] border-2 gap-3 ${
                    isSelected
                      ? "border-foreground bg-muted"
                      : "border-border bg-card"
                  }`}
                >
                  {isSelected ? (
                    <CheckCircle2 size={22} color="#262130" />
                  ) : (
                    <Circle size={22} color="#75618E" />
                  )}
                  <Text size="sm" bold={isSelected} className="text-foreground flex-1">
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </VStack>
        </VStack>

        {/* Clinical Record Notice */}
        <Box className="border border-dashed border-border rounded-xl p-3.5 bg-muted/30">
          <Text size="sm" className="text-muted-foreground leading-relaxed">
            {coding ? "Kode dipilih dari daftar diagnosis." : "Asesmen akan disimpan sebagai isian manual."}
          </Text>
        </Box>
      </ScrollView>

      {/* Footer Buttons */}
      <VStack className="p-4 border-t border-border bg-card gap-2">
        <Button
          className="h-[52px] bg-foreground rounded-xl"
          onPress={handleSave}
        >
          <ButtonText className="text-background font-semibold">
            Simpan
          </ButtonText>
        </Button>
        <Button
          variant="outline"
          className="h-11 border-transparent rounded-xl"
          onPress={requestExit}
        >
          <ButtonText className="text-foreground font-semibold">
            Batal
          </ButtonText>
        </Button>
      </VStack>
    </KeyboardAvoidingView>
  );
}
