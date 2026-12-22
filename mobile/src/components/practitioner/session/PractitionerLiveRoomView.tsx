import React, { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform } from "react-native";
import {
  Avatar,
  AvatarFallbackText,
  Box,
  Button,
  ButtonText,
  HStack,
  Heading,
  Input,
  InputField,
  Pressable,
  ScrollView,
  Text,
  VStack,
} from "@/components/ui";
import { ArrowLeft, Send } from "lucide-react-native";

interface PractitionerLiveRoomMessage {
  id: string;
  sender: "practitioner" | "patient" | "other";
  status?: string;
  text: string;
}

interface PractitionerLiveRoomViewProps {
  patientName?: string;
  remainingTime?: string;
  sessionStatusLabel?: string;
  hasAssessmentSent?: boolean;
  isReadOnly?: boolean;
  canInteract: boolean;
  isResultSubmitted?: boolean;
  isResultPending?: boolean;
  inputText?: string;
  onChangeInputText?: (text: string) => void;
  sessionStatus?: string;
  messagesLoading?: boolean;
  retryMessages?: () => void;
  messages: PractitionerLiveRoomMessage[];
  onSendMessage: (text: string) => boolean | void | Promise<boolean | void>;
  onBack: () => void;
  onOpenContext: () => void;
  onOpenRequestAssessment: () => void;
  onOpenNotes: () => void;
  onViewAssessmentAnswers: () => void;
  onEndSession: () => void;
  onOpenResult?: () => void;
}

export function PractitionerLiveRoomView({
  patientName = "Pasien",
  remainingTime,
  sessionStatusLabel,
  hasAssessmentSent = false,
  isReadOnly = false,
  canInteract,
  isResultSubmitted = false,
  isResultPending = false,
  inputText: controlledInputText,
  onChangeInputText,
  sessionStatus, messagesLoading, retryMessages, messages,
  onSendMessage,
  onBack,
  onOpenContext,
  onOpenRequestAssessment,
  onOpenNotes,
  onViewAssessmentAnswers,
  onEndSession,
  onOpenResult,
}: PractitionerLiveRoomViewProps) {
  const [localInputText, setLocalInputText] = useState("");
  const inputText =
    controlledInputText !== undefined ? controlledInputText : localInputText;
  const setInputText = (next: string) => {
    setLocalInputText(next);
    onChangeInputText?.(next);
  };
  const [isSending, setIsSending] = useState(false);
  const sending = useRef(false);
  const scrollRef = useRef<ScrollView>(null);

  const handleSendMessage = async () => {
    const trimmed = inputText.trim();
    if (!canInteract || !trimmed || isReadOnly || sending.current) return;
    sending.current = true;
    setIsSending(true);
    try {
      if (await onSendMessage(trimmed) !== false) setInputText("");
    } finally {
      sending.current = false;
      setIsSending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1 bg-background"
    >
      {/* Top Bar Header */}
      <HStack className="items-center px-4 py-3 border-b border-border bg-card gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={onBack}
          className="w-11 h-11 items-center justify-center -ml-2"
        >
          <ArrowLeft size={22} color="#262130" />
        </Pressable>

        <Avatar size="sm" className="w-10 h-10 border border-dashed border-muted-foreground bg-muted">
          <AvatarFallbackText className="text-foreground text-sm font-bold">
            {patientName.slice(0, 2).toUpperCase()}
          </AvatarFallbackText>
        </Avatar>

        <VStack space="xs" className="flex-1 min-w-0">
          <Heading size="sm" bold className="text-foreground truncate">
            {patientName}
          </Heading>
          <Text size="sm" className="text-muted-foreground truncate">
            {sessionStatusLabel ?? (remainingTime ? `Sesi berlangsung · sisa ${remainingTime}` : "Sesi konsultasi")}
          </Text>
        </VStack>

      </HStack>

      {/* Quick Action Chips */}
      <HStack className="flex-wrap px-4 py-2.5 gap-2 bg-card border-b border-border/50">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Detail pasien"
          accessibilityHint="Buka profil, hasil triase, dan riwayat sesi pasien"
          onPress={onOpenContext}
          className="min-h-[48px] px-3 border border-border rounded-full items-center justify-center bg-card active:bg-muted"
        >
          <Text size="sm" bold className="text-foreground">
            Detail pasien
          </Text>
        </Pressable>

        {canInteract && !isReadOnly && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Minta asesmen"
            onPress={onOpenRequestAssessment}
            className="min-h-[48px] px-3 border border-border rounded-full items-center justify-center bg-card active:bg-muted"
          >
            <Text size="sm" bold className="text-foreground">
              Minta asesmen
            </Text>
          </Pressable>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Catatan"
          onPress={onOpenNotes}
          className="min-h-[48px] px-3 border border-border rounded-full items-center justify-center bg-card active:bg-muted"
        >
          <Text size="sm" bold className="text-foreground">
            Catatan
          </Text>
        </Pressable>
      </HStack>

      {/* Messages Scroll View */}
      <ScrollView
        ref={scrollRef}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd?.({ animated: true })}
        className="flex-1 px-4 py-3"
        contentContainerStyle={{ gap: 12, paddingBottom: 16 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text size="sm" className="text-muted-foreground text-center self-center py-1">
          {sessionStatus === "ACTIVE" ? "Sesi berlangsung" : sessionStatus === "WAITING" ? "Menunggu sesi dimulai" :
            sessionStatus === "FINISHED" ? "Sesi selesai" : sessionStatus === "CANCELLED" ? "Sesi dibatalkan" : "Percakapan privat"}
        </Text>

        {messagesLoading && <Text>Memuat pesan…</Text>}
        {retryMessages && (
          <Pressable accessibilityRole="button" onPress={retryMessages} className="min-h-[48px] justify-center">
            <Text>{messages.length ? "Pesan belum diperbarui" : "Pesan gagal dimuat"} · Coba lagi</Text>
          </Pressable>
        )}
        {messages.map((item) => (
          <Box
            key={item.id}
            className={`max-w-[80%] p-3.5 rounded-2xl border ${
              item.sender === "practitioner"
                ? "self-end bg-muted border-border rounded-br-sm"
                : item.sender === "patient" ? "self-start bg-card border-border rounded-bl-sm" : "self-center bg-muted border-border"
            }`}
          >
            <Text size="sm" className="text-foreground leading-relaxed">
              {item.text}
            </Text>
            {item.status && <Text size="sm" className="text-muted-foreground">{item.status}</Text>}
          </Box>
        ))}

        {/* Assessment Status Chip — shown only when an assessment has been sent */}
        {hasAssessmentSent && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Lihat jawaban asesmen"
            onPress={onViewAssessmentAnswers}
            className="self-center border border-dashed border-foreground/60 rounded-full px-4 py-2 my-2 active:bg-muted/60"
          >
            <Text size="sm" bold className="text-foreground text-center">
              Asesmen dikirim ke pasien · lihat jawaban ›
            </Text>
          </Pressable>
        )}
      </ScrollView>

      {/* Input Bar & End Session Button */}
      {isReadOnly ? (
        <VStack className="p-4 border-t border-border bg-card gap-2.5">
          <Text size="sm" className="text-muted-foreground text-center">
            Sesi telah berakhir. Percakapan hanya dapat dibaca.
          </Text>
          {onOpenResult && (
            <Button
              variant="outline"
              className="h-11 border border-border rounded-xl"
              onPress={onOpenResult}
            >
              <ButtonText className="text-foreground font-semibold">
                {isResultSubmitted
                  ? "Lihat Ringkasan Hasil"
                  : isResultPending ? "Isi & Kirim Hasil Konsultasi" : "Periksa status hasil"}
              </ButtonText>
            </Button>
          )}
        </VStack>
      ) : !canInteract ? (
        <Text className="p-4 text-muted-foreground text-center">
          Pesan dapat dikirim setelah kedua peserta bergabung.
        </Text>
      ) : (
        <VStack className="p-4 border-t border-border bg-card gap-2.5">
          <HStack className="items-center gap-2">
            <Input className="flex-1 h-[52px] rounded-full border border-border bg-background px-4">
              <InputField
                editable={!isSending}
                placeholder="Tulis pesan..."
                value={inputText}
                onChangeText={setInputText}
                onSubmitEditing={handleSendMessage}
                returnKeyType="send"
                className="text-foreground text-sm"
              />
            </Input>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Kirim pesan"
              disabled={isSending}
              onPress={handleSendMessage}
              className="w-12 h-12 rounded-full bg-foreground items-center justify-center active:opacity-80"
            >
              <Send size={18} color="#ffffff" />
            </Pressable>
          </HStack>

          <Button
            variant="outline"
            className="h-11 border border-border rounded-xl"
            onPress={onEndSession}
          >
            <ButtonText className="text-foreground font-semibold">
              Akhiri Sesi
            </ButtonText>
          </Button>
        </VStack>
      )}
    </KeyboardAvoidingView>
  );
}
