import React from "react";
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
  VStack,
} from "@/components/ui";
import { ArrowLeft } from "lucide-react-native";

export interface PayoutDetailViewProps {
  amount: string;
  statusLabel: string;
  period: string;
  deductionsAmount: string;
  onContactSupport?: () => void;
  onBack: () => void;
}

export function PayoutDetailView({
  amount,
  statusLabel,
  period,
  deductionsAmount,
  onContactSupport,
  onBack,
}: PayoutDetailViewProps) {
  return (
    <Box className="flex-1 bg-background">
      {/* Header */}
      <HStack className="items-center px-4 py-3 border-b border-border bg-card gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={onBack}
          className="w-11 h-11 items-center justify-center -ml-2"
        >
          <ArrowLeft size={22} color="#262130" />
        </Pressable>
        <Heading size="md" bold className="text-foreground">
          Detail pencairan
        </Heading>
      </HStack>

      <ScrollView
        className="flex-1 px-5 py-4"
        contentContainerStyle={{ gap: 16, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Main Status & Amount Card */}
        <Card className="border-2 border-foreground rounded-2xl p-4 bg-card gap-2">
          <Box className="self-start border border-foreground rounded-full px-3 py-0.5 bg-muted">
            <Text size="sm" bold className="text-foreground">
              {statusLabel}
            </Text>
          </Box>
          <Heading size="2xl" bold className="text-foreground">
            {amount}
          </Heading>
          <Text size="sm" className="text-muted-foreground">
            {period}
          </Text>
        </Card>

        {/* Breakdown Info */}
        <Box className="border border-border rounded-2xl bg-card overflow-hidden">
          <HStack className="justify-between items-center p-3.5">
            <Text size="sm" className="text-muted-foreground">
              Potongan
            </Text>
            <Text size="sm" bold className="text-foreground">
              {deductionsAmount}
            </Text>
          </HStack>
        </Box>
      </ScrollView>

      {/* Footer Buttons */}
      <VStack className="p-4 border-t border-border bg-card gap-2">
        <Button
          variant="outline"
          className="h-[52px] border border-foreground rounded-xl"
          onPress={onContactSupport}
        >
          <ButtonText className="text-foreground font-semibold">
            Nominal tidak sesuai? Hubungi Support
          </ButtonText>
        </Button>
        <Button
          variant="outline"
          className="h-11 border-transparent rounded-xl"
          onPress={onBack}
        >
          <ButtonText className="text-foreground font-semibold">
            Kembali
          </ButtonText>
        </Button>
      </VStack>
    </Box>
  );
}
