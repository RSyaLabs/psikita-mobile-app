import { sharePaymentDetail } from "./sharePaymentDetail";
import { ArrowLeft, Share2 } from "lucide-react-native";
import { Box, Text, Heading, VStack, HStack, Pressable, Button, ButtonText, ScrollView } from "@/components/ui";
import { PaymentCountdownTimer } from "./PaymentCountdownTimer";
import { haptics } from "@/utils/haptics";
import { TransferInstructions } from "./TransferInstructions";

export interface PaymentInstructionVAProps {
  bankName?: string;
  vaNumber?: string;
  amount: number;
  deadlineText?: string;
  deadlineMs?: number;
  onExpire?: () => void;
  isReady?: boolean;
  onPaid: () => void;
  onChangeMethod: () => void;
  onBack?: () => void;
  onOpenHostedCheckout?: () => void;
  instructionError?: string;
}

export function PaymentInstructionVA({
  bankName = "Bank",
  vaNumber = "-",
  amount,
  deadlineText = "-",
  deadlineMs,
  onExpire,
  isReady = false,
  onPaid,
  onChangeMethod,
  onBack,
  onOpenHostedCheckout,
  instructionError,
}: PaymentInstructionVAProps) {
  const hasRealVa = Boolean(vaNumber && vaNumber !== "-" && !vaNumber.startsWith("Memuat") && !/(?:belum|tidak) tersedia/i.test(vaNumber));

  return (
    <Box className="flex-1 bg-background">
      {/* Header */}
      <Box className="bg-card px-5 py-3.5 border-b border-border flex-row items-center gap-3">
        <Pressable
          onPress={onBack || onChangeMethod}
          accessibilityRole="button"
          accessibilityLabel="Kembali ke pembayaran"
          className="p-1 -ml-1"
        >
          <ArrowLeft size={22} color="#262130" />
        </Pressable>
        <Heading level={1} size="md" bold className="text-foreground text-lg">
          Selesaikan pembayaran
        </Heading>
      </Box>

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        <VStack space="md" className="w-full max-w-[640px] md:max-w-[720px] self-center">
          {/* Countdown Timer */}
          <PaymentCountdownTimer
            deadlineText={deadlineText}
            deadlineMs={deadlineMs}
            onExpire={onExpire}
          />

          {/* VA Card */}
          <Box className="border-2 border-foreground bg-card rounded-2xl p-4 gap-3">
            <Text
              size="sm"
              bold
              className="text-muted-foreground uppercase tracking-wider font-semibold"
            >
              VIRTUAL ACCOUNT {bankName}
            </Text>

            {/* VA Number Row */}
            {(hasRealVa || !onOpenHostedCheckout) && <HStack className="justify-between items-center py-1">
              <Text size="lg" bold className="text-foreground tracking-wider font-bold text-xl">
                {vaNumber}
              </Text>
              {hasRealVa && <Pressable
                onPress={() => void sharePaymentDetail(vaNumber)}
                accessibilityRole="button"
                accessibilityLabel="Bagikan nomor virtual account"
                className="h-[44px] px-4 border border-border rounded-xl bg-card flex-row items-center gap-1.5 active:opacity-80"
              >
                <Share2 size={16} color="#262130" />
                <Text size="sm" bold className="text-foreground font-semibold">Bagikan</Text>
              </Pressable>}
            </HStack>}

            {/* Amount Row */}
            <Box className="border-t border-dashed border-border pt-3">
              <HStack className="justify-between items-center">
                <VStack space="xs">
                  <Text size="sm" className="text-muted-foreground font-medium">
                    Jumlah yang dibayar
                  </Text>
                  <Text size="lg" bold className="text-foreground text-xl">
                    Rp {amount.toLocaleString("id-ID")}
                  </Text>
                </VStack>
                <Pressable
                  onPress={() => void sharePaymentDetail(String(amount))}
                  accessibilityRole="button"
                  accessibilityLabel="Bagikan jumlah pembayaran"
                  className="h-[44px] px-4 border border-border rounded-xl bg-card flex-row items-center gap-1.5 active:opacity-80"
                >
                  <Share2 size={16} color="#262130" />
                  <Text size="sm" bold className="text-foreground font-semibold">Bagikan</Text>
                </Pressable>
              </HStack>
            </Box>
          </Box>

          {onOpenHostedCheckout && (
            <VStack space="sm">
              <Text size="sm">Buka halaman pembayaran untuk melihat petunjuk pembayaran.</Text>
              <Button onPress={onOpenHostedCheckout}>
                <ButtonText>Buka halaman pembayaran</ButtonText>
              </Button>
            </VStack>
          )}
          {hasRealVa && (
            <TransferInstructions
              vaNumber={vaNumber}
              amount={amount}
            />
          )}

          {instructionError && (
            <Text accessibilityRole="alert" size="sm" className="text-destructive">
              {instructionError}
            </Text>
          )}

          {/* Warning Banner */}
          <Box className="border border-dashed border-border rounded-xl p-3.5 bg-card">
            <Text size="sm" className="text-foreground leading-relaxed">
              Jangan membayar dua kali. Jika sudah membayar, tekan tombol di bawah.
            </Text>
          </Box>

          {/* Action CTAs */}
          <VStack space="xs" className="pt-2">
            <Button
              size="lg"
              isDisabled={!isReady}
              onPress={() => {
                haptics.medium();
                onPaid();
              }}
              className="w-full h-[52px] bg-primary rounded-xl flex-row items-center justify-center active:opacity-90"
            >
              <ButtonText className="text-primary-foreground font-bold text-sm">
                Saya Sudah Bayar
              </ButtonText>
            </Button>

            <Pressable
              onPress={() => {
                haptics.selection();
                onChangeMethod();
              }}
              accessibilityRole="button"
              accessibilityLabel="Ganti metode pembayaran"
              className="min-h-[44px] items-center justify-center active:opacity-80"
            >
              <Text size="sm" bold className="text-foreground font-semibold">
                Ganti metode pembayaran
              </Text>
            </Pressable>
          </VStack>
        </VStack>
      </ScrollView>
    </Box>
  );
}
