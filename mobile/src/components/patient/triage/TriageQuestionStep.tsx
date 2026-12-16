import React, { memo } from "react";
import { ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react-native";
import {
  Box,
  VStack,
  HStack,
  Heading,
  Text,
  Card,
  Progress,
  ProgressFilledTrack,
  Pressable,
  Badge,
  BadgeText,
  Button,
  ButtonText,
} from "@/components/ui";
import { haptics } from "@/utils/haptics";

export interface TriageQuestion {
  id: string;
  number: number;
  title: string;
  shortTitle: string;
}

interface TriageQuestionStepProps {
  currentStep: number;
  totalSteps?: number;
  question: TriageQuestion;
  options: string[];
  selectedOption: string;
  onSelectOption: (val: string) => void;
  onNext: () => void;
  onBack: () => void;
  onOpenExit: () => void;
}

interface OptionItemProps {
  label: string;
  isSelected: boolean;
  onSelect: (val: string) => void;
}

const TriageOptionRow = memo(function TriageOptionRow({
  label,
  isSelected,
  onSelect,
}: OptionItemProps) {
  return (
    <Pressable
      onPress={() => {
        // Update selection synchronously first so the tap highlight is immediate.
        onSelect(label);
        haptics.selection();
      }}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: isSelected }}
      className={`p-4 rounded-xl border flex-row items-center active:opacity-90 ${
        isSelected
          ? "bg-primary/10 border-[2px] border-primary"
          : "bg-card border-border/80"
      }`}
    >
      <Box
        className={`w-5 h-5 rounded-full border-2 items-center justify-center ${
          isSelected
            ? "border-primary bg-primary"
            : "border-border/80 bg-card"
        }`}
      >
        {isSelected && <Box className="w-2 h-2 rounded-full bg-white" />}
      </Box>
      <Text
        size="sm"
        className={`ml-3 flex-1 ${
          isSelected
            ? "font-bold text-primary"
            : "font-medium text-foreground"
        }`}
      >
        {label}
      </Text>
    </Pressable>
  );
});

export function TriageQuestionStep({
  currentStep,
  totalSteps = 5,
  question,
  options,
  selectedOption,
  onSelectOption,
  onNext,
  onBack,
  onOpenExit,
}: TriageQuestionStepProps) {
  const safeTotal = Math.max(1, totalSteps);
  const progressPercent = Math.min(100, Math.round((currentStep / safeTotal) * 100));
  const isLastStep = currentStep >= safeTotal;

  return (
    <VStack space="md" className="flex-1">
      {/* Top Bar: Keluar & Progress Info */}
      <VStack space="sm" className="mb-2">
        <HStack space="md" className="items-center justify-between mb-2">
          <Pressable
            onPress={() => {
              haptics.light();
              onOpenExit();
            }}
            accessibilityRole="button"
            accessibilityLabel="Keluar dari triase"
            className="px-2 py-1 rounded-lg active:bg-muted"
          >
            <Text size="sm" bold className="text-muted-foreground">
              Keluar
            </Text>
          </Pressable>

          <HStack space="sm" className="items-center">
            <Text size="sm" bold className="text-foreground">
              Pertanyaan {currentStep} dari {safeTotal}
            </Text>
            <Badge
              variant="outline"
              className="bg-primary/10 border-primary/20 rounded-md px-2 py-0.5 ml-1"
            >
              <BadgeText className="text-sm font-bold text-primary">
                {progressPercent}%
              </BadgeText>
            </Badge>
          </HStack>
        </HStack>

        {/* Progress Bar */}
        <Progress
          value={progressPercent}
          className="w-full h-2 bg-muted rounded-full"
        >
          <ProgressFilledTrack className="bg-primary" />
        </Progress>
      </VStack>

      {/* Question Card */}
      <Card className="bg-card rounded-xl p-5 border border-border/80 gap-2">
        <Heading size="lg" bold className="text-foreground leading-snug">
          {question.title}
        </Heading>
        <Text size="sm" className="text-muted-foreground font-medium">
          Pilih satu yang paling sesuai.
        </Text>
      </Card>

      {/* Snappy Lightweight Radio Options List */}
      <VStack className="gap-3 my-1">
        {options.map((opt) => (
          <TriageOptionRow
            key={opt}
            label={opt}
            isSelected={selectedOption === opt}
            onSelect={onSelectOption}
          />
        ))}
      </VStack>

      {/* Micro-Reassurance Note */}
      <Card className="bg-card rounded-xl p-3 border border-border/80 flex-row items-center gap-2.5 mt-2">
        <ShieldCheck size={16} color="#4A3B6B" />
        <Text size="sm" className="text-muted-foreground flex-1 font-medium leading-relaxed">
          Kamu bisa memeriksa jawaban sebelum mengirimnya. Jawabanmu tersimpan sementara saat keluar sebelum dikirim.
        </Text>
      </Card>

      {/* Navigation Buttons Row */}
      <HStack space="sm" className="items-center mt-auto pt-4">
        <Button
          variant="outline"
          size="lg"
          onPress={() => {
            onBack();
            haptics.light();
          }}
          className="h-12 px-5 rounded-xl bg-card border-border/80 active:bg-muted flex-row items-center justify-center"
        >
          <ArrowLeft size={18} color="#262130" strokeWidth={2} />
          <ButtonText className="text-foreground font-semibold text-sm ml-1.5">
            Kembali
          </ButtonText>
        </Button>

        <Button
          size="lg"
          onPress={() => {
            onNext();
            haptics.medium();
          }}
          disabled={!selectedOption}
          className={`flex-1 h-12 rounded-xl active:opacity-90 flex-row items-center justify-center ${
            !selectedOption ? "bg-muted" : "bg-primary"
          }`}
        >
          <ButtonText className="text-white font-bold text-sm mr-1.5">
            {isLastStep ? "Periksa Jawaban" : "Lanjut"}
          </ButtonText>
          <ArrowRight size={18} color="#FFFFFF" strokeWidth={2} />
        </Button>
      </HStack>
    </VStack>
  );
}
