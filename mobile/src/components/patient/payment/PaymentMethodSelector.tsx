import React from "react";
import { ShieldCheck, Wallet, QrCode, Building2, CreditCard, Store } from "lucide-react-native";
import {
  Box,
  Text,
  Badge,
  BadgeText,
  VStack,
  HStack,
  Pressable,
} from "@/components/ui";
import { PaymentMethodGroupDto } from "@/types/api";

export interface PaymentMethodSelectorProps {
  groups?: PaymentMethodGroupDto[];
  selectedKey?: string;
  onSelectMethod?: (method: string) => void;
  paymentEnabled: boolean;
  isLoading?: boolean;
  lockedChannelKey?: string;
  lockedMessage?: string;
}

function getMethodIcon(type: string) {
  switch (type) {
    case "VIRTUAL_ACCOUNT":
      return <Building2 size={20} color="#4A3B6B" />;
    case "QRIS":
      return <QrCode size={20} color="#4A3B6B" />;
    case "E_WALLET":
      return <Wallet size={20} color="#4A3B6B" />;
    case "RETAIL":
      return <Store size={20} color="#4A3B6B" />;
    case "CREDIT_CARD":
      return <CreditCard size={20} color="#4A3B6B" />;
    default:
      return <Wallet size={20} color="#4A3B6B" />;
  }
}

export function PaymentMethodSelector({
  groups,
  selectedKey,
  onSelectMethod,
  paymentEnabled,
  isLoading,
  lockedChannelKey,
  lockedMessage,
}: PaymentMethodSelectorProps) {
  const currentKey = lockedChannelKey || selectedKey;
  const activeGroups = groups ?? [];

  return (
    <VStack space="md">
      {/* Category header */}
      <HStack space="md" className="items-center justify-between">
        <Text
          size="sm"
          bold
          className="text-foreground uppercase tracking-wider text-base"
        >
          Pilih metode pembayaran
        </Text>
        <HStack space="xs" className="items-center">
          <Text size="sm" className="text-muted-foreground font-medium">
            Pembayaran Aman
          </Text>
          <ShieldCheck size={18} color="#75618E" />
        </HStack>
      </HStack>

      {Boolean(lockedChannelKey) && (
        <Box className="p-3.5 rounded-xl border border-dashed border-border bg-muted/40">
          <Text size="sm" className="text-foreground leading-relaxed font-medium">
            {lockedMessage ||
              "Pembayaran untuk tagihan ini sudah dibuat. Selesaikan pembayaran pada metode aktif atau tunggu hingga kedaluwarsa untuk mengganti metode."}
          </Text>
        </Box>
      )}

      {isLoading ? (
        <Box className="p-4 rounded-xl border border-border bg-card">
          <Text size="sm" className="text-muted-foreground">
            Memuat katalog metode pembayaran resmi...
          </Text>
        </Box>
      ) : activeGroups.length === 0 ? (
        <Box className="p-4 rounded-xl border border-dashed border-border bg-card">
          <Text size="sm" className="text-muted-foreground">
            Metode pembayaran belum tersedia saat ini.
          </Text>
        </Box>
      ) : (
        activeGroups.map((group) => (
          <VStack key={group.groupName} space="xs" className="mb-2">
            <Text
              size="sm"
              bold
              className="text-muted-foreground uppercase tracking-wider ml-1 mb-1 font-semibold"
            >
              {group.groupName}
            </Text>

            {group.methods.map((method) => {
              const isSelected =
                currentKey === method.key ||
                currentKey?.toLowerCase() === method.channelCode?.toLowerCase();
              const isLockedOther = Boolean(lockedChannelKey) && !isSelected;
              const isItemDisabled = !paymentEnabled || !method.available || isLockedOther;

              return (
                <Pressable
                  key={method.key}
                  accessibilityRole="radio"
                  accessibilityLabel={method.name}
                  accessibilityState={{
                    checked: isSelected,
                    disabled: isItemDisabled,
                  }}
                  disabled={isItemDisabled}
                  onPress={() => {
                    onSelectMethod?.(method.key);
                  }}
                  className={`p-4 rounded-xl border flex-row items-center justify-between active:opacity-90 mb-1.5 ${
                    isSelected
                      ? "bg-card border-2 border-foreground"
                      : "bg-card border border-border"
                  } ${!method.available ? "opacity-60 bg-muted/30" : ""}`}
                >
                  <HStack space="md" className="items-center flex-1 mr-2">
                    {getMethodIcon(method.methodType)}
                    <VStack space="xs" className="flex-1">
                      <HStack space="xs" className="items-center flex-wrap">
                        <Text size="sm" bold className="text-foreground">
                          {method.name}
                        </Text>
                        {!method.available && (
                          <Badge
                            variant="outline"
                            className="bg-muted border-border px-2 py-0.5 rounded-full"
                          >
                            <BadgeText className="text-sm text-muted-foreground font-medium">
                              {method.disabledReason === "AMOUNT_OUT_OF_RANGE"
                                ? "Tidak tersedia untuk nominal ini"
                                : method.disabledReason === "FEE_UNDER_REVIEW"
                                  ? "Biaya sedang ditinjau"
                                  : "Belum tersedia. Pilih metode lain."}
                            </BadgeText>
                          </Badge>
                        )}
                      </HStack>
                      <Text
                        size="sm"
                        className="text-muted-foreground font-medium"
                      >
                        {method.feeBearer === "PATIENT" && method.fee.amount > 0
                          ? `Biaya pembayaran Rp ${method.fee.amount.toLocaleString("id-ID")}`
                          : "Termasuk dalam harga"}
                      </Text>
                    </VStack>
                  </HStack>
                  <Box
                    className={`w-6 h-6 rounded-full border items-center justify-center ${
                      isSelected
                        ? "border-foreground bg-foreground"
                        : "border-border"
                    }`}
                  >
                    {isSelected && (
                      <Box className="w-2.5 h-2.5 rounded-full bg-card" />
                    )}
                  </Box>
                </Pressable>
              );
            })}
          </VStack>
        ))
      )}
    </VStack>
  );
}
