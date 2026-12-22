import { useEffect, useState } from "react";
import { Alert, Clipboard, Platform } from "react-native";
import { Check, Copy, Share2 } from "lucide-react-native";
import { Box, Pressable, Text } from "@/components/ui";
import { sharePaymentDetail } from "./sharePaymentDetail";

interface TransferValueProps {
  type: "number" | "amount";
  value: string;
  display?: string;
}

export function TransferValue({ type, value, display = value }: TransferValueProps) {
  const [copied, setCopied] = useState<string>();
  const label = type === "number" ? "nomor" : "jumlah";
  const detail = type === "number" ? "nomor virtual account" : "jumlah pembayaran";
  const confirmed = copied === value;
  const Icon = confirmed ? Check : Copy;

  useEffect(() => {
    if (!confirmed) return;
    const timer = setTimeout(() => setCopied(undefined), 2500);
    return () => clearTimeout(timer);
  }, [confirmed]);

  async function copy() {
    try {
      if (Platform.OS === "web") await navigator.clipboard.writeText(value);
      else Clipboard.setString(value);
      setCopied(value);
    } catch {
      setCopied(undefined);
      Alert.alert("Belum bisa menyalin", "Tekan lama pada angka untuk menyalinnya secara manual.");
    }
  }

  return (
    <Box className="gap-1">
      <Text selectable size="lg" bold className="text-foreground text-xl">{display}</Text>
      <Box className="flex-row flex-wrap items-center gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={confirmed ? "Tersalin" : `Salin ${detail}`}
          onPress={copy}
          className="min-h-[48px] flex-row items-center gap-2 px-3 rounded-xl bg-muted active:opacity-80"
        >
          <Icon size={17} color="#4A3B6B" />
          <Text accessibilityLiveRegion="polite" size="sm" bold className="text-primary">
            {confirmed ? "Tersalin" : `Salin ${label}`}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Bagikan ${detail}`}
          onPress={() => void sharePaymentDetail(value)}
          className="min-h-[48px] min-w-[48px] items-center justify-center rounded-xl active:bg-muted"
        >
          <Share2 size={18} color="#4A3B6B" />
        </Pressable>
      </Box>
    </Box>
  );
}
