import React from "react";
import { CheckCircle2, ArrowRight } from "lucide-react-native";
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
          Jawabanmu sudah kami terima
        </Heading>
        <Text size="sm" className="text-muted-foreground text-center leading-relaxed px-4">
          Kami sedang mencari praktisi berdasarkan jawabanmu.
        </Text>
      </VStack>

      {/* Mini Stepper (Wireframe Screen 27) */}
      <Card className="bg-card rounded-xl p-4 border border-border/80 shadow-xs gap-3">
        <HStack space="sm" className="items-center">
          <CheckCircle2 size={18} color="#16A34A" />
          <Text size="sm" className="text-foreground font-semibold">
            Jawaban diterima
          </Text>
        </HStack>
        <HStack space="sm" className="items-center">
          <Box className="w-4 h-4 rounded-full bg-primary/20 items-center justify-center">
            <Box className="w-2 h-2 rounded-full bg-primary" />
          </Box>
          <Text size="sm" className="text-primary font-bold">
            Mencari praktisi • sedang berlangsung
          </Text>
        </HStack>
      </Card>

      {/* Crisis Help Link */}
      <Pressable
        onPress={() => {
          haptics.light();
          onOpenEmergency();
        }}
        className="items-center py-1"
      >
        <Text size="sm" className="text-muted-foreground text-center">
          Butuh bantuan segera? <Text bold className="underline text-primary">Lihat kontak bantuan</Text>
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
            Lihat Status Pencarian
          </ButtonText>
          <ArrowRight size={18} color="#FFFFFF" strokeWidth={2} />
        </Button>
      </VStack>
    </VStack>
  );
}
