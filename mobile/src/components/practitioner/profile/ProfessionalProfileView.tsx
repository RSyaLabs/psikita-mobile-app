import React, { useRef, useState } from "react";
import { ChevronLeft, HelpCircle } from "lucide-react-native";
import { Box, Text, VStack, HStack, Pressable, Button, ButtonText, Input, InputField, Avatar, AvatarFallbackText, AvatarImage, ScrollView } from "@/components/ui";
import { haptics } from "@/utils/haptics";
import { getInitials } from "@/utils/format";

interface ProfessionalProfileViewProps {
  initialName?: string;
  rejected?: boolean;
  skills?: string;
  onRefresh?: () => void;
  onVerifyIdentity?: () => void;
  psychiatrist?: boolean;
  strExpiryDate?: string;
  sipExpiryDate?: string;
  avatarUrl?: string;
  onBack: () => void;
  onCancel: () => void;
  onVerifyCredentials?: () => void;
  onSave: (data: { displayName: string }) => Promise<void>;
}

export const ProfessionalProfileView = React.memo(function ProfessionalProfileView({
  initialName = "",
  rejected, skills, onRefresh, onVerifyIdentity,
  psychiatrist = false,
  strExpiryDate = "-",
  sipExpiryDate = "-",
  avatarUrl,
  onBack,
  onCancel,
  onVerifyCredentials,
  onSave,
}: ProfessionalProfileViewProps) {
  const [editedName, setDisplayName] = useState<string>();
  const displayName = editedName ?? initialName;
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const canSave = !!displayName.trim() && displayName.trim() !== initialName.trim();

  const handleSave = async () => {
    if (!canSave || busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      await onSave({ displayName: displayName.trim() });
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  return (
    <VStack className="flex-1 bg-background">
      <HStack className="items-center px-4 py-3.5 border-b border-border bg-card">
        <Pressable onPress={() => { haptics.selection(); onBack(); }} accessibilityRole="button" accessibilityLabel="Kembali" className="w-10 h-10 items-center justify-center -ml-2 rounded-full active:bg-muted">
          <ChevronLeft size={24} color="#262130" />
        </Pressable>
        <Text size="lg" bold className="text-foreground ml-1">Profil profesional</Text>
      </HStack>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        <VStack space="md">
          <HStack space="md" className="items-center">
            <Avatar className="w-16 h-16 rounded-full border-2 border-primary/20 bg-primary/10 items-center justify-center">
              {avatarUrl ? (
                <AvatarImage source={{ uri: avatarUrl }} alt={displayName} />
              ) : (
                <AvatarFallbackText className="text-xl font-bold text-primary">{getInitials(displayName) || "P"}</AvatarFallbackText>
              )}
            </Avatar>
          </HStack>

          <VStack space="xs">
            <Text size="sm" bold className="text-foreground font-semibold">Nama tampilan</Text>
            <Input className="border border-border rounded-xl h-12 bg-card">
              <InputField editable={!saving} maxLength={255} value={displayName} onChangeText={setDisplayName} placeholder="Nama lengkap beserta gelar profesi" className="text-foreground text-base px-3" />
            </Input>
          </VStack>

          <VStack space="xs">
            <Text size="sm" bold className="text-muted-foreground uppercase tracking-wider px-1 font-semibold">KREDENSIAL</Text>
            <Box className="border border-border bg-card rounded-2xl overflow-hidden">
              {(psychiatrist ? [
                { title: "STR", date: strExpiryDate },
                { title: "SIP", date: sipExpiryDate },
              ] : [{ title: "SIPP", date: sipExpiryDate }]).map((item, idx) => (
                <Pressable key={item.title} onPress={() => { haptics.selection(); if (onVerifyCredentials) onVerifyCredentials(); }} accessibilityRole="button" accessibilityLabel={`Bantuan ${item.title}, ${item.date}`} className={`p-4 flex-row items-center justify-between active:bg-muted ${idx > 0 ? "border-t border-dashed border-border" : ""}`}>
                  <VStack className="flex-1 pr-2">
                    <Text size="md" bold className="text-foreground">{item.title}</Text>
                    <Text size="sm" className="text-muted-foreground">
                      {/^\d{2,4}[-/.]/.test(item.date)
                        ? `Berlaku sampai ${item.date}`
                        : item.date}
                    </Text>
                  </VStack>
                  <HStack space="xs" className="items-center bg-muted px-2.5 py-1 rounded-lg">
                    <HelpCircle size={12} color="#75618E" />
                    <Text size="sm" bold className="text-muted-foreground ml-1">Bantuan</Text>
                  </HStack>
                </Pressable>
              ))}
            </Box>
          </VStack>

          {skills ? <VStack space="xs">
            <Text bold>Kompetensi terverifikasi</Text>
            <Text>{skills}</Text>
          </VStack> : null}
          {onRefresh && <Button variant="outline" onPress={onRefresh}><ButtonText>Periksa status lagi</ButtonText></Button>}
          {onVerifyIdentity && <Button variant="outline" onPress={onVerifyIdentity}><ButtonText>Verifikasi identitas</ButtonText></Button>}

          <Box className="border border-dashed border-muted-foreground/40 bg-muted/30 rounded-2xl p-4">
            <Text size="sm" className="text-foreground font-medium leading-relaxed">
              {rejected ? "Pengajuan ditolak. Ketuk izin untuk meminta alasan dan cara mengajukan ulang ke support@seraphany.id."
                : "Perubahan izin perlu ditinjau tim SeraPhany."}
            </Text>
          </Box>

          <VStack space="sm" className="mt-2">
            <Button isDisabled={!canSave || saving} onPress={handleSave} accessibilityRole="button" accessibilityLabel="Simpan Profil" className="bg-primary h-12 rounded-xl active:opacity-90">
              <ButtonText className="text-white font-bold text-base">Simpan</ButtonText>
            </Button>
            <Button variant="outline" onPress={() => { haptics.selection(); onCancel(); }} accessibilityRole="button" accessibilityLabel="Batal" className="border-border bg-card h-12 rounded-xl active:opacity-80">
              <ButtonText className="text-foreground font-semibold text-base">Batal</ButtonText>
            </Button>
          </VStack>
        </VStack>
      </ScrollView>
    </VStack>
  );
});
