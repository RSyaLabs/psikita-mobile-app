import React from "react";
import { CheckCircle2, ArrowRight } from "lucide-react-native";
import {
  VStack,
  Heading,
  Text,
  Box,
  Pressable,
  Button,
  ButtonText,
} from "@/components/ui";
import { haptics } from "@/utils/haptics";

interface TriageSuccessStepProps {
  onGoToMatching: () => void;
  onOpenEmergency: () => void;
}

export function TriageSuccessStep({
  onGoToMatching,
  onOpenEmergency,
}: TriageSuccessStepProps) {
  return (
    <VStack space="lg" className="flex-1 py-4">
      {/* Success Hero */}
      <VStack space="sm" className="items-center text-center">
        <Box className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/20 items-center justify-center mb-2">
          <CheckCircle2 size={36} color="#059669" />
        </Box>
        <Heading size="xl" bold className="text-foreground text-center">
          Jawaban diterima
        </Heading>
        <Text size="sm" className="text-muted-foreground text-center leading-relaxed px-4">
          Periksa status untuk melanjutkan konsultasi.
        </Text>
      </VStack>

      {/* Crisis Help Link */}
      <Pressable
        onPress={() => {
          haptics.light();
          onOpenEmergency();
        }}
        accessibilityRole="button" className="items-center justify-center min-h-[48px]"
      >
        <Text size="sm" className="text-muted-foreground text-center">
          <Text bold className="underline text-primary">Bantuan darurat</Text>
        </Text>
      </Pressable>

      {/* Primary Action Button */}
      <VStack space="sm" className="mt-auto pt-2">
        <Button
          size="lg"
          onPress={() => {
            haptics.medium();
            onGoToMatching();
          }}
          className="h-12 bg-primary rounded-xl active:opacity-90 shadow-xs flex-row items-center justify-center"
        >
          <ButtonText className="text-white font-bold text-sm mr-2">
            Lihat status
          </ButtonText>
          <ArrowRight size={18} color="#FFFFFF" strokeWidth={2} />
        </Button>
      </VStack>
    </VStack>
  );
}
