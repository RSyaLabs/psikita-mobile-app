import React from "react";
import { ArrowLeft } from "lucide-react-native";
import { Box, Text, VStack, HStack, Pressable, Button, ButtonText, ScrollView } from "@/components/ui";
import { AppIcon } from "@/components/common/AppIcon";
import { haptics } from "@/utils/haptics";

interface RefundRequestViewProps {
  onBack: () => void;
  onSubmit: () => void;
  transaction?: string;
  isSubmitting?: boolean;
}

export function RefundRequestView({
  onBack,
  onSubmit,
  transaction,
  isSubmitting = false,
}: RefundRequestViewProps) {
  const handleSubmit = () => {
    haptics.medium();
    onSubmit();
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{
        paddingHorizontal: 24,
        paddingTop: 16,
        paddingBottom: 40,
        gap: 18,
      }}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Header with Back Button (Wireframe RW4) */}
      <HStack space="xs" className="items-center -ml-3">
        <Pressable
          testID="btn-back-refund"
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Kembali ke detail sesi"
          className="w-11 h-11 items-center justify-center rounded-full"
        >
          <AppIcon icon={ArrowLeft} size={24} tone="foreground" />
        </Pressable>
        <Text size="md" bold className="text-foreground text-[17px] font-bold">
          Pengembalian dana
        </Text>
      </HStack>

      <Text bold>{transaction}</Text>
      {/* Review Policy Card (Wireframe RW4) */}
      <Box className="border-[1.5px] border-border rounded-xl p-3 bg-card">
        <Text size="sm" className="text-justify text-foreground text-sm leading-relaxed">
          Pengajuan ditinjau tim SeraPhany. Hasilnya belum tentu disetujui, tergantung kebijakan.
        </Text>
      </Box>

      {/* Server Disclaimer (Wireframe RW4) */}
      <Box className="border-[1.5px] border-dashed border-muted-foreground/60 rounded-xl p-4 bg-card/60">
        <Text size="sm" className="text-muted-foreground text-sm leading-relaxed">
          Anda dapat melihat nominal setelah permintaan ditinjau.
        </Text>
      </Box>

      {/* Submit & Cancel Buttons */}
      <VStack space="sm" className="pt-2">
        <Button
          testID="btn-kirim-pengajuan"
          size="lg"
          onPress={handleSubmit}
          disabled={isSubmitting}
          className="h-[52px] w-full rounded-xl bg-foreground border-[1.5px] border-foreground items-center justify-center"
        >
          <ButtonText className="text-background text-base font-semibold">
            {isSubmitting ? "Mengirim Pengajuan..." : "Kirim Pengajuan"}
          </ButtonText>
        </Button>

        <Pressable
          testID="btn-batal-refund"
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Batal pengajuan refund"
          className="items-center justify-center min-h-[44px] py-2"
        >
          <Text size="md" bold className="text-foreground font-semibold text-[15px]">
            Batal
          </Text>
        </Pressable>
      </VStack>
    </ScrollView>
  );
}
