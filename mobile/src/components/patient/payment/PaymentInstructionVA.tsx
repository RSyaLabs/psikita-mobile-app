import { TransferValue } from "./TransferValue";
import { ArrowLeft } from "lucide-react-native";
import { Box, Text, Heading, VStack, Pressable, Button, ButtonText, ScrollView } from "@/components/ui";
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
  const transferNumber = vaNumber.replace(/[\s-]/g, "");
  const hasRealVa = /^\d+$/.test(transferNumber);

  return (
    <Box className="flex-1 bg-background">
      {/* Header */}
      <Box className="bg-card px-5 py-3.5 border-b border-border flex-row items-center gap-3">
        <Pressable
          onPress={onBack || onChangeMethod}
          accessibilityRole="button"
          accessibilityLabel="Kembali ke pembayaran"
          className="min-w-[48px] min-h-[48px] items-center justify-center -ml-2"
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

            {hasRealVa ? (
              <TransferValue type="number" value={transferNumber} display={vaNumber} />
            ) : !onOpenHostedCheckout ? (
              <Text size="sm">{vaNumber}</Text>
            ) : null}

            <Box className="border-t border-dashed border-border pt-3 gap-1">
              <Text size="sm" className="text-muted-foreground font-medium">Jumlah yang dibayar</Text>
              <TransferValue type="amount" value={String(amount)} display={`Rp ${amount.toLocaleString("id-ID")}`} />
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
              Sudah membayar? Periksa statusnya di bawah. Jangan membayar dua kali.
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
                Periksa pembayaran
              </ButtonText>
            </Button>

            <Pressable
              onPress={() => {
                haptics.selection();
                onChangeMethod();
              }}
              accessibilityRole="button"
              accessibilityLabel="Ganti metode pembayaran"
              className="min-h-[48px] items-center justify-center active:opacity-80"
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
