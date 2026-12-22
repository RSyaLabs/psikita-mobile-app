import React, { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform } from "react-native";
import { Box, Button, ButtonText, HStack, Heading, Pressable, ScrollView, Text, Textarea, TextareaInput } from "@/components/ui";
import { ArrowLeft } from "lucide-react-native";

interface SessionNotesViewProps {
  dirty?: boolean;
  initialNotes?: string;
  isReadOnly?: boolean;
  isSaving?: boolean;
  onChangeNotes?: (notes: string) => void;
  onSaveAndClose: (notes: string) => void;
  onBack?: () => void;
}

export function SessionNotesView({
  dirty,
  initialNotes = "",
  isReadOnly = false,
  isSaving = false,
  onChangeNotes,
  onSaveAndClose,
  onBack,
}: SessionNotesViewProps) {
  const [notes, setNotes] = useState(initialNotes);

  useEffect(() => {
    setNotes(initialNotes);
  }, [initialNotes]);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1 bg-background"
    >
      {/* Header */}
      <HStack className="items-center px-4 py-3 border-b border-border bg-card gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => (onBack ? onBack() : onSaveAndClose(notes))}
          className="w-12 h-12 items-center justify-center -ml-2"
        >
          <ArrowLeft size={22} color="#262130" />
        </Pressable>
        <Heading size="md" bold className="text-foreground">
          Catatan sesi
        </Heading>
      </HStack>

      <ScrollView
        className="flex-1 px-5 py-4"
        contentContainerStyle={{ gap: 12, paddingBottom: 24, flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {dirty && !isReadOnly && <Text>Draf belum dikirim ke catatan sesi.</Text>}
        <Box className="border border-border rounded-xl p-3.5 bg-muted/40">
          <Text size="sm" className="text-foreground leading-relaxed">
            Catatan ini privat. Pasien tidak bisa melihatnya.
          </Text>
        </Box>

        {/* Notes Textarea / Read-Only Summary */}
        {isReadOnly ? (
          <Box className="flex-1 rounded-xl border border-border bg-card p-3.5 min-h-[220px]">
            <Text size="sm" className="text-foreground leading-relaxed">
              {notes.trim() || "Tidak ada catatan klinis tertulis untuk sesi ini."}
            </Text>
          </Box>
        ) : (
          <>
            <Textarea className="flex-1 rounded-xl border border-border bg-card p-3 min-h-[220px]">
              <TextareaInput
                editable={!isSaving}
                placeholder="Tulis catatan klinis..."
                value={notes}
                onChangeText={(text) => {
                  setNotes(text);
                  onChangeNotes?.(text);
                }}
                className="text-foreground text-sm leading-relaxed"
              />
            </Textarea>

            <Text size="sm" className="text-muted-foreground">
              Tersimpan otomatis ke catatan klinis saat Selesai ditekan.
            </Text>
          </>
        )}
      </ScrollView>

      {/* Selesai / Kembali Button */}
      <Box className="p-4 border-t border-border bg-card">
        <Button
          isDisabled={isSaving}
          className="h-[52px] bg-foreground rounded-xl"
          onPress={() => {
            if (isSaving) return;
            if (isReadOnly) {
              if (onBack) onBack();
              else onSaveAndClose(notes);
            } else {
              onSaveAndClose(notes);
            }
          }}
        >
          <ButtonText className="text-background font-semibold">
            {isReadOnly ? "Kembali" : isSaving ? "Menyimpan..." : "Selesai"}
          </ButtonText>
        </Button>
      </Box>
    </KeyboardAvoidingView>
  );
}
