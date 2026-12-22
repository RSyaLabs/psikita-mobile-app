import React from "react";
import {
  Bell,
  X,
  CheckCircle2,
  ArrowRight,
} from "lucide-react-native";
import {
  Box,
  Text,
  Heading,
  VStack,
  HStack,
  Pressable,
  Button,
  ButtonText,
  ButtonIcon,
  Modal,
  ModalBackdrop,
  ModalContent,
  ModalHeader,
  ModalBody,
} from "@/components/ui";
import { haptics } from "@/utils/haptics";


/* -------------------------------------------------------------------------- */
/*                          PractitionerNotifModal                            */
/* -------------------------------------------------------------------------- */
interface PractitionerNotifModalProps {
  isOpen: boolean;
  onClose: () => void;
  queueCount?: number;
  inactive?: boolean;
  retry?: () => void;
  onOpenProfile?: () => void;
  onOpenWarRoom: () => void;
}

export function PractitionerNotifModal({
  isOpen,
  onClose,
  queueCount, inactive, retry, onOpenProfile,
  onOpenWarRoom,
}: PractitionerNotifModalProps) {
  const disabled = !inactive && !retry && !queueCount;
  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md">
      <ModalBackdrop
        className="bg-black/40 backdrop-blur-md"
        style={
          {
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
          } as any
        }
      />
      <ModalContent className="bg-card rounded-3xl border border-border p-5 w-[92%] max-w-[400px]">
        <ModalHeader className="pb-3 border-b border-border/50">
          <HStack space="xs" className="items-center justify-between w-full">
            <HStack space="xs" className="items-center">
              <Bell size={18} color="#75618E" />
              <Heading size="sm" bold className="text-foreground">
                Notifikasi Praktisi
              </Heading>
            </HStack>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Tutup" className="w-12 h-12 items-center justify-center rounded-full">
              <X size={18} color="#6E667A" />
            </Pressable>
          </HStack>
        </ModalHeader>

        <ModalBody className="pt-3 pb-1">
          <VStack space="sm">
            <Box className="bg-muted p-3.5 rounded-2xl border border-border">
              <HStack space="xs" className="items-center mb-1">
                <Box className="w-2 h-2 rounded-full bg-secondary" />
                <Text size="sm" bold className="text-foreground text-sm font-semibold">
                  {inactive ? "Penerimaan kasus belum aktif" : retry ? "Antrean gagal dimuat" : queueCount === undefined
                    ? "Memuat daftar antrean"
                    : queueCount === 0
                      ? "Belum ada pasien dalam antrean"
                      : `${queueCount} pasien menunggu di antrean`}
                </Text>
              </HStack>
              <Text size="sm" className="text-muted-foreground leading-relaxed text-sm">
                Daftar pasien baru yang membutuhkan sesi konsultasi akan muncul di sini.
              </Text>
            </Box>

            <Box className="bg-muted p-3.5 rounded-2xl border border-border">
              <HStack space="xs" className="items-center mb-1">
                <CheckCircle2 size={16} className="text-secondary" />
                <Text size="sm" bold className="text-foreground text-sm font-semibold">
                  Rujukan SATUSEHAT Kemenkes
                </Text>
              </HStack>
              <Text size="sm" className="text-muted-foreground leading-relaxed text-sm">
                Detail sinkronisasi rekam medis belum tersedia saat ini.
              </Text>
            </Box>

            <Button
              size="default"
              isDisabled={disabled}
              onPress={() => {
                haptics.medium();
                if (inactive) onOpenProfile?.();
                else if (retry) retry();
                else onOpenWarRoom();
              }}
              accessibilityState={{
                disabled: disabled,
              }}
              className="w-full bg-secondary h-11 rounded-xl mt-2"
            >
              <ButtonText className="text-sm font-bold text-secondary-foreground">
                {inactive ? "Buka akun" : retry ? "Coba lagi" : queueCount === undefined
                  ? "Memuat antrean…"
                  : queueCount === 0
                    ? "Antrean kosong"
                    : `Lihat antrean (${queueCount})`}
              </ButtonText>
              <ButtonIcon as={ArrowRight} />
            </Button>
          </VStack>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
