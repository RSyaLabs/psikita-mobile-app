import React from "react";
import { ArrowLeft } from "lucide-react-native";
import { Box, Text, Card, Badge, BadgeText, VStack, HStack, Pressable, Button, ButtonText, ScrollView } from "@/components/ui";
import { AppIcon } from "@/components/common/AppIcon";

export interface RefundStatusViewProps {
  onBack: () => void;
  onContactSupport: () => void;
  onReturnToSessions: () => void;
  statusLabel: string;
  onRefresh?: () => void;
  referenceNumber?: string;
  submissionDate?: string;
  requestedAmount?: string;
}

export function RefundStatusView({
  onBack,
  onContactSupport,
  onReturnToSessions,
  statusLabel,
  onRefresh,
  referenceNumber = "-",
  submissionDate = "-",
  requestedAmount = "-",
}: RefundStatusViewProps) {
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
      {/* Top Header with Back Button (Wireframe RW5) */}
      <HStack space="xs" className="items-center -ml-3">
        <Pressable
          testID="btn-back-status"
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Kembali ke detail sesi"
          className="w-11 h-11 items-center justify-center rounded-full"
        >
          <AppIcon icon={ArrowLeft} size={24} tone="foreground" />
        </Pressable>
        <Text size="md" bold className="text-foreground text-[17px] font-bold">
          Status pengajuan
        </Text>
      </HStack>

      {/* Status Summary Card (Wireframe RW5) */}
      <Card
        testID="refund-summary-card"
        className="border-[1.5px] border-border rounded-2xl p-4 bg-card gap-2"
      >
        <Box className="self-start">
          <Badge
            variant="outline"
            className="border-2 border-foreground rounded-full px-2.5 py-0.5 bg-card"
          >
            <BadgeText className="text-foreground text-sm font-bold">
              {statusLabel}
            </BadgeText>
          </Badge>
        </Box>
        <Text size="sm" className="text-muted-foreground text-sm">
          Diajukan {submissionDate} · Nomor {referenceNumber}
        </Text>
      </Card>

      {onRefresh && (
        <Button variant="outline" onPress={onRefresh}>
          <ButtonText>Perbarui status</ButtonText>
        </Button>
      )}

      {/* DL Card: Estimasi dana bersih */}
      <Card className="border-[1.5px] border-border rounded-xl bg-card overflow-hidden">
        <HStack space="sm" className="items-center justify-between p-4">
          <Text size="sm" className="text-muted-foreground text-sm">
            Nilai yang diajukan
          </Text>
          <Text size="md" bold className="text-foreground font-semibold text-[15px]">
            {requestedAmount}
          </Text>
        </HStack>
      </Card>

      {/* Actions */}
      <VStack space="sm" className="mt-auto pt-2">
        <Button
          testID="btn-hubungi-support"
          variant="outline"
          size="lg"
          onPress={onContactSupport}
          className="h-[52px] w-full rounded-xl border-[1.5px] border-foreground items-center justify-center bg-card"
        >
          <ButtonText className="text-foreground text-base font-semibold">
            Hubungi Support
          </ButtonText>
        </Button>

        <Pressable
          testID="btn-kembali-ke-sesi"
          onPress={onReturnToSessions}
          accessibilityRole="button"
          accessibilityLabel="Kembali ke daftar sesi"
          className="items-center justify-center min-h-[44px] py-2"
        >
          <Text size="md" bold className="text-foreground font-semibold text-[15px]">
            Kembali ke Sesi
          </Text>
        </Pressable>
      </VStack>
    </ScrollView>
  );
}
