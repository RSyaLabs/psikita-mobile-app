import React from "react";
import { ArrowLeft, ArrowRight, Lock, AlertTriangle } from "lucide-react-native";
import {
  VStack,
  HStack,
  Heading,
  Text,
  Card,
  Box,
  Pressable,
  Button,
  ButtonText,
} from "@/components/ui";
import { haptics } from "@/utils/haptics";

interface TriageIntroStepProps {
  onStart: () => void;
  onCancel: () => void;
  onOpenEmergency: () => void;
}

export function TriageIntroStep({
  onStart,
  onCancel,
  onOpenEmergency,
}: TriageIntroStepProps) {
  return (
    <VStack space="md" className="flex-1">
      {/* Header */}
      <HStack space="sm" className="items-center mb-1">
        <Pressable
          onPress={onCancel}
          accessibilityRole="button"
          accessibilityLabel="Kembali ke Beranda"
          className="w-12 h-12 rounded-xl bg-card border border-border/80 items-center justify-center active:bg-muted shadow-xs"
        >
          <ArrowLeft size={20} color="#262130" strokeWidth={2} />
        </Pressable>
        <Heading size="md" bold className="text-foreground ml-1">
          Mulai Konsultasi
        </Heading>
      </HStack>

      <VStack space="md" className="py-2">
        {[
          "Isi dan periksa jawaban.",
          "Kami carikan psikolog atau psikiater.",
          "Cek biaya, lalu bayar.",
          "Mulai chat dengan praktisi.",
        ].map((step, index) => (
          <HStack key={step} space="md" className="items-center">
            <Box className="w-8 h-8 rounded-full bg-primary/10 items-center justify-center">
              <Text bold className="text-primary">{index + 1}</Text>
            </Box>
            <Text className="text-foreground flex-1">{step}</Text>
          </HStack>
        ))}
      </VStack>

      {/* Privacy Reassurance Card */}
      <Card className="bg-card rounded-xl p-3.5 border border-border/80 shadow-xs flex-row items-center gap-3">
        <Lock size={18} color="#4A3B6B" />
        <Text size="sm" className="text-muted-foreground flex-1 font-medium leading-relaxed">
          Jawaban Anda bersifat pribadi dan tidak menentukan diagnosis.
        </Text>
      </Card>

      {/* Emergency Link Banner */}
      <Pressable
        onPress={() => {
          haptics.light();
          onOpenEmergency();
        }}
        accessibilityRole="button"
        accessibilityLabel="Lihat kontak bantuan darurat"
        className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3.5 flex-row items-center gap-2.5 active:bg-amber-500/15"
      >
        <AlertTriangle size={18} color="#D97706" />
        <Text size="sm" className="text-amber-900 font-semibold flex-1">
          <Text bold className="underline text-amber-900">Bantuan darurat</Text>
        </Text>
      </Pressable>

      {/* Action Buttons */}
      <VStack space="sm" className="mt-auto pt-1">
        <Button
          size="lg"
          onPress={() => {
            haptics.medium();
            onStart();
          }}
          className="h-12 bg-primary rounded-xl active:opacity-90 shadow-xs flex-row items-center justify-center"
        >
          <ButtonText className="text-white font-bold text-sm mr-2">
            Mulai Pertanyaan
          </ButtonText>
          <ArrowRight size={18} color="#FFFFFF" strokeWidth={2} />
        </Button>

        <Button
          variant="outline"
          size="lg"
          onPress={onCancel}
          className="h-12 rounded-xl bg-card border-border/80 active:bg-muted"
        >
          <ButtonText className="text-foreground font-semibold text-sm">
            Nanti saja
          </ButtonText>
        </Button>
      </VStack>
    </VStack>
  );
}
