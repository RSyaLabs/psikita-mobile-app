import { ShieldAlert, PhoneCall } from "lucide-react-native";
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
  ModalFooter,
  ModalCloseButton,
} from "@/components/ui";
import type { useDashboard } from "./useDashboard";

export function EmergencyContacts({ emergencyModalOpen, setEmergencyModalOpen, dialEmergency }: Pick<ReturnType<typeof useDashboard>,
  "emergencyModalOpen" | "setEmergencyModalOpen" | "dialEmergency"
>) {
  return (
    <Modal
      isOpen={emergencyModalOpen}
      onClose={() => setEmergencyModalOpen(false)}
    >
      <ModalBackdrop />
      <ModalContent className="max-w-[92%] p-5 rounded-2xl bg-card border border-border">
        <ModalHeader className="pb-3 border-b border-border">
          <HStack space="sm" className="items-center">
            <Box className="w-10 h-10 rounded-xl bg-destructive/10 items-center justify-center">
              <ShieldAlert size={22} color="#CF2424" />
            </Box>
            <VStack className="flex-1">
              <Heading size="md" bold className="text-foreground">
                Kontak Bantuan Darurat
              </Heading>
              <Text className="text-sm text-muted-foreground">
                Layanan Krisis 24 Jam
              </Text>
            </VStack>
            <ModalCloseButton />
          </HStack>
        </ModalHeader>
        <ModalBody className="py-4">
          <VStack space="md">
            <Text className="text-sm text-foreground leading-relaxed">
              Jika Anda atau orang terdekat sedang berada dalam krisis atau membutuhkan bantuan darurat segera:
            </Text>
            <Pressable
              onPress={() => dialEmergency("119")}
              className="p-3.5 rounded-xl bg-primary/10 border border-primary/20 flex-row items-center justify-between active:bg-primary/20"
            >
              <VStack space="xs" className="flex-1">
                <Text className="text-base font-bold text-primary">
                  Hotline Sejiwa Kemenkes (119 ext 8)
                </Text>
                <Text className="text-sm text-muted-foreground">
                  Konseling krisis kesehatan jiwa gratis 24 jam
                </Text>
              </VStack>
              <PhoneCall size={20} color="#4A3B6B" />
            </Pressable>

            <Pressable
              onPress={() => dialEmergency("112")}
              className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/20 flex-row items-center justify-between active:bg-destructive/20"
            >
              <VStack space="xs" className="flex-1">
                <Text className="text-base font-bold text-destructive">
                  Panggilan Darurat Indonesia (112)
                </Text>
                <Text className="text-sm text-muted-foreground">
                  Ambulans & penanganan gawat darurat umum
                </Text>
              </VStack>
              <PhoneCall size={20} color="#CF2424" />
            </Pressable>
          </VStack>
        </ModalBody>
        <ModalFooter className="pt-3 border-t border-border">
          <Button
            variant="outline"
            onPress={() => setEmergencyModalOpen(false)}
            className="w-full border-border rounded-xl h-11"
          >
            <ButtonText className="text-sm font-semibold text-foreground">
              Tutup
            </ButtonText>
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
