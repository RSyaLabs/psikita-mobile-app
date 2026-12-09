import React, { useState } from "react";
import { KeyboardAvoidingView, Platform } from "react-native";
import {
  Box,
  Button,
  ButtonText,
  Card,
  HStack,
  Heading,
  Pressable,
  ScrollView,
  Text,
  Textarea,
  TextareaInput,
  VStack,
} from "@/components/ui";
import { ArrowLeft, Check, ChevronRight, Circle } from "lucide-react-native";
import type { CarePlanTask } from "./CarePlanEditorView";

export interface CompleteSessionResultViewProps {
  patientName?: string;
  initialDiagnosis?: string;
  initialAdvice?: string;
  initialNeedFollowUp?: boolean;
  /** Controlled draft values so state survives sub-view unmounts cleanly. */
  advice?: string;
  onChangeAdvice?: (value: string) => void;
  needFollowUp?: boolean;
  onChangeNeedFollowUp?: (value: boolean) => void;
  prescriptionOption?: "none" | "referral" | "prescription";
  cdssAlerts?: Array<{ id: string; severity: string; message: string }>;
  hasCarePlan?: boolean;
  carePlanTasks?: CarePlanTask[];
  carePlanValidUntil?: string;
  isReadOnly?: boolean;
  isSubmitting?: boolean;
  onOpenClinicalDecision: () => void;
  onOpenCarePlan: () => void;
  onViewNotes?: () => void;
  onSubmitResult: (data: {
    advice: string;
    needFollowUp: boolean;
  }) => void;
  onSaveDraftAndExit: (data?: {
    advice: string;
    needFollowUp: boolean;
  }) => void;
  onBack: () => void;
}

export function CompleteSessionResultView({
  patientName = "Pasien Sesi",
  initialDiagnosis = "",
  initialAdvice = "",
  initialNeedFollowUp = true,
  advice: controlledAdvice,
  onChangeAdvice,
  needFollowUp: controlledNeedFollowUp,
  onChangeNeedFollowUp,
  prescriptionOption = "none",
  cdssAlerts = [],
  hasCarePlan = false,
  carePlanTasks = [],
  carePlanValidUntil = "",
  isReadOnly = false,
  isSubmitting = false,
  onOpenClinicalDecision,
  onOpenCarePlan,
  onViewNotes,
  onSubmitResult,
  onSaveDraftAndExit,
  onBack,
}: CompleteSessionResultViewProps) {
  const [localAdvice, setLocalAdvice] = useState(initialAdvice);
  const [localNeedFollowUp, setLocalNeedFollowUp] = useState(initialNeedFollowUp);

  const advice = controlledAdvice !== undefined ? controlledAdvice : localAdvice;
  const needFollowUp =
    controlledNeedFollowUp !== undefined
      ? controlledNeedFollowUp
      : localNeedFollowUp;

  const setAdvice = (next: string) => {
    setLocalAdvice(next);
    onChangeAdvice?.(next);
  };

  const setNeedFollowUp = (next: boolean) => {
    setLocalNeedFollowUp(next);
    onChangeNeedFollowUp?.(next);
  };

  const hasDiagnosis = Boolean(initialDiagnosis.trim());
  const hasAdvice = Boolean(advice.trim());

  // Completed items count (out of 5):
  // 1: Notes (done), 2: Diagnosis, 3: Prescription choice (done), 4: Advice, 5: Follow up preference (done)
  const completedCount = 3 + (hasDiagnosis ? 1 : 0) + (hasAdvice ? 1 : 0);
  const isComplete = hasDiagnosis && hasAdvice;

  const prescriptionLabel =
    prescriptionOption === "prescription"
      ? "Resep / rujukan: resep dokter terkait"
      : prescriptionOption === "referral"
        ? "Resep / rujukan: rujukan profesional lain"
        : "Resep / rujukan: tidak diperlukan";

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      className="flex-1 bg-background"
    >
      {/* Header */}
      <HStack className="items-center px-4 py-3 border-b border-border bg-card gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali ke Beranda"
          onPress={onBack}
          className="w-11 h-11 items-center justify-center -ml-2"
        >
          <ArrowLeft size={22} color="#262130" />
        </Pressable>
        <Heading size="md" bold className="text-foreground">
          {isReadOnly ? "Detail hasil sesi" : "Selesaikan hasil sesi"}
        </Heading>
      </HStack>

      <ScrollView
        className="flex-1 px-5 py-4"
        contentContainerStyle={{ gap: 16, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Banner Notice */}
        <Card className="border-2 border-foreground rounded-2xl p-4 bg-card">
          <Text size="sm" className="text-foreground leading-relaxed">
            {isReadOnly
              ? "Hasil sesi ini sudah dikirim ke pasien dan tersimpan sebagai rekam klinis."
              : "Sesi sudah selesai. Pasien belum menerima hasil sampai kamu mengirimnya."}
          </Text>
        </Card>

        {cdssAlerts.length > 0 && (
          <Card className="border border-amber-500/50 rounded-2xl p-3.5 bg-amber-500/10 gap-1">
            <Text size="sm" bold className="text-amber-900 uppercase tracking-wider">
              Peringatan Klinis ({cdssAlerts.length})
            </Text>
            <Text size="sm" className="text-foreground leading-relaxed">
              {cdssAlerts[0].message}
            </Text>
          </Card>
        )}

        {/* Progress Bar */}
        {!isReadOnly ? (
          <VStack space="xs" className="gap-2">
            <HStack className="justify-between items-center">
              <Text size="sm" bold className="text-foreground">
                {completedCount} dari 5 lengkap
              </Text>
              <Text size="sm" className="text-muted-foreground">
                {patientName}
              </Text>
            </HStack>

            <HStack space="xs" className="h-1.5 gap-1">
              {[1, 2, 3, 4, 5].map((index) => (
                <Box
                  key={index}
                  className={`flex-1 h-1.5 rounded-full ${
                    index <= completedCount ? "bg-foreground" : "bg-muted-foreground/30"
                  }`}
                />
              ))}
            </HStack>
          </VStack>
        ) : (
          <HStack className="justify-between items-center">
            <Text size="sm" bold className="text-foreground">
              Ringkasan hasil terkirim
            </Text>
            <Text size="sm" className="text-muted-foreground">
              {patientName}
            </Text>
          </HStack>
        )}

        {/* Checklist / Read-only Summary */}
        <Box className="border border-border rounded-2xl bg-card overflow-hidden">
          {/* Item 1: Catatan Klinis Final */}
          <HStack className="items-center justify-between p-3.5">
            <HStack space="sm" className="items-center flex-1 pr-2">
              <Box className="w-6 h-6 rounded-full bg-foreground items-center justify-center">
                <Check size={14} color="#ffffff" strokeWidth={3} />
              </Box>
              <Text size="sm" className="text-foreground flex-1">
                Catatan klinis final
              </Text>
            </HStack>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Lihat catatan klinis"
              onPress={onViewNotes}
              className="min-h-[44px] justify-center px-2"
            >
              <Text size="sm" bold className="text-foreground">
                Lihat
              </Text>
            </Pressable>
          </HStack>

          <Box className="border-t border-dashed border-border" />

          {/* Item 2: Diagnosis */}
          <HStack className="items-center justify-between p-3.5">
            <HStack space="sm" className="items-center flex-1 pr-2">
              {hasDiagnosis ? (
                <Box className="w-6 h-6 rounded-full bg-foreground items-center justify-center">
                  <Check size={14} color="#ffffff" strokeWidth={3} />
                </Box>
              ) : (
                <Circle size={24} color="#262130" strokeWidth={2} />
              )}
              <VStack className="flex-1 gap-0.5">
                <Text size="sm" bold className="text-foreground">
                  Diagnosis / asesmen profesional
                </Text>
                {hasDiagnosis ? (
                  <Text size="sm" className="text-muted-foreground">
                    {initialDiagnosis}
                  </Text>
                ) : isReadOnly ? (
                  <Text size="sm" className="text-muted-foreground">
                    Tidak ada diagnosis tercatat.
                  </Text>
                ) : null}
              </VStack>
            </HStack>
            {!isReadOnly && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Isi diagnosis"
                onPress={onOpenClinicalDecision}
                className="min-h-[44px] justify-center px-2"
              >
                <Text size="sm" bold className="text-foreground">
                  {hasDiagnosis ? "Ubah" : "Isi"}
                </Text>
              </Pressable>
            )}
          </HStack>

          <Box className="border-t border-dashed border-border" />

          {/* Item 3: Resep / Rujukan */}
          <HStack className="items-center justify-between p-3.5">
            <HStack space="sm" className="items-center flex-1 pr-2">
              <Box className="w-6 h-6 rounded-full bg-foreground items-center justify-center">
                <Check size={14} color="#ffffff" strokeWidth={3} />
              </Box>
              <Text size="sm" className="text-foreground flex-1">
                {prescriptionLabel}
              </Text>
            </HStack>
            {!isReadOnly && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ubah opsi resep atau rujukan"
                onPress={onOpenClinicalDecision}
                className="min-h-[44px] justify-center px-2"
              >
                <Text size="sm" bold className="text-foreground">
                  Ubah
                </Text>
              </Pressable>
            )}
          </HStack>
        </Box>

        {/* Saran untuk Pasien */}
        <VStack space="xs" className="gap-1.5">
          <Heading size="sm" bold className="text-foreground">
            Saran untuk pasien{" "}
            {!isReadOnly && (
              <Text size="sm" className="text-muted-foreground font-normal">
                (wajib)
              </Text>
            )}
          </Heading>
          {isReadOnly ? (
            <Box className="rounded-xl border border-border bg-card p-3.5">
              <Text size="sm" className="text-foreground leading-relaxed">
                {advice.trim() || "Tidak ada saran tambahan yang tercatat."}
              </Text>
            </Box>
          ) : (
            <Textarea className="rounded-xl border border-border bg-card p-3 min-h-[120px]">
              <TextareaInput
                placeholder="Tulis saran yang akan dibaca pasien. Jangan menyalin catatan klinis privat."
                value={advice}
                onChangeText={setAdvice}
                className="text-foreground text-sm leading-relaxed"
              />
            </Textarea>
          )}
        </VStack>

        {/* Perlu Sesi Lanjutan? */}
        <VStack space="xs" className="gap-2">
          <Heading size="sm" bold className="text-foreground">
            Perlu sesi lanjutan?{" "}
            {!isReadOnly && (
              <Text size="sm" className="text-muted-foreground font-normal">
                (wajib)
              </Text>
            )}
          </Heading>

          {isReadOnly ? (
            <Box className="rounded-2xl border border-border bg-card p-3.5 gap-2">
              <Text size="sm" bold className="text-foreground">
                {needFollowUp
                  ? "Ya, pasien perlu sesi lanjutan"
                  : "Tidak perlu sesi lanjutan"}
              </Text>
              {needFollowUp && (
                <HStack space="sm" className="gap-2">
                  <Box className="flex-1 border border-dashed border-border rounded-xl p-3 bg-muted/30">
                    <Text size="sm" className="text-muted-foreground">
                      Durasi sesi
                    </Text>
                    <Text size="sm" bold className="text-foreground mt-0.5">
                      60 menit
                    </Text>
                  </Box>
                  <Box className="flex-1 border border-dashed border-border rounded-xl p-3 bg-muted/30">
                    <Text size="sm" className="text-muted-foreground">
                      Berlaku sampai
                    </Text>
                    <Text size="sm" bold className="text-foreground mt-0.5">
                      14 hari ke depan
                    </Text>
                  </Box>
                </HStack>
              )}
            </Box>
          ) : (
            <>
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ selected: needFollowUp }}
                accessibilityLabel="Ya, pasien perlu sesi lanjutan"
                onPress={() => setNeedFollowUp(true)}
                className={`flex-row items-center p-3.5 rounded-2xl min-h-[56px] border-2 gap-3 ${
                  needFollowUp ? "border-foreground bg-muted" : "border-border bg-card"
                }`}
              >
                <Text size="sm" bold className="text-foreground">
                  Ya, pasien perlu sesi lanjutan
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ selected: !needFollowUp }}
                accessibilityLabel="Tidak perlu"
                onPress={() => setNeedFollowUp(false)}
                className={`flex-row items-center p-3.5 rounded-2xl min-h-[56px] border-2 gap-3 ${
                  !needFollowUp ? "border-foreground bg-muted" : "border-border bg-card"
                }`}
              >
                <Text size="sm" bold={!needFollowUp} className="text-foreground">
                  Tidak perlu
                </Text>
              </Pressable>

              {needFollowUp && (
                <HStack space="sm" className="gap-2 pt-1">
                  <Box className="flex-1 border border-dashed border-border rounded-xl p-3 bg-muted/30">
                    <Text size="sm" className="text-muted-foreground">
                      Durasi sesi
                    </Text>
                    <Text size="sm" bold className="text-foreground mt-0.5">
                      60 menit
                    </Text>
                  </Box>
                  <Box className="flex-1 border border-dashed border-border rounded-xl p-3 bg-muted/30">
                    <Text size="sm" className="text-muted-foreground">
                      Berlaku sampai
                    </Text>
                    <Text size="sm" bold className="text-foreground mt-0.5">
                      14 hari ke depan
                    </Text>
                  </Box>
                </HStack>
              )}
            </>
          )}
        </VStack>

        {/* Link Rencana Perawatan */}
        {isReadOnly ? (
          <VStack space="xs" className="gap-1.5">
            <Heading size="sm" bold className="text-foreground">
              Rencana perawatan
            </Heading>
            <Box className="border border-border rounded-2xl bg-card p-3.5 gap-2">
              {carePlanTasks.length === 0 ? (
                <Text size="sm" className="text-muted-foreground">
                  Tidak ada rencana perawatan tambahan.
                </Text>
              ) : (
                <>
                  {carePlanTasks.map((task, idx) => (
                    <Box
                      key={task.id}
                      className={idx > 0 ? "pt-2 border-t border-dashed border-border" : ""}
                    >
                      <Text size="sm" bold className="text-foreground">
                        {task.title}
                      </Text>
                      {Boolean(task.frequency) && (
                        <Text size="sm" className="text-muted-foreground">
                          {task.frequency}
                        </Text>
                      )}
                    </Box>
                  ))}
                  {Boolean(carePlanValidUntil.trim()) && (
                    <Text size="sm" className="text-muted-foreground pt-1">
                      Target tinjau: {carePlanValidUntil}
                    </Text>
                  )}
                </>
              )}
            </Box>
          </VStack>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Buka editor rencana perawatan"
            onPress={onOpenCarePlan}
            className="flex-row items-center justify-between p-4 border border-border rounded-2xl bg-card active:bg-muted"
          >
            <Text size="sm" bold className="text-foreground">
              Rencana perawatan
            </Text>
            <HStack space="xs" className="items-center">
              <Text size="sm" className="text-muted-foreground">
                {hasCarePlan ? `Tersimpan (${carePlanTasks.length})` : "Opsional"}
              </Text>
              <ChevronRight size={18} color="#75618E" />
            </HStack>
          </Pressable>
        )}
      </ScrollView>

      {/* Footer Actions */}
      <VStack className="p-4 border-t border-border bg-card gap-2">
        {isReadOnly ? (
          <Button
            className="h-[52px] rounded-xl bg-foreground"
            onPress={onBack}
          >
            <ButtonText className="font-semibold text-background">
              Kembali
            </ButtonText>
          </Button>
        ) : (
          <>
            <Button
              isDisabled={!isComplete || isSubmitting}
              className={`h-[52px] rounded-xl ${
                isComplete && !isSubmitting
                  ? "bg-foreground"
                  : "bg-muted opacity-60 border border-border"
              }`}
              onPress={() => onSubmitResult({ advice, needFollowUp })}
            >
              <ButtonText
                className={`font-semibold ${
                  isComplete && !isSubmitting
                    ? "text-background"
                    : "text-muted-foreground"
                }`}
              >
                {isSubmitting ? "Mengirim..." : "Kirim Hasil"}
              </ButtonText>
            </Button>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Simpan dan lanjutkan nanti"
              onPress={() => onSaveDraftAndExit({ advice, needFollowUp })}
              className="min-h-[44px] items-center justify-center"
            >
              <Text size="sm" bold className="text-foreground">
                Simpan & lanjutkan nanti
              </Text>
            </Pressable>
          </>
        )}
      </VStack>
    </KeyboardAvoidingView>
  );
}
