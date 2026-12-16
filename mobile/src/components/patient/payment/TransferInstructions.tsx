import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import { Box, Text, VStack, Pressable } from "@/components/ui";
import { haptics } from "@/utils/haptics";
import type { PaymentInstructionVAProps } from "./PaymentInstructionVA";

export function TransferInstructions({ vaNumber, amount }: Pick<PaymentInstructionVAProps, "vaNumber" | "amount">) {
  const [atmOpen, setAtmOpen] = useState(false);
  const [mBankingOpen, setMBankingOpen] = useState(false);
  return (
    <>
      <VStack space="xs">
        <Text
          size="sm"
          bold
          className="text-muted-foreground uppercase tracking-wider ml-1 mb-1 font-semibold"
        >
          CARA MEMBAYAR
        </Text>

        <Box className="border border-border bg-card rounded-2xl overflow-hidden">
          {/* Accordion ATM */}
          <Pressable
            onPress={() => {
              haptics.selection();
              setAtmOpen(!atmOpen);
            }}
            className="p-4 flex-row items-center justify-between active:opacity-90"
          >
            <Text size="sm" bold className="text-foreground font-semibold text-base">
              Lewat ATM
            </Text>
            {atmOpen ? (
              <ChevronUp size={18} color="#262130" />
            ) : (
              <ChevronDown size={18} color="#262130" />
            )}
          </Pressable>

          {atmOpen && (
            <VStack space="xs" className="px-4 pb-4 pt-1 border-t border-dashed border-border">
              <Text size="sm" className="text-foreground leading-relaxed">
                1. Masukkan kartu ATM dan PIN kamu.
              </Text>
              <Text size="sm" className="text-foreground leading-relaxed">
                2. Pilih menu Bayar/Beli &gt; Pembayaran Lainnya &gt; Virtual Account.
              </Text>
              <Text size="sm" className="text-foreground leading-relaxed">
                3. Masukkan nomor VA: {vaNumber}.
              </Text>
              <Text size="sm" className="text-foreground leading-relaxed">
                4. Periksa nominal Rp {amount.toLocaleString("id-ID")} lalu konfirmasi pembayaran.
              </Text>
            </VStack>
          )}

          {/* Accordion m-Banking */}
          <Pressable
            onPress={() => {
              haptics.selection();
              setMBankingOpen(!mBankingOpen);
            }}
            className="p-4 flex-row items-center justify-between border-t border-border active:opacity-90"
          >
            <Text size="sm" bold className="text-foreground font-semibold text-base">
              Lewat m-Banking
            </Text>
            {mBankingOpen ? (
              <ChevronUp size={18} color="#262130" />
            ) : (
              <ChevronDown size={18} color="#262130" />
            )}
          </Pressable>

          {mBankingOpen && (
            <VStack space="xs" className="px-4 pb-4 pt-1 border-t border-dashed border-border">
              <Text size="sm" className="text-foreground leading-relaxed">
                1. Buka aplikasi m-Banking dan lakukan login.
              </Text>
              <Text size="sm" className="text-foreground leading-relaxed">
                2. Pilih menu Transfer &gt; Virtual Account.
              </Text>
              <Text size="sm" className="text-foreground leading-relaxed">
                3. Masukkan nomor VA: {vaNumber}.
              </Text>
              <Text size="sm" className="text-foreground leading-relaxed">
                4. Pastikan jumlah tagihan sesuai dan konfirmasi dengan PIN m-Banking.
              </Text>
            </VStack>
          )}
        </Box>
      </VStack>
    </>
  );
}
