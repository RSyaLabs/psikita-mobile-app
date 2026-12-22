import React from "react";
import { Clock } from "lucide-react-native";
import {
  Box,
  Text,
  Heading,
  VStack,
  Button,
  ButtonText,
  ScrollView,
} from "@/components/ui";
import { haptics } from "@/utils/haptics";

interface PaymentExpiredViewProps {
  onBackToCheckout: () => void;
  onCheckStatus: () => void;
}

export function PaymentExpiredView({
  onBackToCheckout,
  onCheckStatus,
}: PaymentExpiredViewProps) {
  return (
    <Box className="flex-1 bg-background">
      <ScrollView
        contentContainerStyle={{ padding: 24, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        <VStack space="xl" className="w-full max-w-[640px] md:max-w-[720px] self-center items-center">
          {/* Header Visual */}
          <VStack space="md" className="items-center mt-8 text-center">
            <Box className="w-[76px] h-[76px] rounded-full border-2 border-dashed border-warning items-center justify-center bg-warning/10">
              <Clock size={36} color="#D97706" />
            </Box>

            <Heading level={1} size="xl" bold className="text-foreground text-center font-bold text-2xl">
              Waktu pembayaran habis
            </Heading>

            <Text size="sm" className="text-muted-foreground text-center leading-relaxed font-medium max-w-[340px]">
              Jangan gunakan nomor, kode QR, atau tautan pembayaran yang sudah kedaluwarsa.
            </Text>
          </VStack>

          {/* Notice Box */}
          <Box className="w-full border border-dashed border-border rounded-xl p-3.5 bg-card">
            <Text size="sm" className="text-foreground text-center leading-relaxed font-medium">
              Jika sudah membayar sebelum waktu habis, pilih “Periksa pembayaran”. Jangan membayar ulang.
            </Text>
          </Box>

          {/* Action Buttons */}
          <VStack space="xs" className="w-full pt-2">
            <Button
              size="lg"
              onPress={() => {
                haptics.medium();
                onCheckStatus();
              }}
              className="w-full h-[52px] bg-primary rounded-xl flex-row items-center justify-center active:opacity-90"
            >
              <ButtonText className="text-primary-foreground font-bold text-sm">
                Periksa pembayaran
              </ButtonText>
            </Button>

            <Button
              size="lg"
              variant="outline"
              onPress={() => {
                haptics.light();
                onBackToCheckout();
              }}
              className="w-full h-[48px] border border-border rounded-xl bg-card flex-row items-center justify-center active:opacity-80"
            >
              <ButtonText className="text-foreground font-semibold text-sm">
                Kembali ke pembayaran
              </ButtonText>
            </Button>

          </VStack>
        </VStack>
      </ScrollView>
    </Box>
  );
}
