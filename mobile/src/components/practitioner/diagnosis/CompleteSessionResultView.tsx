import { resultProgress } from "./resultProgress";
import { FollowUpFields } from "@/features/session-results/FollowUpFields";
import { type FollowUpDraft } from "@/features/session-results/followUpDecision";
import React from "react";
import { Keyboard, KeyboardAvoidingView, Platform, View, type LayoutChangeEvent } from "react-native";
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
import { ArrowLeft, ChevronRight } from "lucide-react-native";
import type { CarePlanTask } from "./CarePlanEditorView";
import { ClinicalChecklist } from "./ClinicalChecklist";
import { ResultActions } from "./ResultActions";

export interface CompleteSessionResultViewProps {
  patientName?: string;
  clinicalNote?: {
    reported: string; observed: string;
    onReported: (value: string) => void;
    onObserved: (value: string) => void;
  };
  initialDiagnosis?: string;
  /** Controlled draft values so state survives sub-view unmounts cleanly. */
  advice: string;
  onChangeAdvice: (value: string) => void;
  followUp: FollowUpDraft;
  onChangeFollowUp: (value: FollowUpDraft) => void;
  reasonRequired: boolean;
  alertsReady: boolean;
  prescriptionOption?: "none" | "referral" | "prescription";
  alertPanel: React.ReactNode;
  documentPanel: React.ReactNode;
  documentReady: boolean;
  hasCarePlan?: boolean;
  carePlanTasks?: CarePlanTask[];
  carePlanValidUntil?: string;
  noteFinal?: boolean;
  isReadOnly?: boolean;
  isCarePlanReadOnly?: boolean;
  carePlanLoading?: boolean;
  carePlanUnavailable?: boolean;
  onRetryCarePlan?: () => void;
  isSubmitting?: boolean;
  isSavingDraft?: boolean;
  onOpenClinicalDecision: () => void;
  onOpenCarePlan: () => void;
  onViewNotes?: () => void;
  onSubmitResult: (data: { advice: string }) => void;
  onSaveDraftAndExit: () => void;
  onBack: () => void;
}

export function CompleteSessionResultView({
  patientName = "Pasien Sesi",
  clinicalNote,
  initialDiagnosis = "",
  advice,
  onChangeAdvice: setAdvice,
  followUp, onChangeFollowUp, reasonRequired, alertsReady,
  prescriptionOption = "none",
  alertPanel,
  documentPanel,
  documentReady,
  hasCarePlan = false,
  carePlanTasks = [],
  carePlanValidUntil = "",
  noteFinal = false,
  isReadOnly = false,
  isCarePlanReadOnly = false,
  carePlanLoading = false,
  carePlanUnavailable = false,
  onRetryCarePlan,
  isSubmitting = false,
  isSavingDraft = false,
  onOpenClinicalDecision,
  onOpenCarePlan,
  onViewNotes,
  onSubmitResult,
  onSaveDraftAndExit,
  onBack,
}: CompleteSessionResultViewProps) {
  const busy = isSubmitting || isSavingDraft;
  const scroll = React.useRef<ScrollView>(null);
  const offsets = React.useRef<Record<string, number>>({});
  const remember = (section: string) => (event: LayoutChangeEvent) => {
    offsets.current[section] = event.nativeEvent.layout.y;
  };
  const { noteReady, hasDiagnosis, documentRequired, count, total, next } = resultProgress({
    clinicalNote, initialDiagnosis, advice, followUp, reasonRequired, alertsReady,
    documentReady, prescriptionOption,
  });
  const openNext = () => {
    if (busy || !next || isReadOnly) return;
    Keyboard.dismiss();
    if (next.section === "diagnosis") return onOpenClinicalDecision();
    scroll.current?.scrollTo({ y: Math.max(0, (offsets.current[next.section] ?? 0) - 8) });
  };

  const prescriptionLabel =
    prescriptionOption === "prescription"
      ? "Resep / rujukan: resep dokter terkait"
      : prescriptionOption === "referral"
        ? "Resep / rujukan: rujukan profesional lain"
        : "Resep / rujukan: tidak diperlukan";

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
          onPress={onBack}
          className="w-12 h-12 items-center justify-center -ml-2"
        >
          <ArrowLeft size={22} color="#262130" />
        </Pressable>
        <Heading size="md" bold className="text-foreground">
          {isReadOnly ? "Detail hasil sesi" : "Selesaikan hasil sesi"}
        </Heading>
      </HStack>

      <ScrollView
        ref={scroll}
        className="flex-1 px-4"
        contentContainerStyle={{ gap: 10, paddingTop: 10, paddingBottom: 20 }}
        showsVerticalScrollIndicator
        keyboardShouldPersistTaps="handled"
      >
        {/* Banner Notice */}
        <Card className="border border-border rounded-xl p-3 bg-card">
          <Text size="sm" className="text-foreground leading-relaxed">
            {isReadOnly
              ? "Hasil sesi ini sudah dikirim ke pasien dan tersimpan sebagai rekam klinis."
              : "Pasien dapat membaca saran setelah hasil dikirim. Catatan klinis tetap pribadi."}
          </Text>
        </Card>

        <View onLayout={remember("alerts")}>{alertPanel}</View>

        {/* Progress Bar */}
        {!isReadOnly ? (
          <VStack space="xs" className="gap-2">
            <HStack className="justify-between items-center flex-wrap gap-1">
              <Text size="sm" bold className="text-foreground">
                {count} dari {total} lengkap
              </Text>
              <Text size="sm" className="text-muted-foreground">
                {patientName}
              </Text>
            </HStack>

            <HStack space="xs" className="h-1.5 gap-1">
              {Array.from({ length: total }, (_, i) => i + 1).map((index) => (
                <Box
                  key={index}
                  className={`flex-1 h-1.5 rounded-full ${
                    index <= count ? "bg-foreground" : "bg-muted-foreground/30"
                  }`}
                />
              ))}
            </HStack>
          </VStack>
        ) : (
          <HStack className="justify-between items-center flex-wrap gap-1">
            <Text size="sm" bold className="text-foreground">
              Ringkasan hasil terkirim
            </Text>
            <Text size="sm" className="text-muted-foreground">
              {patientName}
            </Text>
          </HStack>
        )}

        <View onLayout={remember("notes")}>
          <ClinicalChecklist
            clinicalNote={clinicalNote}
            initialDiagnosis={initialDiagnosis}
            documentReady={documentReady}
            isReadOnly={isReadOnly || noteFinal}
            onOpenClinicalDecision={onOpenClinicalDecision}
            onViewNotes={onViewNotes}
            noteReady={noteReady}
            busy={busy}
            hasDiagnosis={hasDiagnosis}
            documentRequired={documentRequired}
            prescriptionLabel={prescriptionLabel}
          />
        </View>
        {documentPanel && <View onLayout={remember("document")}>{documentPanel}</View>}
        {/* Saran untuk Pasien */}
        <VStack onLayout={remember("advice")} space="xs" className="gap-2 mb-1">
          <Heading size="sm" bold className="text-foreground">
            Saran untuk pasien{" "}
            {!isReadOnly && (
              <Text size="sm" className="text-muted-foreground font-normal">
                (wajib, 5–4.000 karakter)
              </Text>
            )}
          </Heading>
          {noteFinal && !isReadOnly && <Text>Catatan dan saran sudah final.</Text>}
          {isReadOnly || noteFinal ? (
            <Box className="rounded-xl border border-border bg-card p-3.5">
              <Text size="sm" className="text-foreground leading-relaxed">
                {advice.trim() || "Tidak ada saran tambahan yang tercatat."}
              </Text>
            </Box>
          ) : (
            <Textarea className="rounded-xl border border-border bg-card p-3 h-[96px]">
              <TextareaInput
                accessibilityLabel="Saran untuk pasien"
                editable={!busy}
                placeholder="Tulis saran yang akan dibaca pasien. Jangan menyalin catatan klinis privat."
                value={advice}
                onChangeText={setAdvice}
                className="text-foreground text-sm leading-relaxed"
              />
            </Textarea>
          )}
        </VStack>

        {!isReadOnly && (
          <View onLayout={remember("followUp")}>
            <FollowUpFields value={followUp} onChange={onChangeFollowUp} busy={busy} reasonRequired={reasonRequired} />
          </View>
        )}
        {isReadOnly || isCarePlanReadOnly ? (
          <VStack space="xs" className="gap-1.5">
            <Heading size="sm" bold className="text-foreground">
              Rencana perawatan
            </Heading>
            <Box className="border border-border rounded-2xl bg-card p-3.5 gap-2">
              {carePlanTasks.length === 0 ? (
                <Text size="sm" className="text-muted-foreground">
                  {carePlanLoading
                    ? "Memuat rencana perawatan…"
                    : carePlanUnavailable
                      ? "Rencana perawatan belum bisa dimuat."
                      : "Tidak ada tugas yang ditampilkan."}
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
              {carePlanUnavailable && onRetryCarePlan && (
                <Button variant="outline" onPress={onRetryCarePlan}>
                  <ButtonText>Coba lagi</ButtonText>
                </Button>
              )}
            </Box>
          </VStack>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Buka editor rencana perawatan"
            disabled={busy}
            onPress={onOpenCarePlan}
            className="flex-row items-center justify-between p-4 border border-border rounded-2xl bg-card active:bg-muted"
          >
            <Text size="sm" bold className="text-foreground">
              Rencana perawatan
            </Text>
            <HStack space="xs" className="items-center">
              <Text size="sm" className="text-muted-foreground">
                {hasCarePlan ? `Draf (${carePlanTasks.length})` : "Opsional"}
              </Text>
              <ChevronRight size={18} color="#75618E" />
            </HStack>
          </Pressable>
        )}
      </ScrollView>

      <ResultActions
        advice={advice}
        isReadOnly={isReadOnly}
        isSubmitting={isSubmitting}
        isSavingDraft={isSavingDraft}
        onSubmitResult={onSubmitResult}
        onSaveDraftAndExit={onSaveDraftAndExit}
        onBack={onBack}
        nextLabel={next?.label}
        onNext={openNext}
      />
    </KeyboardAvoidingView>
  );
}
