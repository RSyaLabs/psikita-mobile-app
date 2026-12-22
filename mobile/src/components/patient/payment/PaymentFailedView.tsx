import React from "react";
import { AlertCircle, Clock3 } from "lucide-react-native";
import {
  Box,
  Text,
  Heading,
  VStack,
  Pressable,
  Button,
  ButtonText,
  ScrollView,
} from "@/components/ui";
import { formatRupiah } from "@/utils/format";
import { haptics } from "@/utils/haptics";

interface PaymentFailedViewProps {
  confirmedFailure?: boolean;
  amount?: number;
  methodName?: string;
  serverReason?: string;
  paymentId?: string;
  onOpenHelp: () => void;
  onViewSchedule?: () => void;
  onSelectOtherMethod: () => void;
  onCheckStatus: () => void;
}

export function PaymentFailedView({
  confirmedFailure = false,
  amount,
  methodName,
  serverReason,
  paymentId,
  onOpenHelp,
  onViewSchedule,
  onSelectOtherMethod,
  onCheckStatus,
}: PaymentFailedViewProps) {
  return (
    <Box className="flex-1 bg-background">
      <ScrollView
        contentContainerStyle={{ padding: 24, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        <VStack space="xl" className="w-full max-w-[640px] md:max-w-[720px] self-center items-center">
          {/* Header Visual */}
          <VStack space="md" className="items-center mt-8 text-center">
            <Box className="w-[76px] h-[76px] rounded-full border border-border bg-muted items-center justify-center">
              {confirmedFailure ? <AlertCircle size={36} color="#DC2626" /> : <Clock3 size={36} color="#4A3B6B" />}
            </Box>

            <Heading level={1} size="xl" bold className="text-foreground text-center font-bold text-2xl">
              {confirmedFailure ? "Pembayaran tidak berhasil" : "Pembayaran belum terkonfirmasi"}
            </Heading>

            {amount != null && Number.isFinite(amount) && amount >= 0 && (
              <Text bold className="text-foreground text-center">
                Nominal tagihan: {formatRupiah(amount)}
              </Text>
            )}
            {methodName && (
              <Text size="sm" className="text-muted-foreground text-center leading-relaxed font-medium max-w-[340px]">
                Metode pembayaran: {methodName}
              </Text>
            )}
          </VStack>

          <VStack space="sm" className="w-full rounded-2xl bg-card border border-border p-4">
            {!!serverReason && <Text className="text-foreground">{serverReason}</Text>}
            <Text className="text-justify text-foreground leading-relaxed">
              Saldo sudah terpotong? Jangan bayar lagi. Cek dulu status pembayaran Anda.
            </Text>
            {!!paymentId?.trim() && (
              <Text selectable className="text-foreground">
                ID pembayaran: {paymentId.trim()}
              </Text>
            )}
          </VStack>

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

            <Pressable
              accessibilityRole="button"
              accessibilityHint="Buka pusat bantuan untuk menghubungi tim bantuan."
              onPress={onOpenHelp}
              className="min-h-[48px] items-center justify-center active:opacity-80"
            >
              <Text size="sm" bold className="text-primary text-center underline">
                Bantuan jika saldo terpotong
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                haptics.selection();
                if (onViewSchedule) onViewSchedule();
                else onSelectOtherMethod();
              }}
              accessibilityRole="button"
              className="min-h-[48px] items-center justify-center active:opacity-80"
            >
              <Text size="sm" bold className="text-foreground font-semibold">
                {onViewSchedule ? "Lihat jadwal" : confirmedFailure ? "Pilih metode lain" : "Lihat tagihan"}
              </Text>
            </Pressable>
          </VStack>
        </VStack>
      </ScrollView>
    </Box>
  );
}
