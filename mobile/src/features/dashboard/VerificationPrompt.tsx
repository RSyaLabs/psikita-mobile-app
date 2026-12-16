import { ShieldCheck } from "lucide-react-native";
import {
  Box,
  Text,
  Heading,
  VStack,
  HStack,
  Button,
  ButtonText,
  ButtonSpinner,
  Modal,
  ModalBackdrop,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
} from "@/components/ui";
import { haptics } from "@/utils/haptics";
import { ROUTES } from "@/constants/routes";
import type { useDashboard } from "./useDashboard";

export function VerificationPrompt({ router, kycModalOpen, setKycModalOpen, isKycLaunching, handleLaunchDidit }: Pick<ReturnType<typeof useDashboard>,
  "router" | "kycModalOpen" | "setKycModalOpen" | "isKycLaunching" | "handleLaunchDidit"
>) {
  return (
    <Modal isOpen={kycModalOpen} onClose={() => setKycModalOpen(false)}>
      <ModalBackdrop />
      <ModalContent className="max-w-[92%] p-5 rounded-2xl bg-card border border-border">
        <ModalHeader className="pb-3 border-b border-border">
          <HStack space="sm" className="items-center">
            <Box className="w-10 h-10 rounded-xl bg-primary/10 items-center justify-center">
              <ShieldCheck size={22} color="#4A3B6B" />
            </Box>
            <VStack className="flex-1">
              <Heading size="md" bold className="text-foreground">
                Verifikasi Identitas
              </Heading>
              <Text className="text-sm text-muted-foreground">
                Keamanan Rekam Medis
              </Text>
            </VStack>
            <ModalCloseButton />
          </HStack>
        </ModalHeader>
        <ModalBody className="py-4">
          <VStack space="sm">
            <Text className="text-sm text-foreground leading-relaxed">
              Untuk mengakses layanan <Text className="font-bold">Konsultasi Langsung</Text> dan <Text className="font-bold">Pencocokan Praktisi</Text>, akun Anda memerlukan verifikasi e-KTP.
            </Text>
            <Text className="text-sm text-muted-foreground leading-relaxed">
              Verifikasi foto e-KTP dan pindai wajah langsung di dalam aplikasi.
            </Text>
          </VStack>
        </ModalBody>
        <ModalFooter className="flex-col gap-2 pt-3 border-t border-border">
          <Button
            onPress={handleLaunchDidit}
            isDisabled={isKycLaunching}
            className="w-full h-12 bg-primary rounded-xl flex-row items-center justify-center shadow-sm"
          >
            {isKycLaunching ? (
              <ButtonSpinner color="#FFFFFF" />
            ) : (
              <ButtonText className="text-base font-bold text-primary-foreground">
                Mulai Verifikasi e-KTP
              </ButtonText>
            )}
          </Button>
          <Button
            variant="outline"
            onPress={() => {
              setKycModalOpen(false);
              haptics.selection();
              router.push(ROUTES.PATIENT.ONBOARDING as any);
            }}
            className="w-full h-11 border-primary/40 bg-primary/5 rounded-xl"
          >
            <ButtonText className="text-sm font-bold text-primary">
              Isi Data & Verifikasi Bersama
            </ButtonText>
          </Button>
          <Button
            variant="outline"
            onPress={() => setKycModalOpen(false)}
            className="w-full h-11 border-border rounded-xl"
          >
            <ButtonText className="text-sm font-semibold text-foreground">
              Nanti Saja
            </ButtonText>
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
