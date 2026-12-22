import React from "react";
import {
  Box,
  Text,
  Heading,
  VStack,
  HStack,
  Pressable,
  ScrollView,
  Button,
  ButtonText,
} from "@/components/ui";
import { ChevronLeft } from "lucide-react-native";
import { Alert, Linking } from "react-native";
import { haptics } from "@/utils/haptics";

interface CrisisHelpViewProps {
  backLabel?: string;
  onBack: () => void;
  onConsultDoctor: () => void;
}

interface CrisisContact {
  name: string;
  description: string;
  phone: string;
}

const VERIFIED_CRISIS_HOTLINES: CrisisContact[] = [
  {
    name: "Darurat medis",
    description: "Hubungi layanan gawat darurat di 119",
    phone: "119",
  },
  {
    name: "Kedaruratan Nasional",
    description: "Telepon 112 jika tersedia di daerah Anda",
    phone: "112",
  },
  {
    name: "Dukungan psikologis",
    description: "Telepon 119, lalu pilih ekstensi 8",
    phone: "119",
  },
];

export function CrisisHelpView({
  backLabel = "Kembali ke komunitas",
  onBack,
  onConsultDoctor,
}: CrisisHelpViewProps) {
  const handleCall = (phoneNumber: string) => {
    haptics.heavy();
    Linking.openURL(`tel:${phoneNumber}`).catch(() => {
      Alert.alert("Telepon tidak bisa dibuka", `Hubungi ${phoneNumber} melalui aplikasi telepon.`);
    });
  };

  return (
    <VStack className="flex-1 bg-background">
      {/* Top Header (Screen 62 · FD6) */}
      <HStack className="items-center gap-2 px-5 pt-3 pb-2 border-b border-border bg-card">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          onPress={() => {
            haptics.light();
            onBack();
          }}
          className="w-12 h-12 rounded-full border border-border items-center justify-center active:bg-muted"
        >
          <ChevronLeft size={22} color="#262130" />
        </Pressable>
        <Heading size="md" bold className="text-foreground text-lg">
          Bantuan segera
        </Heading>
      </HStack>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        <VStack space="md" className="max-w-[640px] w-full self-center gap-4">
          {/* Empathy & Urgent Care Box */}
          <Box className="border-[2.5px] border-foreground rounded-2xl p-5 bg-card gap-2">
            <Heading size="lg" bold className="text-foreground text-xl">
              Anda tidak sendirian
            </Heading>
            <Text size="sm" className="text-sm text-foreground leading-relaxed">
              Jika Anda atau seseorang sedang dalam bahaya, hubungi bantuan darurat sekarang.
            </Text>
          </Box>

          {/* Crisis Hotlines Section */}
          <VStack space="xs" className="gap-2.5">
            <Text size="sm" bold className="text-sm font-bold text-muted-foreground tracking-wider uppercase">
              HUBUNGI SEKARANG
            </Text>

            {VERIFIED_CRISIS_HOTLINES.map((contact) => (
              <Pressable
                key={contact.name}
                accessibilityRole="button"
                accessibilityLabel={`Hubungi ${contact.name}. ${contact.description}`}
                onPress={() => handleCall(contact.phone)}
                className="border-[1.5px] border-border rounded-xl p-4 bg-card flex-row items-center justify-between active:border-primary gap-3"
              >
                <VStack className="flex-1">
                  <Text size="sm" bold className="text-sm font-bold text-foreground">
                    {contact.name}
                  </Text>
                  <Text size="sm" className="text-sm text-muted-foreground mt-0.5">
                    {contact.description}
                  </Text>
                </VStack>
                <HStack className="items-center gap-1.5 flex-shrink-0">
                  <Text size="sm" bold className="text-sm font-semibold text-primary">
                    Telepon ›
                  </Text>
                </HStack>
              </Pressable>
            ))}
          </VStack>

          {/* Action CTAs */}
          <VStack space="xs" className="gap-2 pt-6">
            <Button
              size="lg"
              onPress={() => {
                haptics.medium();
                onConsultDoctor();
              }}
              className="min-h-[52px] rounded-xl bg-primary"
            >
              <ButtonText className="text-base font-semibold text-white">
                Mulai konsultasi
              </ButtonText>
            </Button>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={backLabel}
              onPress={() => {
                haptics.light();
                onBack();
              }}
              className="min-h-12 items-center justify-center rounded-xl"
            >
              <Text size="sm" bold className="text-sm font-semibold text-foreground">
                {backLabel}
              </Text>
            </Pressable>
          </VStack>
        </VStack>
      </ScrollView>
    </VStack>
  );
}
