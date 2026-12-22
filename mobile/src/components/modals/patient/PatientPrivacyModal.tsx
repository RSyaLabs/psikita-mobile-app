import React from "react";
import { Alert, Linking } from "react-native";
import {
  Shield,
  X,
  CheckCircle2,
  Lock,
} from "lucide-react-native";
import { WEB_BASE_URL } from "@/api/http/url";
import {
  Box,
  Text,
  Heading,
  VStack,
  HStack,
  Pressable,
  Button,
  ButtonText,
  Modal,
  ModalBackdrop,
  ModalContent,
  ModalHeader,
  ModalBody,
} from "@/components/ui";


/* -------------------------------------------------------------------------- */
/*                            PatientPrivacyModal                             */
/* -------------------------------------------------------------------------- */
interface PatientPrivacyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function PatientPrivacyModal({
  isOpen,
  onClose,
}: PatientPrivacyModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md">
      <ModalBackdrop
        className="bg-black/40 backdrop-blur-md"
        style={
          {
            backdropFilter: "blur(16px)",
            WebkitBackdropFilter: "blur(16px)",
          } as any
        }
      />
      <ModalContent className="bg-card rounded-3xl border border-border p-5 w-[92%] max-w-[390px]">
        <ModalHeader className="pb-3 border-b border-border/50">
          <HStack space="xs" className="items-center justify-between w-full">
            <HStack space="xs" className="flex-1 items-center">
              <Box className="w-8 h-8 rounded-xl bg-primary/10 items-center justify-center">
                <Shield size={18} color="#4A3B6B" />
              </Box>
              <Heading size="sm" bold className="text-foreground">
                Privasi & Rekam Medis
              </Heading>
            </HStack>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Tutup kebijakan privasi"
              className="w-12 h-12 items-center justify-center rounded-full active:bg-muted"
            >
              <X size={18} color="#6E667A" />
            </Pressable>
          </HStack>
        </ModalHeader>

        <ModalBody className="pt-3 pb-1">
          <VStack space="md">
            <VStack space="xs">
              <HStack space="xs" className="items-center">
                <Lock size={14} color="#75618E" />
                <Text size="sm" bold className="text-foreground">
                  Jaga privasi Anda
                </Text>
              </HStack>
              <Text size="sm" className="text-muted-foreground leading-relaxed">
                Hindari membagikan catatan konsultasi atau data pribadi di komunitas.
              </Text>
            </VStack>

            <VStack space="xs">
              <HStack space="xs" className="items-center">
                <CheckCircle2 size={14} color="#75618E" />
                <Text size="sm" bold className="text-foreground">
                  Penggunaan data
                </Text>
              </HStack>
              <Text size="sm" className="text-justify text-muted-foreground leading-relaxed">
                Baca Kebijakan Privasi untuk mengetahui cara data Anda digunakan.
                Jika ada pertanyaan, buka Pusat bantuan dan kontak di menu Akun.
              </Text>
            </VStack>

            <HStack space="md" className="items-center flex-wrap pt-1">
              <Pressable
                accessibilityRole="link"
                className="min-h-[48px] justify-center"
                onPress={() => {
                  void Linking.openURL(`${WEB_BASE_URL}/syarat-layanan`).catch(() =>
                    Alert.alert("Dokumen belum dapat dibuka", "Periksa koneksi atau hubungi tim bantuan dari menu Akun."));
                }}
              >
                <Text size="sm" className="text-primary underline font-medium">
                  Syarat Layanan
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="link"
                className="min-h-[48px] justify-center"
                onPress={() => {
                  void Linking.openURL(`${WEB_BASE_URL}/kebijakan-privasi`).catch(() =>
                    Alert.alert("Dokumen belum dapat dibuka", "Periksa koneksi atau hubungi tim bantuan dari menu Akun."));
                }}
              >
                <Text size="sm" className="text-primary underline font-medium">
                  Kebijakan Privasi
                </Text>
              </Pressable>
            </HStack>

            <Button
              size="default"
              onPress={onClose}
              className="w-full bg-primary min-h-12 rounded-xl mt-1"
            >
              <ButtonText className="text-sm font-bold text-primary-foreground">
                Saya Mengerti
              </ButtonText>
            </Button>
          </VStack>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
