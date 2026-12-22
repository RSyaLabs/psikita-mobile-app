import React from "react";
import { Alert, Linking } from "react-native";
import { Headphones, X, Phone } from "lucide-react-native";
import {
  Modal,
  ModalBackdrop,
  ModalContent,
  ModalHeader,
  ModalBody,
  HStack,
  VStack,
  Box,
  Heading,
  Text,
  Button,
  ButtonText,
  Pressable,
} from "@/components/ui";

interface CareTeamModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CareTeamModal({ isOpen, onClose }: CareTeamModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md">
      <ModalBackdrop
        dataSet={{ backdrop: "true" }}
        className="bg-black/45 backdrop-blur-md"
        style={
          {
            backgroundColor: "rgba(0, 0, 0, 0.45)",
            backdropFilter: "blur(16px)",
            WebkitBackdropFilter: "blur(16px)",
          } as any
        }
      />
      <ModalContent className="bg-card rounded-3xl border border-border p-5 w-[92%] max-w-[390px]">
        <ModalHeader className="pb-3 border-b border-border/50">
          <HStack space="xs" className="items-center justify-between w-full">
            <HStack space="xs" className="items-center flex-1">
              <Box className="w-8 h-8 rounded-xl bg-primary/10 items-center justify-center">
                <Headphones size={18} color="#4A3B6B" />
              </Box>
              <Heading size="sm" bold className="text-foreground flex-1">
                Bantuan rujukan
              </Heading>
            </HStack>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Tutup"
              className="w-12 h-12 items-center justify-center rounded-full active:bg-muted"
            >
              <X size={18} color="#6E667A" />
            </Pressable>
          </HStack>
        </ModalHeader>

        <ModalBody className="pt-3 pb-1">
          <VStack space="md">
            <Text size="sm" className="text-muted-foreground leading-relaxed">
              Tanyakan cara menggunakan surat rujukan di rumah sakit tujuan.
            </Text>

            <Box className="bg-muted p-3.5 rounded-2xl border border-border">
              <HStack space="sm" className="items-center mb-1">
                <Phone size={16} color="#75618E" />
                <Text size="sm" bold className="text-foreground">
                  Tim bantuan SeraPhany
                </Text>
              </HStack>
              <Pressable
                accessibilityRole="link"
                onPress={() => {
                  Linking.openURL("mailto:support@seraphany.id").catch(() => {
                    Alert.alert("Email tim bantuan", "Hubungi kami melalui support@seraphany.id");
                  });
                }}
                className="pl-6 min-h-12 justify-center active:opacity-70"
              >
                <Text size="sm" className="text-primary underline">
                  Hubungi tim melalui email support@seraphany.id
                </Text>
              </Pressable>
            </Box>

            <Button
              size="default"
              onPress={onClose}
              className="w-full bg-primary min-h-12 rounded-xl mt-1"
            >
              <ButtonText className="text-sm font-bold text-primary-foreground">
                Tutup
              </ButtonText>
            </Button>
          </VStack>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
